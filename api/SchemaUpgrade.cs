using Microsoft.EntityFrameworkCore;

namespace TaskTie.Api;

internal static class SchemaUpgrade
{
    // The original local-only MVP used EnsureCreated without EF migrations.
    // Upgrade that schema in place. Legacy rows intentionally receive no owner.
    // The transaction is idempotent; no task/project data is deleted or claimed.
    public static async Task InitializeAsync(TaskTieDb db)
    {
        await db.Database.EnsureCreatedAsync();
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS "Accounts" (
                "Id" uuid PRIMARY KEY,
                "Email" character varying(254) NOT NULL,
                "EmailKey" character varying(254) NOT NULL,
                "PasswordHash" text NOT NULL,
                "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Accounts_EmailKey" ON "Accounts" ("EmailKey");
            ALTER TABLE "Projects" ADD COLUMN IF NOT EXISTS "OwnerId" uuid NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT;
            ALTER TABLE "Tasks" ADD COLUMN IF NOT EXISTS "OwnerId" uuid NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT;
            DROP INDEX IF EXISTS "IX_Projects_NameKey";
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Projects_OwnerId_NameKey" ON "Projects" ("OwnerId", "NameKey");
            CREATE INDEX IF NOT EXISTS "IX_Tasks_OwnerId" ON "Tasks" ("OwnerId");
            """);
        await transaction.CommitAsync();
    }
}
