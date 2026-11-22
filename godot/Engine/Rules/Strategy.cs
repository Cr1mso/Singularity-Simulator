// strategy.ts: the charter, the five markets, the government (standing, bills, laws, evidence), operations between
// labs, the commons, and each strategy's own victory.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;
using static Singularity.Engine.Rules.G;

namespace Singularity.Engine.Rules;

/// <summary>Everything a pull needs to know about one model, whoever's it is.</summary>
public sealed record PullInput(double Iq, double Features, double Taste, bool Api, bool Open, bool Certified, bool EnterpriseSales, double Tested, double Incidents, double Standing, bool GovContracts, double Price, Dictionary<string, double> Boost);

public sealed record LabTarget(string Id, string Name, string Color, bool Peer);

public sealed record ContactOpDef(string Name, string? Skill, double Cost, double Base, double Cooldown, double Trace, double Heat, string Description);

public sealed record VictoryProgress(string Id, string Doctrine, string Name, string Text, double Progress);

public static class Strategy
{
    public static StratState FreshStrat() => new()
    {
        Charter = null,
        CharterChange = null,
        Nudged = false,
        Standing = 30,
        RivalStanding = [],
        Bills = [],
        Laws = [],
        LawDates = [],
        TreatyBy = null,
        BillPush = [],
        WindowUntil = null,
        Evidence = [],
        Exposure = [],
        Stakes = [],
        Kompromat = [],
        Insiders = [],
        Known = [],
        PriceWarUntil = null,
        DealUntil = null,
        RushUntil = null,
        RspBroken = false,
        Poisoned = false,
        Victory = new VictoryClocks { Commons = 0, Puppet = 0 },
        Outbox = [],
        LastBrief = null,
    };

    public static string SelfId(GameState state) => state.Arena?.Self ?? "you";

    static bool Has(GameState state, string id) => state.Algorithms.Contains(id);

    static double YearOf(string date) => int.Parse(date[..4]) + (int.Parse(date.Substring(5, 2)) - 1) / 12.0;

    static double Clamp(double x, double lo, double hi) => Math.Max(lo, Math.Min(hi, x));

    static Obj Doctrine(string id) => C.Map("DOCTRINE_DEFS")[id];

    static Obj Law(string id) => C.Map("LAWS")[id];

    // ---------- Charter ----------

    public static bool CharterHas(GameState state, string d)
    {
        var c = state.Strat?.Charter;
        return c is not null && (c.Main == d || c.Ally == d);
    }

    public static string? MainDoctrine(GameState state) => state.Strat?.Charter?.Main;

    public static string? WhyNotDoctrineSkill(GameState state, string id)
    {
        if (!C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) || !IsDoctrine(a.S("field"))) return null;
        string field = a.S("field");
        if (field == "covert") return null;
        double tier = a.D("tier", 1);
        if (tier > C.Num("OFF_CHARTER_TIER") && !CharterHas(state, field)) return $"Tier {Js.Str(tier)}: needs {Doctrine(field).S("name")} in your charter.";
        return null;
    }

    public static double DoctrineCostMult(GameState state, string id)
    {
        if (!C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) || !IsDoctrine(a.S("field")) || state.Strat?.Charter is null || a.S("field") == "covert") return 1;
        return CharterHas(state, a.S("field")) ? 1 : C.Num("OFF_CHARTER_COST");
    }

    public static string? WhyNotCharter(GameState state, string main, string? ally)
    {
        if (!C.Strs("DOCTRINES").Contains(main)) return "No such doctrine.";
        if (ally is not null && !C.Flag("ALLY_ON")) return "Charters have one doctrine.";
        if (ally == main) return "Pick a different ally.";
        if (ally is not null && ForbiddenPair(main, ally)) return $"{Doctrine(main).S("name")} and {Doctrine(ally).S("name")} can't share a charter.";
        var c = state.Strat.Charter;
        if (c is not null && c.Main == main && c.Ally == ally) return "That's your charter already.";
        if (state.Strat.CharterChange is not null) return $"Your charter is already changing (done {state.Strat.CharterChange.Done}).";
        return null;
    }

    public static GameState SetCharter(GameState state, string main, string? ally)
    {
        if (WhyNotCharter(state, main, ally) is not null) return state;
        string name = $"{Doctrine(main).S("name")}{(ally is not null ? $" with {Doctrine(ally).S("name")}" : "")}";
        if (state.Strat.Charter is null)
            return CovertSpyArrives(state with { Strat = state.Strat with { Charter = new Charter { Main = main, Ally = ally } }, News = AddNews(state, $"{state.CompanyName} adopted its charter: {name}.") });
        string done = AddDays(state.Date, C.Num("CHARTER_CHANGE_DAYS"));
        double cost = C.Num("CHARTER_CHANGE_APPROVAL");
        return CovertSpyArrives(state with
        {
            Approval = MoveApproval(state.Approval, -cost),
            Strat = state.Strat with { CharterChange = new CharterChange { To = new Charter { Main = main, Ally = ally }, Done = done } },
            News = AddNews(state, $"{state.CompanyName} is changing its charter to {name}. It takes effect on {done}. Approval −{Js.Str(cost)}."),
        });
    }

    public static Charter? RivalCharter(string id, string date)
    {
        if (!C.Map("RIVAL_CHARTERS").TryGetValue(id, out var c)) return null;
        string? from = c.Sn("from"), then = c.Sn("then");
        if (!string.IsNullOrEmpty(from) && !string.IsNullOrEmpty(then) && date.Ge(from))
            return new Charter { Main = then, Ally = c.S("main") == then ? c.Sn("ally") : c.S("main") };
        return new Charter { Main = c.S("main"), Ally = c.Sn("ally") };
    }

    public static Charter? KnownCharter(GameState state, string id)
    {
        if (state.Arena is null) return RivalCharter(id, state.Date);
        var p = state.Arena.Peers.FirstOrDefault(x => x.Id == id);
        if (p?.Charter is null) return null;
        return state.Strat.Known.Contains(id) || p.Shown == true ? p.Charter : null;
    }

    // ---------- Markets ----------

    public static readonly string[] SEGMENTS = ["consumer", "developer", "enterprise", "government", "frontier"];

    public static readonly Dictionary<string, string> SEGMENT_NAMES = new()
    {
        ["consumer"] = "Consumers",
        ["developer"] = "Developers",
        ["enterprise"] = "Enterprise",
        ["government"] = "Government",
        ["frontier"] = "Frontier",
    };

    public static readonly Dictionary<string, string> SEGMENT_TEXT = new()
    {
        ["consumer"] = "Want good enough and cheap: intelligence counts only up to what they need, then features, approval and price.",
        ["developer"] = "Want an API and low prices; open weights count double.",
        ["enterprise"] = "Want trust: a certificate (or Enterprise sales), a model that tested well and few incidents. Pay well.",
        ["government"] = "Opens once a law is on the books. Only certified models from labs with standing of 40 or more, split by standing.",
        ["frontier"] = "Want the smartest model there is, and pay the most for it.",
    };

    public static Dictionary<string, double> SegmentShares(GameState state)
    {
        double t = Clamp((YearOf(state.Date) - 2019) / 8, 0, 1);
        var first = (state.Strat?.LawDates ?? []).Values.Sorted(string.CompareOrdinal).FirstOrDefault();
        double gov = first is not null ? Math.Min(0.1, 0.03 + 0.07 * Math.Max(0, DaysBetween(first, state.Date)) / 730) : 0;
        var raw = new Dictionary<string, double>
        {
            ["consumer"] = 0.6 - 0.25 * t,
            ["developer"] = 0.15,
            ["enterprise"] = 0.2 + 0.1 * t,
            ["government"] = gov,
            ["frontier"] = 0.05 + 0.15 * t,
        };
        double sum = SEGMENTS.Aggregate(0.0, (n, s) => n + raw[s]);
        return SEGMENTS.ToDictionary(s => s, s => raw[s] / sum);
    }

    public static double SegmentNeed(string date, string seg)
    {
        double y = Math.Max(0, YearOf(date) - 2018);
        return seg == "consumer" ? 25 + 10 * y : seg == "enterprise" ? 30 + 12 * y : seg == "government" ? 30 + 10 * y : double.PositiveInfinity;
    }

    public const double PAST_NEED_EXPONENT = 0.5;

    static double Capped(double iq, double need) => iq <= need ? iq : need * Math.Pow(iq / need, PAST_NEED_EXPONENT);

    public const double MARKET_TAIL = 0.1;
    public const double RIVAL_FEATURE_GROWTH = 0.75;

    public const double CONSUMER_K = 2;
    public const double DEVELOPER_K = 2;
    public const double ENTERPRISE_K = 2;

    static readonly Dictionary<string, double> PRICE_ELASTICITY = new() { ["consumer"] = 1.5, ["developer"] = 1.5, ["enterprise"] = 0.7, ["government"] = 0.3, ["frontier"] = 0.5 };

    public static double SegPull(GameState state, PullInput x, string seg)
    {
        double need = SegmentNeed(state.Date, seg);
        double pf = x.Open ? 1 : Math.Pow(Math.Max(0.2, x.Price), -PRICE_ELASTICITY[seg]);
        double b = x.Boost.TryGetValue(seg, out var bv) ? bv : 1;
        switch (seg)
        {
            case "consumer":
                return Math.Pow(Capped(x.Iq, need), CONSUMER_K) * x.Features * x.Taste * pf * (x.Open ? 1.3 : 1) * b;
            case "developer":
                return Math.Pow(x.Iq, DEVELOPER_K) * (x.Api || x.Open ? 1 : 0.3) * (x.Open ? 2 : 1) * Math.Sqrt(x.Taste) * pf * b;
            case "enterprise":
            {
                double trust = Math.Pow(0.3 + x.Tested / 100, 2) * Math.Pow(0.85, Math.Min(5, x.Incidents));
                double cert = x.Certified ? 1 : x.EnterpriseSales ? 0.4 : 0.15;
                return Math.Pow(Capped(x.Iq, need), ENTERPRISE_K) * x.Features * trust * cert * pf * b;
            }
            case "government":
                if (!x.Certified || !x.GovContracts || x.Standing < C.Num("LICENCE_STANDING") || !(state.Strat?.Laws.Count > 0)) return 0;
                return Capped(x.Iq, need) * Math.Pow(x.Standing / 50, 2) * pf * b;
            default:
                return Math.Pow(x.Iq, C.Num("DEMAND_EXPONENT")) * x.Features * x.Taste * pf * b;
        }
    }

    public static PullInput MyPullInput(GameState state, Model m)
    {
        bool war = state.Strat?.PriceWarUntil is string pw && pw.Gt(state.Date);
        bool deal = state.Strat?.DealUntil is string du && du.Gt(state.Date);
        bool rush = state.Strat?.RushUntil is string ru && ru.Gt(state.Date);
        double freemium = Has(state, "mk_freemium") ? 1.4 : 1;
        bool open = m.Open == true;
        return new PullInput(
            ToIq(m.Score),
            ModelFeatures(m) * (open && Has(state, "cm_standards") ? 1.5 : 1),
            ApprovalTaste(state.Approval) * AlgoDemandAll(state) * (rush ? 1.3 : 1),
            m.Features.Contains("api") || m.Features.Contains("tools"),
            open,
            m.Certified == true,
            Has(state, "mk_enterprise"),
            m.Tested ?? 40,
            m.Incidents,
            state.Strat?.Standing ?? 30,
            Has(state, "tp_contracts"),
            (m.Price ?? 1) * (war ? 0.5 : 1),
            new Dictionary<string, double> { ["consumer"] = freemium * (deal ? 1.6 : 1) * (war ? 2 : 1), ["developer"] = freemium * (war ? 2 : 1), ["enterprise"] = war ? 1.5 : 1 });
    }

    static double AlgoDemandAll(GameState state) =>
        state.Algorithms.Aggregate(1.0, (m, id) => m * (C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) ? a.N("demandAll") ?? 1 : 1));

    static readonly Dictionary<string, Dictionary<string, double>> CHARTER_FOCUS = new()
    {
        ["frontier"] = new() { ["frontier"] = 1.5 },
        ["trust"] = new() { ["enterprise"] = 2, ["government"] = 1.5 },
        ["market"] = new() { ["consumer"] = 1.5, ["developer"] = 1.2 },
        ["covert"] = new(),
        ["commons"] = new() { ["developer"] = 2, ["consumer"] = 0.8 },
    };

    public static PullInput RivalPullInput(GameState state, string id, double score, double taste)
    {
        var c = RivalCharter(id, state.Date);
        string? main = c?.Main;
        double year = YearOf(state.Date);
        return new PullInput(
            ToIq(score),
            1 + RIVAL_FEATURE_GROWTH * RaceProgress(state),
            taste,
            year >= 2020,
            main == "commons",
            main == "trust" && year >= 2023,
            year >= 2022,
            main == "trust" ? 70 : main == "frontier" ? 40 : 50,
            0,
            state.Strat?.RivalStanding.TryGetValue(id, out var st) == true ? st : RivalRestStanding(id, state.Date),
            main == "trust",
            main == "market" ? 0.85 : 1,
            main is not null ? CHARTER_FOCUS[main] : []);
    }

    public static Dictionary<string, double> SegTotals(GameState state, Model? extra = null, Func<GameState, string, Dictionary<string, double>>? rivalPull = null)
    {
        var output = SEGMENTS.ToDictionary(s => s, _ => 0.0);
        foreach (var m in state.Models)
            if ((m.Released && m.Serving > 0) || m.Id == extra?.Id)
            {
                var x = MyPullInput(state, m);
                foreach (var s in SEGMENTS) output[s] += SegPull(state, x, s);
            }
        if (rivalPull is not null)
            foreach (var r in VisibleRivals(state))
            {
                var p = rivalPull(state, r.Id);
                foreach (var s in SEGMENTS) output[s] += p[s];
            }
        foreach (var p in state.Arena?.Peers ?? [])
            if (!p.Out)
                foreach (var s in SEGMENTS) output[s] += p.Pulls is not null && p.Pulls.TryGetValue(s, out var v) ? v : s == "frontier" ? p.Pull : 0;
        foreach (var s in SEGMENTS) output[s] *= 1 + MARKET_TAIL;
        return output;
    }

    public static (Dictionary<string, double> By, double Total) ShareBySegment(GameState state, Model m, Dictionary<string, double> totals)
    {
        var shares = SegmentShares(state);
        var x = MyPullInput(state, m);
        var by = SEGMENTS.ToDictionary(s => s, s => totals[s] > 0 ? shares[s] * SegPull(state, x, s) / totals[s] : 0);
        return (by, SEGMENTS.Aggregate(0.0, (n, s) => n + by[s]));
    }

    // ---------- Prices ----------

    public static double BestOpenIq(GameState state)
    {
        double mine = state.Models.Where(m => m.Released && m.Open == true).Aggregate(0.0, (n, m) => Math.Max(n, ToIq(m.Score)));
        double peers = (state.Arena?.Peers ?? []).Aggregate(0.0, (n, p) => Math.Max(n, p.Out ? 0 : p.OpenBest ?? 0));
        double rivals = VisibleRivals(state).Aggregate(0.0, (n, r) => RivalCharter(r.Id, state.Date)?.Main == "commons" ? Math.Max(n, ToIq(RivalModel(state, r).Score) * 0.9) : n);
        return Math.Max(mine, Math.Max(peers, rivals));
    }

    public static bool CommonsFloor(GameState state)
    {
        bool mine = state.Models.Any(m => m.Released && m.Open == true && ToIq(m.Score) >= 150) && Has(state, "cm_commons");
        return mine || (state.Arena?.Peers ?? []).Any(p => !p.Out && p.CommonsFloor == true);
    }

    public static double SegPrice(GameState state, Model m, string seg, double? floor = null)
    {
        double fl = floor ?? BestOpenIq(state);
        var tiers = C.List("PRICE_TIERS");
        double low = tiers[^1].D("price");
        if (m.Open == true) return Has(state, "cm_hosting") ? low * 0.5 : 0;
        double iq = ToIq(m.Score);
        double tier = (tiers.FirstOrDefault(t => iq >= t.D("minIq")) ?? tiers[^1]).D("price");
        if (CommonsFloor(state) || ((seg == "consumer" || seg == "developer") && iq <= fl)) tier = low;
        double b = seg == "consumer" ? Math.Min(tier, 0.015) : seg == "developer" ? tier * 0.6 : seg == "enterprise" ? Math.Max(0.02, tier * 2) : seg == "government" ? Math.Max(0.03, tier * 2.5) : tier * 1.3;
        bool war = state.Strat?.PriceWarUntil is string pw && pw.Gt(state.Date);
        return b * (m.Price ?? 1) * (war ? 0.5 : 1) * (Has(state, "mk_freemium") && (seg == "consumer" || seg == "developer") ? 0.85 : 1);
    }

    public static readonly double[] PRICE_RANGE = [0.5, 2];

    public static string? WhyNotSetPrice(GameState state, int modelId, double price)
    {
        if (!Has(state, "mk_pricing")) return "Needs Pricing from the Market skill.";
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        if (m.Open == true) return "Open models are free.";
        if (price < PRICE_RANGE[0] || price > PRICE_RANGE[1]) return $"Between ×{Js.Str(PRICE_RANGE[0])} and ×{Js.Str(PRICE_RANGE[1])}.";
        return null;
    }

    public static GameState SetPrice(GameState state, int modelId, double price)
    {
        if (WhyNotSetPrice(state, modelId, price) is not null) return state;
        return state with { Models = state.Models.Select(m => m.Id == modelId ? m with { Price = price } : m).ToList() };
    }

    // ---------- Product operations ----------

    public const double PRICE_WAR_DAYS = 60;
    public const double DEAL_DAYS = 180;

    public static string? WhyNotPriceWar(GameState state)
    {
        if (!Has(state, "mk_pricewar")) return "Needs Price war from the Market skill.";
        if (!state.Models.Any(m => m.Released && m.Open != true)) return "Release a model first.";
        if (state.Strat.PriceWarUntil is string pw && pw.Gt(state.Date)) return "A price war is already on.";
        return ReadyText(state, "pricewar");
    }

    public static GameState StartPriceWar(GameState state)
    {
        if (WhyNotPriceWar(state) is not null) return state;
        string until = AddDays(state.Date, PRICE_WAR_DAYS);
        return state with
        {
            Strat = state.Strat with { PriceWarUntil = until },
            ReadyOn = state.ReadyOn.With("pricewar", AddDays(state.Date, PRICE_WAR_DAYS + 120)),
            News = AddNews(state, $"{state.CompanyName} has cut its prices in half until {until}. Consumers and developers are flocking to it."),
        };
    }

    public static double DealCost(GameState state) => Js.Round(CompanyValuation(state) * 0.02 / 10_000) * 10_000 + 200_000;

    public static string? WhyNotDeal(GameState state)
    {
        if (!Has(state, "reach3")) return "Needs Distribution deals from the Market skill.";
        if (state.Strat.DealUntil is string du && du.Gt(state.Date)) return $"Your deal runs until {du}.";
        if (!state.Models.Any(m => m.Released)) return "Release a model first.";
        if (state.Cash < DealCost(state)) return "Not enough cash.";
        return null;
    }

    public static GameState DistributionDeal(GameState state)
    {
        if (WhyNotDeal(state) is not null) return state;
        string until = AddDays(state.Date, DEAL_DAYS);
        return state with
        {
            Cash = state.Cash - DealCost(state),
            Strat = state.Strat with { DealUntil = until },
            News = AddNews(state, $"A big platform made {state.CompanyName}'s model its default assistant until {until}."),
        };
    }

    public const double STAKE_STEP = 0.05;

    public static double StakeCost(GameState state, string id) => Js.Round(LabValuation(state, id) * STAKE_STEP * 1.2 / 10_000) * 10_000;

    public static string? WhyNotBuyStake(GameState state, string id)
    {
        if (!Has(state, "mk_takeover")) return "Needs Hostile takeover from the Market skill.";
        if (!LabTargets(state).Any(t => t.Id == id)) return "That lab isn't in the race.";
        if (state.Strat.Stakes.GetValueOrDefault(id) >= 0.5) return "You already own half of it.";
        if (state.Cash < StakeCost(state, id)) return "Not enough cash.";
        return null;
    }

    public static GameState BuyStake(GameState state, string id)
    {
        if (WhyNotBuyStake(state, id) is not null) return state;
        double share = Math.Min(1, state.Strat.Stakes.GetValueOrDefault(id) + STAKE_STEP);
        return state with
        {
            Cash = state.Cash - StakeCost(state, id),
            Strat = state.Strat with { Stakes = state.Strat.Stakes.With(id, share) },
            News = AddNews(state, $"{state.CompanyName} now owns {Js.Str(Js.Round(share * 100))}% of {TargetName(state, id)}."),
        };
    }

    public static double AcquireCost(GameState state, string id) => Js.Round(LabValuation(state, id) * 1.5 * (1 - state.Strat.Stakes.GetValueOrDefault(id)) / 10_000) * 10_000;

    public static string? WhyNotAcquire(GameState state, string id)
    {
        if (!Has(state, "mk_acquire")) return "Needs Acquisitions from the Market skill.";
        var t = LabTargets(state).FirstOrDefault(x => x.Id == id);
        if (t is null) return "That lab isn't in the race.";
        if (state.Arena is null && id == LeadRival(state).Id) return "The lab leading the race won't sell.";
        if (LabValuation(state, id) > CompanyValuation(state) / 5) return "Only a lab worth less than a fifth of you will sell.";
        if (state.Cash < AcquireCost(state, id)) return "Not enough cash.";
        return null;
    }

    public static GameState AcquireLab(GameState state, string id)
    {
        if (WhyNotAcquire(state, id) is not null) return state;
        string name = TargetName(state, id);
        double cost = AcquireCost(state, id);
        string text = $"{state.CompanyName} bought {name} for {FmtMoney(cost)}.";
        var output = state with { Cash = state.Cash - cost, News = AddNews(state, text), Strat = state.Strat with { Stakes = state.Strat.Stakes.With(id, 1) } };
        if (state.Arena is not null) output.ArenaHits = (state.ArenaHits ?? []).Plus(new ArenaHit { Lab = id, Text = $"{name} was bought by {state.CompanyName}." });
        else output.TakenLabs = state.TakenLabs.Plus(id);
        return output;
    }

    // ---------- Government: standing, bills, laws ----------

    public static bool LawOn(GameState state, string law) => state.Strat?.Laws.Contains(law) == true;

    public static double RivalRestStanding(string id, string date)
    {
        string? main = RivalCharter(id, date)?.Main;
        return main == "trust" ? 60 : main == "commons" ? 45 : main == "market" ? 40 : main == "frontier" ? 35 : 25;
    }

    public static double RestingStanding(GameState state)
    {
        var e = Effort(state);
        int cert = state.Models.Count(m => m.Certified == true && m.Released);
        return Clamp(
            25 + Math.Min(25, e.Get("policy") * 1.5) + (Has(state, "tp_rsp") && !state.Strat.RspBroken ? 10 : 0) + Math.Min(15, cert * 5) + Math.Min(10, Math.Max(0, AlignLevel(state) - 1) * 2) - (Has(state, "fr_crunch") ? 5 : 0),
            0,
            95);
    }

    public static double MoveStanding(GameState state, double delta) => Clamp((state.Strat?.Standing ?? 30) + delta, 0, 100);

    public static double BriefCost(GameState state) => 150_000 * (1 + CompanyStage(state));

    public static string? WhyNotBrief(GameState state)
    {
        if (!Has(state, "tp_policy")) return "Needs Policy office from Trust and Policy.";
        if (!state.Models.Any(m => m.Tested is not null)) return "Test a model's alignment first: that's what you brief them on.";
        if (state.Cash < BriefCost(state)) return "Not enough cash.";
        return ReadyText(state, "brief");
    }

    public static GameState BriefGovernment(GameState state)
    {
        if (WhyNotBrief(state) is not null) return state;
        double tested = state.Models.Where(m => m.Tested is not null).Max(m => m.Tested!.Value);
        double gain = Js.Round(3 + tested / 15);
        return state with
        {
            Cash = state.Cash - BriefCost(state),
            Strat = state.Strat with { Standing = MoveStanding(state, gain), LastBrief = state.Date },
            ReadyOn = state.ReadyOn.With("brief", AddDays(state.Date, 60)),
            News = AddNews(state, $"You briefed officials in Washington on your models. Standing +{Js.Str(gain)}."),
        };
    }

    public static double CertifyCost(GameState state) => 300_000 * (1 + CompanyStage(state));

    public static string? WhyNotCertify(GameState state, int modelId)
    {
        if (!Has(state, "tp_audits")) return "Needs Third-party audits from Trust and Policy.";
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        if (m.Certified == true) return "Already certified.";
        if (m.Tested is null) return "Test its alignment first.";
        if (m.Flagged || m.Tested < 60) return "It has to look at least 60% aligned in its last test.";
        if (state.Cash < CertifyCost(state)) return "Not enough cash.";
        return null;
    }

    public static GameState CertifyModel(GameState state, int modelId)
    {
        if (WhyNotCertify(state, modelId) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        return state with
        {
            Cash = state.Cash - CertifyCost(state),
            Models = state.Models.Select(x => x.Id == modelId ? x with { Certified = true } : x).ToList(),
            Strat = state.Strat with { Standing = MoveStanding(state, 3) },
            News = AddNews(state, $"{m.Name} passed its audit and is certified. Enterprise and government buyers can use it. Standing +3."),
        };
    }

    static bool WindowOpen(GameState state) => state.Strat.WindowUntil is string w && w.Gt(state.Date);

    public static double BillCost(GameState state) => Js.Round(1_000_000 * (1 + CompanyStage(state)) / (WindowOpen(state) ? 2 : 1));

    public static string? WhyNotPropose(GameState state, string law)
    {
        var def = Law(law);
        if (law == "open_ban" ? !Has(state, "mk_assoc") && !Has(state, "tp_lobby") : !Has(state, "tp_lobby")) return law == "open_ban" ? "Needs Lobbying for bills or Industry association." : "Needs Lobbying for bills from Trust and Policy.";
        if (law == "treaty" && !Has(state, "tp_authority")) return "Needs Global AI authority from Trust and Policy.";
        string? needs = def.Sn("needs");
        if (!string.IsNullOrEmpty(needs) && !LawOn(state, needs)) return $"{Law(needs).S("name")} has to be law first.";
        if (LawOn(state, law)) return "That's already law.";
        if (state.Strat.Bills.Any(b => b.Law == law)) return "That bill is already in Congress.";
        if (state.Strat.Bills.Any(b => b.By == SelfId(state))) return "You already have a bill in Congress.";
        if (state.Strat.Standing < C.Num("PROPOSE_STANDING")) return $"Needs standing of {Js.Str(C.Num("PROPOSE_STANDING"))}.";
        if (state.Cash < BillCost(state)) return "Not enough cash.";
        return null;
    }

    public static GameState ProposeBill(GameState state, string law)
    {
        if (WhyNotPropose(state, law) is not null) return state;
        var bill = new Bill { Law = law, By = SelfId(state), ByName = state.CompanyName, Support = 5, Opposition = 0, Ends = AddDays(state.Date, C.Num("BILL_DAYS")) };
        return state with
        {
            Cash = state.Cash - BillCost(state),
            Strat = state.Strat with { Bills = state.Strat.Bills.Plus(bill) },
            News = AddNews(state, $"{state.CompanyName} proposed a bill: {Law(law).S("name")}. Congress votes on {bill.Ends}."),
        };
    }

    public static double LobbyCost(GameState state) => 500_000 * (1 + CompanyStage(state));

    public static double LobbyPower(GameState state, bool against) => 8 * (1 + state.Strat.Standing / 100) * (against && Has(state, "compliance3") ? 2 : 1);

    public static string? WhyNotLobby(GameState state, string law, bool against)
    {
        if (against ? !Has(state, "mk_assoc") : !Has(state, "tp_lobby")) return against ? "Needs Industry association from the Market skill." : "Needs Lobbying for bills from Trust and Policy.";
        if (!state.Strat.Bills.Any(b => b.Law == law)) return "That bill isn't in Congress.";
        if (state.Cash < LobbyCost(state)) return "Not enough cash.";
        return ReadyText(state, $"lobby:{law}");
    }

    public static GameState LobbyBill(GameState state, string law, bool against)
    {
        if (WhyNotLobby(state, law, against) is not null) return state;
        double n = LobbyPower(state, against);
        var output = state with { Cash = state.Cash - LobbyCost(state), ReadyOn = state.ReadyOn.With($"lobby:{law}", AddDays(state.Date, 14)) };
        if (state.Arena is not null)
        {
            var p = state.Strat.BillPush.GetValueOrDefault(law) ?? new BillPush { S = 0, O = 0 };
            output.Strat = state.Strat with { BillPush = state.Strat.BillPush.With(law, against ? p with { O = p.O + n } : p with { S = p.S + n }) };
        }
        else output.Strat = state.Strat with { Bills = state.Strat.Bills.Select(b => b.Law == law ? (against ? b with { Opposition = b.Opposition + n } : b with { Support = b.Support + n }) : b).ToList() };
        output.News = AddNews(state, $"You lobbied {(against ? "against" : "for")} {Law(law).S("name")}.");
        return output;
    }

    public static double DailyBillPush(GameState state) =>
        state.Strat.Standing / 100 * (1 + Effort(state).Get("policy") * 0.05) * (WindowOpen(state) ? 2 : 1) * (Has(state, "tp_authority") ? 1.5 : 1);

    public static (List<Bill> Bills, List<Bill> Passed, List<Bill> Failed) SettleBills(List<Bill> bills, List<string> laws, string date)
    {
        var due = bills.Where(b => b.Ends.Le(date)).ToList();
        var passed = due.Where(b => b.Support > b.Opposition + C.Num("BILL_RESISTANCE") && !laws.Contains(b.Law)).ToList();
        return (bills.Where(b => b.Ends.Gt(date)).ToList(), passed, due.Where(b => !passed.Contains(b)).ToList());
    }

    public static void ApplyPassed(GameState next, List<Bill> passed, List<Bill> failed)
    {
        foreach (var b in passed)
        {
            var law = Law(b.Law);
            next.Strat.Laws = next.Strat.Laws.Plus(b.Law);
            next.Strat.LawDates = next.Strat.LawDates.With(b.Law, next.Date);
            if (b.Law == "treaty") next.Strat.TreatyBy = b.By;
            next.News = AddNews(next, $"Congress passed {law.S("name")}, proposed by {b.ByName}. {law.S("text")}");
            next.Popups = next.Popups.Plus(new Popup { Kind = "paper", Paper = "The Washington Ledger", Title = $"Congress passes {law.S("name")}", Deck = $"Proposed by {b.ByName}", Text = law.S("text") });
        }
        foreach (var b in failed) next.News = AddNews(next, $"{Law(b.Law).S("name")} failed in Congress.");
    }

    // ---------- Evidence ----------

    public const double EVIDENCE_DAYS = 365;

    public static double EvidenceOn(GameState state, string id) => state.Strat.Evidence.Where(e => e.Against == id).Aggregate(0.0, (n, e) => n + e.Weight);

    static List<Evidence> AddEvidence(List<Evidence> list, Evidence e) => list.Prepend(e, 60);

    /// <summary><c>{ ...state, ...exposed(state, ...) }</c></summary>
    static GameState Exposed(GameState state, string holder, string text, double weight)
    {
        var e = new Evidence { Against = SelfId(state), Holder = holder, Text = text, Weight = weight, Date = state.Date };
        if (state.Arena is not null) return state with { Strat = state.Strat with { Outbox = state.Strat.Outbox.Plus(Msg(state, holder, "evidence", weight, text)) } };
        return state with { Strat = state.Strat with { Exposure = AddEvidence(state.Strat.Exposure, e) } };
    }

    static LabMsg Msg(GameState state, string to, string kind, double amount, string text) =>
        new() { To = to, From = SelfId(state), FromName = state.CompanyName, Kind = kind, Amount = amount, Text = text };

    public static double TipPower(GameState state) =>
        Clamp(state.Strat.Standing / 50, 0.5, 2) * (Has(state, "tp_revolving") ? 2 : 1) * (Has(state, "cv_leak") ? 2.5 : 1);

    public static string? WhyNotTip(GameState state, string id)
    {
        if (!LabTargets(state).Any(t => t.Id == id)) return "That lab isn't in the race.";
        if (EvidenceOn(state, id) <= 0) return "You have no evidence on them.";
        return ReadyText(state, $"tip:{id}");
    }

    public static GameState TipLab(GameState state, string id)
    {
        if (WhyNotTip(state, id) is not null) return state;
        double weight = Js.Round(EvidenceOn(state, id) * TipPower(state));
        string name = TargetName(state, id);
        var output = state with
        {
            ReadyOn = state.ReadyOn.With($"tip:{id}", AddDays(state.Date, 30)),
            Strat = state.Strat with { Evidence = state.Strat.Evidence.Where(e => e.Against != id).ToList(), Kompromat = state.Strat.Kompromat.Where(kv => kv.Key != id).ToDictionary(kv => kv.Key, kv => kv.Value) },
            News = AddNews(state, $"You passed your evidence on {name} to the government."),
        };
        if (state.Arena is not null) output.Strat.Outbox = output.Strat.Outbox.Plus(Msg(state, id, "tip", weight, $"{state.CompanyName} passed evidence on you to the government."));
        else
        {
            bool lead = id == state.Race.Lead && state.Date.Lt(state.Race.SiDate);
            output.RivalHit = state.RivalHit.With(id, AddDays(state.Date, 120));
            output.Strat.RivalStanding = state.Strat.RivalStanding.With(id, Clamp((state.Strat.RivalStanding.TryGetValue(id, out var rs) ? rs : RivalRestStanding(id, state.Date)) - weight, 0, 100));
            if (lead) output.Race = state.Race with { SiDate = AddDays(state.Race.SiDate, Js.Round(weight / 2)) };
            output.News = AddNews(output, $"Federal agents are looking into {name}.{(lead ? $" Its work slows by about {Js.Str(Js.Round(weight / 2))} days." : "")}");
        }
        return output;
    }

    // ---------- Other labs ----------

    public static List<LabTarget> LabTargets(GameState state)
    {
        if (state.Arena is not null) return state.Arena.Peers.Where(p => !p.Out).Select(p => new LabTarget(p.Id, p.Name, p.Color, true)).ToList();
        return VisibleRivals(state).Select(r => new LabTarget(r.Id, r.S("name"), r.S("color"), false)).ToList();
    }

    public static string TargetName(GameState state, string id) =>
        state.Arena?.Peers.FirstOrDefault(p => p.Id == id)?.Name ?? (C.Map("RIVAL_BY_ID").TryGetValue(id, out var r) ? r.S("name") : id);

    public static double TargetSecurity(GameState state, string id)
    {
        var p = state.Arena?.Peers.FirstOrDefault(x => x.Id == id);
        if (p is not null) return p.Security ?? 0.1;
        return RivalSecurity(state, id);
    }

    static double TargetTop(GameState state, string id)
    {
        var p = state.Arena?.Peers.FirstOrDefault(x => x.Id == id);
        if (p is not null) return p.Best?.Score ?? 0;
        return C.Map("RIVAL_BY_ID").TryGetValue(id, out var r) ? RivalModel(state, r).Score : 0;
    }

    // ---------- Operations between labs ----------

    public static readonly Dictionary<string, ContactOpDef> CONTACT_OPS = new()
    {
        ["scout"] = new("Scout the lab", null, 100_000, 0.65, 30, 0.05, 4, "Find out its charter, its smartest model, its standing and whether a training run is going."),
        ["dirt"] = new("Dig up dirt", "oppo", 150_000, 0.5, 45, 0.1, 6, "Find something the government would want to see. Evidence you hold for a year."),
        ["insider"] = new("Plant an insider", "cv_insider", 400_000, 0.4, 120, 0.15, 12, "A mole inside: you always know their plans, and every other operation against them is 45 points likelier to work."),
        ["research"] = new("Steal research", "cv_research", 300_000, 0.4, 60, 0.2, 10, "Take a share of their Machine learning points."),
        ["data"] = new("Steal data", "cv_data", 250_000, 0.45, 60, 0.2, 8, "Copy a share of their training data."),
        ["weights"] = new("Weight theft", "cv_weights", 2_000_000, 0.2, 180, 0.3, 25, "Copy their best model, at 95 to 100% of its intelligence. Harder against good security."),
        ["poison"] = new("Poison a training run", "cv_poison", 1_000_000, 0.25, 120, 0.25, 20, "Their running pretraining run comes out weaker, or quietly misaligned."),
        ["hack"] = new("Hack their servers", "sabotage1", 500_000, 0.3, 90, 0.2, 12, "Take their systems down: they lose users, and a scripted lab loses time."),
        ["kompromat"] = new("Kompromat", "cv_kompromat", 500_000, 0.6, 90, 0, 15, "Use 20 or more evidence to make them pay you off. Hold kompromat on every lab for 90 days to win."),
    };

    public static readonly string[] CONTACT_OP_IDS = [.. CONTACT_OPS.Keys];

    public static double ContactCost(GameState state, string op) => CONTACT_OPS[op].Cost * (1 + CompanyStage(state)) * COVERT_OP_COST_MULT;

    public static double ContactChance(GameState state, string id, string op)
    {
        double insider = state.Strat.Insiders.ContainsKey(id) && !string.IsNullOrEmpty(state.Strat.Insiders[id]) ? 0.45 : 0;
        double weights = op == "weights" ? TargetSecurity(state, id) : 0;
        return Clamp(CovertChance(state, CONTACT_OPS[op].Base) + insider - TargetSecurity(state, id) / 4 - weights / 2, 0.05, COVERT_CHANCE_CAP);
    }

    public static double TraceChance(GameState state, string op) =>
        Math.Max(0, (CONTACT_OPS[op].Trace / 2 - (Has(state, "cutouts") ? 0.3 : 0)) * (Has(state, "cv_deepcover") ? 1.0 / 27 : 1));

    public const double KOMPROMAT_EVIDENCE = 20;
    public const double PUPPET_DAYS = 90;

    public static string? WhyNotContact(GameState state, string id, string op)
    {
        var def = CONTACT_OPS[op];
        if (!SpiesOpen(state)) return "Hire a secret operator first.";
        if (def.Skill is not null && !Has(state, def.Skill)) return $"Needs {(C.Map("ALGORITHM_BY_ID").TryGetValue(def.Skill, out var a) ? a.S("name") : def.Skill)} from the Covert skill.";
        if (!LabTargets(state).Any(t => t.Id == id)) return "That lab isn't in the race.";
        if (op != "scout" && !CanCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
        if (op == "weights" && TargetTop(state, id) <= 0) return "They have no model to take.";
        if (op == "insider" && !string.IsNullOrEmpty(state.Strat.Insiders.GetValueOrDefault(id))) return "You already have someone inside.";
        if (op == "poison")
        {
            var p = state.Arena?.Peers.FirstOrDefault(x => x.Id == id);
            if (p is not null && p.Training != true) return "They have no training run going.";
        }
        if (op == "kompromat" && EvidenceOn(state, id) < KOMPROMAT_EVIDENCE) return $"Needs {Js.Str(KOMPROMAT_EVIDENCE)} evidence on them (you have {Js.Str(Js.Round(EvidenceOn(state, id)))}).";
        if (state.Cash < ContactCost(state, op)) return "Not enough cash.";
        return ReadyText(state, $"op:{id}:{op}");
    }

    public static GameState ContactOp(GameState state, string id, string op)
    {
        if (WhyNotContact(state, id, op) is not null) return state;
        var def = CONTACT_OPS[op];
        string name = TargetName(state, id);
        var peer = state.Arena?.Peers.FirstOrDefault(p => p.Id == id);
        int seed = state.Seed;
        double roll = Rand.Draw(ref seed), traced = Rand.Draw(ref seed), luck = Rand.Draw(ref seed);
        var output = state with { Seed = seed, Cash = state.Cash - ContactCost(state, op), ReadyOn = state.ReadyOn.With($"op:{id}:{op}", AddDays(state.Date, Js.Round(def.Cooldown * COVERT_COOLDOWN_MULT))), Strat = state.Strat with { } };
        if (roll >= ContactChance(state, id, op))
        {
            output.Approval = MoveApproval(output.Approval, -Js.Round(def.Heat / 3));
            output.Strat.Standing = MoveStanding(output, -Js.Round(def.Heat / 2));
            if (state.Arena is null) output.RivalGrudge = Grudge(state, id);
            output = WithHarm(output, def.Heat / 2, $"{name} caught your people trying to {def.Name.ToLowerInvariant()}.");
            output = Exposed(output, id, $"Caught trying to {def.Name.ToLowerInvariant()} at {name}", def.Heat);
            return output;
        }
        var lines = new List<string>();
        void outbox(string kind, double amount, string text) => output.Strat = output.Strat with { Outbox = output.Strat.Outbox.Plus(Msg(output, id, kind, amount, text)) };
        switch (op)
        {
            case "scout":
            {
                output.Strat.Known = output.Strat.Known.Contains(id) ? output.Strat.Known.ToList() : output.Strat.Known.Plus(id);
                var c = peer?.Charter ?? RivalCharter(id, state.Date);
                lines.Add(c is not null ? $"Their charter: {Doctrine(c.Main).S("name")}{(c.Ally is not null ? $" with {Doctrine(c.Ally).S("name")}" : "")}." : "They haven't picked a charter.");
                double top = peer is not null ? peer.Top ?? 0 : TargetTop(state, id);
                lines.Add(top > 0 ? $"Their smartest model is at intelligence {Js.Str(Js.Round(ToIq(top)))}." : "They have no model yet.");
                if (peer is not null)
                {
                    lines.Add(peer.Training == true ? "A pretraining run is going." : "No training run is going.");
                    lines.Add($"Standing with the government: {Js.Str(Js.Round(peer.Standing ?? 30))}.");
                }
                else lines.Add($"Standing with the government: {Js.Str(Js.Round(output.Strat.RivalStanding.TryGetValue(id, out var rs) ? rs : RivalRestStanding(id, state.Date)))}.");
                break;
            }
            case "dirt":
            {
                double w = 6 + Js.Round(luck * 8);
                output.Strat.Evidence = AddEvidence(output.Strat.Evidence, new Evidence { Against = id, Holder = SelfId(state), Text = $"Dirt on {name}", Weight = w, Date = state.Date });
                lines.Add($"You found something on {name}: evidence worth {Js.Str(w)}.");
                break;
            }
            case "insider":
                output.Strat.Insiders = output.Strat.Insiders.With(id, state.Date);
                output.Strat.Known = output.Strat.Known.Contains(id) ? output.Strat.Known.ToList() : output.Strat.Known.Plus(id);
                lines.Add($"You have someone inside {name} now.");
                break;
            case "research":
            {
                double take = peer is not null ? Math.Max(60, (peer.Points ?? 0) * 0.45) : Math.Max(150, state.Points.GetValueOrDefault("ml") * 0.9 + 600 * (1 + CompanyStage(state)));
                output.Points = output.Points.With("ml", output.Points.GetValueOrDefault("ml") + take);
                if (peer is not null) outbox("points", 0.45, "Someone walked off with your research notes.");
                lines.Add($"Your people came back with {Js.Locale(Js.Round(take))} Machine learning points of {name}'s research.");
                break;
            }
            case "data":
            {
                double theirs = peer is not null ? peer.Data ?? 0 : 5 * Math.Pow(2, Math.Max(0, YearOf(state.Date) - 2017));
                double take = Math.Max(1, theirs * 0.6);
                output.Data += take;
                lines.Add($"You copied {Js.Locale(Js.Round(take))} TB of {name}'s training data.");
                break;
            }
            case "weights":
            {
                double top = TargetTop(state, id);
                bool honeypot = peer?.Honeypot ?? false;
                double score = honeypot ? top * 0.5 : FromIq(ToIq(top) * (0.95 + 0.05 * luck));
                int mid = output.Models.Aggregate(0, (n, m) => Math.Max(n, m.Id)) + 1;
                string theirName = peer?.Best?.Name ?? RivalModel(state, C.Map("RIVAL_BY_ID")[id]).Name;
                var model = new Model
                {
                    Id = mid, Name = $"{theirName} (copied)", Score = score, Alignment = 55, Facade = 55, Risk = 0.25, Roll = 1, TrainedOn = state.Date, Released = false, Misaligned = false,
                    Size = "large", Serving = 0, Users = 0, Incidents = 0, Features = [], Post = [], Stage = "post", Tested = null, Flagged = false, Rounds = 0, Quantized = false,
                };
                output.Models = [model, .. output.Models];
                lines.Add(honeypot ? $"You copied {name}'s model, but it's a decoy: half as smart, and they know it was you." : $"You copied {name}'s best model onto your servers.");
                if (honeypot) output = Exposed(output, id, $"Stole {name}'s weights", def.Heat);
                break;
            }
            case "poison":
            {
                if (peer is not null) outbox("poison", 1, "Your pretraining run was tampered with.");
                else
                {
                    bool lead = id == state.Race.Lead && state.Date.Lt(state.Race.SiDate);
                    if (lead) output.Race = state.Race with { SiDate = AddDays(state.Race.SiDate, 90) };
                    output.RivalHit = state.RivalHit.With(id, AddDays(state.Date, 180));
                }
                lines.Add($"{name}'s next model will come out weaker than they expect.");
                break;
            }
            case "hack":
            {
                if (peer is not null) outbox("users", 0.5, "Your servers went down for days. Users left.");
                else
                {
                    bool lead = id == state.Race.Lead && state.Date.Lt(state.Race.SiDate);
                    if (lead) output.Race = state.Race with { SiDate = AddDays(state.Race.SiDate, 25) };
                    output.RivalHit = state.RivalHit.With(id, AddDays(state.Date, 60));
                }
                lines.Add($"{name}'s servers went down, and nobody can say why.");
                break;
            }
            case "kompromat":
            {
                double pay = Js.Round(LabValuation(state, id) * 0.06 / 10_000) * 10_000;
                output.Cash += pay;
                output.Strat.Kompromat = output.Strat.Kompromat.With(id, state.Date);
                if (peer is not null) outbox("pay", pay, $"{state.CompanyName} has something on you. You paid {FmtMoney(pay)} to keep it quiet.");
                lines.Add($"{name} paid {FmtMoney(pay)} to keep what you have quiet. You hold kompromat on them.");
                break;
            }
        }
        if (traced < TraceChance(state, op))
        {
            output = Exposed(output, id, $"{def.Name} at {name}, traced to you", Js.Round(def.Heat / 2));
            output.Strat.Standing = MoveStanding(output, -3);
            lines.Add("They traced it back to you.");
        }
        output.News = AddNews(output, $"{def.Name} against {name}: {lines[0]}");
        output.Popups = output.Popups.Plus(new Popup { Kind = "event", Title = $"{def.Name}: {name}", Text = string.Join(" ", lines) });
        return output;
    }

    /// <summary>A message from another lab arrives (Vanilla).</summary>
    public static GameState ReceiveMsg(GameState state, LabMsg m)
    {
        var output = state with { Strat = state.Strat with { } };
        switch (m.Kind)
        {
            case "evidence":
                output.Strat.Evidence = AddEvidence(output.Strat.Evidence, new Evidence { Against = m.From, Holder = SelfId(state), Text = m.Text, Weight = m.Amount, Date = state.Date });
                output.News = AddNews(output, $"You have evidence on {m.FromName}: {m.Text}.");
                return output;
            case "tip":
            {
                var r = output with { };
                AddScrutiny(r, output, m.Amount, m.Text);
                r.Strat = output.Strat with { Standing = MoveStanding(output, -m.Amount / 2) };
                r.News = AddNews(output, $"{m.Text} Scrutiny +{Js.Str(Js.Round(m.Amount))}.");
                return r;
            }
            case "points":
                output.Points = output.Points.With("ml", output.Points.GetValueOrDefault("ml") * (1 - m.Amount));
                break;
            case "users":
                output.Models = output.Models.Select(x => x with { Users = x.Users * (1 - m.Amount) }).ToList();
                break;
            case "poison":
                output.Strat.Poisoned = output.Training is not null && output.Training.Kind != "post";
                break;
            case "pay":
                output.Cash -= m.Amount;
                break;
            case "gift":
                output.Data += m.Amount;
                break;
            default:
                return state;
        }
        output.News = AddNews(output, m.Text);
        return output;
    }

    // ---------- Commons ----------

    public static string? WhyNotOpenRelease(GameState state, Model m)
    {
        if (!Has(state, "cm_weights")) return "Needs Open weights from the Commons skill.";
        if (LawOn(state, "open_ban") && ToIq(m.Score) >= 60 && !Has(state, "cm_commons")) return "The open weights ban makes that illegal.";
        if (ToIq(m.Score) >= 150 && !Has(state, "cm_commons")) return "Releasing an AGI's weights needs The commons.";
        return null;
    }

    public static double OpenUsers(GameState state) => state.Models.Where(m => m.Released && m.Open == true).Aggregate(0.0, (n, m) => n + ModelServed(state, m));

    public static double CommunityPoints(GameState state) => OpenUsers(state) / 1e6 * 0.5 * (Has(state, "cm_research") ? 3 : 1) * (Has(state, "cm_hub") ? 1.5 : 1);

    public static double DatasetShare(GameState state) => Js.Round(state.Data * 0.2);

    public static string? WhyNotReleaseDataset(GameState state)
    {
        if (!Has(state, "cm_datasets")) return "Needs Open datasets from the Commons skill.";
        if (state.Data < 5) return "Not enough data to share.";
        return ReadyText(state, "dataset");
    }

    public static GameState ReleaseDataset(GameState state)
    {
        if (WhyNotReleaseDataset(state) is not null) return state;
        double tb = DatasetShare(state);
        var output = state with
        {
            Approval = MoveApproval(state.Approval, 3),
            Points = state.Points.With("commons", state.Points.GetValueOrDefault("commons") + tb * 2),
            Strat = state.Strat with { Standing = MoveStanding(state, 2) },
            ReadyOn = state.ReadyOn.With("dataset", AddDays(state.Date, 120)),
            News = AddNews(state, $"{state.CompanyName} released {Js.Locale(tb)} TB of training data for anyone to use. Approval +3."),
        };
        if (state.Arena is not null)
            output.Strat.Outbox = [.. output.Strat.Outbox, .. LabTargets(state).Select(t => Msg(state, t.Id, "gift", tb * 0.5, $"You took {Js.Str(Js.Round(tb * 0.5))} TB from {state.CompanyName}'s open dataset."))];
        return output;
    }

    public static double PaperCost(GameState state) => 100 * Math.Pow(1 + CompanyStage(state), 2);

    public static string? WhyNotPublish(GameState state)
    {
        if (!Has(state, "cm_openresearch")) return "Needs Open research from the Commons skill.";
        if (state.Points.GetValueOrDefault("ml") < PaperCost(state)) return $"Needs {Js.Locale(PaperCost(state))} Machine learning points.";
        return ReadyText(state, "paper");
    }

    public static GameState PublishResearch(GameState state)
    {
        if (WhyNotPublish(state) is not null) return state;
        double cost = PaperCost(state);
        return state with
        {
            Points = state.Points.With("ml", state.Points.GetValueOrDefault("ml") - cost).With("commons", state.Points.GetValueOrDefault("commons") + cost * 1.5),
            Approval = MoveApproval(state.Approval, 2),
            Strat = state.Strat with { Standing = MoveStanding(state, 2) },
            ReadyOn = state.ReadyOn.With("paper", AddDays(state.Date, 90)),
            News = AddNews(state, $"{state.CompanyName} published a research paper. Approval +2, standing +2."),
        };
    }

    // ---------- Victories ----------

    public const double COMMONS_SHARE = 0.6;
    public const double COMMONS_DAYS = 180;
    public const double TREATY_DAYS = 180;
    public const double TREATY_STANDING = 60;

    static List<string> LiveOthers(GameState state) => LabTargets(state).Select(t => t.Id).ToList();

    static List<double> OthersStanding(GameState state)
    {
        if (state.Arena is not null) return state.Arena.Peers.Where(p => !p.Out).Select(p => p.Standing ?? 30).ToList();
        return VisibleRivals(state).Select(r => state.Strat.RivalStanding.TryGetValue(r.Id, out var v) ? v : RivalRestStanding(r.Id, state.Date)).ToList();
    }

    public static List<VictoryProgress> GetVictoryProgress(GameState state)
    {
        var s = state.Strat;
        var others = LiveOthers(state);
        bool mineTreaty = s.Laws.Contains("treaty") && s.TreatyBy == SelfId(state);
        double treatyDays = mineTreaty ? DaysBetween(s.LawDates.GetValueOrDefault("treaty") ?? state.Date, state.Date) : 0;
        bool topStanding = s.Standing >= Ts.Max(OthersStanding(state).Prepend(TREATY_STANDING));
        double stakes = others.Count > 0 ? others.Aggregate(0.0, (n, id) => n + Math.Min(1, s.Stakes.GetValueOrDefault(id) / 0.5)) / others.Count : 0;
        double share = OpenUsers(state) / Math.Max(1, state.AiUsers * 1e6);
        int held = others.Count(id => KompromatHeld(state, id));
        return
        [
            new("treaty", "trust", "The Treaty", $"Propose the treaty and get it passed, then keep the highest standing (at least {Js.Str(TREATY_STANDING)}) for {Js.Str(TREATY_DAYS)} days.{(treatyDays != 0 ? $" {Js.Str(treatyDays)} days so far{(topStanding ? "" : ", but someone's standing is higher than yours")}." : "")}", mineTreaty ? Clamp(treatyDays / TREATY_DAYS, 0, 1) : s.Laws.Contains("licensing") ? 0.25 : 0),
            new("buyout", "market", "The Buyout", $"Own half of every other lab still in the race ({others.Count(id => s.Stakes.GetValueOrDefault(id) >= 0.5)} of {others.Count}).", stakes),
            new("puppet", "covert", "Puppet master", $"Hold kompromat on every other lab at once for {Js.Str(PUPPET_DAYS)} days ({held} of {others.Count}{(s.Victory.Puppet != 0 ? $", {Js.Str(s.Victory.Puppet)} days" : "")}).", s.Victory.Puppet != 0 ? s.Victory.Puppet / PUPPET_DAYS : others.Count > 0 ? (double)held / others.Count / 2 : 0),
            new("commons", "commons", "The Commons", $"Your open models serve {Js.Str(Js.Round(COMMONS_SHARE * 100))}% of AI users for {Js.Str(COMMONS_DAYS)} days, with Commons as your main doctrine (now {Js.Str(Js.Round(share * 100))}%{(s.Victory.Commons != 0 ? $", {Js.Str(s.Victory.Commons)} days" : "")}).", s.Victory.Commons != 0 ? s.Victory.Commons / COMMONS_DAYS : Clamp(share / COMMONS_SHARE, 0, 1) / 2),
        ];
    }

    public static bool KompromatHeld(GameState state, string id) =>
        !string.IsNullOrEmpty(state.Strat.Kompromat.GetValueOrDefault(id)) && EvidenceOn(state, id) >= KOMPROMAT_EVIDENCE;

    static void Win(GameState next, string text)
    {
        next.GameOver = new GameOver { Date = next.Date, Text = text, Won = true };
        next.News = AddNews(next, text);
    }

    public static string? WhyNotGooCharter(GameState state) => CharterHas(state, "frontier") ? null : "Only a lab with Frontier in its charter would release grey goo.";

    public static string? WhyNotVirusCharter(GameState state) => CharterHas(state, "covert") ? null : "Only a lab with Covert in its charter would build a virus.";

    public static double MatrixCostMult(GameState state) => MainDoctrine(state) == "commons" ? 0.5 : 1;

    public static bool AscensionAllowed(GameState state)
    {
        if (!C.Flag("ASCENSION_NEEDS_TREATY") || state.Arena is not null) return true;
        return LawOn(state, "treaty") && Has(state, "corrigibility");
    }

    // ---------- The day ----------

    public static void StratDay(GameState state, GameState next)
    {
        var s = (next.Strat ?? FreshStrat()) with { };
        next.Strat = s;
        string date = next.Date;
        bool monthly = date[8..] == "01";

        if (s.CharterChange is not null && date.Ge(s.CharterChange.Done))
        {
            s.Charter = s.CharterChange.To;
            s.CharterChange = null;
            next.News = AddNews(next, $"Your new charter is in effect: {Doctrine(s.Charter.Main).S("name")}.");
        }
        if (s.Charter is null && !s.Nudged && state.Arena is null && next.Models.Any(m => m.Released))
        {
            s.Nudged = true;
            next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "Pick a strategy", Text = "Your lab has a model out. Time to decide what kind of lab it is: pick a charter in Skills (a main doctrine and an ally). Its skill trees go all the way up; the others stop at tier 2 and cost more." });
        }

        s.Standing = Clamp(s.Standing + (RestingStanding(next) - s.Standing) * 0.02, 0, 100);
        if (Has(next, "tp_rsp") && !s.RspBroken && monthly) s.Standing = Clamp(s.Standing + 1, 0, 100);

        string cutoff = AddDays(date, -EVIDENCE_DAYS);
        if (s.Evidence.Any(e => e.Date.Lt(cutoff))) s.Evidence = s.Evidence.Where(e => e.Date.Ge(cutoff)).ToList();
        if (s.Exposure.Any(e => e.Date.Lt(cutoff))) s.Exposure = s.Exposure.Where(e => e.Date.Ge(cutoff)).ToList();

        if (next.Arena is null) StoryGovDay(state, next, s, monthly);
        else
        {
            foreach (var b in s.Bills)
                if (b.By == SelfId(next))
                {
                    var p = s.BillPush.GetValueOrDefault(b.Law) ?? new BillPush { S = 0, O = 0 };
                    s.BillPush = s.BillPush.With(b.Law, p with { S = p.S + DailyBillPush(next) });
                }
        }

        if (s.Laws.Contains("treaty") && s.TreatyBy != SelfId(next) && s.Standing < C.Num("LICENCE_STANDING"))
        {
            var best = BestModel(next);
            if (best is not null && ToIq(best.Score) >= 100) AddScrutiny(next, next, 0.5, "Working past the treaty's line without a licence.");
        }

        double community = CommunityPoints(next);
        if (community > 0)
            next.Points = next.Points.With("commons", next.Points.GetValueOrDefault("commons") + community).With("ml", next.Points.GetValueOrDefault("ml") + (Has(next, "cm_research") ? community * 0.5 : 0));
        if (monthly)
        {
            if (Has(next, "cm_foundation"))
            {
                double gift = Js.Round((100_000 * (1 + CompanyStage(next)) + OpenUsers(next) * 0.15) * ApprovalTaste(next.Approval));
                next.Cash += gift;
            }
            if (Has(next, "cm_grants") && MainDoctrine(next) == "commons") next.Cash += 1_000_000 * (1 + CompanyStage(next));
            if (Has(next, "cm_hub") && next.Models.Any(m => m.Open == true && m.Released) && int.Parse(date.Substring(5, 2)) % 3 == 1)
                next.Models = next.Models.Select(m => m.Open == true && m.Released ? m with { Score = FromIq(ToIq(m.Score) * 1.03) } : m).ToList();
            if (Has(next, "tp_tracker"))
                foreach (var b in s.Bills.Where(x => x.By == SelfId(next)).ToList())
                {
                    if (next.Arena is null) s.Bills = s.Bills.Select(x => x.Law == b.Law ? x with { Support = x.Support + 4 } : x).ToList();
                    else
                    {
                        var p = s.BillPush.GetValueOrDefault(b.Law) ?? new BillPush { S = 0, O = 0 };
                        s.BillPush = s.BillPush.With(b.Law, p with { S = p.S + 4 });
                    }
                }
            if (Has(next, "mk_usage"))
            {
                double users = next.Models.Aggregate(0.0, (n, m) => n + ModelServed(next, m));
                next.Data += users / 1e6 * 0.6 * (LawOn(next, "data_privacy") ? 0.5 : 1);
            }
            if (Has(next, "tp_whistle"))
            {
                double r = Roll(next);
                var reckless = LabTargets(next).Where(t =>
                {
                    var c = next.Arena is not null ? next.Arena.Peers.FirstOrDefault(p => p.Id == t.Id)?.Charter : RivalCharter(t.Id, date);
                    return c?.Main == "frontier" || c?.Main == "covert" || c?.Ally == "frontier";
                }).ToList();
                if (reckless.Count > 0 && r < 0.35)
                {
                    var t = reckless[(int)(Math.Floor(r * 1000) % reckless.Count)];
                    s.Evidence = AddEvidence(s.Evidence, new Evidence { Against = t.Id, Holder = SelfId(next), Text = $"A whistleblower from {t.Name}", Weight = 8, Date = date });
                    next.News = AddNews(next, $"A whistleblower from {t.Name} came to you with evidence.");
                }
            }
            foreach (var id in s.Insiders.Keys.ToList())
            {
                double r = Roll(next);
                if (r >= 0.08) continue;
                s.Insiders = s.Insiders.Without(id);
                string text = $"An insider at {TargetName(next, id)}";
                if (next.Arena is not null) s.Outbox = s.Outbox.Plus(Msg(next, id, "evidence", 12, text));
                else s.Exposure = AddEvidence(s.Exposure, new Evidence { Against = SelfId(next), Holder = id, Text = text, Weight = 12, Date = date });
                next.News = AddNews(next, $"{TargetName(next, id)} found your insider.");
            }
        }

        VictoryDay(next, s);
    }

    static void StoryGovDay(GameState state, GameState next, StratState s, bool monthly)
    {
        string date = next.Date;
        var rivals = VisibleRivals(next);
        var rs = new Dictionary<string, double>(s.RivalStanding);
        foreach (var r in rivals)
        {
            double rest = RivalRestStanding(r.Id, date);
            double cur = rs.TryGetValue(r.Id, out var v) ? v : rest;
            rs[r.Id] = cur + (rest - cur) * 0.01;
        }
        s.RivalStanding = rs;
        s.Bills = s.Bills.Select(b =>
        {
            double support = b.Support, opposition = b.Opposition;
            if (b.By == "you") support += DailyBillPush(next);
            else support += 0.5 * (s.WindowUntil is string w && w.Gt(date) ? 2 : 1);
            var hurts = Law(b.Law).Strs("hurts");
            foreach (var r in rivals)
            {
                string? main = RivalCharter(r.Id, date)?.Main;
                if (main is not null && hurts.Contains(main)) opposition += 0.2;
                else if (main == "trust" && b.By != r.Id) support += 0.1;
            }
            return b with { Support = support, Opposition = opposition };
        }).ToList();
        var (bills, passed, failed) = SettleBills(s.Bills, s.Laws, date);
        s.Bills = bills;
        ApplyPassed(next, passed, failed);
        if (monthly && date.Ge("2023-06-01") && !s.Bills.Any(b => b.By != "you"))
        {
            double r = Roll(next);
            var proposer = rivals.FirstOrDefault(x => RivalCharter(x.Id, date)?.Main == "trust");
            string? law = C.Strs("STORY_LAW_ORDER").FirstOrDefault(l => !s.Laws.Contains(l) && !s.Bills.Any(b => b.Law == l));
            if (proposer is not null && law is not null && r < 0.2)
            {
                double days = C.Num("BILL_DAYS");
                s.Bills = s.Bills.Plus(new Bill { Law = law, By = proposer.Id, ByName = proposer.S("name"), Support = 5, Opposition = 0, Ends = AddDays(date, days) });
                next.News = AddNews(next, $"{proposer.S("name")} is pushing a bill in Congress: {Law(law).S("name")}. The vote is in {Js.Str(days)} days (Operations → Government).");
            }
        }
        if (monthly && s.Exposure.Count > 0)
        {
            double r = Roll(next);
            if (r < 0.3)
            {
                var e = s.Exposure[0];
                s.Exposure = s.Exposure.Skip(1).ToList();
                AddScrutiny(next, next, e.Weight, $"{TargetName(next, e.Holder)} passed evidence to the government: {e.Text}.");
                s.Standing = Clamp(s.Standing - e.Weight / 2, 0, 100);
                next.News = AddNews(next, $"{TargetName(next, e.Holder)} passed evidence on you to the government. Scrutiny +{Js.Str(e.Weight)}.");
            }
        }
    }

    static void VictoryDay(GameState next, StratState s)
    {
        if (next.GameOver is not null) return;
        var others = LiveOthers(next);
        string self = SelfId(next);
        if (s.Laws.Contains("treaty") && s.TreatyBy == self && DaysBetween(s.LawDates.GetValueOrDefault("treaty") ?? next.Date, next.Date) >= TREATY_DAYS && s.Standing >= Ts.Max(OthersStanding(next).Prepend(TREATY_STANDING)))
        {
            Win(next, $"The international treaty has held for {Js.Str(TREATY_DAYS)} days, and {next.CompanyName} runs the licensing. Every lab in the world answers to you. You won through the Treaty.");
            return;
        }
        if (Has(next, "mk_takeover") && others.Count > 0 && others.All(id => s.Stakes.GetValueOrDefault(id) >= 0.5))
        {
            Win(next, $"{next.CompanyName} owns half or more of every other lab. The industry is yours. You won through the Buyout.");
            return;
        }
        var view = next with { Strat = s };
        if (others.Count > 0 && Has(next, "cv_kompromat") && others.All(id => KompromatHeld(view, id)))
        {
            s.Victory = s.Victory with { Puppet = s.Victory.Puppet + 1 };
            if (s.Victory.Puppet >= PUPPET_DAYS)
            {
                Win(next, $"For {Js.Str(PUPPET_DAYS)} days every other lab has done what {next.CompanyName} told it to. You won as the Puppet master.");
                return;
            }
        }
        else if (s.Victory.Puppet != 0) s.Victory = s.Victory with { Puppet = 0 };
        if (MainDoctrine(next) == "commons" && OpenUsers(next) >= COMMONS_SHARE * next.AiUsers * 1e6)
        {
            s.Victory = s.Victory with { Commons = s.Victory.Commons + 1 };
            if (s.Victory.Commons >= COMMONS_DAYS)
            {
                Win(next, $"For {Js.Str(COMMONS_DAYS)} days most of the world has run on {next.CompanyName}'s open models. Nobody owns AI any more. You won through the Commons.");
                return;
            }
        }
        else if (s.Victory.Commons != 0) s.Victory = s.Victory with { Commons = 0 };
    }

    /// <summary>When harm happens: standing falls, and Liability for harm costs money. Worked out now, applied by the returned action.</summary>
    public static Action<GameState> HarmSideEffects(GameState state, double amount)
    {
        if (state.Strat is null) return _ => { };
        var strat = state.Strat with { Standing = MoveStanding(state, -amount / 2) };
        if (amount >= 8) strat.WindowUntil = AddDays(state.Date, C.Num("POLICY_WINDOW_DAYS"));
        double? cash = LawOn(state, "liability") ? state.Cash - amount * 50_000 * (1 + CompanyStage(state)) : null;
        return into =>
        {
            into.Strat = strat;
            if (cash is not null) into.Cash = cash.Value;
        };
    }

    /// <summary>Writes <c>releaseSideEffects(from, m)</c> into <paramref name="into"/>.</summary>
    public static void ReleaseSideEffects(GameState into, GameState state, Model m)
    {
        int level = CapabilityLevel(ToIq(m.Score));
        int before = state.Models.Where(x => x.Released && x.Id != m.Id).Select(x => CapabilityLevel(ToIq(x.Score))).Prepend(-1).Max();
        var s = state.Strat with { };
        double? approval = null;
        if (level > before && Has(state, "fr_shipit")) s.RushUntil = AddDays(state.Date, 30);
        if (level > before && Has(state, "fr_demos")) approval = MoveApproval(state.Approval, 5);
        if (Has(state, "tp_rsp") && !s.RspBroken && m.Tested is null)
        {
            s.RspBroken = true;
            s.Standing = MoveStanding(state, -20);
            approval = MoveApproval(approval ?? state.Approval, -15);
            into.News = AddNews(state, $"{state.CompanyName} released {m.Name} without testing it, breaking its responsible scaling policy. Approval −15, standing −20.");
        }
        if (approval is not null) into.Approval = approval.Value;
        into.Strat = s;
    }

    public static double TrainedScoreMult(GameState state, double runDays) =>
        (Has(state, "fr_hyperbets") && runDays > 60 ? 1.08 : 1) * (state.Strat?.Poisoned == true ? 0.55 : 1);

    public static double TrainSpeedMult(GameState state)
    {
        double vol = Has(state, "cm_distributed") ? 1 + Math.Min(0.5, OpenUsers(state) / 2e8) : 1;
        return (Has(state, "fr_parallel") ? 1.3 : 1) * vol;
    }

    public static string? WhyNotReleaseLaw(GameState state, Model m)
    {
        if (LawOn(state, "mandatory_evals") && ToIq(m.Score) >= 50 && (m.Tested is null || m.Flagged || m.Tested < 60)) return "Mandatory evaluations: it needs an alignment test showing 60% or more first.";
        return null;
    }

    public const double UNLICENSED_HARM = 12;

    public static bool Unlicensed(GameState state)
    {
        var best = BestModel(state);
        return LawOn(state, "licensing") && best is not null && ToIq(best.Score) >= 50 && state.Strat.Standing < C.Num("LICENCE_STANDING");
    }

    public static Dictionary<string, double> RivalSegPulls(GameState state, string id, double score, double mult)
    {
        var x = RivalPullInput(state, id, score, mult);
        return SEGMENTS.ToDictionary(s => s, s => SegPull(state, x, s));
    }
}
