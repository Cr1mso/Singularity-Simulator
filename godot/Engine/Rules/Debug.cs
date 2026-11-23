// debug.ts: the debug menu's moves that the parity scenarios use.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Rules.G;

namespace Singularity.Engine.Rules;

public static class Debug
{
    static GameState Note(GameState state, string text) =>
        state with { News = new List<NewsItem> { new() { Date = state.Date, Text = $"Debug: {text}" } }.Concat(state.News).Take(Math.Max(30, state.News.Count)).ToList() };

    /// <summary>Every research upgrade up to a year (or all of them).</summary>
    public static GameState UnlockResearch(GameState state, double upToYear = double.PositiveInfinity)
    {
        var add = C.List("ALGORITHMS").Where(a => a.D("year") <= upToYear && !state.Algorithms.Contains(a.Id)).Select(a => a.Id).ToList();
        return Note(state with { Algorithms = [.. state.Algorithms, .. add] }, $"unlocked {add.Count} upgrades.");
    }

    public static GameState GiveData(GameState state, double tb) => Note(state with { Data = state.Data + tb }, $"+{Js.Locale(tb)} TB of data.");

    /// <summary>Free GPUs of today's generation, with a data center built instantly if they don't fit.</summary>
    public static GameState GiveGpus(GameState state, double count)
    {
        var g = state;
        var farms = C.List("FARMS");
        while (FreeSlots(g) < count)
        {
            double shortBy = count - FreeSlots(g);
            var def = farms.FirstOrDefault(f => f.D("racks") * C.Num("RACK_SLOTS") >= shortBy) ?? farms[^1];
            g = g with { Farms = g.Farms.Plus(new Farm { Id = g.Farms.Count + 1, Kind = def.S("kind"), Site = g.Farms.Count % 12, Campus = null, Plot = null, DaysLeft = 0, Upgrade = null }) };
        }
        g = g with { Cash = g.Cash + ChipPrice(g) * count, ChipsLeft = g.ChipsLeft + count };
        g = BuyGpus(g, count);
        return Note(g, $"+{Js.Locale(count)} {C.List("CHIP_GENS")[Fns.ChipGenAt(g.Date)].S("name")} GPUs.");
    }

    /// <summary>Hire talent who is available now, for free (talent is off, so usually nobody).</summary>
    public static GameState GiveElite(GameState state, Random? random = null)
    {
        var pool = ElitePool(state);
        if (pool.Count == 0) return state;
        string id = pool[(int)Math.Floor((random ?? Random.Shared).NextDouble() * pool.Count)];
        return Note(HireElite(state, id, true), "hired talent for free.");
    }

    /// <summary>A finished superintelligence of your own, at the given intelligence.</summary>
    public static GameState GiveSuperintelligence(GameState state, double iq = 2_000)
    {
        int id = state.Models.Aggregate(0, (n, m) => Math.Max(n, m.Id)) + 1;
        var model = new Model
        {
            Id = id, Name = $"Debug Mind {id}", Score = Fns.FromIq(iq), Alignment = 95, Facade = 95, Risk = 0, Roll = 1, TrainedOn = state.Date, Released = false, Misaligned = false,
            Size = "large", Serving = 0, Users = 0, Incidents = 0, Features = [], Post = [], Stage = "post", Tested = 95, Flagged = false, Rounds = 0, Quantized = false,
        };
        return Note(state with { Models = state.Models.Prepend(model).ToList() }, $"a superintelligence at intelligence {Js.Locale(iq)}.");
    }

    /// <summary>Jump to June 2027, the start of the AGI phase.</summary>
    public static GameState JumpToAgi(GameState state)
    {
        string date = state.Date.Lt("2027-06-01") ? "2027-06-01" : state.Date;
        double maxPlots = C.Num("MAX_PLOTS");
        var g = state with
        {
            Date = date,
            Incorporated = true,
            Cash = state.Cash + 60_000_000_000,
            Approval = Math.Max(state.Approval, 60),
            Scrutiny = Math.Min(state.Scrutiny, 20),
            GovCase = null,
            Race = state.Race with { SiDate = date.Gt("2027-05-15") ? Dates.AddDays(date, -15) : "2027-05-15", Milestones = 5 },
            Land = Math.Max(state.Land, maxPlots),
            Popups = [],
        };
        g = UnlockResearch(g, 2026);
        var points = new Dictionary<string, double>(g.Points);
        foreach (var k in points.Keys.ToList()) points[k] += k == "science" ? 0 : 3_000_000;
        g.Points = points;
        var buildings = g.Buildings.Select(b => b.Plot == 0 && b.Campus == 0 ? b with { Type = "hq", Tier = 3, DaysLeft = 0 } : b with { DaysLeft = 0, Tier = b.Type == "power_plant" ? b.Tier : 3 }).ToList();
        if (g.Campuses.Count == 0) g = g with { Campuses = [new CampusSite { Id = 1, Size = "large", City = "Reno, Nevada", State = "Nevada" }] };
        var sizes = C.Map("CAMPUS_SIZES");
        var spots = Enumerable.Range(0, (int)maxPlots).Select(plot => (Campus: 0, Plot: plot))
            .Concat(g.Campuses.SelectMany(c => Enumerable.Range(0, sizes[c.Size].I("cols") * sizes[c.Size].I("rows")).Select(plot => (Campus: c.Id, Plot: plot)))).ToList();
        string[] want = ["ml_lab", "law_office", "recruiting_office", "marketing_pod", "power_plant"];
        int nid = g.NextBuildingId;
        for (int k = 0, i = 0; k < spots.Count && i < want.Length; k++)
        {
            var (campus, plot) = spots[k];
            if (buildings.Any(b => b.Campus == campus && b.Plot == plot) || g.Farms.Any(f => f.Campus == campus && f.Plot == plot)) continue;
            string type = want[i++];
            buildings.Add(new Building { Id = nid++, Type = type, Plot = plot, Campus = campus, DaysLeft = 0, Racks = 0, Tier = type == "power_plant" ? 1 : 3, UpgradeDays = 0 });
        }
        g = g with { Buildings = buildings, NextBuildingId = nid };
        foreach (var b in g.Buildings.ToList())
        {
            var def = C.Map("BUILDINGS")[b.Type];
            var tasks = def.Json["roles"] is System.Text.Json.Nodes.JsonArray ? def.Strs("roles") : [];
            foreach (var t in tasks.Append("security"))
            {
                var role = C.List("ROLES").Where(r => r.Sn("task") == t).Sorted(Ts.By<Obj>((a, c) => c.D("level") - a.D("level"))).FirstOrDefault();
                if (role is not null) g = HireMany(g, b.Id, role.Id, MaxHire(g, b.Id, role.Id));
            }
        }
        for (int i = 0; i < 4; i++) g = GiveElite(g);
        g = GiveGpus(g, 120_000);
        g = GiveData(g, 20_000);
        g = GiveSuperintelligence(g, 152);
        g = GiveSuperintelligence(g, 158);
        var a = g.Models[0];
        var bm = g.Models[1];
        g = g with
        {
            Models = g.Models.Select(m => m.Id == bm.Id ? m with { Name = "Debug Mind A", Released = true, Serving = 30_000, Features = ["chat", "api", "agents", "tools"] } : m.Id == a.Id ? m with { Name = "Debug Mind B" } : m).ToList(),
        };
        return Note(g, "jumped to the AGI phase: June 2027, a full campus, 120,000 GPUs, $60B and two AGIs.");
    }
}
