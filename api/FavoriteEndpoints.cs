using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace TaskTie.Api;

internal static class FavoriteEndpoints
{
    public static void MapFavoriteEndpoints(this RouteGroupBuilder api)
    {
        api.MapPut("/projects/{id:guid}/favorite", async (Guid id, FavoriteInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            if (input.IsFavorite is not bool isFavorite) return Results.BadRequest(new { error = "Specify whether this item is a favorite." });
            var ownerId = user.AccountId();
            var affected = await db.Projects.Where(p => p.Id == id && p.OwnerId == ownerId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.IsFavorite, isFavorite));
            return affected == 0 ? Results.NotFound() : Results.NoContent();
        });
        api.MapPut("/tags/{id:guid}/favorite", async (Guid id, FavoriteInput input, TaskTieDb db, ClaimsPrincipal user) =>
        {
            if (input.IsFavorite is not bool isFavorite) return Results.BadRequest(new { error = "Specify whether this item is a favorite." });
            var ownerId = user.AccountId();
            var affected = await db.Tags.Where(t => t.Id == id && t.OwnerId == ownerId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(t => t.IsFavorite, isFavorite));
            return affected == 0 ? Results.NotFound() : Results.NoContent();
        });
    }
}
