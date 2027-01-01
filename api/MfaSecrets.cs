using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.DataProtection;

namespace TaskTie.Api;

/// <summary>
/// Protects authenticator seeds with an independent deployment secret on hosts
/// without a persistent key volume; otherwise uses ASP.NET's persistent key ring.
/// Neither the seed nor a recovery code is stored in plaintext.
/// </summary>
internal sealed class MfaSecrets(IDataProtectionProvider protection, IConfiguration configuration)
{
    private readonly byte[]? key = ParseKey(configuration["Authentication:MfaKey"]);
    private readonly bool persistentKeys = !string.IsNullOrWhiteSpace(configuration["Authentication:KeysPath"]);
    internal bool Available => key is not null || persistentKeys;

    private static byte[]? ParseKey(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        try
        {
            var decoded = Convert.FromBase64String(value);
            return decoded.Length == 32 ? decoded : null;
        }
        catch (FormatException) { return null; }
    }

    private static bool ValidSeed(string secret) => secret.Length == 32 &&
        secret.All(c => c is >= 'A' and <= 'Z' or >= '2' and <= '7');

    private IDataProtector Protector(Guid accountId) => protection.CreateProtector("TaskTie.Mfa.Secret.v1", accountId.ToString());

    internal string Protect(Guid accountId, string secret)
    {
        if (key is null)
        {
            if (!persistentKeys) throw new InvalidOperationException("Persistent encryption is not configured.");
            return "dp:" + Protector(accountId).Protect(secret);
        }
        var plaintext = Encoding.UTF8.GetBytes(secret);
        var payload = new byte[12 + 16 + plaintext.Length];
        RandomNumberGenerator.Fill(payload.AsSpan(0, 12));
        using var aes = new AesGcm(key, 16);
        aes.Encrypt(payload.AsSpan(0, 12), plaintext, payload.AsSpan(28), payload.AsSpan(12, 16), accountId.ToByteArray());
        CryptographicOperations.ZeroMemory(plaintext);
        return "aes:" + Convert.ToBase64String(payload);
    }

    internal string? TryRead(Guid accountId, string protectedSecret)
    {
        try
        {
            if (protectedSecret.StartsWith("dp:", StringComparison.Ordinal))
            {
                var seed = Protector(accountId).Unprotect(protectedSecret[3..]);
                return ValidSeed(seed) ? seed : null;
            }
            if (key is null || !protectedSecret.StartsWith("aes:", StringComparison.Ordinal)) return null;
            var payload = Convert.FromBase64String(protectedSecret[4..]);
            if (payload.Length != 60) return null; // 32 base32 characters + nonce + tag
            var plaintext = new byte[payload.Length - 28];
            using var aes = new AesGcm(key, 16);
            aes.Decrypt(payload.AsSpan(0, 12), payload.AsSpan(28), payload.AsSpan(12, 16), plaintext, accountId.ToByteArray());
            var secret = Encoding.UTF8.GetString(plaintext);
            CryptographicOperations.ZeroMemory(plaintext);
            return ValidSeed(secret) ? secret : null;
        }
        catch (Exception error) when (error is CryptographicException or FormatException or ArgumentException)
        {
            return null;
        }
    }
}
