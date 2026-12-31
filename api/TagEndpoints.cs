using Microsoft.EntityFrameworkCore;
using Npgsql;
using System.Security.Claims;

namespace TaskTie.Api;

internal static class TagEndpoints
{
    public static void MapTagEndpoints(this RouteGroupBuilder api)
    {
        api.MapPost("/tags", async (TagInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            if (!Valid(input, out var name)) return Results.BadRequest(new { error = "Enter a tag name of 1 to 40 characters." });
            var tag = new Tag { Id = Guid.NewGuid(), OwnerId = user.AccountId(), Name = name, NameKey = name.ToUpperInvariant() };
            db.Tags.Add(tag);
            if (!await Save(db)) return Duplicate();
            return Results.Created($"/api/tags/{tag.Id}", new TagDto(tag.Id, tag.Name, tag.IsFavorite));
        });
        api.MapPut("/tags/{id:guid}", async (Guid id, TagInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            if (!Valid(input, out var name)) return Results.BadRequest(new { error = "Enter a tag name of 1 to 40 characters." });
            var ownerId = user.AccountId();
            var tag = await db.Tags.SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
            if (tag is null) return Results.NotFound();
            tag.Name = name; tag.NameKey = name.ToUpperInvariant();
            if (!await Save(db)) return Duplicate();
            return Results.Ok(new TagDto(tag.Id, tag.Name, tag.IsFavorite));
        });
        api.MapDelete("/tags/{id:guid}", async (Guid id, TaskTieDb db, ClaimsPrincipal user) =>
        {
            var ownerId = user.AccountId();
            var tag = await db.Tags.SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
            if (tag is null) return Results.NotFound();
            db.Tags.Remove(tag);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static bool Valid(TagInput input, out string name)
    {
        name = input.Name?.Trim() ?? "";
        return name.Length is > 0 and <= 40;
    }

    private static IResult Duplicate() => Results.Conflict(new { error = "That tag already exists." });

    private static async Task<bool> Save(TaskTieDb db)
    {
        try { await db.SaveChangesAsync(); return true; }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }) { return false; }
    }
}
