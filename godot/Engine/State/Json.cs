using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;

namespace Singularity.Engine.State;

/// <summary>
/// Marks a property that is optional in TypeScript (<c>name?: T</c>): it is left out of the JSON when null,
/// as JSON.stringify leaves out undefined. Properties without it are written even when null.
/// </summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class OptAttribute : Attribute { }

/// <summary>How states and saves are read and written: the same JSON as the web version's saves.</summary>
public static class StateJson
{
    /// <summary>For saves: fields this version doesn't know (from a newer web save) are skipped.</summary>
    public static readonly JsonSerializerOptions Options = Make(strict: false);

    /// <summary>For tests: a field this version doesn't know is an error, so a missing port shows up.</summary>
    public static readonly JsonSerializerOptions Strict = Make(strict: true);

    static JsonSerializerOptions Make(bool strict)
    {
        var o = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DictionaryKeyPolicy = null,
            NumberHandling = JsonNumberHandling.AllowNamedFloatingPointLiterals,
            UnmappedMemberHandling = strict ? JsonUnmappedMemberHandling.Disallow : JsonUnmappedMemberHandling.Skip,
            TypeInfoResolver = new DefaultJsonTypeInfoResolver { Modifiers = { SkipNullOptionals } },
        };
        o.MakeReadOnly(true);
        return o;
    }

    static void SkipNullOptionals(JsonTypeInfo info)
    {
        foreach (var p in info.Properties)
            if (p.AttributeProvider?.IsDefined(typeof(OptAttribute), false) == true)
                p.ShouldSerialize = static (_, value) => value is not null;
    }

    public static string Write<T>(T value) => JsonSerializer.Serialize(value, Options);

    public static T Read<T>(string json) => JsonSerializer.Deserialize<T>(json, Options)!;
}
