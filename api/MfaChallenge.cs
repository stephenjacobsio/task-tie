using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.DataProtection;

namespace TaskTie.Api;

/// <summary>Five-minute, browser-bound pending login, consumed under an account row lock.</summary>
internal sealed class MfaChallenge(IDataProtectionProvider protection, IConfiguration configuration)
{
    private const string CookieName = "TaskTie.MfaChallenge";
    private readonly IDataProtector protector = protection.CreateProtector("TaskTie.Mfa.Challenge.v1");

    private CookieOptions Options() => new()
    {
        HttpOnly = true,
        Secure = !configuration.GetValue<bool>("Authentication:AllowInsecureLocalCookies"),
        SameSite = SameSiteMode.Strict,
        Path = "/api/auth",
        IsEssential = true
    };

    internal void Prepare(HttpContext context, Account account)
    {
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var expires = DateTimeOffset.UtcNow.AddMinutes(5);
        account.MfaChallengeHash = Hash(nonce);
        account.MfaChallengeExpires = expires;
        var options = Options();
        options.Expires = expires;
        options.Secure |= context.Request.IsHttps;
        context.Response.Cookies.Append(CookieName, protector.Protect($"{account.Id:D}.{nonce}"), options);
    }

    internal (Guid AccountId, string Nonce)? Read(HttpContext context)
    {
        if (!context.Request.Cookies.TryGetValue(CookieName, out var cookie) || cookie.Length > 1024) return null;
        try
        {
            var parts = protector.Unprotect(cookie).Split('.');
            if (parts.Length == 2 && Guid.TryParse(parts[0], out var id) && parts[1].Length == 64 && parts[1].All(Uri.IsHexDigit))
                return (id, parts[1]);
        }
        catch (CryptographicException) { /* A restarted host or forged cookie requires password login again. */ }
        return null;
    }

    internal static bool Valid(Account account, string nonce) =>
        account.MfaChallengeExpires > DateTimeOffset.UtcNow && account.MfaChallengeHash is { Length: 64 } hash &&
        CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(hash), Encoding.ASCII.GetBytes(Hash(nonce)));

    internal static void Consume(Account account)
    {
        account.MfaChallengeHash = null;
        account.MfaChallengeExpires = null;
    }
    internal void ClearCookie(HttpContext context) => context.Response.Cookies.Delete(CookieName, Options());
    private static string Hash(string nonce) => Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(nonce)));
}
