using System.Text.Json.Nodes;
using Singularity.Engine.Core;
using Xunit;

namespace Singularity.Engine.Tests;

/// <summary>The C# building blocks against values recorded from the TypeScript engine (parity/primitives.json).</summary>
public class PrimitiveTests
{
    static readonly JsonObject P = JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "parity", "primitives.json")))!.AsObject();

    [Fact]
    public void RandMatchesMulberry32()
    {
        foreach (var run in P["randSeq"]!.AsArray())
        {
            int seed = (int)run!["seed"]!.GetValue<long>();
            foreach (var step in run["out"]!.AsArray())
            {
                var (value, next) = Rand.Next(seed);
                Assert.Equal(step![0]!.GetValue<double>(), value);
                Assert.Equal((int)step[1]!.GetValue<long>(), next);
                seed = next;
            }
        }
    }

    [Fact]
    public void DatesMatch()
    {
        foreach (var c in P["dates"]!.AsArray())
        {
            string d = c!["d"]!.GetValue<string>();
            int n = c["n"]!.GetValue<int>();
            Assert.Equal(c["r"]!.GetValue<string>(), Dates.AddDays(d, n));
            Assert.Equal(c["between"]!.GetValue<int>(), Dates.DaysBetween(d, Dates.AddDays(d, n)));
        }
    }

    [Fact]
    public void ApprovalMoves()
    {
        foreach (var c in P["approval"]!.AsArray())
            Assert.Equal(c!["r"]!.GetValue<double>(), Approval.Move(c["a"]!.GetValue<double>(), c["dl"]!.GetValue<double>()), 12);
    }

    [Fact]
    public void JsNumbers()
    {
        foreach (var c in P["round"]!.AsArray())
            Assert.Equal(c!["r"]!.GetValue<double>(), Js.Round(c["x"]!.GetValue<double>()));
        foreach (var c in P["fixed"]!.AsArray())
            Assert.Equal(c!["r"]!.GetValue<string>(), Js.ToFixed(c["x"]!.GetValue<double>(), c["d"]!.GetValue<int>()));
        foreach (var c in P["locale"]!.AsArray())
            Assert.Equal(c!["r"]!.GetValue<string>(), Js.Locale(c["x"]!.GetValue<double>()));
    }

    [Fact]
    public void ContentLoads()
    {
        Assert.Contains("STARTS", Content.ContentDb.Names);
        Assert.True(Content.ContentDb.Raw("STARTS").AsArray().Count >= 6);
    }
}
