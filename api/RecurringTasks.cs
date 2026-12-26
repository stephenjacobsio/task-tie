using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace TaskTie.Api;

internal static class RecurringTasks
{
    public static DateOnly Next(DateOnly due, DateOnly today, string recurrence)
    {
        var boundary = due > today ? due : today;
        if (recurrence is "daily" or "weekly")
        {
            var step = recurrence == "daily" ? 1 : 7;
            return due.AddDays(((boundary.DayNumber - due.DayNumber) / step + 1) * step);
        }
        // Preserve the original occurrence's day while skipping missed months;
        // DateOnly.AddMonths clamps to the destination month's final day.
        var months = (boundary.Year - due.Year) * 12 + boundary.Month - due.Month;
        var next = due.AddMonths(months);
        return next <= boundary ? due.AddMonths(months + 1) : next;
    }

    public static async Task<IResult> Complete(Guid id, CompleteInput input, TaskTieDb db, ClaimsPrincipal user)
    {
        var ownerId = user.AccountId();
        var utcToday = DateOnly.FromDateTime(DateTime.UtcNow);
        if (Math.Abs(input.Today.DayNumber - utcToday.DayNumber) > 1)
            return Results.BadRequest(new { error = "Your current date is out of range. Refresh and try again." });
        var task = await db.Tasks.AsNoTracking().Include(t => t.Tags).SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
        if (task is null) return Results.NotFound();
        if (task.Recurrence == "none" || task.Due is null) return Results.BadRequest(new { error = "This task does not repeat." });
        // Repeated requests for the same occurrence must not schedule it twice.
        if (task.Due != input.ExpectedDue) return Results.Ok(TaskDto.From(task));
        DateOnly next;
        try { next = Next(task.Due.Value, input.Today, task.Recurrence); }
        catch (ArgumentOutOfRangeException) { return Results.BadRequest(new { error = "The next occurrence is beyond the supported date range." }); }
        await db.Tasks.Where(t => t.Id == id && t.OwnerId == ownerId && t.Due == input.ExpectedDue && t.Recurrence == task.Recurrence)
            .ExecuteUpdateAsync(update => update.SetProperty(t => t.Due, next).SetProperty(t => t.Completed, false));
        var actual = await db.Tasks.AsNoTracking().Include(t => t.Tags).SingleOrDefaultAsync(t => t.Id == id && t.OwnerId == ownerId);
        return actual is null ? Results.NotFound() : Results.Ok(TaskDto.From(actual));
    }
}
