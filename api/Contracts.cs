namespace TaskTie.Api;

record ProjectInput(string? Name, string? Color);
record ProjectDto(Guid Id, string Name, string Color);
record TaskInput(string? Title, string? Notes, Guid? ProjectId, DateOnly? Due, string? Priority, bool Completed);
record TaskDto(Guid Id, string Title, string Notes, Guid? ProjectId, DateOnly? Due, string Priority, bool Completed, DateTimeOffset CreatedAt)
{
    public static TaskDto From(TaskItem task) => new(task.Id, task.Title, task.Notes, task.ProjectId, task.Due, task.Priority, task.Completed, task.CreatedAt);
}

record AuthInput(string? Email, string? Password);
record AccountDto(Guid Id, string Email);
record SessionDto(AccountDto? User, string CsrfToken);
