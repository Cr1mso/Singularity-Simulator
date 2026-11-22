using System.Globalization;
using System.Numerics;

namespace Singularity.Engine.Core;

/// <summary>
/// JavaScript behaviour the rules rely on that C# does differently: rounding halves up, number
/// formatting, and the sign of zero. Port TypeScript through these, not through Math.Round or ToString.
/// </summary>
public static class Js
{
    static readonly CultureInfo Us = CultureInfo.GetCultureInfo("en-US");

    /// <summary><c>Math.round</c>: halves go up (towards +∞), so -2.5 is -2, unlike Math.Round.</summary>
    public static double Round(double x)
    {
        double r = Math.Floor(x); // x - floor(x) is exact, where x + 0.5 can round (0.49999999999999994)
        return x - r >= 0.5 ? r + 1 : r;
    }

    /// <summary><c>String(x)</c>: shortest round-trip digits, as JavaScript prints numbers in templates.</summary>
    public static string Str(double x) =>
        double.IsNaN(x) ? "NaN" : double.IsPositiveInfinity(x) ? "Infinity" : double.IsNegativeInfinity(x) ? "-Infinity"
        : x.ToString("R", CultureInfo.InvariantCulture).Replace("E+", "e+").Replace("E-", "e-");

    /// <summary><c>Math.sign</c>.</summary>
    public static double Sign(double x) => double.IsNaN(x) ? double.NaN : x > 0 ? 1 : x < 0 ? -1 : x;

    /// <summary><c>x.toFixed(digits)</c>.</summary>
    /// Rounds the exact binary value, ties going up in size (0.5 → "1", 1.005 → "1.00").
    public static string ToFixed(double x, int digits)
    {
        if (double.IsNaN(x) || Math.Abs(x) >= 1e21) return x.ToString(CultureInfo.InvariantCulture);
        bool neg = x < 0;
        // x = mantissa * 2^exp exactly
        long bits = BitConverter.DoubleToInt64Bits(Math.Abs(x));
        int rawExp = (int)((bits >> 52) & 0x7FF);
        long mantissa = bits & 0xFFFFFFFFFFFFFL;
        if (rawExp == 0) rawExp++; else mantissa |= 1L << 52;
        int exp = rawExp - 1075;
        // n = round(x * 10^digits), halves up: work in integers scaled by 2^-exp when exp < 0
        var num = new BigInteger(mantissa) * BigInteger.Pow(10, digits);
        BigInteger n;
        if (exp >= 0) n = num << exp;
        else
        {
            var den = BigInteger.One << -exp;
            n = BigInteger.DivRem(num, den, out var rem);
            if (rem * 2 >= den) n += 1;
        }
        string s = n.ToString(CultureInfo.InvariantCulture);
        if (digits > 0)
        {
            s = s.PadLeft(digits + 1, '0');
            s = s[..^digits] + "." + s[^digits..];
        }
        return neg ? "-" + s : s; // JS keeps the sign: (-0.3).toFixed(0) is "-0"
    }

    /// <summary><c>x.toLocaleString("en-US")</c>: thousands separators, up to three decimals.</summary>
    public static string Locale(double x) => x.ToString("#,##0.###", Us);

    /// <summary><c>x.toLocaleString("en-US", { maximumFractionDigits: digits })</c></summary>
    public static string Locale(double x, int digits) => x.ToString("#,##0." + new string('#', digits), Us);
}
