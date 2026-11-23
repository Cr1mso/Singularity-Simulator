using System.Text.Json.Nodes;

namespace Singularity.Engine.Content;

/// <summary>
/// One content object (a building, a skill, a start...) read straight from content.json. Content
/// objects have many optional fields that rules look up by name (<c>ALGORITHM_BY_ID[id]?.[key]</c>),
/// so they stay as JSON with typed getters rather than one C# class per shape.
/// </summary>
public sealed class Obj(JsonObject json)
{
    public JsonObject Json { get; } = json;

    // Parsed fields, by key: content never changes once loaded, and rules read the same fields in their
    // innermost loops, so each is parsed from JSON once. (Lists come back as copies, so callers may change them.)
    sealed class Memo<T>
    {
        readonly System.Collections.Concurrent.ConcurrentDictionary<string, T> map = new();
        public T Get(JsonObject json, string key, Func<JsonNode?, T> read) => map.TryGetValue(key, out var v) ? v : map[key] = read(json[key]);
    }

    readonly Memo<double?> nums = new();
    readonly Memo<string?> strs = new();
    readonly Memo<bool> bools = new();
    readonly Memo<Obj?> objs = new();
    readonly Memo<List<Obj>> objLists = new();
    readonly Memo<List<string>> strLists = new();
    readonly Memo<List<double>> numLists = new();

    public bool Has(string key) => Json[key] is not null;

    /// <summary>A number, or null when it isn't there.</summary>
    public double? N(string key) => nums.Get(Json, key, n => n is JsonValue v && v.TryGetValue(out double d) ? d : null);

    /// <summary>A number, or <paramref name="fallback"/> when it isn't there.</summary>
    public double D(string key, double fallback = 0) => N(key) ?? fallback;

    public int I(string key, int fallback = 0) => (int)D(key, fallback);

    public string S(string key) => Sn(key) ?? throw new KeyNotFoundException(key);

    public string? Sn(string key) => strs.Get(Json, key, n => n is JsonValue v && v.TryGetValue(out string? s) ? s : null);

    /// <summary>A flag; missing counts as false (undefined is falsy).</summary>
    public bool B(string key) => bools.Get(Json, key, n => n is JsonValue v && v.TryGetValue(out bool b) && b);

    public Obj? O(string key) => objs.Get(Json, key, n => n is JsonObject o ? new Obj(o) : null);

    public List<Obj> Objs(string key) => [.. objLists.Get(Json, key, n => n is JsonArray a ? a.Select(x => new Obj(x!.AsObject())).ToList() : [])];

    public List<string> Strs(string key) => [.. strLists.Get(Json, key, n => n is JsonArray a ? a.Select(x => x!.GetValue<string>()).ToList() : [])];

    public List<double> Nums(string key) => [.. numLists.Get(Json, key, n => n is JsonArray a ? a.Select(x => x!.GetValue<double>()).ToList() : [])];

    /// <summary>A Record&lt;string, number&gt; field.</summary>
    public Dictionary<string, double> NumMap(string key) =>
        Json[key] is JsonObject o ? o.ToDictionary(kv => kv.Key, kv => kv.Value!.GetValue<double>()) : [];

    public string Id => S("id");

    public override string ToString() => Json.ToJsonString();
}
