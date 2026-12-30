using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Security.Claims;

namespace TaskTie.Api;

internal static class SectionEndpoints
{
    public static void MapSectionEndpoints(this RouteGroupBuilder api)
    {
        api.MapPost("/sections", async (SectionInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            var ownerId = user.AccountId();
            if (InvalidName(input.Name)) return Results.BadRequest(new { error = "Enter a section name of 1 to 50 characters." });
            if (!await db.Projects.AnyAsync(p => p.Id == input.ProjectId && p.OwnerId == ownerId)) return Results.NotFound();
            var section = new ProjectSection { Id = Guid.NewGuid(), OwnerId = ownerId, ProjectId = input.ProjectId, Name = input.Name!.Trim(), NameKey = input.Name.Trim().ToUpperInvariant(), CreatedAt = DateTimeOffset.UtcNow };
            db.Sections.Add(section);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That section name already exists." }); }
            return Results.Created($"/api/sections/{section.Id}", ToDto(section));
        });
        api.MapPut("/sections/{id:guid}", async (Guid id, SectionInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            var ownerId = user.AccountId();
            if (InvalidName(input.Name)) return Results.BadRequest(new { error = "Enter a section name of 1 to 50 characters." });
            var section = await db.Sections.SingleOrDefaultAsync(s => s.Id == id && s.OwnerId == ownerId);
            if (section is null) return Results.NotFound();
            if (section.ProjectId != input.ProjectId) return Results.BadRequest(new { error = "A section cannot move to another project." });
            section.Name = input.Name!.Trim(); section.NameKey = section.Name.ToUpperInvariant();
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return Results.Conflict(new { error = "That section name already exists." }); }
            return Results.Ok(ToDto(section));
        });
        api.MapDelete("/sections/{id:guid}", async (Guid id, TaskTieDb db, ClaimsPrincipal user) =>
        {
            var section = await db.Sections.SingleOrDefaultAsync(s => s.Id == id && s.OwnerId == user.AccountId());
            if (section is null) return Results.NotFound();
            db.Sections.Remove(section);
            await db.SaveChangesAsync();
            // The task foreign key preserves tasks by returning them to the unsectioned list.
            return Results.NoContent();
        });
    }

    private static bool InvalidName(string? name) => string.IsNullOrWhiteSpace(name) || name.Trim().Length > 50;
    private static SectionDto ToDto(ProjectSection section) => new(section.Id, section.ProjectId, section.Name);
}
