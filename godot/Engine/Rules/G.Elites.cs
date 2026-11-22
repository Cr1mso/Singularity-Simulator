// game.ts: hiring talent, poaching, discoveries and skill trees.
using System.Runtime.CompilerServices;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public static partial class G
{
    static Obj? Elite(string id) => C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? e : null;

    public static string? WhyNotHireElite(GameState state, string eliteId, bool free = false)
    {
        var e = Elite(eliteId);
        if (e is null) return "Unknown person.";
        if (state.Elites.Contains(eliteId)) return "Already on your team.";
        if ((state.Arena?.Taken ?? []).Contains(eliteId)) return "Another lab hired them first.";
        if (TotalStaff(state) >= Desks(state)) return "No free desk. Build more buildings or let someone go.";
        if (!free && state.Cash < SigningBonus(state, eliteId)) return "Not enough cash for the signing bonus.";
        if (!(e.D("equity") != 0) && PoolLeft(INVESTORS_ON ? state : TopUpPool(state, EliteEquity(eliteId))) + 1e-9 < EliteEquity(eliteId))
            return $"Not enough stock in the pool: needs {PctText(EliteEquity(eliteId))}, {PctText(PoolLeft(state))} left. Grow the pool under Investors in Operations.";
        return null;
    }

    public const string EARLY_MARKETER = "rex";
    public const string COVERT_SPY = "pond";

    static bool GoingCovert(GameState s)
    {
        static bool Has(Charter? c) => c is not null && (c.Main == "covert" || c.Ally == "covert");
        return Has(s.Strat.Charter) || Has(s.Strat.CharterChange?.To);
    }

    public static GameState CovertSpyArrives(GameState state)
    {
        var next = state with { Candidates = [.. state.Candidates], Popups = [.. state.Popups] };
        CovertSpyDay(next);
        return next;
    }

    static void CovertSpyDay(GameState next)
    {
        if (!TALENT_ON || !GoingCovert(next)) return;
        if (next.Elites.Contains(COVERT_SPY)) return;
        if (next.Candidates.Any(c => c.Kind == "elite" && c.EliteId == COVERT_SPY)) return;
        next.Candidates = next.Candidates.Plus(new Candidate { Kind = "elite", Id = next.NextPersonId++, EliteId = COVERT_SPY, Expires = "9999-12-31", Free = true });
        if (!next.EventsFired.Contains("pond-arrived"))
        {
            next.EventsFired = next.EventsFired.Plus("pond-arrived");
            next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "Pond. Jameson Pond.", Text = $"A man in a perfect suit is waiting in your lobby. {Elite(COVERT_SPY)!.S("name")}, formerly of a service he won't name, heard you'd gone Covert. He's the best spy alive, he works for free and wants no stock. He's in your leads, and he'll wait as long as it takes." });
        }
    }

    public static GameState HireElite(GameState start, string eliteId, bool free = false)
    {
        if (WhyNotHireElite(start, eliteId, free) is not null) return start;
        var state = INVESTORS_ON ? start : TopUpPool(start, EliteEquity(eliteId));
        var e = Elite(eliteId)!;
        double equity = e.D("equity");
        var owner = new Owner { Id = $"elite:{eliteId}", Name = e.S("name"), Kind = "elite", Share = EliteEquity(eliteId) };
        return state with
        {
            Cash = state.Cash - (free ? 0 : SigningBonus(state, eliteId)),
            Owners = equity != 0 && PoolLeft(state) + 1e-9 < equity ? Dilute(state.Owners, owner) : Grant(state.Owners, owner),
            Elites = state.Elites.Plus(eliteId),
            Positions = state.Positions.With(eliteId, null),
            EliteTask = state.EliteTask.With(eliteId, BestTaskFor(eliteId)),
            EliteXp = state.EliteXp.With(eliteId, InitialXp(eliteId)),
            Candidates = state.Candidates.Where(c => !(c.Kind == "elite" && c.EliteId == eliteId)).ToList(),
            Approval = MoveApproval(state.Approval, e.O("perk")?.D("calmBonus") ?? 0),
            News = AddNews(state, $"{e.S("name")} joined {state.CompanyName}."),
        };
    }

    public static List<string> ElitePool(GameState state)
    {
        if (!TALENT_ON) return [];
        return C.List("ELITES").Where(x => x.S("availableFrom").Le(state.Date) && !state.Elites.Contains(x.Id) && !(state.Arena?.Taken ?? []).Contains(x.Id) && !state.Candidates.Any(c => c.Kind == "elite" && c.EliteId == x.Id)).Select(x => x.Id).ToList();
    }

    static string PickSpecialty(double roll)
    {
        var sps = C.List("SPECIALTIES");
        double total = sps.Aggregate(0.0, (n, sp) => n + sp.D("weight"));
        double x = roll * total;
        foreach (var sp in sps)
        {
            if (x < sp.D("weight")) return sp.S("aspect");
            x -= sp.D("weight");
        }
        return sps[0].S("aspect");
    }

    // ---------- Poaching ----------

    public static double PoachCost(GameState state, Obj rival)
    {
        double b = rival.Id == IVAN_LAB ? 2_000_000 : 150_000 * Math.Pow(Math.Max(1, ToIq(RivalModel(state, rival).Score) / 5), 1.2);
        return Math.Min(500_000_000, Js.Round(b * Math.Sqrt(StarCostMult(state)) / 10_000) * 10_000);
    }

    public const string IVAN_LAB = "bastion";
    public const double IVAN_CHANCE = 0.04;

    public static double IvanChance(GameState state, string rivalId)
    {
        if (!TALENT_ON || rivalId != IVAN_LAB || state.Elites.Contains("ivan") || state.Candidates.Any(c => c.Kind == "elite" && c.EliteId == "ivan")) return 0;
        return IVAN_CHANCE * (1 + Effort(state).Get("recruiting") * 0.02 + AlgoSum(state, "poachBonus") * 5);
    }

    public static double PoachChance(GameState state) =>
        Math.Max(0.05, Math.Min(0.7, 0.25 + (state.Approval - 50) / 200 + Effort(state).Get("recruiting") * 0.01 + AlgoSum(state, "poachBonus")));

    public static string? WhyNotPoach(GameState state, string rivalId)
    {
        var rival = C.List("RIVALS").FirstOrDefault(r => r.Id == rivalId);
        if (rival is null || !VisibleRivals(state).Any(r => r.Id == rivalId)) return "No such lab.";
        if (state.PoachReady.TryGetValue(rivalId, out var ready) && ready.Gt(state.Date)) return $"Their people won't take your calls until {ready}.";
        if (state.Cash < PoachCost(state, rival)) return "Not enough cash.";
        if (state.Candidates.Count >= MAX_LEADS) return "Your lead list is full. Hire or pass on someone first.";
        return null;
    }

    public static GameState Poach(GameState state, string rivalId)
    {
        if (WhyNotPoach(state, rivalId) is not null) return state;
        var rival = C.List("RIVALS").First(r => r.Id == rivalId);
        int seed = state.Seed;
        double hit = Rand.Draw(ref seed), kind = Rand.Draw(ref seed), pick = Rand.Draw(ref seed);
        var next = state with { Seed = seed, Cash = state.Cash - PoachCost(state, rival), PoachReady = state.PoachReady.With(rivalId, AddDays(state.Date, 60)) };
        if (hit < IvanChance(state, rivalId))
        {
            next.Candidates = state.Candidates.Plus(new Candidate { Kind = "elite", Id = state.NextPersonId, EliteId = "ivan", Expires = AddDays(state.Date, 30) });
            next.News = AddNews(next, "Ivan Sevinchi has agreed to meet. He might actually leave Bastion for you. Make an offer in Campus before he changes his mind.");
            next.NextPersonId = state.NextPersonId + 1;
            return next;
        }
        if (hit >= PoachChance(state) || rivalId == IVAN_LAB)
        {
            next.News = AddNews(next, rivalId == IVAN_LAB ? "Nobody at Bastion would even take the meeting. Ivan's people don't leave." : $"Nobody at {rival.S("name")} would bite. The headhunters still sent their bill.");
            return next;
        }
        var pool = ElitePool(state);
        if (pool.Count > 0 && kind < 0.4)
        {
            string id = pool[(int)Math.Floor(pick * pool.Count)];
            next.Candidates = state.Candidates.Plus(new Candidate { Kind = "elite", Id = state.NextPersonId, EliteId = id, Expires = AddDays(state.Date, 30) });
            next.News = AddNews(next, $"{Elite(id)!.S("name")} is ready to leave {rival.S("name")} for you. Make an offer in Campus.");
        }
        else
        {
            string aspect = PickSpecialty(pick);
            next.Candidates = state.Candidates.Plus(new Candidate { Kind = "employee", Id = state.NextPersonId, Aspect = aspect, Level = 3, Expires = AddDays(state.Date, 30) });
            next.News = AddNews(next, $"A rare {C.Map("SPECIALTY_BY_ASPECT")[aspect].S("singular")} at {rival.S("name")} wants to join you. Make an offer in Campus.");
        }
        next.NextPersonId = state.NextPersonId + 1;
        return next;
    }

    // ---------- Discoveries ----------

    static Obj? Algo(string id) => C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) ? a : null;

    public static double AlgorithmMult(GameState state) => ActiveAlgorithms(state.Algorithms).Aggregate(1.0, (m, id) => m * (Algo(id)?.N("scoreMult") ?? 1));

    public static double AlgorithmRiskMult(GameState state) =>
        ActiveAlgorithms(state.Algorithms).Aggregate(1.0, (m, id) => m * (Algo(id) is { } a && a.Has("stage") ? 1 : Algo(id)?.N("riskMult") ?? 1));

    static double ChosenProduct(List<string> ids, string key) => ids.Aggregate(1.0, (m, id) => m * (Algo(id)?.N(key) ?? 1));

    public static List<string> PreAlgorithms(GameState state) => ActiveAlgorithms(state.Algorithms).Where(id => Algo(id)?.Sn("stage") == "pre").ToList();

    public static List<string> PostMethods(GameState state, Model? m = null) =>
        ActiveAlgorithms(state.Algorithms).Where(id => Algo(id)?.Sn("stage") == "post" && !(m?.Post.Contains(id) ?? false)).ToList();

    static readonly ConditionalWeakTable<List<string>, List<string>> ACTIVE_CACHE = new();
    static readonly Lazy<Dictionary<string, int>> ALGORITHM_INDEX = new(() => C.List("ALGORITHMS").Select((a, i) => (a.Id, i)).ToDictionary(p => p.Id, p => p.i));

    /// <summary>Your algorithms, with lower tiers dropped when you have a higher tier of the same idea.</summary>
    public static List<string> ActiveAlgorithms(List<string> algorithms)
    {
        if (ACTIVE_CACHE.TryGetValue(algorithms, out var cached)) return cached;
        var top = new Dictionary<string, int>();
        foreach (var id in algorithms)
        {
            var a = Algo(id);
            string? fam = a?.Sn("family");
            if (fam is not null) top[fam] = Math.Max(top.GetValueOrDefault(fam, -1), ALGORITHM_INDEX.Value[id]);
        }
        var o = algorithms.Where(id =>
        {
            var a = Algo(id);
            string? fam = a?.Sn("family");
            if (fam is null) return a is not null;
            return ALGORITHM_INDEX.Value[id] >= top[fam];
        }).ToList();
        ACTIVE_CACHE.AddOrUpdate(algorithms, o);
        return o;
    }

    // ---------- Research ----------

    public static List<Obj> BranchesOf(string field) => C.List("BRANCHES").Where(b => b.S("field") == field && !b.B("hidden")).ToList();

    public static List<Obj> ChildrenOf(string id) => C.List("ALGORITHMS").Where(a => a.Sn("parent") == id).ToList();

    public static bool GateMet(GameState state, Obj gate)
    {
        switch (gate.S("kind"))
        {
            case "release": return state.Models.Any(m => m.Released);
            case "iq": { var best = BestModel(state); return best is not null && ToIq(best.Score) >= gate.D("iq"); }
            case "aiResearch": { var m = DeployedModel(state); return m is not null && ToIq(m.Score) >= gate.D("iq") && state.AiSplit.Get("ml") > 0; }
            case "flagged": return state.Models.Any(m => m.Flagged);
            case "frontier": { var best = BestModel(state); return best is not null && best.Score > BestRivalScore(state); }
            case "incident": return state.Models.Any(m => m.Incidents > 0);
            case "building": return state.Buildings.Any(b => b.Type == gate.S("type") && b.DaysLeft == 0);
            case "staff":
            {
                string task = gate.S("task");
                return state.Staff.Count(p => p.Task == task) + state.Elites.Count(id => state.EliteTask.GetValueOrDefault(id) == task) >= gate.D("n");
            }
            case "rounds": return state.Raised.Count >= gate.D("n");
            case "agent": return state.Agents.Count > 0;
            default: return false;
        }
    }

    public static string GateText(Obj gate)
    {
        switch (gate.S("kind"))
        {
            case "release": return "Release your first model.";
            case "iq": return $"Own a model of intelligence {Js.Str(gate.D("iq"))} or more.";
            case "aiResearch": return $"Put a model of intelligence {Js.Str(gate.D("iq"))} or more on ML research.";
            case "flagged": return "An alignment test catches one of your models being misaligned.";
            case "frontier": return "Own a model smarter than every rival's.";
            case "incident": return "One of your models has a public incident.";
            case "building":
            {
                string name = Building(gate.S("type")).S("name");
                return $"Build {("AEIOU".Contains(name[0]) ? "an" : "a")} {name}.";
            }
            case "staff": return $"Have {Js.Str(gate.D("n"))} people on {TaskLower(gate.S("task"))}.";
            case "rounds": return $"Raise money from investors {Js.Str(gate.D("n"))} times.";
            case "agent": return "Get a spy inside a rival lab.";
            default: return "";
        }
    }

    public static bool BranchOpen(GameState state, string branchId)
    {
        var b = C.Map("BRANCH_BY_ID").GetValueOrDefault(branchId);
        var gate = b?.O("gate");
        return gate is null || state.BranchesOpen.Contains(branchId) || GateMet(state, gate);
    }
}
