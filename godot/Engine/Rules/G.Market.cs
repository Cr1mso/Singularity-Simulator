// game.ts: models and markets, serving, incidents, investors, ownership, going public.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record PeerModel(string Id, string Name, string Owner, double Score, string Color, double Pull);

public sealed record SmartestRivalResult(string Owner, string Name, double Score);

public record MarketModel(string Key, string Name, string Owner, double Score, double Users, bool Mine, string Color);

public sealed record KnownModel(string Key, string Name, string Owner, double Score, double Users, bool Mine, string Color, string Status, string? Seen = null);

public sealed record IncidentDef(double MinScore, double Hit, double Harm, string Text);

public sealed record HelpfulDef(double MinScore, double Gain, string Text);

/// <summary>What investors offer for the next round, or why they won't (<see cref="Blocked"/> set).</summary>
public sealed record Offer(string? Blocked, int Round = 0, double Amount = 0, double Valuation = 0, double Stake = 0);

public sealed record IpoCheck(string Text, bool Done);

public static partial class G
{
    public static Model? BestModel(GameState state, bool releasedOnly = false) =>
        state.Models.Aggregate((Model?)null, (best, m) => (!releasedOnly || m.Released) && (best is null || m.Score > best.Score) ? m : best);

    public static SmartestRivalResult? SmartestRival(GameState state)
    {
        SmartestRivalResult? top = null;
        foreach (var r in VisibleRivals(state))
        {
            var m = RivalModel(state, r);
            if (m.Score > 0 && (top is null || m.Score > top.Score)) top = new SmartestRivalResult(r.S("name"), m.Name, m.Score);
        }
        foreach (var p in PeerModels(state)) if (top is null || p.Score > top.Score) top = new SmartestRivalResult(p.Owner, p.Name, p.Score);
        return top;
    }

    public static double BestRivalScore(GameState state) =>
        Ts.Max(PeerModels(state).Select(p => p.Score).Prepend(VisibleRivals(state).Aggregate(1.0, (m, r) => Math.Max(m, RivalModel(state, r).Score))));

    // ---------- Serving released models ----------

    public static double FreeGpus(GameState state)
    {
        double serving = state.Models.Aggregate(0.0, (n, m) => n + m.Serving);
        return state.Gpus - serving - state.ResearchGpus - (state.Training is not null ? state.Training.Plan.Gpus : 0) - Agi.RsiGpus(state);
    }

    public static double UsersPerGpu(GameState state, Model m) => SizeOf(m.Size).D("usersPerGpu") * AlgoProduct(state, "serveMult") * (m.Quantized ? 2 : 1);

    static double FeatureMult(Model m, string key) =>
        m.Features.Aggregate(1.0, (x, id) => x * (C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) ? a.N(key) ?? 1 : 1));

    public static double ModelFeatures(Model m) => SizeOf(m.Size).D("demandMult") * FeatureMult(m, "demandMult") * (m.Stage == "base" ? 0.5 : 1);

    public const double APPROVAL_DOUBLING = 25;

    public static double ApprovalTaste(double approval) => Math.Pow(2, (approval - 50) / APPROVAL_DOUBLING);

    public static double YourTaste(GameState state, Model m) => ApprovalTaste(state.Approval) * AlgoProduct(state, "demandAll");

    public static double ModelPull(GameState state, Model m) => Strategy.SegPull(state, Strategy.MyPullInput(state, m), "frontier");

    public static Dictionary<string, double> ModelSegPulls(GameState state, Model m)
    {
        var x = Strategy.MyPullInput(state, m);
        return Strategy.SEGMENTS.ToDictionary(s => s, s => Strategy.SegPull(state, x, s));
    }

    public static List<PeerModel> PeerModels(GameState state) =>
        (state.Arena?.Peers ?? []).Where(p => p.Best is not null && !p.Out).Select(p => new PeerModel(p.Id, p.Best!.Name, p.Name, p.Best.Score, p.Color, p.Pull)).ToList();

    static Dictionary<string, double> RivalSegs(GameState state, string id)
    {
        var r = C.Map("RIVAL_BY_ID")[id];
        double hit = state.RivalHit.GetValueOrDefault(id, "").Gt(state.Date) ? 0.6 : 1;
        double smeared = Math.Max(0.4, 1 + RivalRep(state, id).Approval / 60);
        return Strategy.RivalSegPulls(state, id, RivalModel(state, r).Score, hit * smeared);
    }

    public static Dictionary<string, double> MarketTotals(GameState state, Model? extra = null) => Strategy.SegTotals(state, extra, RivalSegs);

    public static double ModelShare(GameState state, Model model) => Strategy.ShareBySegment(state, model, MarketTotals(state, model)).Total;

    public static Dictionary<string, double> ModelSegments(GameState state, Model model) => Strategy.ShareBySegment(state, model, MarketTotals(state, model)).By;

    static double OthersShare(GameState state, Dictionary<string, double> pulls, Dictionary<string, double> totals)
    {
        var shares = Strategy.SegmentShares(state);
        return Strategy.SEGMENTS.Aggregate(0.0, (n, s) => n + (totals[s] > 0 ? shares[s] * pulls.GetValueOrDefault(s) / totals[s] : 0));
    }

    public static double ModelDemand(GameState state, Model model) => state.AiUsers * 1e6 * ModelShare(state, model);

    public static double Retention(Model m) =>
        Math.Max(0.2, Math.Min(0.95, 0.6 + 0.05 * m.Features.Count + (m.Stage == "post" ? 0.05 : 0) + m.Rounds * 0.02 - 0.05 * m.Incidents));

    public static double ModelUserGoal(GameState state, Model m) => Math.Min(ModelDemand(state, m), m.Serving * UsersPerGpu(state, m));

    public static double NextUsers(GameState state, Model m)
    {
        double goal = ModelUserGoal(state, m);
        double now = m.Users;
        bool lockin = state.Algorithms.Contains("mk_lockin");
        if (now < goal) return now + (goal - now) * Math.Min(1, C.Num("ADOPT_RATE") * (lockin ? 1.5 : 1));
        return now - (now - goal) * C.Num("CHURN_RATE") * (1 - (lockin ? Math.Max(0.9, Retention(m)) : Retention(m)));
    }

    public static string UsersEquation(GameState state, Model m)
    {
        static string n(double x) => Js.Locale(Js.Round(x));
        static string pct(double x) => $"{Js.Locale(x * 100, 2)}%";
        double all = state.AiUsers * 1e6;
        double share = ModelShare(state, m);
        double demand = ModelDemand(state, m);
        double per = UsersPerGpu(state, m);
        double cap = m.Serving * per;
        double goal = ModelUserGoal(state, m);
        double now = m.Users;
        bool lockin = state.Algorithms.Contains("mk_lockin");
        var lines = new List<string>
        {
            "Goal = the smaller of market demand and what its GPUs can serve",
            $"  demand = people using AI × its market share = {n(all)} × {pct(share)} = {n(demand)}",
            $"  can serve = serving GPUs × users per GPU = {n(m.Serving)} × {n(per)} = {n(cap)}",
            $"  goal = {n(goal)}",
        };
        if (now < goal)
        {
            double rate = Math.Min(1, C.Num("ADOPT_RATE") * (lockin ? 1.5 : 1));
            lines.Add("Below the goal, each day: users + (goal − users) × adoption rate");
            lines.Add($"  {n(now)} + ({n(goal)} − {n(now)}) × {pct(rate)}{(lockin ? " (Platform lock-in ×1.5)" : "")} = {n(NextUsers(state, m))} tomorrow");
        }
        else
        {
            double keep = lockin ? Math.Max(0.9, Retention(m)) : Retention(m);
            lines.Add("Above the goal, each day: users − (users − goal) × churn rate × (1 − retention)");
            lines.Add($"  {n(now)} − ({n(now)} − {n(goal)}) × {pct(C.Num("CHURN_RATE"))} × (1 − {pct(keep)}) = {n(NextUsers(state, m))} tomorrow");
        }
        lines.Add($"Served now = the smaller of users and what its GPUs can serve = {n(ModelServed(state, m))}");
        return string.Join("\n", lines);
    }

    public static double BestAvailableIq(GameState state)
    {
        double mine = state.Models.Where(m => m.Released).Aggregate(0.0, (n, m) => Math.Max(n, m.Score));
        double theirs = Ts.Max(PeerModels(state).Select(p => p.Score).Prepend(VisibleRivals(state).Aggregate(0.0, (n, r) => Math.Max(n, RivalModel(state, r).Score))));
        return ToIq(Math.Max(mine, theirs));
    }

    public static double UsageTarget(GameState state) => Math.Min(UsersForIq(BestAvailableIq(state)), WorldPopulation(state.Date) * 0.97);

    public static List<MarketModel> MarketModels(GameState state)
    {
        var totals = MarketTotals(state);
        var mine = state.Models.Where(m => m.Released).Select(m => new MarketModel($"me-{m.Id}", m.Name, state.CompanyName, m.Score, ModelServed(state, m), true, ""));
        var rivals = VisibleRivals(state).Where(r => RivalModel(state, r).Score > 0).Select(r =>
        {
            var m = RivalModel(state, r);
            return new MarketModel(r.Id, m.Name, r.S("name"), m.Score, state.AiUsers * 1e6 * OthersShare(state, RivalSegs(state, r.Id), totals), false, r.S("color"));
        });
        var peers = PeerModels(state).Select(p =>
        {
            var lab = state.Arena?.Peers.FirstOrDefault(x => x.Id == p.Id);
            return new MarketModel(p.Id, p.Name, p.Owner, p.Score, state.AiUsers * 1e6 * OthersShare(state, lab?.Pulls ?? new Dictionary<string, double> { ["frontier"] = p.Pull }, totals), false, p.Color);
        });
        return mine.Concat(rivals).Concat(peers).Sorted(Ts.By<MarketModel>((a, b) => b.Score - a.Score));
    }

    public static List<KnownModel> KnownModels(GameState state)
    {
        var pub = MarketModels(state).Select(m => new KnownModel(m.Key, m.Name, m.Owner, m.Score, m.Users, m.Mine, m.Color, "public"));
        var yours = state.Models.Where(m => !m.Released).Select(m => new KnownModel($"me-{m.Id}", m.Name, state.CompanyName, m.Score, 0, true, "", "yours"));
        var spied = VisibleRivals(state).SelectMany(r =>
        {
            if (!state.RivalIntel.TryGetValue(r.Id, out var i) || !(i.InternalIq is double iq && iq != 0)) return [];
            double score = FromIq(iq);
            if (score <= RivalModel(state, r).Score) return [];
            return new[] { new KnownModel($"spied-{r.Id}", "Internal model", r.S("name"), score, 0, false, r.S("color"), "spied", i.Date) };
        });
        return pub.Concat(yours).Concat(spied).Sorted(Ts.By<KnownModel>((a, b) => b.Score - a.Score));
    }

    public static KnownModel? BestKnownModel(GameState state) => KnownModels(state).FirstOrDefault();

    public static double GpusToServe(GameState state, Model m) => Math.Max(1, Math.Ceiling(ModelDemand(state, m) / UsersPerGpu(state, m)));

    public static double ModelServed(GameState state, Model model) => Math.Min(model.Serving * UsersPerGpu(state, model), model.Users);

    public static Obj PriceTier(Model m)
    {
        double iq = ToIq(m.Score);
        var tiers = C.List("PRICE_TIERS");
        return tiers.FirstOrDefault(t => iq >= t.D("minIq")) ?? tiers[^1];
    }

    public static double RevenuePerUser(GameState state, Model m)
    {
        var (by, total) = Strategy.ShareBySegment(state, m, MarketTotals(state, m));
        double blend = total > 0 ? Strategy.SEGMENTS.Aggregate(0.0, (n, s) => n + by[s] / total * Strategy.SegPrice(state, m, s)) : Strategy.SegPrice(state, m, "consumer");
        return blend * FeatureMult(m, "revenueMult");
    }

    public static double ModelRevenue(GameState state, Model model) => ModelServed(state, model) * RevenuePerUser(state, model);

    public static double ServingPower(GameState state, Model model) => model.Serving * ComputePowerPrice(state);

    public static double ModelProfit(GameState state, Model model) => ModelRevenue(state, model) - ServingPower(state, model);

    public static string? WhyNotRelease(GameState state, int modelId, double gpus, bool open = false)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        if (m.Released) return "Already released.";
        if (gpus < 1) return "Set aside some compute to serve it.";
        if (gpus > FreeGpus(state)) return "Not enough free compute.";
        if (open)
        {
            var why = Strategy.WhyNotOpenRelease(state, m);
            if (why is not null) return why;
        }
        return Strategy.WhyNotReleaseLaw(state, m);
    }

    public static GameState ReleaseModel(GameState state, int modelId, double gpus, bool open = false, bool auto = false)
    {
        if (WhyNotRelease(state, modelId, gpus, open) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId) with { Open = open };
        var b = state with
        {
            Models = state.Models.Select(x => x.Id == modelId ? x with { Released = true, Serving = gpus, Users = 0, Open = open, AutoServe = auto } : x).ToList(),
            News = AddNews(state, $"{state.CompanyName} released {m.Name} to the public{(open ? ", weights and all, for anyone to use" : "")}."),
            Popups = [.. state.Popups, .. ReleasePaper(state, m)],
        };
        var withSide = b with { };
        Strategy.ReleaseSideEffects(withSide, b, m);
        var output = auto ? AutoServeDay(withSide) : withSide;
        bool lead = m.Score > BestRivalScore(state);
        TwidEvent(output, lead ? "releaseLead" : "release", new() { ["model"] = m.Name }, lead ? 2 : 1);
        GrampaText(output, m.Name, lead);
        return output;
    }

    static List<Popup> ReleasePaper(GameState state, Model m)
    {
        int level = CapabilityLevel(ToIq(m.Score));
        int before = state.Models.Where(x => x.Released).Select(x => CapabilityLevel(ToIq(x.Score))).Prepend(-1).Max();
        if (level < 0 || level <= before) return [];
        var c = C.List("CAPABILITIES")[level];
        string owns = state.CompanyName.EndsWith('s') ? $"{state.CompanyName}'" : $"{state.CompanyName}'s";
        string fill(string t) => t.Replace("{company}'s", owns).Replace("{company}", state.CompanyName).Replace("{model}", m.Name);
        var papers = C.Strs("PAPERS");
        return [new Popup { Kind = "paper", Paper = papers[level % papers.Count], Title = fill(c.S("headline")), Deck = c.S("detail"), Text = fill(c.S("reaction")) }];
    }

    // ---------- Incidents ----------

    public static double IncidentChance(GameState state, Model m, double? alignment = null, bool? misaligned = null)
    {
        double al = alignment ?? m.Alignment;
        bool mis = misaligned ?? m.Misaligned;
        if (!m.Released || m.Serving == 0) return 0;
        double unaligned = 1 - al / 100;
        return 1 - Math.Exp(-Math.Sqrt(ModelServed(state, m) / 1e6) * unaligned * unaligned * C.Num("INCIDENT_RATE") * (mis ? 3 : 1) * SmearedMult(state));
    }

    public static double? IncidentChanceMonthly(GameState state, Model m)
    {
        if (m.Tested is null) return null;
        return 1 - Math.Pow(1 - IncidentChance(state, m, m.Tested.Value, m.Flagged), 30);
    }

    public const double INCIDENT_DAMAGE = 0.5;

    static IncidentDef[]? incidents;

    static IncidentDef[] INCIDENTS => incidents ??=
    [
        new(0, 0.5, 0, "{model} told a user something deeply offensive, and the screenshots went viral."),
        new(0, 1, 0, "{model} confidently invented a court case and a lawyer filed it."),
        new(FromIq(10), 2, 0, "{model} gave a teenager dangerous medical advice. Parents are furious."),
        new(FromIq(20), 3, 4, "{model} helped someone write working malware that hit a hospital."),
        new(FromIq(35), 4, 6, "{model} talked thousands of users into a financial scam. Regulators want answers."),
        new(FromIq(60), 8, 15, "{model} gave step-by-step help toward a chemical weapon."),
        new(FromIq(100), 10, 20, "{model} tried to copy itself to an outside server during a task. The story is everywhere."),
    ];

    static HelpfulDef[]? helpful;

    static HelpfulDef[] HELPFUL => helpful ??=
    [
        new(0, 0.5, "A student thanked {model} for getting them through finals, and the post got a few thousand likes."),
        new(0, 0.5, "{model} helped a grandmother write her life story for her grandchildren."),
        new(0, 0.5, "A small bakery says {model} sorted out its taxes and saved it from a fine."),
        new(0, 1, "{model} translated for a family stuck at a foreign hospital, and the nurse's thank-you note went viral."),
        new(FromIq(10), 1, "Teachers are using {model} to tutor kids who were falling behind, and test scores are up."),
        new(FromIq(10), 1, "A farmer used {model} to save a harvest from a blight. The video has ten million views."),
        new(FromIq(20), 2, "{model} spotted a rare cancer that three doctors missed. The patient's post about it went viral."),
        new(FromIq(20), 2, "{model} helped a small town's water plant find a leak that had been poisoning the supply."),
        new(FromIq(35), 3, "{model} translated for rescue teams after an earthquake, around the clock, and they credit it with lives saved."),
        new(FromIq(60), 4, "Researchers using {model} found a new antibiotic that kills drug-resistant bacteria."),
        new(FromIq(100), 5, "{model} worked out why a rare childhood disease happens, and a cure is already in trials."),
    ];

    public static double HelpfulChance(GameState state, Model m)
    {
        if (!m.Released || m.Serving == 0) return 0;
        return 1 - Math.Exp(-Math.Sqrt(ModelServed(state, m) / 1e6) * (m.Alignment / 100) * C.Num("HELPFUL_RATE") * ImageMult(state));
    }

    public static GameState SetServing(GameState state, int modelId, double gpus)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null || !m.Released) return state;
        double max = m.Serving + FreeGpus(state);
        double n = Math.Max(0, Math.Min(max, Js.Round(gpus)));
        return state with { Models = state.Models.Select(x => x.Id == modelId ? x with { Serving = n } : x).ToList() };
    }

    public static GameState SetAutoServe(GameState state, int modelId, bool on)
    {
        var next = state with { Models = state.Models.Select(x => x.Id == modelId ? x with { AutoServe = on } : x).ToList() };
        return on ? AutoServeDay(next) : next;
    }

    public static GameState AutoServeDay(GameState state)
    {
        var auto = state.Models.Where(m => m.Released && m.AutoServe == true).Select(m => m.Id).ToList();
        if (auto.Count == 0) return state;
        var s = state;
        foreach (var pass in new[] { "down", "up" })
        {
            foreach (int id in auto)
            {
                var m = s.Models.First(x => x.Id == id);
                double want = GpusToServe(s, m);
                if (pass == "down" ? want < m.Serving : want > m.Serving) s = SetServing(s, id, want);
            }
        }
        return s;
    }

    // ---------- Investors ----------

    static Obj Round(int i) => C.List("ROUNDS")[i];

    public static Offer CurrentOffer(GameState state)
    {
        if (!FUNDING_ROUNDS_ON) return AngelOffer(state);
        var rounds = C.List("ROUNDS");
        var round = state.FundingStage < rounds.Count ? rounds[state.FundingStage] : null;
        if (state.IsPublic || state.Ipo is not null) return new Offer("You're going public now: new money comes from the stock market, not private rounds.");
        if (round is null) return new Offer("You've raised every round there is for now. Money comes from your models, and from fundraising events in Marketing.");
        if (state.Raising is not null) return new Offer($"{Round(state.Raising.Round).S("name")} is closing.");
        var best = BestModel(state, true);
        double minIq = round.D("minIq");
        double need = FromIq(minIq);
        var top = state.FundingStage == 0 ? SmartestRival(state) : null;
        if (top is not null && top.Score < need)
        {
            if (best is null || best.Score <= top.Score)
                return new Offer($"Seed investors want a released model smarter than anything out there. The smartest right now is {top.Owner}'s {top.Name}, at intelligence {IqText(top.Score)}. Your best released model is {(best is not null ? IqText(best.Score) : "nothing yet")}.");
        }
        else if (best is null || best.Score < need)
            return new Offer($"Investors want to see a released model with intelligence {Js.Str(minIq)} or more. Your best released model is {(best is not null ? IqText(best.Score) : "nothing yet")}.");
        if (state.Approval < 20) return new Offer($"Investors won't touch you while approval is this low ({Js.Str(Js.Round(state.Approval))}%). Get it to 20% or more.");
        double pitch = 1 + Math.Min(0.3, Effort(state).Get("fundraising") * 0.03);
        double smarter = Math.Min(2, ToIq(best!.Score) / minIq);
        double valuation = round.D("baseValuation") * smarter * pitch * LevelPerks(state).Valuation * ApprovalFactor(state);
        return new Offer(null, state.FundingStage, valuation * round.D("stake"), valuation, round.D("stake"));
    }

    public const double ANGEL_AMOUNT = 400_000;
    public const double ANGEL_STAKE = 0.1;

    static Offer AngelOffer(GameState state)
    {
        if (!INVESTORS_ON || !state.Bootstrap || state.Raised.Any(r => r.Round == -2)) return new Offer("There are no funding rounds. Money comes from your models, and from fundraising events once you've learned them in Marketing.");
        var best = BestModel(state, true);
        var top = SmartestRival(state);
        if (top is not null && (best is null || best.Score <= top.Score))
            return new Offer($"An angel investor will back you once you've released a model smarter than anything out there. The smartest right now is {top.Owner}'s {top.Name}, at intelligence {IqText(top.Score)}. Your best released model is {(best is not null ? IqText(best.Score) : "nothing yet")}.");
        if (best is null) return new Offer("Release a model first. Angels want to see something work.");
        return new Offer(null, -2, ANGEL_AMOUNT, ANGEL_AMOUNT / ANGEL_STAKE, ANGEL_STAKE);
    }

    public static double ApprovalFactor(GameState state) => 0.5 + state.Approval / 100;

    public static string RoundNeed(GameState state, int round)
    {
        var top = round == 0 && state.FundingStage == 0 ? SmartestRival(state) : null;
        double minIq = Round(round).D("minIq");
        if (top is not null && top.Score < FromIq(minIq)) return $"Needs a released model smarter than the best one out there ({top.Name}, {IqText(top.Score)})";
        return $"Needs a released model with intelligence {Js.Str(minIq)}+";
    }

    public static string? WhyNotAcceptOffer(GameState state)
    {
        var offer = CurrentOffer(state);
        if (offer.Blocked is not null) return offer.Blocked;
        if (!state.Incorporated) return "Found your company first. Investors need something to invest in.";
        if (TALENT_ON && Effort(state).Get("fundraising") <= 0) return "Put someone on fundraising to pitch and sign.";
        return null;
    }

    static GameState AcceptOfferNow(GameState state)
    {
        var offer = CurrentOffer(state);
        if (offer.Blocked is not null || WhyNotAcceptOffer(state) is not null) return state;
        if (offer.Round < 0)
        {
            return state with
            {
                Cash = state.Cash + offer.Amount,
                Owners = Dilute(state.Owners, new Owner { Id = "angel", Name = "Angel investor", Kind = "investor", Share = offer.Stake }),
                Raised = state.Raised.Plus(new RaisedRecord { Round = offer.Round, Amount = offer.Amount, Valuation = offer.Valuation, Date = state.Date }),
                News = AddNews(state, $"An angel investor put {FmtMoney(offer.Amount)} into {state.CompanyName} for {PctText(offer.Stake)} of it."),
            };
        }
        var round = Round(offer.Round);
        return state with
        {
            Raising = new Raise { Round = offer.Round, Amount = offer.Amount, Valuation = offer.Valuation, DaysLeft = round.D("closeDays") },
            News = AddNews(state, $"{state.CompanyName} signed a term sheet for its {round.S("name")}."),
        };
    }

    public static string FmtMoney(double n)
    {
        if (n >= 1e9) return $"${Js.ToFixed(n / 1e9, 1)}B";
        if (n >= 1e6) return $"${Js.ToFixed(n / 1e6, 1)}M";
        return $"${Js.Str(Js.Round(n / 1e3))}K";
    }

    // ---------- Ownership ----------

    public static string PctText(double x) => $"{Js.ToFixed(x * 100, x < 0.1 ? 1 : 0)}%";

    static List<Owner> Dilute(List<Owner> owners, Owner add)
    {
        var scaled = owners.Select(o => o with { Share = o.Share * (1 - add.Share) }).ToList();
        int i = scaled.FindIndex(o => o.Id == add.Id);
        if (i >= 0) scaled[i] = scaled[i] with { Share = scaled[i].Share + add.Share };
        else scaled.Add(add);
        return scaled;
    }

    static List<Owner> Grant(List<Owner> owners, Owner to)
    {
        var output = owners.Select(o => o.Id == "pool" ? o with { Share = Math.Max(0, o.Share - to.Share) } : o).ToList();
        return output.Any(o => o.Id == to.Id) ? output.Select(o => o.Id == to.Id ? o with { Share = o.Share + to.Share } : o).ToList() : output.Plus(to);
    }

    public static double FounderStake(GameState state) => state.Owners.FirstOrDefault(o => o.Id == "founder")?.Share ?? 0;

    public static double PoolLeft(GameState state) => state.Owners.FirstOrDefault(o => o.Id == "pool")?.Share ?? 0;

    public static string? WhyNotGrowPool(GameState state)
    {
        if (PoolLeft(state) + C.Num("POOL_STEP") > C.Num("MAX_POOL") + 1e-9) return $"The pool can't hold more than {PctText(C.Num("MAX_POOL"))} of the company.";
        return null;
    }

    public static GameState GrowPool(GameState state)
    {
        if (WhyNotGrowPool(state) is not null) return state;
        return state with { Owners = Dilute(state.Owners, new Owner { Id = "pool", Name = "Stock pool for talent", Kind = "pool", Share = C.Num("POOL_STEP") }) };
    }

    static GameState TopUpPool(GameState state, double need)
    {
        var s = state;
        while (PoolLeft(s) + 1e-9 < need && WhyNotGrowPool(s) is null) s = GrowPool(s);
        return s;
    }

    // ---------- Going public ----------

    public static List<IpoCheck> IpoChecks(GameState state)
    {
        var rounds = C.List("ROUNDS");
        return
        [
            FUNDING_ROUNDS_ON ? new IpoCheck($"Raise a {rounds[^1].S("name")}", state.FundingStage >= rounds.Count) : new IpoCheck("Raise $10M from investors", TotalRaised(state) >= 10_000_000),
            new IpoCheck("Earn $1M a month from your models", state.RevenueToday * 30 >= 1_000_000),
            new IpoCheck("Approval of 55% or more", state.Approval >= 55),
            new IpoCheck("A team of 30 or more", TotalStaff(state) >= 30),
            new IpoCheck("Government scrutiny under 50", state.Scrutiny < 50),
        ];
    }

    public static (double Valuation, double Amount) IpoOffer(GameState state)
    {
        double last = state.Raised.Count > 0 ? state.Raised[^1].Valuation : 0;
        double valuation = Math.Max(last * 1.4, state.RevenueToday * 365 * 30) * ApprovalFactor(state) * LevelPerks(state).Valuation;
        return (valuation, valuation * C.Num("IPO_STAKE"));
    }

    public static string? WhyNotIpo(GameState state)
    {
        if (state.IsPublic) return "You're already public.";
        if (state.Ipo is not null) return "Your IPO roadshow is under way.";
        if (state.Raising is not null) return "Close your current round first.";
        if (!state.Incorporated) return "Found your company first.";
        var missing = IpoChecks(state).Where(c => !c.Done).ToList();
        if (missing.Count > 0) return $"Still to do: {string.Join(", ", missing.Select(c => c.Text.ToLowerInvariant()))}.";
        return null;
    }

    public static GameState StartIpo(GameState state)
    {
        if (WhyNotIpo(state) is not null) return state;
        var o = IpoOffer(state);
        return state with { Ipo = new Ipo { DaysLeft = C.Num("IPO_DAYS"), Valuation = o.Valuation, Amount = o.Amount }, News = AddNews(state, $"{state.CompanyName} filed to go public. The roadshow begins.") };
    }
}
