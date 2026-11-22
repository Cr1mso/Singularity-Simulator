using System.Text.Json.Nodes;

namespace Singularity.Engine.Tests;

/// <summary>
/// Compares two JSON trees the way parity needs: object key order doesn't matter, a missing key equals
/// null (JSON.stringify drops undefined), and numbers match within a relative tolerance (0 for exact).
/// </summary>
public static class JsonDiff
{
    public static List<string> Compare(JsonNode? expected, JsonNode? actual, double tolerance = 0, int max = 20)
    {
        var diffs = new List<string>();
        Walk(expected, actual, "$", tolerance, diffs, max);
        return diffs;
    }

    static void Walk(JsonNode? e, JsonNode? a, string path, double tol, List<string> diffs, int max)
    {
        if (diffs.Count >= max) return;
        if (e is null || a is null)
        {
            if (!(e is null && a is null)) diffs.Add($"{path}: expected {Show(e)}, got {Show(a)}");
            return;
        }
        switch (e)
        {
            case JsonObject eo when a is JsonObject ao:
                foreach (var key in eo.Select(kv => kv.Key).Union(ao.Select(kv => kv.Key)))
                    Walk(eo[key], ao[key], $"{path}.{key}", tol, diffs, max);
                return;
            case JsonArray ea when a is JsonArray aa:
                if (ea.Count != aa.Count) diffs.Add($"{path}: expected {ea.Count} items, got {aa.Count}");
                for (int i = 0; i < Math.Min(ea.Count, aa.Count); i++) Walk(ea[i], aa[i], $"{path}[{i}]", tol, diffs, max);
                return;
            case JsonValue ev when a is JsonValue av:
                if (ev.TryGetValue(out double ed) && av.TryGetValue(out double ad))
                {
                    double scale = Math.Max(1, Math.Max(Math.Abs(ed), Math.Abs(ad)));
                    if (ed != ad && Math.Abs(ed - ad) > tol * scale) diffs.Add($"{path}: expected {ed:R}, got {ad:R}");
                    return;
                }
                if (ev.ToJsonString() != av.ToJsonString()) diffs.Add($"{path}: expected {Show(e)}, got {Show(a)}");
                return;
            default:
                diffs.Add($"{path}: expected {Show(e)}, got {Show(a)}");
                return;
        }
    }

    static string Show(JsonNode? n)
    {
        string s = n?.ToJsonString() ?? "null";
        return s.Length > 120 ? s[..120] + "…" : s;
    }
}
