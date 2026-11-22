using System.Text.Json.Nodes;

namespace Singularity.Engine.Content;

/// <summary>
/// Typed access to the exported content, by the same names as in TypeScript: <c>C.List("STARTS")</c>,
/// <c>C.Map("BUILDINGS")["hq"]</c>, <c>C.Num("RACK_SLOTS")</c>. Lookups are cached.
/// </summary>
public static class C
{
    static readonly Dictionary<string, object> Cache = [];

    static T Cached<T>(string key, Func<T> make) where T : notnull
    {
        lock (Cache)
        {
            if (!Cache.TryGetValue(key, out var v)) Cache[key] = v = make();
            return (T)v;
        }
    }

    /// <summary>An exported array of objects.</summary>
    public static IReadOnlyList<Obj> List(string name) =>
        Cached("L:" + name, () => ContentDb.Raw(name).AsArray().Select(x => new Obj(x!.AsObject())).ToList());

    /// <summary>An exported Record&lt;string, object&gt;, in its key order.</summary>
    public static IReadOnlyDictionary<string, Obj> Map(string name) =>
        Cached("M:" + name, () => (IReadOnlyDictionary<string, Obj>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => new Obj(kv.Value!.AsObject())));

    /// <summary>An exported Record&lt;string, number&gt;.</summary>
    public static IReadOnlyDictionary<string, double> NumMap(string name) =>
        Cached("N:" + name, () => (IReadOnlyDictionary<string, double>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => kv.Value!.GetValue<double>()));

    /// <summary>An exported Record&lt;string, string&gt;.</summary>
    public static IReadOnlyDictionary<string, string> StrMap(string name) =>
        Cached("SM:" + name, () => (IReadOnlyDictionary<string, string>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => kv.Value!.GetValue<string>()));

    /// <summary>An exported array of strings.</summary>
    public static IReadOnlyList<string> Strs(string name) =>
        Cached("S:" + name, () => (IReadOnlyList<string>)ContentDb.Raw(name).AsArray().Select(x => x!.GetValue<string>()).ToList());

    /// <summary>An exported array of numbers.</summary>
    public static IReadOnlyList<double> Nums(string name) =>
        Cached("NS:" + name, () => (IReadOnlyList<double>)ContentDb.Raw(name).AsArray().Select(x => x!.GetValue<double>()).ToList());

    public static double Num(string name) => ContentDb.Raw(name).GetValue<double>();

    public static string Str(string name) => ContentDb.Raw(name).GetValue<string>();

    public static bool Flag(string name) => ContentDb.Raw(name).GetValue<bool>();

    public static Obj One(string name) => Cached("O:" + name, () => new Obj(ContentDb.Raw(name).AsObject()));

    public static JsonNode Raw(string name) => ContentDb.Raw(name);
}
