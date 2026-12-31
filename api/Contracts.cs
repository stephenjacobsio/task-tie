namespace TaskTie.Api;

record ProjectInput(string? Name, string? Color);
record ProjectDto(Guid Id, string Name, string Color, bool IsFavorite);
record FavoriteInput(bool? IsFavorite);
record SectionInput(string? Name, Guid ProjectId);
record SectionDto(Guid Id, Guid ProjectId, string Name);
record TaskInput(string? Title, string? Notes, Guid? ProjectId, DateOnly? Due, string? Priority, bool Completed, Guid[]? TagIds = null, string? Recurrence = "none", Guid? SectionId = null);
record TaskDto(Guid Id, string Title, string Notes, Guid? ProjectId, DateOnly? Due, string Priority, bool Completed, DateTimeOffset CreatedAt, Guid[] TagIds, string Recurrence, Guid? SectionId)
{
    public static TaskDto From(TaskItem task) => new(task.Id, task.Title, task.Notes, task.ProjectId, task.Due, task.Priority, task.Completed, task.CreatedAt, task.Tags.Select(tag => tag.Id).ToArray(), task.Recurrence, task.SectionId);
}

record AuthInput(string? Email, string? Password);
record AccountDto(Guid Id, string Email);
record SessionDto(AccountDto? User, string CsrfToken, bool PublicDemo);

record TagInput(string? Name);
record TagDto(Guid Id, string Name, bool IsFavorite);
record CompleteInput(DateOnly? ExpectedDue, DateOnly Today);
