using System.Text;
using System.Buffers.Binary;
using System.Security.Cryptography;

namespace TaskTie.Api;

internal static class Totp
{
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    public static string NewSecret() => Encode(RandomNumberGenerator.GetBytes(20));

    private static string Encode(byte[] bytes)
    {
        var result = new StringBuilder();
        int buffer = 0, bits = 0;
        foreach (var b in bytes)
        {
            buffer = (buffer << 8) | b;
            bits += 8;
            while (bits >= 5) { bits -= 5; result.Append(Alphabet[(buffer >> bits) & 31]); }
        }
        if (bits > 0) result.Append(Alphabet[(buffer << (5 - bits)) & 31]);
        return result.ToString();
    }

    private static byte[] Decode(string secret)
    {
        var bytes = new List<byte>();
        int buffer = 0, bits = 0;
        foreach (var c in secret)
        {
            var value = Alphabet.IndexOf(c);
            if (value < 0) throw new CryptographicException("Invalid authenticator key.");
            buffer = (buffer << 5) | value;
            bits += 5;
            if (bits >= 8) { bits -= 8; bytes.Add((byte)(buffer >> bits)); }
        }
        return bytes.ToArray();
    }

    public static string Code(string secret, long step)
    {
        Span<byte> counter = stackalloc byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counter, step);
        var digest = HMACSHA1.HashData(Decode(secret), counter);
        var offset = digest[^1] & 15;
        var value = BinaryPrimitives.ReadInt32BigEndian(digest.AsSpan(offset, 4)) & int.MaxValue;
        return (value % 1_000_000).ToString("D6", System.Globalization.CultureInfo.InvariantCulture);
    }

    public static long? Verify(string secret, string? code, long lastStep, DateTimeOffset now)
    {
        if (code is null || code.Length != 6 || code.Any(c => c < '0' || c > '9')) return null;
        var step = now.ToUnixTimeSeconds() / 30;
        // Accept one adjacent step for clock skew, and never accept an already-used step.
        foreach (var candidate in new[] { step, step - 1, step + 1 })
            if (candidate > lastStep && CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(Code(secret, candidate)), Encoding.ASCII.GetBytes(code))) return candidate;
        return null;
    }

    public static string[] NewRecoveryCodes() => Enumerable.Range(0, 10)
        .Select(_ => Convert.ToHexString(RandomNumberGenerator.GetBytes(16))).ToArray();

    public static string RecoveryHash(string code) => Convert.ToHexString(SHA256.HashData(
        Encoding.ASCII.GetBytes(code.Trim().Replace("-", "").ToUpperInvariant())));
}
