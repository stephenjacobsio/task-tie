using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace TaskTie.Api;

internal static class MfaEndpoints
{
    internal static void Map(RouteGroupBuilder auth)
    {
        auth.MapPost("/mfa/verify", VerifyLogin).RequireRateLimiting("mfa");
        auth.MapPost("/mfa/cancel", CancelLogin).RequireRateLimiting("mfa");

        var mfa = auth.MapGroup("/mfa").RequireAuthorization();
        mfa.MapGet("/status", async (HttpContext context, TaskTieDb db, MfaSecrets secrets) =>
        {
            NoStore(context);
            var account = await db.Accounts.AsNoTracking().SingleAsync(a => a.Id == context.User.AccountId());
            return Results.Ok(new { enabled = account.MfaProtectedSecret is not null,
                available = secrets.Available, recoveryCodesRemaining = account.RecoveryCodeHashes.Length });
        });
        mfa.MapPost("/setup", Setup).RequireRateLimiting("mfa");
        mfa.MapPost("/enable", Enable).RequireRateLimiting("mfa");
        mfa.MapPost("/disable", Disable).RequireRateLimiting("mfa");
    }

    private static ITimeLimitedDataProtector EnrollmentProtector(IDataProtectionProvider provider, Account account, HttpContext context) =>
        provider.CreateProtector("TaskTie.Mfa.Enrollment.v1", account.Id.ToString(), account.SessionVersion.ToString(),
            context.User.FindFirstValue("tasktie_session_id")!).ToTimeLimitedDataProtector();

    private static bool CurrentSession(HttpContext context, Account account) =>
        int.TryParse(context.User.FindFirstValue("tasktie_session_version"), out var version) && version == account.SessionVersion &&
        Guid.TryParse(context.User.FindFirstValue("tasktie_session_id"), out _);

    private static bool PasswordValid(Account account, string? password, IPasswordHasher<Account> hasher) =>
        password is { Length: > 0 and <= 128 } && hasher.VerifyHashedPassword(account, account.PasswordHash, password) != PasswordVerificationResult.Failed;

    private static void NoStore(HttpContext context) => context.Response.Headers.CacheControl = "no-store";
    private static IResult IncorrectPassword() => Results.Json(new { error = "Incorrect password." }, statusCode: 401);
    private static IResult InvalidFactor() => Results.Json(new { error = "Invalid or already-used code. Enter a new authenticator code or a recovery code." }, statusCode: 401);
    internal static IResult Locked() => Results.Json(new { error = "Too many code attempts. Try again in five minutes." }, statusCode: 429);
    private static IResult ChallengeExpired() => Results.Json(new { error = "Sign-in expired. Enter your email and password again.", code = "mfa_expired" }, statusCode: 401);
    private static IResult Unavailable() => Results.Json(new { error = "Persistent authenticator encryption isn't configured. Contact the administrator." }, statusCode: 503);

    private static async Task<Account?> LockAccount(TaskTieDb db, Guid id) =>
        (await db.Accounts.FromSqlInterpolated($"SELECT * FROM \"Accounts\" WHERE \"Id\" = {id} FOR UPDATE").ToListAsync()).SingleOrDefault();

    private static async Task<IResult> Setup(PasswordInput input, HttpContext context, TaskTieDb db, IPasswordHasher<Account> hasher,
        IDataProtectionProvider protection, MfaSecrets secrets)
    {
        NoStore(context);
        if (!secrets.Available) return Unavailable();
        var account = await db.Accounts.SingleAsync(a => a.Id == context.User.AccountId());
        if (!CurrentSession(context, account)) return Results.Unauthorized();
        if (!PasswordValid(account, input.Password, hasher)) return IncorrectPassword();
        if (account.MfaProtectedSecret is not null) return Results.Conflict(new { error = "Two-factor authentication is already enabled." });
        if (IsLocked(account)) return Locked();
        var secret = Totp.NewSecret();
        return Results.Ok(new { secret,
            enrollment = EnrollmentProtector(protection, account, context).Protect(secret, TimeSpan.FromMinutes(10)),
            uri = $"otpauth://totp/TaskTie:{Uri.EscapeDataString(account.Email)}?secret={secret}&issuer=TaskTie&algorithm=SHA1&digits=6&period=30" });
    }

    private static async Task<IResult> Enable(EnableInput input, HttpContext context, TaskTieDb db, IPasswordHasher<Account> hasher,
        IDataProtectionProvider protection, MfaSecrets secrets, MfaChallenge challenge)
    {
        NoStore(context);
        if (!secrets.Available) return Unavailable();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var account = await LockAccount(db, context.User.AccountId());
        if (account is null || !CurrentSession(context, account)) return Results.Unauthorized();
        if (!PasswordValid(account, input.Password, hasher)) return IncorrectPassword();
        if (account.MfaProtectedSecret is not null) return Results.Conflict(new { error = "Two-factor authentication is already enabled." });
        if (IsLocked(account)) return Locked();
        if (input.Enrollment is not { Length: > 0 and <= 2048 }) return Results.BadRequest(new { error = "Start a new setup." });
        string secret;
        try { secret = EnrollmentProtector(protection, account, context).Unprotect(input.Enrollment); }
        catch (CryptographicException) { return Results.BadRequest(new { error = "Setup expired or invalid. Start a new setup." }); }
        var step = Totp.Verify(secret, input.Code?.Trim(), -1, DateTimeOffset.UtcNow);
        if (step is null)
        {
            RecordFailure(account);
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
            return InvalidFactor();
        }
        var codes = Totp.NewRecoveryCodes();
        account.MfaProtectedSecret = secrets.Protect(account.Id, secret);
        account.RecoveryCodeHashes = codes.Select(Totp.RecoveryHash).ToArray();
        account.LastTotpStep = step.Value;
        RotateSecurity(account);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        challenge.ClearCookie(context);
        await AuthEndpoints.SignIn(context, account);
        return Results.Ok(new { enabled = true, recoveryCodes = codes });
    }

    private static async Task<IResult> Disable(DisableInput input, HttpContext context, TaskTieDb db, IPasswordHasher<Account> hasher,
        MfaSecrets secrets, MfaChallenge challenge)
    {
        NoStore(context);
        await using var transaction = await db.Database.BeginTransactionAsync();
        var account = await LockAccount(db, context.User.AccountId());
        if (account is null || !CurrentSession(context, account)) return Results.Unauthorized();
        if (!PasswordValid(account, input.Password, hasher)) return IncorrectPassword();
        if (account.MfaProtectedSecret is null) return Results.Conflict(new { error = "Two-factor authentication is not enabled." });
        var error = VerifyFactor(account, input.Code, secrets);
        if (error is not null)
        {
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
            return error;
        }
        account.MfaProtectedSecret = null;
        account.RecoveryCodeHashes = [];
        account.LastTotpStep = -1;
        RotateSecurity(account);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        challenge.ClearCookie(context);
        await AuthEndpoints.SignIn(context, account);
        return Results.Ok(new { enabled = false });
    }

    private static async Task<IResult> VerifyLogin(CodeInput input, HttpContext context, TaskTieDb db, MfaChallenge challenge, MfaSecrets secrets)
    {
        NoStore(context);
        var pending = challenge.Read(context);
        if (pending is null) return ChallengeExpired();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var account = await LockAccount(db, pending.Value.AccountId);
        if (account?.MfaProtectedSecret is null || !MfaChallenge.Valid(account, pending.Value.Nonce))
        {
            challenge.ClearCookie(context);
            return ChallengeExpired();
        }
        var error = VerifyFactor(account, input.Code, secrets);
        if (error is not null)
        {
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
            return error;
        }
        MfaChallenge.Consume(account);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        challenge.ClearCookie(context);
        await AuthEndpoints.SignIn(context, account);
        return Results.Ok(new AccountDto(account.Id, account.Email));
    }

    private static async Task<IResult> CancelLogin(HttpContext context, TaskTieDb db, MfaChallenge challenge)
    {
        NoStore(context);
        var pending = challenge.Read(context);
        if (pending is not null)
        {
            await using var transaction = await db.Database.BeginTransactionAsync();
            var account = await LockAccount(db, pending.Value.AccountId);
            if (account is not null && MfaChallenge.Valid(account, pending.Value.Nonce))
            {
                MfaChallenge.Consume(account);
                await db.SaveChangesAsync();
                await transaction.CommitAsync();
            }
        }
        challenge.ClearCookie(context);
        return Results.NoContent();
    }

    // Caller holds the account row lock to prevent replay across concurrent requests.
    private static IResult? VerifyFactor(Account account, string? code, MfaSecrets secrets)
    {
        if (IsLocked(account)) return Locked();
        if (code is { Length: > 0 and <= 64 })
        {
            var normalized = code.Trim().Replace("-", "");
            if (normalized.Length == 32 && normalized.All(Uri.IsHexDigit))
            {
                var hash = Convert.FromHexString(Totp.RecoveryHash(normalized));
                var index = Array.FindIndex(account.RecoveryCodeHashes, stored =>
                    CryptographicOperations.FixedTimeEquals(Convert.FromHexString(stored), hash));
                if (index >= 0)
                {
                    account.RecoveryCodeHashes = account.RecoveryCodeHashes.Where((_, i) => i != index).ToArray();
                    ClearFailures(account);
                    return null;
                }
            }
            else if (normalized.Length == 6)
            {
                // Recovery codes remain usable if the operator loses the seed-encryption key.
                var secret = secrets.TryRead(account.Id, account.MfaProtectedSecret!);
                if (secret is null)
                    return Results.Json(new { error = "Authenticator encryption key unavailable. Use a recovery code or contact the administrator." }, statusCode: 503);
                var step = Totp.Verify(secret, code.Trim(), account.LastTotpStep, DateTimeOffset.UtcNow);
                if (step is not null)
                {
                    account.LastTotpStep = step.Value;
                    ClearFailures(account);
                    return null;
                }
            }
        }
        RecordFailure(account);
        return InvalidFactor();
    }

    private static bool IsLocked(Account account) => account.MfaLockedUntil > DateTimeOffset.UtcNow;
    private static void RecordFailure(Account account)
    {
        if (account.MfaLockedUntil is not null && !IsLocked(account)) ClearFailures(account);
        account.MfaFailedAttempts++;
        if (account.MfaFailedAttempts >= 5) account.MfaLockedUntil = DateTimeOffset.UtcNow.AddMinutes(5);
    }
    private static void ClearFailures(Account account) { account.MfaFailedAttempts = 0; account.MfaLockedUntil = null; }
    private static void RotateSecurity(Account account)
    {
        account.SessionVersion++;
        MfaChallenge.Consume(account);
        ClearFailures(account);
    }

    private sealed record PasswordInput(string? Password);
    private sealed record EnableInput(string? Password, string? Enrollment, string? Code);
    private sealed record DisableInput(string? Password, string? Code);
    private sealed record CodeInput(string? Code);
}
