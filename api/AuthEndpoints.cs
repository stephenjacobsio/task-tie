using System.Net.Mail;
using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace TaskTie.Api;

internal static class AuthEndpoints
{
    private const string LoginError = "Email or password is incorrect.";
    private const string RegistrationError = "Unable to create an account with those details.";
    // A missing account still performs one password verification.
    private static readonly Account DummyAccount = CreateDummyAccount();

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");
        auth.MapGet("/session", (HttpContext context, IAntiforgery antiforgery, IConfiguration configuration) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            var token = antiforgery.GetAndStoreTokens(context).RequestToken;
            AccountDto? user = context.User.Identity?.IsAuthenticated == true
                ? new(context.User.AccountId(), context.User.FindFirstValue(ClaimTypes.Email)!) : null;
            return Results.Ok(new SessionDto(user, token!, configuration.GetValue<bool>("Registration:PublicDemo")));
        });
        auth.MapPost("/register", Register).RequireRateLimiting("authentication");
        auth.MapPost("/login", Login).RequireRateLimiting("authentication");
        MfaEndpoints.Map(auth);
        auth.MapPost("/logout", async (HttpContext context, MfaChallenge challenge) =>
        {
            challenge.ClearCookie(context);
            await context.SignOutAsync();
            return Results.NoContent();
        }).RequireAuthorization();
    }

    private static async Task<IResult> Register(AuthInput input, TaskTieDb db, IPasswordHasher<Account> hasher, HttpContext context, IConfiguration configuration, MfaChallenge challenge)
    {
        context.Response.Headers.CacheControl = "no-store";
        challenge.ClearCookie(context);
        if (!TryNormalizeEmail(input.Email, out var email, out var key) || !ValidPassword(input.Password))
            return Results.BadRequest(new { error = "Enter a valid email and a password between 12 and 128 characters." });
        // A public demo gets a finite signup budget. The database lock prevents
        // concurrent registrations from exceeding it without sharing private data.
        var publicDemo = configuration.GetValue<bool>("Registration:PublicDemo");
        var accountLimit = configuration.GetValue<int?>("Registration:MaxAccounts") ?? (publicDemo ? 100 : (int?)null);
        await using var transaction = accountLimit.HasValue ? await db.Database.BeginTransactionAsync() : null;
        if (accountLimit.HasValue)
        {
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(6729138261)");
            if (await db.Accounts.CountAsync() >= accountLimit.Value)
                return Results.Json(new { error = "Account signup is unavailable right now." }, statusCode: StatusCodes.Status429TooManyRequests);
        }
        if (await db.Accounts.AnyAsync(account => account.EmailKey == key))
            return Results.BadRequest(new { error = RegistrationError });
        var account = new Account { Id = Guid.NewGuid(), Email = email, EmailKey = key, CreatedAt = DateTimeOffset.UtcNow };
        account.PasswordHash = hasher.HashPassword(account, input.Password!);
        db.Accounts.Add(account);
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Results.BadRequest(new { error = RegistrationError });
        }
        if (transaction is not null) await transaction.CommitAsync();
        await SignIn(context, account);
        return Results.Ok(new AccountDto(account.Id, account.Email));
    }

    private static async Task<IResult> Login(AuthInput input, TaskTieDb db, IPasswordHasher<Account> hasher, HttpContext context, MfaChallenge challenge)
    {
        context.Response.Headers.CacheControl = "no-store";
        challenge.ClearCookie(context);
        if (!TryNormalizeEmail(input.Email, out _, out var key) || string.IsNullOrEmpty(input.Password) || input.Password.Length > 128)
            return Results.Json(new { error = LoginError }, statusCode: StatusCodes.Status401Unauthorized);
        await using var transaction = await db.Database.BeginTransactionAsync();
        var account = (await db.Accounts.FromSqlInterpolated($"SELECT * FROM \"Accounts\" WHERE \"EmailKey\" = {key} FOR UPDATE").ToListAsync()).SingleOrDefault();
        var candidate = account ?? DummyAccount;
        var verification = hasher.VerifyHashedPassword(candidate, candidate.PasswordHash, input.Password);
        if (account is null || verification == PasswordVerificationResult.Failed)
            return Results.Json(new { error = LoginError }, statusCode: StatusCodes.Status401Unauthorized);
        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            account.PasswordHash = hasher.HashPassword(account, input.Password);
        if (account.MfaProtectedSecret is not null)
        {
            // A valid password alone must not issue an authenticated session.
            if (account.MfaLockedUntil > DateTimeOffset.UtcNow)
                return MfaEndpoints.Locked();
            challenge.Prepare(context, account);
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
            if (context.User.Identity?.IsAuthenticated == true)
                await context.SignOutAsync();
            return Results.Ok(new { requiresTwoFactor = true });
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        await SignIn(context, account);
        return Results.Ok(new AccountDto(account.Id, account.Email));
    }

    internal static async Task SignIn(HttpContext context, Account account)
    {
        var claims = new[] { new Claim(ClaimTypes.NameIdentifier, account.Id.ToString()), new Claim(ClaimTypes.Email, account.Email),
            new Claim("tasktie_session_version", account.SessionVersion.ToString(System.Globalization.CultureInfo.InvariantCulture)),
            new Claim("tasktie_session_id", Guid.NewGuid().ToString()) };
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await context.SignInAsync(new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
    }

    private static bool TryNormalizeEmail(string? input, out string email, out string key)
    {
        email = input?.Trim() ?? "";
        key = email.ToUpperInvariant();
        return email.Length is > 0 and <= 254 && MailAddress.TryCreate(email, out var parsed) && parsed.Address == email && email.Contains('@');
    }

    private static bool ValidPassword(string? password) => password is { Length: >= 12 and <= 128 };

    private static Account CreateDummyAccount()
    {
        var account = new Account();
        account.PasswordHash = new PasswordHasher<Account>().HashPassword(account, Guid.NewGuid().ToString());
        return account;
    }
}
