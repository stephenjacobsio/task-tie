namespace TaskTie.Api;

record ProjectInput(string? Name, string? Color);
record ProjectDto(Guid Id, string Name, string Color);
record TaskInput(string? Title, string? Notes, Guid? ProjectId, DateOnly? Due, string? Priority, bool Completed, Guid[]? TagIds = null, string? Recurrence = "none");
record TaskDto(Guid Id, string Title, string Notes, Guid? ProjectId, DateOnly? Due, string Priority, bool Completed, DateTimeOffset CreatedAt, Guid[] TagIds, string Recurrence)
{
    public static TaskDto From(TaskItem task) => new(task.Id, task.Title, task.Notes, task.ProjectId, task.Due, task.Priority, task.Completed, task.CreatedAt, task.Tags.Select(tag => tag.Id).ToArray(), task.Recurrence);
}

record AuthInput(string? Email, string? Password);
record AccountDto(Guid Id, string Email);
record SessionDto(AccountDto? User, string CsrfToken, bool PublicDemo);

record TagInput(string? Name);
record TagDto(Guid Id, string Name);
record CompleteInput(DateOnly? ExpectedDue, DateOnly Today);
