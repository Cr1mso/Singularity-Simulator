using System.Text.Json.Nodes;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Xunit;

namespace Singularity.Engine.Tests;

/// <summary>The C# engine plays the reference games and must end up with the same state as the TypeScript engine.</summary>
public class ParityTests
{
    public static IEnumerable<object[]> StoryNames() => Traces.Names().Where(n => ((string)n[0]).StartsWith("story-"));

    static int StartIndex(string trace)
    {
        string id = trace["story-".Length..];
        var starts = C.List("STARTS");
        return starts.Select((s, k) => (s, k)).First(x => x.s.Id == id).k;
    }

    [Theory]
    [MemberData(nameof(StoryNames))]
    public void NewGameMatchesDayZero(string trace)
    {
        var t = Traces.Load(trace);
        int i = StartIndex(trace);
        var g = G.CreateGame(C.List("STARTS")[i], "Ada Founder", "Testlab", "medium", 1000 + i);
        var diffs = JsonDiff.Compare(t["frames"]![0]!["state"], JsonNode.Parse(StateJson.Write(g)));
        Assert.True(diffs.Count == 0, $"{trace} day 0:\n" + string.Join("\n", diffs));
    }

    [Fact]
    public void JumpToAgiMatchesDayZero()
    {
        var g = Debug.JumpToAgi(G.CreateGame(C.List("STARTS")[0], "Ada Founder", "Testlab", "medium", 4242));
        var diffs = JsonDiff.Compare(Traces.Load("agi")["frames"]![0]!["state"], JsonNode.Parse(StateJson.Write(g)));
        Assert.True(diffs.Count == 0, "agi day 0:\n" + string.Join("\n", diffs));
    }

    [Theory]
    [InlineData("vanilla-a", 777)]
    [InlineData("vanilla-b", 31337)]
    public void NewWorldMatchesDayZero(string trace, int seed)
    {
        var w = Arena.CreateWorld(new ArenaSetup(null, ["easy", "medium", "hard"], Seed: seed));
        var diffs = JsonDiff.Compare(Traces.Load(trace)["frames"]![0]!["state"], JsonNode.Parse(StateJson.Write(w)));
        Assert.True(diffs.Count == 0, $"{trace} day 0:\n" + string.Join("\n", diffs));
    }
}

/// <summary>Whole recorded games, day by day: the first checkpoint that differs fails the test.</summary>
public class ReplayTests
{
    public static IEnumerable<object[]> AllNames() => Traces.Names();

    public static List<string> Replay(string trace, double tol = 0, bool resync = false, int maxDays = int.MaxValue)
    {
        var t = Traces.Load(trace);
        var frames = t["frames"]!.AsArray();
        var byDay = frames.ToDictionary(f => f!["day"]!.GetValue<int>(), f => f!["state"]!);
        int last = Math.Min(maxDays, frames.Max(f => f!["day"]!.GetValue<int>()));
        if (t["kind"]!.GetValue<string>() == "vanilla")
        {
            var w = System.Text.Json.JsonSerializer.Deserialize<World>(byDay[0].ToJsonString(), StateJson.Options)!;
            for (int d = 1; d <= last; d++)
            {
                w = Arena.WorldTick(w);
                if (byDay.TryGetValue(d, out var want))
                {
                    var diffs = JsonDiff.Compare(want, JsonNode.Parse(StateJson.Write(w)), tol);
                    if (diffs.Count > 0) return [$"{trace} day {d}:", .. diffs];
                    if (resync) w = System.Text.Json.JsonSerializer.Deserialize<World>(want.ToJsonString(), StateJson.Options)!;
                }
            }
            return [];
        }
        var g = System.Text.Json.JsonSerializer.Deserialize<GameState>(byDay[0].ToJsonString(), StateJson.Options)!;
        var brain = Bot.BrainOf("medium");
        for (int d = 1; d <= last && g.GameOver is null; d++)
        {
            g = G.Tick(Bot.BotDay(g, brain));
            if (byDay.TryGetValue(d, out var want) || g.GameOver is not null)
            {
                want ??= byDay.GetValueOrDefault(d);
                if (want is null) return [$"{trace}: game over on day {d}, the recording went on"];
                var diffs = JsonDiff.Compare(want, JsonNode.Parse(StateJson.Write(g)), tol);
                if (diffs.Count > 0) return [$"{trace} day {d}:", .. diffs];
                if (resync) g = System.Text.Json.JsonSerializer.Deserialize<GameState>(want.ToJsonString(), StateJson.Options)!;
            }
        }
        return [];
    }

    [Theory]
    [MemberData(nameof(AllNames))]
    public void GamesPlayOutTheSame(string trace)
    {
        var diffs = Replay(trace, 1e-9);
        Assert.True(diffs.Count == 0, string.Join("\n", diffs));
    }
}
