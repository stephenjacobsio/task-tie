using Microsoft.EntityFrameworkCore;
using System.Reflection;
using Npgsql;
using System.Security.Claims;

namespace TaskTie.Api;

internal static class WorkspaceEndpoints
{
    public static void MapWorkspaceEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api").RequireAuthorization().RequireRateLimiting("workspace");
        api.MapGet("/health", async (TaskTieDb db) => await db.Database.CanConnectAsync()
            ? Results.Ok(new { status = "healthy", version = typeof(WorkspaceEndpoints).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] }) : Results.StatusCode(503)).AllowAnonymous().DisableRateLimiting();
        api.MapGet("/workspace", async (TaskTieDb db, ClaimsPrincipal user) =>
        {
            var ownerId = user.AccountId();
            var tasks = await db.Tasks.AsNoTracking().Include(t => t.Tags).Where(t => t.OwnerId == ownerId)
                .OrderBy(t => t.CreatedAt).ToListAsync();
            return Results.Ok(new {
                projects = await db.Projects.AsNoTracking().Where(p => p.OwnerId == ownerId).OrderBy(p => p.Name).Select(p => new ProjectDto(p.Id, p.Name, p.Color, p.IsFavorite)).ToListAsync(),
                tasks = tasks.Select(TaskDto.From),
                sections = await db.Sections.AsNoTracking().Where(s => s.OwnerId == ownerId).OrderBy(s => s.CreatedAt).ThenBy(s => s.Id).Select(s => new SectionDto(s.Id, s.ProjectId, s.Name)).ToListAsync(),
                tags = await db.Tags.AsNoTracking().Where(t => t.OwnerId == ownerId).OrderBy(t => t.Name).Select(t => new TagDto(t.Id, t.Name, t.IsFavorite)).ToListAsync()
            });
        });

        api.MapPost("/projects", async (ProjectInput input, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            if (InputValidation.Project(input) is { } error) return Results.BadRequest(new { error });
            var normalized = input.Name!.Trim().ToUpperInvariant();
            if (await db.Projects.AnyAsync(p => p.OwnerId == ownerId && p.NameKey == normalized)) return Results.Conflict(new { error = "That project name already exists." });
            var project = new Project { Id = Guid.NewGuid(), OwnerId = ownerId, Name = input.Name.Trim(), NameKey = normalized, Color = input.Color! };
            db.Projects.Add(project);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That project name already exists." }); }
            return Results.Created($"/api/projects/{project.Id}", new ProjectDto(project.Id, project.Name, project.Color, project.IsFavorite));
        });
        api.MapPut("/projects/{id:guid}", async (Guid id, ProjectInput input, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            if (InputValidation.Project(input) is { } error) return Results.BadRequest(new { error });
            var project = await db.Projects.SingleOrDefaultAsync(p => p.Id == id && p.OwnerId == ownerId);
            if (project is null) return Results.NotFound();
            var normalized = input.Name!.Trim().ToUpperInvariant();
            if (await db.Projects.AnyAsync(p => p.OwnerId == ownerId && p.Id != id && p.NameKey == normalized)) return Results.Conflict(new { error = "That project name already exists." });
            project.Name = input.Name.Trim(); project.NameKey = normalized; project.Color = input.Color!;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That project name already exists." }); }
            return Results.Ok(new ProjectDto(project.Id, project.Name, project.Color, project.IsFavorite));
        });
        api.MapDelete("/projects/{id:guid}", async (Guid id, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            var project = await db.Projects.SingleOrDefaultAsync(p => p.Id == id && p.OwnerId == ownerId);
            if (project is null) return Results.NotFound();
            // SET NULL on the foreign key moves existing tasks back to Inbox.
            db.Projects.Remove(project);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        api.MapPost("/tasks", async (TaskInput input, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            if (await InputValidation.Task(input, db, ownerId) is { } error) return Results.BadRequest(new { error });
            var task = new TaskItem { Id = Guid.NewGuid(), OwnerId = ownerId, CreatedAt = DateTimeOffset.UtcNow };
            InputValidation.Apply(task, input); await AssignTags(task, input, db, ownerId); db.Tasks.Add(task); await db.SaveChangesAsync();
            return Results.Created($"/api/tasks/{task.Id}", TaskDto.From(task));
        });
        api.MapPut("/tasks/{id:guid}", async (Guid id, TaskInput input, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            if (await InputValidation.Task(input, db, ownerId) is { } error) return Results.BadRequest(new { error });
            var task = await db.Tasks.Include(t => t.Tags).SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
            if (task is null) return Results.NotFound();
            InputValidation.Apply(task, input); await AssignTags(task, input, db, ownerId); await db.SaveChangesAsync(); return Results.Ok(TaskDto.From(task));
        });
        api.MapPost("/tasks/{id:guid}/complete", RecurringTasks.Complete);
        api.MapTagEndpoints();
        api.MapFavoriteEndpoints();
        api.MapSectionEndpoints();
        // One database statement deletes only rows that are completed when the request executes.
        api.MapDelete("/tasks/completed", async (TaskTieDb db, ClaimsPrincipal user) =>
        {
            var deletedCount = await db.Tasks
                .Where(task => task.Completed && task.OwnerId == user.AccountId())
                .ExecuteDeleteAsync();
            return Results.Ok(new { deletedCount });
        });
        api.MapDelete("/tasks/{id:guid}", async (Guid id, TaskTieDb db, ClaimsPrincipal user) => {
            var ownerId = user.AccountId();
            var task = await db.Tasks.SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
            if (task is null) return Results.NotFound();
            db.Tasks.Remove(task); await db.SaveChangesAsync(); return Results.NoContent();
        });
    }
    private static async Task AssignTags(TaskItem task, TaskInput input, TaskTieDb db, Guid ownerId)
    {
        var ids = input.TagIds?.Distinct().ToArray() ?? [];
        task.Tags = await db.Tags.Where(t => t.OwnerId == ownerId && ids.Contains(t.Id)).ToListAsync();
    }
}
