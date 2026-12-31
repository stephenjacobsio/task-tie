using Microsoft.EntityFrameworkCore;

namespace TaskTie.Api;

sealed class TaskTieDb(DbContextOptions<TaskTieDb> options) : DbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<ProjectSection> Sections => Set<ProjectSection>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<Tag> Tags => Set<Tag>();
    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Account>().Property(a => a.Email).HasMaxLength(254);
        model.Entity<Account>().Property(a => a.EmailKey).HasMaxLength(254);
        model.Entity<Account>().HasIndex(a => a.EmailKey).IsUnique();
        model.Entity<Project>().HasOne<Account>().WithMany().HasForeignKey(p => p.OwnerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<TaskItem>().HasOne<Account>().WithMany().HasForeignKey(t => t.OwnerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<Project>().Property(p => p.IsFavorite).HasDefaultValue(false);
        model.Entity<Tag>().Property(t => t.IsFavorite).HasDefaultValue(false);
        model.Entity<Project>().Property(p => p.Name).HasMaxLength(50);
        model.Entity<Project>().Property(p => p.NameKey).HasMaxLength(50);
        model.Entity<Project>().Property(p => p.Color).HasMaxLength(10);
        model.Entity<Project>().HasIndex(p => new { p.OwnerId, p.NameKey }).IsUnique();
        model.Entity<TaskItem>().Property(t => t.Title).HasMaxLength(180);
        model.Entity<TaskItem>().Property(t => t.Notes).HasMaxLength(1200);
        model.Entity<TaskItem>().Property(t => t.Priority).HasMaxLength(10);
        model.Entity<TaskItem>().Property(t => t.Recurrence).HasMaxLength(10).HasDefaultValue("none");
        model.Entity<Tag>().Property(t => t.Name).HasMaxLength(40);
        model.Entity<Tag>().Property(t => t.NameKey).HasMaxLength(40);
        model.Entity<Tag>().HasOne<Account>().WithMany().HasForeignKey(t => t.OwnerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<Tag>().HasIndex(t => new { t.OwnerId, t.NameKey }).IsUnique();
        model.Entity<TaskItem>().HasMany(t => t.Tags).WithMany().UsingEntity<Dictionary<string, object>>("TaskTags",
            right => right.HasOne<Tag>().WithMany().HasForeignKey("TagId").OnDelete(DeleteBehavior.Cascade),
            left => left.HasOne<TaskItem>().WithMany().HasForeignKey("TaskId").OnDelete(DeleteBehavior.Cascade),
            join => join.HasKey("TaskId", "TagId"));
        model.Entity<ProjectSection>().ToTable("Sections");
        model.Entity<ProjectSection>().Property(s => s.Name).HasMaxLength(50);
        model.Entity<ProjectSection>().Property(s => s.NameKey).HasMaxLength(50);
        model.Entity<ProjectSection>().HasOne<Account>().WithMany().HasForeignKey(s => s.OwnerId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<ProjectSection>().HasOne<Project>().WithMany().HasForeignKey(s => s.ProjectId).OnDelete(DeleteBehavior.Cascade);
        model.Entity<ProjectSection>().HasIndex(s => new { s.ProjectId, s.NameKey }).IsUnique();
        model.Entity<ProjectSection>().HasIndex(s => s.OwnerId);
        model.Entity<TaskItem>().HasOne<ProjectSection>().WithMany().HasForeignKey(t => t.SectionId).OnDelete(DeleteBehavior.SetNull);
        model.Entity<TaskItem>().HasOne<Project>().WithMany().HasForeignKey(t => t.ProjectId).OnDelete(DeleteBehavior.SetNull);
    }
}
