using Microsoft.EntityFrameworkCore;

namespace TaskTie.Api;

internal static class InputValidation
{
    public static string? Project(ProjectInput input) => string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 50
        ? "Enter a project name of 1 to 50 characters."
        : string.Equals(input.Name.Trim(), "Inbox", StringComparison.OrdinalIgnoreCase) ? "Inbox is a built-in project."
        : input.Color is not ("blue" or "purple" or "green" or "orange" or "pink") ? "Choose a project color." : null;
    public static async Task<string?> Task(TaskInput input, TaskTieDb db, Guid ownerId)
    {
        if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Trim().Length > 180) return "Enter a task name of 1 to 180 characters.";
        if (input.Notes?.Length > 1200) return "Notes cannot exceed 1200 characters.";
        if (input.Priority is not ("none" or "low" or "medium" or "high")) return "Choose a valid priority.";
        if (input.ProjectId is Guid projectId && !await db.Projects.AnyAsync(p => p.Id == projectId && p.OwnerId == ownerId)) return "That project no longer exists.";
        return null;
    }
    public static void Apply(TaskItem item, TaskInput input)
    {
        item.Title = input.Title!.Trim(); item.Notes = input.Notes?.Trim() ?? ""; item.ProjectId = input.ProjectId;
        item.Due = input.Due; item.Priority = input.Priority!; item.Completed = input.Completed;
    }
}
