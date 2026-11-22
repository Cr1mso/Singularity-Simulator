using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Singularity.Engine.Content;

/// <summary>
/// The game's content (starts, buildings, skills, rivals, twids...), exported from src/content as JSON
/// by <c>npm run godot:content</c>, so content edits on the web version reach this one unchanged.
/// Typed views over it live next to this file; the few content functions are ported by hand.
/// </summary>
public static class ContentDb
{
    static readonly Lazy<JsonObject> Root = new(Load);

    public static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = false,
    };

    static JsonObject Load()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("content.json")
            ?? throw new InvalidOperationException("content.json is missing; run `npm run godot:content`.");
        var doc = JsonNode.Parse(stream)!.AsObject();
        return doc["content"]!.AsObject();
    }

    /// <summary>One exported constant, by its TypeScript name (for example <c>STARTS</c>).</summary>
    public static JsonNode Raw(string name) =>
        Root.Value[name] ?? throw new KeyNotFoundException($"No content export named {name}.");

    /// <summary>One exported constant, read into a C# type.</summary>
    public static T Get<T>(string name) => Raw(name).Deserialize<T>(Json)!;

    public static IEnumerable<string> Names => Root.Value.Select(kv => kv.Key);
}
