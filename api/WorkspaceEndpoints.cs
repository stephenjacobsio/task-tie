using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace TaskTie.Api;

internal static class WorkspaceEndpoints
{
    public static void MapWorkspaceEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");
        api.MapGet("/health", async (TaskTieDb db) => await db.Database.CanConnectAsync()
            ? Results.Ok(new { status = "healthy" }) : Results.StatusCode(503));
        api.MapGet("/workspace", async (TaskTieDb db) => Results.Ok(new {
            projects = await db.Projects.AsNoTracking().OrderBy(p => p.Name).Select(p => new ProjectDto(p.Id, p.Name, p.Color)).ToListAsync(),
            tasks = await db.Tasks.AsNoTracking().OrderBy(t => t.CreatedAt).Select(t => new TaskDto(t.Id, t.Title, t.Notes, t.ProjectId, t.Due, t.Priority, t.Completed, t.CreatedAt)).ToListAsync()
        }));

        api.MapPost("/projects", async (ProjectInput input, TaskTieDb db) => {
            if (InputValidation.Project(input) is { } error) return Results.BadRequest(new { error });
            var normalized = input.Name!.Trim().ToUpperInvariant();
            if (await db.Projects.AnyAsync(p => p.NameKey == normalized)) return Results.Conflict(new { error = "That project name already exists." });
            var project = new Project { Id = Guid.NewGuid(), Name = input.Name.Trim(), NameKey = normalized, Color = input.Color! };
            db.Projects.Add(project);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That project name already exists." }); }
            return Results.Created($"/api/projects/{project.Id}", new ProjectDto(project.Id, project.Name, project.Color));
        });
        api.MapPut("/projects/{id:guid}", async (Guid id, ProjectInput input, TaskTieDb db) => {
            if (InputValidation.Project(input) is { } error) return Results.BadRequest(new { error });
            var project = await db.Projects.FindAsync(id);
            if (project is null) return Results.NotFound();
            var normalized = input.Name!.Trim().ToUpperInvariant();
            if (await db.Projects.AnyAsync(p => p.Id != id && p.NameKey == normalized)) return Results.Conflict(new { error = "That project name already exists." });
            project.Name = input.Name.Trim(); project.NameKey = normalized; project.Color = input.Color!;
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That project name already exists." }); }
            return Results.Ok(new ProjectDto(project.Id, project.Name, project.Color));
        });
        api.MapDelete("/projects/{id:guid}", async (Guid id, TaskTieDb db) => {
            var project = await db.Projects.FindAsync(id);
            if (project is null) return Results.NotFound();
            // SET NULL on the foreign key moves existing tasks back to Inbox.
            db.Projects.Remove(project);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        api.MapPost("/tasks", async (TaskInput input, TaskTieDb db) => {
            if (await InputValidation.Task(input, db) is { } error) return Results.BadRequest(new { error });
            var task = new TaskItem { Id = Guid.NewGuid(), CreatedAt = DateTimeOffset.UtcNow };
            InputValidation.Apply(task, input); db.Tasks.Add(task); await db.SaveChangesAsync();
            return Results.Created($"/api/tasks/{task.Id}", TaskDto.From(task));
        });
        api.MapPut("/tasks/{id:guid}", async (Guid id, TaskInput input, TaskTieDb db) => {
            if (await InputValidation.Task(input, db) is { } error) return Results.BadRequest(new { error });
            var task = await db.Tasks.FindAsync(id);
            if (task is null) return Results.NotFound();
            InputValidation.Apply(task, input); await db.SaveChangesAsync(); return Results.Ok(TaskDto.From(task));
        });
        // One database statement deletes only rows that are completed when the request executes.
        api.MapDelete("/tasks/completed", async (TaskTieDb db) =>
        {
            var deletedCount = await db.Tasks
                .Where(task => task.Completed)
                .ExecuteDeleteAsync();
            return Results.Ok(new { deletedCount });
        });
        api.MapDelete("/tasks/{id:guid}", async (Guid id, TaskTieDb db) => {
            var task = await db.Tasks.FindAsync(id);
            if (task is null) return Results.NotFound();
            db.Tasks.Remove(task); await db.SaveChangesAsync(); return Results.NoContent();
        });
    }
}
