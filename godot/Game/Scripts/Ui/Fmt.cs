using System.Text.RegularExpressions;
using Singularity.Engine.Core;

namespace Singularity.Game.Ui;

/// <summary>The web version's format.ts: money, dates and content text.</summary>
public static class Fmt
{
    public static string Money(double n)
    {
        string sign = n < 0 ? "-" : "";
        double a = Math.Abs(n);
        if (a >= 1e9) return $"{sign}${Js.ToFixed(a / 1e9, 1)}B";
        if (a >= 1e6) return $"{sign}${Js.ToFixed(a / 1e6, a >= 1e8 ? 0 : 1)}M";
        if (a >= 1e5) return $"{sign}${Js.Round(a / 1e3)}K";
        if (a >= 100 || a == Math.Floor(a)) return $"{sign}${Js.Locale(Js.Round(a))}";
        return $"{sign}${Js.ToFixed(a, 2)}";
    }

    static readonly string[] Months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    /// <summary>A game date in the player's date format (Settings).</summary>
    public static string LongDate(string iso)
    {
        var p = iso.Split('-');
        if (p.Length < 3) return iso;
        int y = int.Parse(p[0]), m = int.Parse(p[1]), d = int.Parse(p[2]);
        return Store.Settings.DateFormat switch
        {
            "iso" => iso,
            "mdy" => $"{Months[m - 1]} {d}, {y}",
            _ => $"{d} {Months[m - 1]} {y}",
        };
    }

    /// <summary>Replaces {founder}, {company} etc. in content text.</summary>
    public static string Fill(string text, Dictionary<string, string> vars) =>
        Regex.Replace(text, @"\{(\w+)\}", m => vars.TryGetValue(m.Groups[1].Value, out var v) ? v : m.Value);

    public static string Users(double n)
    {
        if (n >= 1e9) return $"{Js.ToFixed(n / 1e9, 1)}B";
        if (n >= 1e6) return $"{Js.ToFixed(n / 1e6, 1)}M";
        if (n >= 1e3) return $"{Js.ToFixed(n / 1e3, n >= 1e4 ? 0 : 1)}K";
        return Js.Str(Js.Round(n));
    }

    /// <summary>Terabytes: one decimal while small.</summary>
    public static string Tb(double n) => n < 10 ? Js.ToFixed(n, 1) : Js.Locale(Js.Round(n));

    /// <summary>Terabytes a day: two decimals while small.</summary>
    public static string TbDay(double n) => n < 10 ? Js.ToFixed(n, 2) : Js.Locale(Js.Round(n));

    public static string Num(double n) => Js.Locale(n);

    public static string Plural(double n, string one, string many) => $"{Js.Locale(n)} {(n == 1 ? one : many)}";

    public static string Cap(string s) => s.Length == 0 ? s : char.ToUpperInvariant(s[0]) + s[1..];
}
