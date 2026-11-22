using System.Text.Json.Nodes;

namespace Singularity.Engine.Content;

/// <summary>
/// Typed access to the exported content, by the same names as in TypeScript: <c>C.List("STARTS")</c>,
/// <c>C.Map("BUILDINGS")["hq"]</c>, <c>C.Num("RACK_SLOTS")</c>. Lookups are cached.
/// </summary>
public static class C
{
    // One lock-free cache per kind of lookup: rules call these in their innermost loops.
    sealed class Cache<T> where T : notnull
    {
        readonly System.Collections.Concurrent.ConcurrentDictionary<string, T> map = new();
        public T Get(string name, Func<string, T> make) => map.TryGetValue(name, out var v) ? v : map.GetOrAdd(name, make);
    }

    static readonly Cache<IReadOnlyList<Obj>> Lists = new();
    static readonly Cache<IReadOnlyDictionary<string, Obj>> Maps = new();
    static readonly Cache<IReadOnlyDictionary<string, double>> NumMaps = new();
    static readonly Cache<IReadOnlyDictionary<string, string>> StrMaps = new();
    static readonly Cache<IReadOnlyList<string>> StrLists = new();
    static readonly Cache<IReadOnlyList<double>> NumLists = new();
    static readonly Cache<Obj> Ones = new();
    static readonly Cache<object> Scalars = new();

    /// <summary>An exported array of objects.</summary>
    public static IReadOnlyList<Obj> List(string name) =>
        Lists.Get(name, name => ContentDb.Raw(name).AsArray().Select(x => new Obj(x!.AsObject())).ToList());

    /// <summary>An exported Record&lt;string, object&gt;, in its key order.</summary>
    public static IReadOnlyDictionary<string, Obj> Map(string name) =>
        Maps.Get(name, name => (IReadOnlyDictionary<string, Obj>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => new Obj(kv.Value!.AsObject())));

    /// <summary>An exported Record&lt;string, number&gt;.</summary>
    public static IReadOnlyDictionary<string, double> NumMap(string name) =>
        NumMaps.Get(name, name => (IReadOnlyDictionary<string, double>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => kv.Value!.GetValue<double>()));

    /// <summary>An exported Record&lt;string, string&gt;.</summary>
    public static IReadOnlyDictionary<string, string> StrMap(string name) =>
        StrMaps.Get(name, name => (IReadOnlyDictionary<string, string>)ContentDb.Raw(name).AsObject().ToDictionary(kv => kv.Key, kv => kv.Value!.GetValue<string>()));

    /// <summary>An exported array of strings.</summary>
    public static IReadOnlyList<string> Strs(string name) =>
        StrLists.Get(name, name => (IReadOnlyList<string>)ContentDb.Raw(name).AsArray().Select(x => x!.GetValue<string>()).ToList());

    /// <summary>An exported array of numbers.</summary>
    public static IReadOnlyList<double> Nums(string name) =>
        NumLists.Get(name, name => (IReadOnlyList<double>)ContentDb.Raw(name).AsArray().Select(x => x!.GetValue<double>()).ToList());

    public static double Num(string name) => (double)Scalars.Get("n:" + name, n => ContentDb.Raw(name).GetValue<double>());

    public static string Str(string name) => ContentDb.Raw(name).GetValue<string>();

    public static bool Flag(string name) => (bool)Scalars.Get("f:" + name, n => ContentDb.Raw(name).GetValue<bool>());

    public static Obj One(string name) => Ones.Get(name, name => new Obj(ContentDb.Raw(name).AsObject()));

    public static JsonNode Raw(string name) => ContentDb.Raw(name);
}
