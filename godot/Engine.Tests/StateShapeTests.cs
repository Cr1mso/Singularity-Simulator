using System.Text.Json;
using System.Text.Json.Nodes;
using Singularity.Engine.State;
using Xunit;

namespace Singularity.Engine.Tests;

/// <summary>
/// Every state in the reference games reads into the C# GameState and writes back as the same JSON:
/// no field missing, renamed or of the wrong type. So saves move between the web and desktop versions.
/// </summary>
public class StateShapeTests
{
    public static IEnumerable<object[]> TraceNames() => Traces.Names();

    [Theory]
    [MemberData(nameof(TraceNames))]
    public void StatesRoundTrip(string trace)
    {
        var t = Traces.Load(trace);
        bool vanilla = t["kind"]!.GetValue<string>() == "vanilla";
        foreach (var frame in t["frames"]!.AsArray())
        {
            var original = frame!["state"]!;
            string json = original.ToJsonString();
            string back = vanilla
                ? StateJson.Write(JsonSerializer.Deserialize<World>(json, StateJson.Strict))
                : StateJson.Write(JsonSerializer.Deserialize<GameState>(json, StateJson.Strict));
            var diffs = JsonDiff.Compare(original, JsonNode.Parse(back));
            Assert.True(diffs.Count == 0, $"{trace} day {frame["day"]}:\n" + string.Join("\n", diffs));
        }
    }
}

public class StateJsonTests
{
    [Fact]
    public void StrictRejectsUnknownFields() =>
        Assert.ThrowsAny<JsonException>(() => JsonSerializer.Deserialize<Building>("{\"id\":1,\"bogus\":2}", StateJson.Strict));

    [Fact]
    public void LenientSkipsUnknownFields() =>
        Assert.Equal(1, JsonSerializer.Deserialize<Building>("{\"id\":1,\"bogus\":2}", StateJson.Options)!.Id);

    [Fact]
    public void OptionalNullsAreLeftOut()
    {
        string json = StateJson.Write(new Building { Id = 1 });
        Assert.DoesNotContain("paid", json);
        Assert.Contains("\"campusCardUntil\":null", StateJson.Write(new GameState()));
    }
}
