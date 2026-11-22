namespace Singularity.Engine.Core;

/// <summary>Small TypeScript idioms the port leans on, so ported code reads close to the original.</summary>
public static class Ts
{
    // Strings compare by UTF-16 code units in JavaScript (dates "2027-01-01" < "2027-02-01").
    public static bool Lt(this string a, string b) => string.CompareOrdinal(a, b) < 0;
    public static bool Le(this string a, string b) => string.CompareOrdinal(a, b) <= 0;
    public static bool Gt(this string a, string b) => string.CompareOrdinal(a, b) > 0;
    public static bool Ge(this string a, string b) => string.CompareOrdinal(a, b) >= 0;

    /// <summary><c>{ ...d, [key]: value }</c></summary>
    public static Dictionary<TK, TV> With<TK, TV>(this Dictionary<TK, TV> d, TK key, TV value) where TK : notnull
    {
        var copy = new Dictionary<TK, TV>(d) { [key] = value };
        return copy;
    }

    /// <summary>A copy without one key: <c>const { [key]: _, ...rest } = d</c>.</summary>
    public static Dictionary<TK, TV> Without<TK, TV>(this Dictionary<TK, TV> d, TK key) where TK : notnull
    {
        var copy = new Dictionary<TK, TV>(d);
        copy.Remove(key);
        return copy;
    }

    /// <summary><c>d[key] ?? fallback</c></summary>
    public static TV Get<TK, TV>(this IReadOnlyDictionary<TK, TV> d, TK key, TV fallback) where TK : notnull =>
        d.TryGetValue(key, out var v) ? v : fallback;

    public static double Get(this Dictionary<string, double> d, string key) => d.TryGetValue(key, out var v) ? v : 0;

    public static TV? Opt<TK, TV>(this Dictionary<TK, TV> d, TK key) where TK : notnull where TV : class =>
        d.TryGetValue(key, out var v) ? v : null;

    /// <summary><c>Math.max(...xs)</c>: -Infinity when empty.</summary>
    public static double Max(IEnumerable<double> xs) => xs.Aggregate(double.NegativeInfinity, Math.Max);

    /// <summary><c>Math.min(...xs)</c>: +Infinity when empty.</summary>
    public static double Min(IEnumerable<double> xs) => xs.Aggregate(double.PositiveInfinity, Math.Min);

    public static double Clamp(double x, double lo, double hi) => Math.Max(lo, Math.Min(hi, x));

    /// <summary><c>list.slice(0, n)</c></summary>
    public static List<T> Take<T>(this List<T> list, int n) => list.GetRange(0, Math.Min(Math.Max(0, n), list.Count));

    /// <summary><c>[item, ...list].slice(0, max)</c></summary>
    public static List<T> Prepend<T>(this List<T> list, T item, int max)
    {
        var r = new List<T>(Math.Min(max, list.Count + 1)) { item };
        r.AddRange(list.Take(Math.Max(0, max - 1)));
        return r;
    }

    /// <summary><c>[...list, item]</c></summary>
    public static List<T> Plus<T>(this List<T> list, T item) => [.. list, item];

    /// <summary><c>list.indexOf(item)</c> by reference.</summary>
    public static int IndexOfRef<T>(this List<T> list, T item) where T : class
    {
        for (int i = 0; i < list.Count; i++) if (ReferenceEquals(list[i], item)) return i;
        return -1;
    }

    /// <summary>A stable sort, like Array.prototype.sort: returns a new list.</summary>
    public static List<T> Sorted<T>(this IEnumerable<T> xs, Comparison<T> cmp)
    {
        var arr = xs.Select((x, i) => (x, i)).ToList();
        arr.Sort((a, b) => { int c = cmp(a.x, b.x); return c != 0 ? c : a.i.CompareTo(b.i); });
        return arr.Select(p => p.x).ToList();
    }

    /// <summary>A comparator from a numeric difference (TypeScript's <c>(a, b) =&gt; a.x - b.x</c>).</summary>
    public static Comparison<T> By<T>(Func<T, T, double> diff) => (a, b) =>
    {
        double d = diff(a, b);
        return d < 0 ? -1 : d > 0 ? 1 : 0; // NaN counts as equal, as in V8
    };

    /// <summary><c>s.replace("x", y)</c> with a string pattern: only the first match.</summary>
    public static string ReplaceFirst(this string s, string find, string with)
    {
        int i = s.IndexOf(find, StringComparison.Ordinal);
        return i < 0 ? s : s[..i] + with + s[(i + find.Length)..];
    }

    /// <summary>The first word: <c>s.split(/\s+/)[0]</c>.</summary>
    public static string FirstWord(string s) => System.Text.RegularExpressions.Regex.Split(s, @"\s+")[0];
}
