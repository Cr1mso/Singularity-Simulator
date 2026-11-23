using System.Globalization;

namespace Singularity.Engine.Core;

/// <summary>Game dates are ISO strings (YYYY-MM-DD), as in the TypeScript engine, so saves and comparisons match.</summary>
public static class Dates
{
    static DateOnly Parse(string iso) => DateOnly.ParseExact(iso, "yyyy-MM-dd", CultureInfo.InvariantCulture);

    static string Format(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static string AddDays(string iso, int days) => Format(Parse(iso).AddDays(days));

    /// <summary>Whole days from one date to another (negative if <paramref name="to"/> is earlier).</summary>
    public static int DaysBetween(string from, string to) => Parse(to).DayNumber - Parse(from).DayNumber;

    /// <summary>Years between two dates, as 365.25-day years.</summary>
    public static double YearsBetween(string from, string to) => DaysBetween(from, to) * 86_400_000.0 / (365.25 * 86_400_000);

    /// <summary>Days since 1970-01-01: <c>Math.floor(Date.parse(date) / 86_400_000)</c>.</summary>
    public static int EpochDay(string iso) => Parse(iso).DayNumber - DateOnly.FromDateTime(DateTime.UnixEpoch).DayNumber;

    /// <summary>Milliseconds since 1970 at midnight UTC, the value of <c>Date.parse(iso)</c>.</summary>
    public static double EpochMs(string iso) => EpochDay(iso) * 86_400_000.0;
}
