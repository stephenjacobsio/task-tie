namespace TaskTie.Api;

sealed class Account
{
    public Guid Id { get; set; }
    public string Email { get; set; } = "";
    public string EmailKey { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public int SessionVersion { get; set; }
    public string? MfaProtectedSecret { get; set; }
    public string[] RecoveryCodeHashes { get; set; } = [];
    public long LastTotpStep { get; set; } = -1;
    public int MfaFailedAttempts { get; set; }
    public DateTimeOffset? MfaLockedUntil { get; set; }
    public string? MfaChallengeHash { get; set; }
    public DateTimeOffset? MfaChallengeExpires { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

sealed class Project
{
    public Guid Id { get; set; }
    public Guid? OwnerId { get; set; }
    public string Name { get; set; } = "";
    public string NameKey { get; set; } = "";
    public string Color { get; set; } = "blue";
    public bool IsFavorite { get; set; }
}
sealed class ProjectSection
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public Guid ProjectId { get; set; }
    public string Name { get; set; } = "";
    public string NameKey { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
}
sealed class TaskItem
{
    public Guid Id { get; set; }
    public Guid? OwnerId { get; set; }
    public string Title { get; set; } = "";
    public string Notes { get; set; } = "";
    public Guid? ProjectId { get; set; }
    public Guid? SectionId { get; set; }
    public DateOnly? Due { get; set; }
    public string Priority { get; set; } = "none";
    public bool Completed { get; set; }
    public string Recurrence { get; set; } = "none";
    public List<Tag> Tags { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; }
}

sealed class Tag
{
    public bool IsFavorite { get; set; }
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string Name { get; set; } = "";
    public string NameKey { get; set; } = "";
}
