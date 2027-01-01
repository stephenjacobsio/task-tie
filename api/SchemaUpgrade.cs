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
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "SessionVersion" integer NOT NULL DEFAULT 0;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "MfaProtectedSecret" text NULL;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "RecoveryCodeHashes" text[] NOT NULL DEFAULT ARRAY[]::text[];
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "LastTotpStep" bigint NOT NULL DEFAULT -1;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "MfaFailedAttempts" integer NOT NULL DEFAULT 0;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "MfaLockedUntil" timestamp with time zone NULL;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "MfaChallengeHash" text NULL;
            ALTER TABLE "Accounts" ADD COLUMN IF NOT EXISTS "MfaChallengeExpires" timestamp with time zone NULL;
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Accounts_EmailKey" ON "Accounts" ("EmailKey");
            ALTER TABLE "Projects" ADD COLUMN IF NOT EXISTS "OwnerId" uuid NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT;
            ALTER TABLE "Tasks" ADD COLUMN IF NOT EXISTS "OwnerId" uuid NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT;
            DROP INDEX IF EXISTS "IX_Projects_NameKey";
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Projects_OwnerId_NameKey" ON "Projects" ("OwnerId", "NameKey");
            CREATE INDEX IF NOT EXISTS "IX_Tasks_OwnerId" ON "Tasks" ("OwnerId");
            ALTER TABLE "Tasks" ADD COLUMN IF NOT EXISTS "Recurrence" character varying(10) NOT NULL DEFAULT 'none';
            CREATE TABLE IF NOT EXISTS "Tags" (
                "Id" uuid PRIMARY KEY,
                "OwnerId" uuid NOT NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT,
                "Name" character varying(40) NOT NULL,
                "NameKey" character varying(40) NOT NULL
            );
            ALTER TABLE "Projects" ADD COLUMN IF NOT EXISTS "IsFavorite" boolean NOT NULL DEFAULT false;
            ALTER TABLE "Tags" ADD COLUMN IF NOT EXISTS "IsFavorite" boolean NOT NULL DEFAULT false;
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Tags_OwnerId_NameKey" ON "Tags" ("OwnerId", "NameKey");
            CREATE TABLE IF NOT EXISTS "TaskTags" (
                "TaskId" uuid NOT NULL REFERENCES "Tasks" ("Id") ON DELETE CASCADE,
                "TagId" uuid NOT NULL REFERENCES "Tags" ("Id") ON DELETE CASCADE,
                PRIMARY KEY ("TaskId", "TagId")
            );
            CREATE INDEX IF NOT EXISTS "IX_TaskTags_TagId" ON "TaskTags" ("TagId");
            CREATE TABLE IF NOT EXISTS "Sections" (
                "Id" uuid PRIMARY KEY,
                "OwnerId" uuid NOT NULL REFERENCES "Accounts" ("Id") ON DELETE RESTRICT,
                "ProjectId" uuid NOT NULL REFERENCES "Projects" ("Id") ON DELETE CASCADE,
                "Name" character varying(50) NOT NULL,
                "NameKey" character varying(50) NOT NULL,
                "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS "IX_Sections_ProjectId_NameKey" ON "Sections" ("ProjectId", "NameKey");
            CREATE INDEX IF NOT EXISTS "IX_Sections_OwnerId" ON "Sections" ("OwnerId");
            ALTER TABLE "Tasks" ADD COLUMN IF NOT EXISTS "SectionId" uuid NULL REFERENCES "Sections" ("Id") ON DELETE SET NULL;
            CREATE INDEX IF NOT EXISTS "IX_Tasks_SectionId" ON "Tasks" ("SectionId");
            """);
        await transaction.CommitAsync();
    }
}
