using Microsoft.EntityFrameworkCore;

namespace TaskTie.Api;

sealed class TaskTieDb(DbContextOptions<TaskTieDb> options) : DbContext(options)
{
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Project>().Property(p => p.Name).HasMaxLength(50);
        model.Entity<Project>().Property(p => p.NameKey).HasMaxLength(50);
        model.Entity<Project>().Property(p => p.Color).HasMaxLength(10);
        model.Entity<Project>().HasIndex(p => p.NameKey).IsUnique();
        model.Entity<TaskItem>().Property(t => t.Title).HasMaxLength(180);
        model.Entity<TaskItem>().Property(t => t.Notes).HasMaxLength(1200);
        model.Entity<TaskItem>().Property(t => t.Priority).HasMaxLength(10);
        model.Entity<TaskItem>().HasOne<Project>().WithMany().HasForeignKey(t => t.ProjectId).OnDelete(DeleteBehavior.SetNull);
    }
}
