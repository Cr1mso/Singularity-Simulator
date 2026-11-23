using System.IO.Compression;
using System.Text.Json.Nodes;

namespace Singularity.Engine.Tests;

/// <summary>The reference games recorded from the TypeScript engine (parity/traces, `npm run godot:traces`).</summary>
public static class Traces
{
    public static string Dir => Path.Combine(AppContext.BaseDirectory, "parity", "traces");

    public static IEnumerable<object[]> Names() =>
        Directory.GetFiles(Dir, "*.json.gz").Select(f => new object[] { Path.GetFileName(f)[..^".json.gz".Length] }).OrderBy(n => (string)n[0]);

    public static JsonObject Load(string name)
    {
        using var gz = new GZipStream(File.OpenRead(Path.Combine(Dir, name + ".json.gz")), CompressionMode.Decompress);
        return JsonNode.Parse(gz)!.AsObject();
    }
}
