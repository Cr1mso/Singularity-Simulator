// arena.ts: equal-start games (Vanilla). Every lab is a full company run on the same rules, from the same start.
// One may be you; the rest are bots. The world ticks them all and tells each about the others.
using System.Text.Json.Nodes;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Rules.G;

namespace Singularity.Engine.Rules;

/// <summary>What a world is made from. <c>You</c> is null to only watch; <c>Bots</c> is one level per bot lab, in ARENA_LABS order.</summary>
public sealed record ArenaSetup((string FounderName, string CompanyName)? You, List<string> Bots, string? Difficulty = null, long? Seed = null, Dictionary<string, Brain>? Brains = null);

public static class Arena
{
    public static readonly string[] ARENA_LABS = ["openintel", "infini", "humane", "farseek", "bastion"];

    /// <summary>How often each level looks at its lab, at the most (days).</summary>
    public static readonly Dictionary<string, double> THINK_EVERY = new() { ["easy"] = 7, ["medium"] = 3, ["hard"] = 1 };

    public const string YOU = "you";

    public static World CreateWorld(ArenaSetup setup)
    {
        long seed = setup.Seed ?? DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() % 2147483647;
        var labs = new List<ArenaLab>();
        GameState make(string id, string founder, string company, JsonNode? hq = null)
        {
            seed = (seed * 48271 + 11) % 2147483647;
            var start = C.One("ARENA_START");
            if (hq is not null)
            {
                var copy = (JsonObject)start.Json.DeepClone();
                copy["hq"] = hq.DeepClone();
                start = new Obj(copy);
            }
            var g = CreateGame(start, founder, company, setup.Difficulty ?? "medium", (int)seed);
            return g with { Race = g.Race with { SiDate = "2999-12-31" }, Arena = new ArenaInfo { Self = id, Peers = [], Taken = [] }, Popups = id == YOU ? g.Popups : [] };
        }
        if (setup.You is { } you)
            labs.Add(new ArenaLab { Id = YOU, Name = you.CompanyName, Color = "#b5452f", Seat = "human", Brain = null, State = make(YOU, you.FounderName, you.CompanyName) });
        var styles = C.Strs("BOT_STYLE_IDS").ToList();
        for (int i = styles.Count - 1; i > 0; i--)
        {
            seed = (seed * 48271 + 11) % 2147483647;
            int j = (int)(seed % (i + 1));
            (styles[i], styles[j]) = (styles[j], styles[i]);
        }
        for (int i = 0; i < setup.Bots.Count; i++)
        {
            string level = setup.Bots[i];
            var r = C.Map("RIVAL_BY_ID")[ARENA_LABS[i % ARENA_LABS.Length]];
            var trained = setup.Brains?.GetValueOrDefault(level) ?? Bot.BrainOf(level);
            seed = (seed * 48271 + 11) % 2147483647;
            var styled = setup.Brains is not null ? trained : Bot.StyleBrain(trained, styles[i % styles.Count], seed);
            var brain = styled with { ThinkEvery = Math.Max(trained.ThinkEvery, THINK_EVERY[level]) };
            labs.Add(new ArenaLab { Id = r.Id, Name = r.S("name"), Color = r.S("color"), Seat = level, Brain = brain, State = make(r.Id, r.Sn("founder") ?? $"{r.S("name")} founder", r.S("name"), r.Json["hq"]) });
        }
        return Sync(new World { Labs = labs, Over = null });
    }

    /// <summary>A lab as the others see it.</summary>
    static PeerLab PeerOf(ArenaLab lab)
    {
        var s = lab.State;
        var live = s.Models.Where(m => m.Released).ToList();
        var best = BestModel(s, true);
        var pulls = Strategy.SEGMENTS.ToDictionary(k => k, _ => 0.0);
        foreach (var m in live)
        {
            var p = ModelSegPulls(s, m);
            foreach (var k in Strategy.SEGMENTS) pulls[k] += p[k];
        }
        return new PeerLab
        {
            Id = lab.Id,
            Name = lab.Name,
            Color = lab.Color,
            Best = best is not null ? new PeerBest { Name = best.Name, Score = best.Score } : null,
            Pull = live.Aggregate(0.0, (n, m) => n + ModelPull(s, m)),
            Users = live.Aggregate(0.0, (n, m) => n + ModelServed(s, m)),
            Approval = s.Approval,
            Valuation = CompanyValuation(s),
            Out = s.GameOver is not null,
            Top = Ts.Max(s.Models.Select(m => m.Score).Prepend(0)),
            Robots = Math.Floor(s.Robots),
            Charter = s.Strat?.Charter,
            Shown = live.Any(m => m.Open == true) || (s.Strat?.Bills ?? []).Any(b => b.By == lab.Id),
            Pulls = pulls,
            OpenBest = live.Where(m => m.Open == true).Aggregate(0.0, (n, m) => Math.Max(n, Fns.ToIq(m.Score))),
            CommonsFloor = s.Algorithms.Contains("cm_commons") && live.Any(m => m.Open == true && Fns.ToIq(m.Score) >= 150),
            OpenUsers = live.Where(m => m.Open == true).Aggregate(0.0, (n, m) => n + ModelServed(s, m)),
            Standing = s.Strat?.Standing ?? 30,
            Scrutiny = s.Scrutiny,
            Security = SecurityDefense(s),
            Points = s.Points.Get("ml"),
            Data = s.Data,
            Cash = s.Cash,
            Training = s.Training is not null && s.Training.Kind != "post",
            Honeypot = s.Algorithms.Contains("tp_honeypot"),
        };
    }

    /// <summary>Tell every lab about the others: their models, the market, and who works where.</summary>
    static World Sync(World w)
    {
        var peers = w.Labs.Select(PeerOf).ToList();
        double aiUsers = Ts.Max(w.Labs.Select(l => l.State.AiUsers));
        var hiredBy = new Dictionary<string, string>();
        foreach (var l in w.Labs) foreach (var id in l.State.Elites) if (id != "you") hiredBy[id] = l.Id;
        var labs = w.Labs.Select(l =>
        {
            var taken = hiredBy.Keys.Where(id => hiredBy[id] != l.Id && id != "pond").ToList();
            var candidates = l.State.Candidates.Where(c => c.Kind != "elite" || c.EliteId is null || !taken.Contains(c.EliteId)).ToList();
            double smear = 1;
            foreach (var o in w.Labs)
                if (o.Id != l.Id && o.State.GameOver is null)
                    foreach (var c in o.State.Campaigns)
                        if (c.Kind == "smear" && c.Target == l.Id) smear *= GetCampaignFactors(o.State, "smear", c).Mult;
            return l with { State = l.State with { AiUsers = aiUsers, Candidates = candidates, Arena = new ArenaInfo { Self = l.Id, Peers = peers.Where(p => p.Id != l.Id).ToList(), Taken = taken, Smear = smear } } };
        }).ToList();
        return w with { Labs = labs };
    }

    /// <summary>One day for everyone. Bots make their moves after their lab's day; people make theirs through the UI.</summary>
    public static World WorldTick(World w)
    {
        if (w.Over is not null) return w;
        var before = w.Labs.Select(l => l.State.Elites.Count).ToList();
        var labs = w.Labs.Select(l =>
        {
            if (l.State.GameOver is not null) return l;
            var s = Tick(l.State);
            if (l.Brain is not null) s = LogMoves(s, Bot.BotDay(s, l.Brain)) with { Popups = [] };
            return l with { State = s };
        }).ToList();
        var seen = new HashSet<string>();
        labs = labs.Select((l, i) =>
        {
            var fresh = l.State.Elites.Skip(before[i]).ToList();
            var clash = fresh.Where(seen.Contains).ToList();
            foreach (var id in l.State.Elites) seen.Add(id);
            if (clash.Count == 0) return l;
            string names = string.Join(" and ", clash.Select(id => C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? e.S("name") : id));
            return l with { State = l.State with { Elites = l.State.Elites.Where(id => !clash.Contains(id)).ToList(), News = AddNews(l.State, $"{names} signed with another lab first.") } };
        }).ToList();
        var hits = labs.SelectMany(l => (l.State.ArenaHits ?? []).Select(h => (h.Lab, h.Text, By: l.Id))).ToList();
        if (hits.Count > 0)
        {
            labs = labs.Select(l =>
            {
                var hit = hits.FirstOrDefault(h => h.Lab == l.Id && h.By != l.Id);
                var own = l.State.ArenaHits is { Count: > 0 } ? l.State with { ArenaHits = [] } : l.State;
                if (hit.Lab is null || own.GameOver is not null) return ReferenceEquals(own, l.State) ? l : l with { State = own };
                return l with { State = own with { GameOver = new GameOver { Date = own.Date, Text = hit.Text, Won = false }, News = AddNews(own, hit.Text) } };
            }).ToList();
        }
        labs = Deliver(labs);
        labs = Congress(labs);
        string date = labs.Aggregate(labs[0].State.Date, (d, l) => l.State.Date.Gt(d) ? l.State.Date : d);
        labs = labs.Select(l => l.State.GameOver is not null && l.State.Date != date ? l with { State = l.State with { Date = date } } : l).ToList();
        var next = Sync(w with { Labs = labs });
        var alive = next.Labs.Where(l => l.State.GameOver is null).ToList();
        if (next.Labs.Count > 1 && alive.Count == 1 && !next.Labs.Any(l => l.State.GameOver?.Won == true))
        {
            var last = alive[0];
            string text = $"Every other lab is out of the race. {last.Name} is the last lab standing.";
            next = next with { Labs = next.Labs.Select(l => l.Id == last.Id ? l with { State = l.State with { GameOver = new GameOver { Date = date, Text = text, Won = true }, News = AddNews(l.State, text) } } : l).ToList() };
        }
        var winner = next.Labs.FirstOrDefault(l => l.State.GameOver?.Won == true);
        if (winner is not null)
        {
            string how = winner.State.GameOver!.Text;
            string text = alive.Count == 1 && alive[0].Id == winner.Id ? how : $"{winner.Name} won on {date}: {how}";
            next = next with
            {
                Over = new WorldOver { Date = date, Winner = winner.Id, Text = text },
                Labs = next.Labs.Select(l => l.Id == winner.Id || l.State.GameOver is not null ? l : l with { State = l.State with { GameOver = new GameOver { Date = date, Text = $"{text} {l.Name} lost.", Won = false } } }).ToList(),
            };
        }
        else if (next.Labs.All(l => l.State.GameOver is not null)) next = next with { Over = new WorldOver { Date = date, Winner = null, Text = "Every lab is out of the race." } };
        return next;
    }

    /// <summary>Hand each lab the messages other labs sent it today.</summary>
    static List<ArenaLab> Deliver(List<ArenaLab> labs)
    {
        var sent = labs.SelectMany(l => l.State.Strat?.Outbox ?? []).ToList();
        if (sent.Count == 0) return labs;
        return labs.Select(l =>
        {
            var s = l.State.Strat?.Outbox is { Count: > 0 } ? l.State with { Strat = l.State.Strat with { Outbox = [] } } : l.State;
            if (s.GameOver is null) foreach (var m in sent) if (m.To == l.Id) s = Strategy.ReceiveMsg(s, m);
            return ReferenceEquals(s, l.State) ? l : l with { State = s };
        }).ToList();
    }

    /// <summary>One Congress for every lab: bills merge by law, each lab's push adds up, and votes come out the same for all.</summary>
    static List<ArenaLab> Congress(List<ArenaLab> labs)
    {
        var live = labs.Where(l => l.State.Strat is not null).ToList();
        if (live.Count == 0) return labs;
        string date = live.Aggregate(live[0].State.Date, (d, l) => l.State.Date.Gt(d) ? l.State.Date : d);
        var laws = live.SelectMany(l => l.State.Strat.Laws).Distinct().ToList();
        var byLaw = new Dictionary<string, Bill>();
        foreach (var l in live) foreach (var b in l.State.Strat.Bills) if (!byLaw.ContainsKey(b.Law)) byLaw[b.Law] = b with { };
        foreach (var l in live)
        {
            foreach (var (law, p) in l.State.Strat.BillPush ?? [])
                if (byLaw.TryGetValue(law, out var b)) { b.Support += p.S; b.Opposition += p.O; }
            string? main = l.State.Strat.Charter?.Main;
            if (main is not null && l.State.GameOver is null)
                foreach (var b in byLaw.Values) if (b.By != l.Id && C.Map("LAWS")[b.Law].Strs("hurts").Contains(main)) b.Opposition += 0.25;
        }
        var (bills, passed, failed) = Strategy.SettleBills(byLaw.Values.ToList(), laws, date);
        var lawDates = new Dictionary<string, string>();
        foreach (var l in live) foreach (var (k, v) in l.State.Strat.LawDates) lawDates[k] = v;
        var allLaws = laws.ToList();
        string? treatyBy = live.FirstOrDefault(l => l.State.Strat.TreatyBy is not null)?.State.Strat.TreatyBy;
        foreach (var b in passed)
        {
            allLaws.Add(b.Law);
            lawDates[b.Law] = date;
            if (b.Law == "treaty") treatyBy = b.By;
        }
        return labs.Select(l =>
        {
            if (l.State.Strat is null) return l;
            var news = l.State.News;
            foreach (var b in passed) { var law = C.Map("LAWS")[b.Law]; news = AddNews(l.State with { News = news }, $"Congress passed {law.S("name")}, proposed by {b.ByName}. {law.S("text")}"); }
            foreach (var b in failed) news = AddNews(l.State with { News = news }, $"{C.Map("LAWS")[b.Law].S("name")} failed in Congress.");
            var popups = l.Seat == "human" && passed.Count > 0
                ? l.State.Popups.Concat(passed.Select(b => { var law = C.Map("LAWS")[b.Law]; return new Popup { Kind = "paper", Paper = "The Washington Ledger", Title = $"Congress passes {law.S("name")}", Deck = $"Proposed by {b.ByName}", Text = law.S("text") }; })).ToList()
                : l.State.Popups;
            return l with { State = l.State with { News = news, Popups = popups, Strat = l.State.Strat with { Bills = bills.Select(b => b with { }).ToList(), Laws = allLaws, LawDates = lawDates, TreatyBy = treatyBy, BillPush = [] } } };
        }).ToList();
    }

    /// <summary>Change one lab (from the UI), keeping the world in step.</summary>
    public static World UpdateLab(World w, string id, Func<GameState, GameState> fn) =>
        w with { Labs = w.Labs.Select(l => l.Id == id ? l with { State = fn(l.State) } : l).ToList() };

    /// <summary>How a lab is doing, for the standings.</summary>
    public static double LabScore(ArenaLab l)
    {
        var s = l.State;
        if (s.GameOver?.Won == true) return 1e12;
        double best = BestModel(s)?.Score ?? 0;
        double rsi = Ts.Max(s.Rsi.Select(x => s.Models.FirstOrDefault(m => m.Id == x.ModelId)?.Score ?? 0).Prepend(0));
        return Math.Max(best, rsi) * (s.GameOver is not null ? 0.5 : 1);
    }
}
