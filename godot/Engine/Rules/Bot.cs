// bot.ts: an AI player for a lab. Not a language model: a plain strategy with a handful of knobs (a Brain), the same
// moves a person can make, and nothing else.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Rules.G;

namespace Singularity.Engine.Rules;

public static class Bot
{
    /// <summary>The kinds of work a bot hires people for.</summary>
    public static readonly string[] BOT_TASKS = ["ml", "training", "data", "alignment", "pr", "fundraising", "security"];

    /// <summary>Ranges for each knob, for random brains and for mutation (in the order of bot.ts).</summary>
    public static readonly (string Key, double Lo, double Hi)[] BRAIN_RANGES =
    [
        ("reserveMonths", 3, 36), ("gpuShare", 0, 1), ("trainDays", 15, 240), ("dataBuy", 0, 1), ("releaseMargin", 0, 0.5),
        ("postTrain", 0, 1), ("focus", 0, 1), ("aiResearch", 0, 1), ("marketing", 0, 1), ("safety", 0, 1), ("thinkEvery", 1, 14),
    ];

    public static double Knob(Brain b, string k) => k switch
    {
        "reserveMonths" => b.ReserveMonths, "gpuShare" => b.GpuShare, "trainDays" => b.TrainDays, "dataBuy" => b.DataBuy,
        "releaseMargin" => b.ReleaseMargin, "postTrain" => b.PostTrain, "focus" => b.Focus, "aiResearch" => b.AiResearch,
        "marketing" => b.Marketing, "safety" => b.Safety, "thinkEvery" => b.ThinkEvery, _ => throw new ArgumentException(k),
    };

    static void SetKnob(Brain b, string k, double v)
    {
        switch (k)
        {
            case "reserveMonths": b.ReserveMonths = v; break;
            case "gpuShare": b.GpuShare = v; break;
            case "trainDays": b.TrainDays = v; break;
            case "dataBuy": b.DataBuy = v; break;
            case "releaseMargin": b.ReleaseMargin = v; break;
            case "postTrain": b.PostTrain = v; break;
            case "focus": b.Focus = v; break;
            case "aiResearch": b.AiResearch = v; break;
            case "marketing": b.Marketing = v; break;
            case "safety": b.Safety = v; break;
            case "thinkEvery": b.ThinkEvery = v; break;
        }
    }

    /// <summary>A brain from the content (BRAINS).</summary>
    public static Brain BrainOf(string level) => StateJson.Read<Brain>(C.Map("BRAINS")[level].Json.ToJsonString());

    /// <summary>A trained brain bent to a play style, with every knob nudged up to 15% either way so no two labs match.</summary>
    public static Brain StyleBrain(Brain b, string style, double seed)
    {
        double x = seed % 2147483647;
        if (x == 0) x = 1;
        double jitter()
        {
            x = (x * 48271) % 2147483647;
            return 0.85 + 0.3 * (x / 2147483647);
        }
        var st = C.Map("BOT_STYLES")[style];
        var knobs = st.O("knobs");
        var mix = st.O("mix");
        var output = b with { Mix = new Dictionary<string, double>(b.Mix), Style = style };
        foreach (var (k, lo, hi) in BRAIN_RANGES)
        {
            if (k == "thinkEvery") continue;
            SetKnob(output, k, Math.Max(lo, Math.Min(hi, (knobs?.N(k) ?? Knob(b, k)) * jitter())));
        }
        foreach (var t in BOT_TASKS) output.Mix[t] = b.Mix.Get(t) * (mix?.N(t) ?? 1) * jitter();
        return output;
    }

    static Obj? StyleOf(Brain b) => b.Style is not null && C.Map("BOT_STYLES").TryGetValue(b.Style, out var st) ? st : null;

    static double DayNumber(string date) => Math.Floor(Dates.EpochMs(date) / 86_400_000);

    /// <summary>A day for a bot: on its thinking days, it looks at its lab and makes its moves.</summary>
    public static GameState BotDay(GameState state, Brain brain)
    {
        if (state.GameOver is not null) return state;
        var s = state.Popups.Count > 0 ? state with { Popups = [] } : state;
        double every = Math.Max(1, Js.Round(brain.ThinkEvery));
        if (DayNumber(s.Date) % every != 0) return s;
        s = Organize(s);
        s = CharterMove(s, brain);
        s = Austerity(s, brain);
        s = Feds(s);
        s = Fundraise(s);
        s = Research(s, brain);
        s = Models(s, brain);
        s = Data(s, brain);
        s = Grow(s, brain);
        s = TalentMove(s, brain);
        s = MarketingMove(s, brain);
        s = StrategyMoves(s, brain);
        s = AgiMove(s, brain);
        s = Science(s, brain);
        return s;
    }

    static double Burn(GameState s, double extra = 0)
    {
        double costs = MonthlyCosts(s).Total + extra;
        return Math.Max(costs - s.RevenueToday * 30 * 0.6, costs * 0.3);
    }

    static double Reserve(GameState s, Brain b, double extra = 0) => Burn(s, extra) * b.ReserveMonths * (s.FundingStage < 2 ? 2 : 1);

    static double Spare(GameState s, Brain b) => s.Cash - Reserve(s, b);

    static GameState Austerity(GameState s, Brain b)
    {
        double months = s.Cash / Math.Max(1, Burn(s));
        if (months >= Math.Min(4, b.ReserveMonths / 3)) return s;
        var g = s.ResearchGpus > 0 ? s with { ResearchGpus = 0, AiSplit = s.AiSplit.Keys.ToDictionary(k => k, _ => 0.0) } : s;
        var goes = g.Staff.Where(p => p.Task != "training").Sorted(Ts.By<Employee>((a, x) => x.Id - a.Id));
        foreach (var p in goes)
        {
            if (g.Cash / Math.Max(1, Burn(g)) >= 4 || g.Staff.Count <= 4) break;
            g = g with { Staff = g.Staff.Where(x => x.Id != p.Id).ToList() };
        }
        return g;
    }

    static GameState Organize(GameState s) => s.Incorporated ? s : Incorporate(s, s.CompanyName);

    static GameState Fundraise(GameState s)
    {
        var offer = CurrentOffer(s);
        if (offer.Blocked is not null || s.Raising is not null) return s;
        var g = s;
        if (Effort(g).Get("fundraising") <= 0)
        {
            var who = g.Elites.FirstOrDefault(id => Fns.AbilitiesOf(id).Contains("fundraising"));
            if (who is not null) g = LendElite(g, who, "fundraising");
        }
        return WhyNotAcceptOffer(g) is not null ? s : AcceptOffer(g);
    }

    static GameState Research(GameState s, Brain b)
    {
        var prefer = new Dictionary<string, double> { ["science"] = 3 };
        var fields = StyleOf(b)?.O("fields");
        if (fields is not null) foreach (var (k, v) in fields.Json) prefer[k] = v!.GetValue<double>();
        var g = s;
        string[] frontier = ["labauto", "robolab", "biolab", "physlab", "foundry"];
        foreach (var id in frontier) if (WhyNotUnlock(g, id) is null) g = UnlockAlgorithm(g, id);
        bool saving = !g.Algorithms.Contains("labauto") && g.Models.Any(m => Agi.IsAgi(m));
        if (WhyNotUnlock(g, "fundevents") is null) g = UnlockAlgorithm(g, "fundevents");
        if (WhyNotUnlock(g, "aligntune") is null) g = UnlockAlgorithm(g, "aligntune");
        for (int i = 0; i < 6; i++)
        {
            string? best = null;
            double bestCost = 0;
            foreach (var a in C.List("ALGORITHMS"))
            {
                if (g.Algorithms.Contains(a.Id) || WhyNotUnlock(g, a.Id) is not null) continue;
                if (saving && a.S("field") == "buildings") continue;
                double cost = UnlockCost(a.Id, g) / (prefer.TryGetValue(a.S("field"), out var w) ? w : 1);
                if (best is null || cost < bestCost) { best = a.Id; bestCost = cost; }
            }
            if (best is null) break;
            g = UnlockAlgorithm(g, best);
        }
        return g;
    }

    static double ReleasedBest(GameState s) => BestModel(s, true)?.Score ?? 0;

    static GameState Models(GameState s, Brain b)
    {
        var g = s;
        var top = BestModel(g, true);
        foreach (var m in g.Models.ToList())
            if (m.Released && top is not null && m.Id != top.Id && m.Serving > 0 && top.Users >= m.Users) g = SetServing(g, m.Id, 0);
        double? cap = RiskCap(g);
        double risk(Model m) => 1 - Math.Pow(1 - IncidentChance(g, m with { Serving = Math.Max(1, m.Serving) }), 30);
        if (top is not null && cap is not null && risk(top) > cap)
        {
            if (top.Serving > 0) g = SetServing(g, top.Id, 0);
        }
        else if (top is not null)
        {
            double want = Math.Min(GpusToServe(g, top), g.Gpus < 5000 ? double.PositiveInfinity : Math.Floor(g.Gpus * 0.65));
            double cur = g.Models.First(m => m.Id == top.Id).Serving;
            if (want > cur) g = SetServing(g, top.Id, cur + Math.Min(want - cur, Math.Floor(FreeGpus(g))));
            else if (want < cur * 0.8) g = SetServing(g, top.Id, want);
        }
        if (g.Training is not null) return g;

        double tolerable = Math.Min(cap ?? 1, 0.05 + 0.6 * (1 - b.Safety));
        bool alignable(Model m) => m.Alignment < 80 + 15 * b.Safety;
        double monthlyRisk(Model m)
        {
            var asServed = m.Released ? m with { Serving = Math.Max(1, m.Serving) } : m with { Released = true, Serving = top?.Serving ?? 1, Users = top?.Users ?? 0 };
            return 1 - Math.Pow(1 - IncidentChance(g, asServed), 30);
        }
        double alignGpus = Math.Floor(FreeGpus(g));
        var risky = g.Models.Where(m => m.Released && (m.Serving > 0 || m.Id == top?.Id)).Sorted(Ts.By<Model>((x, y) => monthlyRisk(y) - monthlyRisk(x))).FirstOrDefault();
        if (risky is not null && alignGpus >= 1 && alignable(risky) && monthlyRisk(risky) > tolerable && WhyNotProtocol(g, risky.Id, "align", alignGpus) is null) return StartProtocol(g, risky.Id, "align", alignGpus);

        var fresh = g.Models.Where(m => !m.Released && !m.Flagged).Sorted(Ts.By<Model>((a, x) => x.Score - a.Score)).FirstOrDefault();
        double bar = ReleasedBest(g) * (1 + b.ReleaseMargin);
        var style = StyleOf(b);
        if (fresh is not null && fresh.Score > bar && style?.B("testAlignment") == true && fresh.Stage == "post" && fresh.Tested is null && WhyNotTestAlignment(g, fresh.Id) is null && g.Cash > Reserve(g, b) * 0.5) g = TestAlignment(g, fresh.Id);
        if (fresh is not null && fresh.Score > bar && g.Models.FirstOrDefault(m => m.Id == fresh.Id)?.Flagged != true)
        {
            var methods = PostMethods(g, fresh);
            if (b.PostTrain >= 0.35 && methods.Count > 0 && fresh.Stage != "post")
            {
                var plan = new PostPlan(methods, b.Focus, Math.Max(1, Math.Floor(FreeGpus(g))));
                if (PostCost(g, fresh, plan) < Spare(g, b) + Reserve(g, b) * 0.5)
                {
                    var next = StartPostTraining(g, fresh.Id, plan);
                    if (!ReferenceEquals(next, g)) return next;
                }
            }
            if (alignGpus >= 1 && alignable(fresh) && monthlyRisk(fresh) > tolerable && WhyNotProtocol(g, fresh.Id, "align", alignGpus) is null) return StartProtocol(g, fresh.Id, "align", alignGpus);
            double gpus = Math.Max(1, Math.Min(Math.Floor(FreeGpus(g)), GpusToServe(g, fresh)));
            if (Strategy.LawOn(g, "mandatory_evals") && g.Models.FirstOrDefault(m => m.Id == fresh.Id) is { Tested: null } && WhyNotTestAlignment(g, fresh.Id) is null) g = TestAlignment(g, fresh.Id);
            bool open = g.Strat?.Charter?.Main == "commons" && g.Algorithms.Contains("cm_foundation") && g.Algorithms.Contains("cm_hosting") && WhyNotRelease(g, fresh.Id, gpus, true) is null;
            if (WhyNotRelease(g, fresh.Id, gpus, open) is null && (cap is null || monthlyRisk(fresh) <= cap)) g = ReleaseModel(g, fresh.Id, gpus, open);
        }

        var served = BestModel(g, true);
        if (style?.B("quantize") == true && served is not null && !served.Quantized && served.Serving > 0)
        {
            double gpus = Math.Max(1, Math.Floor(FreeGpus(g) * 0.5));
            if (WhyNotProtocol(g, served.Id, "quant", gpus) is null) return StartProtocol(g, served.Id, "quant", gpus);
        }

        var best = BestModel(g);
        if (best is not null && b.AiResearch > 0.05)
        {
            if (g.DeployedModelId != best.Id) g = DeployModel(g, best.Id);
            double target = Math.Floor(g.Gpus * b.AiResearch * 0.25);
            double ml = g.AiSplit.Get("ml");
            if (ml < target) g = SetAiGpus(g, "ml", Math.Min(target, ml + Math.Floor(FreeGpus(g) * 0.5)));
            else if (ml > target * 1.3) g = SetAiGpus(g, "ml", target);
        }

        return Pretrain(g, b);
    }

    static GameState Pretrain(GameState g, Brain b)
    {
        double gpus = Math.Floor(FreeGpus(g));
        if (gpus < 1 || g.Data <= 0) return g;
        var algorithms = PreAlgorithms(g);
        double target = Ts.Max(g.Models.Select(m => m.Score).Prepend(ReleasedBest(g))) * 1.05;
        var sizes = C.List("MODEL_SIZES");
        for (int i = sizes.Count - 1; i >= 0; i--)
        {
            var size = sizes[i];
            if (gpus < size.D("minCompute")) continue;
            double daysPerTb = PlanCompute(g, new TrainingPlan { Size = size.Id, Gpus = gpus, Data = 1, Passes = 1, Algorithms = algorithms }) / gpus;
            double fit = Math.Min(g.Data, Math.Max(0.1, b.TrainDays / Math.Max(1e-9, daysPerTb)));
            var plan = new TrainingPlan { Size = size.Id, Gpus = gpus, Data = Js.Round(fit * 10) / 10, Passes = 1, Algorithms = algorithms };
            if (plan.Data <= 0 || PlanDays(g, plan) > b.TrainDays * 1.5) continue;
            if (EstimateScore(g, plan) < target) continue;
            if (PlanCost(g, plan) > Math.Max(0, Spare(g, b)) + Reserve(g, b) * 0.5) continue;
            if (WhyNotTrain(g, plan) is not null) continue;
            return StartTraining(g, plan);
        }
        return g;
    }

    const double GATHER_SHARE = 0.2;

    static GameState Data(GameState s, Brain b)
    {
        var g = s;
        double target = Math.Floor(ResearcherCount(g) * GATHER_SHARE);
        double cur = g.DataGatherers;
        if (target != cur)
        {
            double free = IdleResearchers(g);
            double splitMl = g.ResearchSplit.Get("ml");
            double fromMl = Math.Max(0, Math.Min(splitMl, target - cur - free));
            double ml = splitMl - fromMl + Math.Max(0, cur - target);
            g = g with { ResearchSplit = g.ResearchSplit.With("ml", ml), DataGatherers = target > cur ? cur + Math.Min(target - cur, free + fromMl) : target };
        }
        foreach (var src in C.List("DATA_SOURCES"))
        {
            if (WhyNotGetData(g, src.Id) is not null) continue;
            double cost = DataSourceCost(g, src.Id);
            if (src.Id != "crawl" && cost > Spare(g, b) * b.DataBuy * 0.5) continue;
            g = GetData(g, src.Id);
        }
        return g;
    }

    static readonly Dictionary<string, string> HOME = new()
    {
        ["ml"] = "ml_lab", ["alignment"] = "ml_lab", ["training"] = "ml_lab", ["data"] = "ml_lab",
        ["pr"] = "marketing_pod", ["fundraising"] = "marketing_pod", ["security"] = "ml_lab",
    };

    static (int Campus, int Plot)? FreePlot(GameState s)
    {
        foreach (var campus in s.Campuses.Select(c => c.Id).Prepend(0))
        {
            int owned = CampusGrid(s, campus).Owned;
            for (int plot = 0; plot < owned; plot++) if (WhyNotPlot(s, campus, plot) is null) return (campus, plot);
        }
        return null;
    }

    static Obj? RoleOfTask(string t) { string task = t == "ml" || t == "alignment" ? "research" : t; return C.List("ROLES").FirstOrDefault(r => r.Sn("task") == task); }

    static GameState Grow(GameState s, Brain b)
    {
        var g = s;
        double money = Spare(g, b);
        if (money <= 0) return g;
        double gpuMoney = !TALENT_ON && g.Staff.Count < 6 ? 0 : money * b.GpuShare;
        double price = ChipPrice(g);
        if (gpuMoney > price)
        {
            if (FreeSlots(g) < 1) g = MakeRoomForGpus(g, gpuMoney);
            double n = Math.Min(Math.Min(Math.Floor(FreeSlots(g)), Math.Floor(gpuMoney / price)), Math.Floor(g.ChipsLeft));
            if (n >= 1 && WhyNotBuyGpus(g, n) is null)
            {
                g = BuyGpus(g, n);
                gpuMoney -= n * price;
            }
        }
        money = Math.Min(Spare(g, b), money * (1 - b.GpuShare));
        double total = b.Mix.Values.Aggregate(0.0, (n, x) => n + x);
        if (total == 0) total = 1;
        var blocked = new HashSet<string>();
        for (int i = 0; i < 40 && money > 0; i++)
        {
            var gg = g;
            var counts = BOT_TASKS.ToDictionary(t => t, t => t == "ml" || t == "alignment" ? gg.ResearchSplit.Get(t) : gg.Staff.Count(p => p.Task == t));
            double staff = g.Staff.Count + 1;
            var want = BOT_TASKS.Where(t => !blocked.Contains(t) && b.Mix.Get(t) > 0.02 && RoleOfTask(t) is not null)
                .Sorted(Ts.By<string>((x, y) => counts[x] / staff - b.Mix.Get(x) / total - (counts[y] / staff - b.Mix.Get(y) / total))).FirstOrDefault();
            if (want is null) break;
            var role = RoleOfTask(want)!;
            var place = Facilities(g).FirstOrDefault(f => MaxHire(gg, f.Id, role.Id) > 0);
            if (place is null)
            {
                var room = MakeRoom(g, want);
                if (!ReferenceEquals(room, g))
                {
                    g = room;
                    break;
                }
                blocked.Add(want);
                continue;
            }
            double salary = RoleSalary(g, role);
            if (g.Cash - RoleHireCost(g, role) < Reserve(g, b, salary)) break;
            var next = HireRole(g, place.Id, role.Id);
            if (ReferenceEquals(next, g)) break;
            if (want == "alignment")
            {
                var sp = next.ResearchSplit;
                next = IdleResearchers(next) > 0 ? SetResearchers(next, "alignment", sp.Get("alignment") + 1)
                    : sp.Get("ml") > 0 ? next with { ResearchSplit = sp.With("ml", sp.Get("ml") - 1).With("alignment", sp.Get("alignment") + 1) } : next;
            }
            else if (want == "ml" && IdleResearchers(next) > 0) next = SetResearchers(next, "ml", next.ResearchSplit.Get("ml") + 1);
            money -= g.Cash - next.Cash;
            g = next;
        }
        return g;
    }

    static GameState MakeRoom(GameState s, string task)
    {
        if (task == "data")
        {
            if (s.Farms.Any(f => f.DaysLeft > 0)) return s;
            var spot = FreePlot(s);
            if (spot is { } sp && WhyNotBuyFarm(s, sp.Campus, sp.Plot) is null) return BuyFarm(s, sp.Campus, sp.Plot);
            var grow = s.Farms.FirstOrDefault(f => WhyNotUpgradeFarm(s, f.Id) is null);
            if (grow is not null && s.Cash > FarmUpgradeCost(grow.Kind) * 3) return UpgradeFarm(s, grow.Id);
            if (spot is not null) return s;
            return Expand(s, s.Cash / 1.5);
        }
        string type = HOME.TryGetValue(task, out var h) ? h : "ml_lab";
        var upgradable = s.Buildings.FirstOrDefault(x => x.Type == type && WhyNotUpgradeBuilding(s, x.Id) is null);
        if (upgradable is not null && s.Cash > C.Map("BUILDINGS")[type].D("cost") * 3) return UpgradeBuilding(s, upgradable.Id);
        if (s.Buildings.Any(x => x.Type == type && x.DaysLeft > 0)) return s;
        var at = FreePlot(s);
        if (at is { } p) return WhyNotBuild(s, type, p.Plot, p.Campus) is not null ? s : Build(s, type, p.Plot, p.Campus);
        return Expand(s, s.Cash / 1.5);
    }

    static GameState Expand(GameState s, double money)
    {
        if (LandPrice(s) > money) return s;
        var room = s.Campuses.FirstOrDefault(c => WhyNotBuyLand(s, c.Id) is null);
        if (room is not null) return BuyLand(s, room.Id);
        return WhyNotBuyCampus(s, "lot") is not null ? s : BuyCampus(s, "lot");
    }

    static GameState MakeRoomForGpus(GameState s, double money)
    {
        foreach (var f in Facilities(s))
        {
            if (f.Id <= 0 || !f.Ready || f.Racks >= f.MaxRacks) continue;
            var next = BuyRack(s, f.Id);
            if (!ReferenceEquals(next, s)) return next;
        }
        foreach (var f in s.Farms) if (WhyNotUpgradeFarm(s, f.Id) is null && money > 0) return UpgradeFarm(s, f.Id);
        var spot = FreePlot(s);
        if (spot is { } sp && WhyNotBuyFarm(s, sp.Campus, sp.Plot) is null) return BuyFarm(s, sp.Campus, sp.Plot);
        if (spot is null) return Expand(s, money);
        return s;
    }

    static GameState TalentMove(GameState s, Brain b)
    {
        var g = s;
        foreach (var c in g.Candidates.ToList())
        {
            if (c.Kind != "elite" || WhyNotHireCandidate(g, c.Id) is not null) continue;
            double before = g.Cash;
            var next = HireCandidate(g, c.Id);
            bool keen = StyleOf(b)?.B("hireAnyTalent") == true;
            if (before - next.Cash > Spare(g, b) * (keen ? 0.8 : 0.5) || next.Cash < Reserve(next, b) * (keen ? 0.85 : 1)) continue;
            g = next;
        }
        return g;
    }

    static GameState MarketingMove(GameState s, Brain b)
    {
        var g = s;
        if (BestModel(g, true) is not null && !g.Buildings.Any(x => x.Type == "marketing_pod") && g.Cash > C.Map("BUILDINGS")["marketing_pod"].D("cost") * 3) g = MakeRoom(g, "pr");
        if (WhyNotFundEvent(g) is null) g = HostFundEvent(g);
        if (StyleOf(b)?.B("recruitEvents") == true && WhyNotRecruitEvent(g) is null && g.Cash > Reserve(g, b) + RECRUIT_EVENT_COST * 4) g = HostRecruitEvent(g);
        if (g.Cash < Reserve(g, b) * 0.5)
        {
            foreach (var c in g.Campaigns.ToList()) g = StopCampaign(g, c.Kind);
            return g;
        }
        if (b.Marketing < 0.15) return g;
        var top = BestModel(g, true);
        double mine = top is not null ? top.Score : 0;
        var gl = g;
        var leader = SmearTargets(g).Select(t => (T: t, Score: gl.Arena?.Peers.FirstOrDefault(p => p.Id == t.Id)?.Best?.Score ?? 0))
            .Sorted(Ts.By<(LabRef T, double Score)>((x, y) => y.Score - x.Score)).Select(x => ((LabRef T, double Score)?)x).FirstOrDefault();
        var order = new List<(string Kind, string? Target)> { ("image", null) };
        if (b.Marketing >= 0.5 && leader is { } l && (l.Score > mine || StyleOf(b)?.B("smearAlways") == true)) order.Add(("smear", l.T.Id));
        foreach (var (kind, target) in order)
        {
            if (!MarketingOpen(g, kind) || g.Campaigns.Any(c => c.Kind == kind)) continue;
            var lead = CampaignLeads(g).Where(id => id != "you").FirstOrDefault();
            if (lead is null) break;
            var budgets = CampaignBudgets(g, kind, target);
            int step = (int)Math.Min(budgets.Count - 1, Math.Floor(b.Marketing * budgets.Count));
            double budget = budgets[step];
            if (budget > Spare(g, b) * 0.15 || g.Cash < Reserve(g, b) + budget * 3) continue;
            var plan = new CampaignPlan(lead, FreeMarketingStaff(g), budget, top?.Id, target);
            if (WhyNotCampaign(g, kind, plan) is not null) continue;
            g = StartCampaign(g, kind, plan);
        }
        return g;
    }

    static double? RiskCap(GameState s)
    {
        if (s.GovCase is not null) return s.Scrutiny >= 70 ? 0.01 : 0.03;
        return s.Scrutiny >= 30 ? 0.15 : null;
    }

    static GameState Feds(GameState s)
    {
        var c = s.GovCase;
        var g = s;
        if (c is not null && !c.Intel && WhyNotReconAgent(g) is null) g = ReconAgent(g);
        var k = g.GovCase;
        if (k is not null && k.Intel)
        {
            double price = Math.Ceiling(k.Price / 50_000) * 50_000;
            if (k.Amenable >= 0.45 && g.Cash > price * 1.5 && WhyNotBribe(g, price) is null) return BribeAgent(g, price);
        }
        var limit = RiskCap(g);
        if (limit is not null)
            foreach (var m in g.Models.ToList())
                if (m.Released && m.Serving > 0 && 1 - Math.Pow(1 - IncidentChance(g, m), 30) > limit) g = SetServing(g, m.Id, 0);
        return g;
    }

    static GameState AgiMove(GameState s, Brain b)
    {
        var g = s;
        List<Model> agis() => g.Models.Where(m => Agi.IsAgi(m)).ToList();
        if (agis().Count == 0) return g;
        double limit = 0.4 + 0.5 * (1 - b.Safety);
        foreach (var slot in g.Rsi.ToList()) if (WhyNotTestAlignment(g, slot.ModelId) is null) g = TestAlignment(g, slot.ModelId);
        foreach (var m in agis().Sorted(Ts.By<Model>((x, y) => y.Score - x.Score)))
        {
            if (Agi.AligningJob(g, m.Id) is not null || (Agi.DriftDanger(m) < limit && !m.Flagged)) continue;
            var overseers = agis()
                .Where(o => o.Id != m.Id && !o.Flagged && Agi.AligningJob(g, o.Id) is null && Agi.DriftDanger(o) < 0.8)
                .Sorted(Ts.By<Model>((x, y) => y.Score - x.Score)).Select(o => (Model?)o).Append(null).ToList();
            int ok = overseers.FindIndex(o => Agi.WhyNotAlign(g, m.Id, o?.Id) is null);
            if (ok >= 0) g = Agi.StartAlign(g, m.Id, overseers[ok]?.Id);
            else if (Agi.InRsi(g, m.Id) is not null) g = Agi.StopRsi(g, m.Id);
        }
        foreach (var m in agis().Sorted(Ts.By<Model>((x, y) => y.Score - x.Score)))
        {
            if (g.Rsi.Count >= 2) break;
            if (Agi.InRsi(g, m.Id) is not null || Agi.AligningJob(g, m.Id) is not null || m.Flagged || Agi.DriftDanger(m) >= limit) continue;
            double gpus = Math.Floor(FreeGpus(g) * (g.Rsi.Count > 0 ? 0.8 : 0.45));
            if (Agi.WhyNotRsi(g, m.Id, gpus) is null) g = Agi.StartRsi(g, m.Id, gpus);
        }
        if (g.Rsi.Count > 0)
        {
            double share = Math.Floor((FreeGpus(g) + g.Rsi.Aggregate(0.0, (n, x) => n + x.Gpus)) * 0.9 / g.Rsi.Count);
            foreach (var slot in g.Rsi.ToList()) if (slot.Gpus < share * 0.8) g = Agi.SetRsiGpus(g, slot.ModelId, share);
        }
        return g;
    }

    static GameState Science(GameState s, Brain b)
    {
        var g = s;
        if (!g.Models.Any(m => Agi.IsAgi(m))) return g;
        string[] order = ["robotics_lab", "bio_lab", "physics_lab", "chip_foundry"];
        var frontierLabs = C.Strs("FRONTIER_LABS");
        foreach (var type in order.Where(t => frontierLabs.Contains(t)))
        {
            if (!HasUnlock(g, $"build:{type}") || g.Buildings.Any(x => x.Type == type)) continue;
            if (g.Cash < C.Map("BUILDINGS")[type].D("cost") + Reserve(g, b) * 0.5) break;
            var spot = FreePlot(g);
            if (spot is not { } sp)
            {
                g = Expand(g, g.Cash / 1.5);
                break;
            }
            if (WhyNotBuild(g, type, sp.Plot, sp.Campus) is null) g = Build(g, type, sp.Plot, sp.Campus);
            break;
        }
        double aiTarget = Math.Floor(g.Gpus * Math.Max(0.1, b.AiResearch) * 0.25);
        string? field = !g.Algorithms.Contains("labauto") ? "buildings" : g.FieldsOpen.Contains("science") ? "science" : null;
        if (field is not null && g.DeployedModelId is not null && g.AiSplit.Get(field) < aiTarget * 0.8) g = SetAiGpus(g, field, Math.Min(aiTarget, g.AiSplit.Get(field) + Math.Floor(FreeGpus(g) * 0.5)));
        double bold = 1 - b.Safety;
        bool careful = b.Style == "safety" || b.Safety >= 0.97;
        if (Agi.WhyNotRobotFactory(g) is null && g.Cash > Reserve(g, b) + Agi.ROBOT_FACTORY_COST * 2 && g.RobotFactories < 4 + Math.Floor(g.Cash / 2e10)) g = Agi.BuildRobotFactory(g);
        if (HasUnlock(g, "op:robots") && g.War is null)
        {
            double need = 0.7 - 0.25 * bold;
            if (!g.GovFallen && g.Robots >= Agi.ROBOTS_FOR_GOV * 1.5 && Agi.WarChance(g, "gov") >= need && Agi.WhyNotWar(g, "gov") is null) g = Agi.StartWar(g, "gov");
            else
            {
                var gg = g;
                var best = Agi.LabsLeft(g).Select(id => (Id: id, P: Agi.WarChance(gg, id))).Sorted(Ts.By<(string Id, double P)>((x, y) => y.P - x.P));
                if (best.Count > 0 && best[0].P >= need && Agi.WhyNotWar(g, best[0].Id) is null) g = Agi.StartWar(g, best[0].Id);
            }
        }
        if (!careful)
        {
            foreach (var kind in new[] { "virus", "vaccine", "vaccinate" })
            {
                if (Agi.WhyNotBio(g, kind) is not null) continue;
                if (g.Cash < Reserve(g, b) * 0.5 + 1e9) break;
                g = Agi.StartBio(g, kind);
                break;
            }
            if (g.Bio.Vaccinated && g.Bio.Virus is not null)
            {
                var gg = g;
                var target = Agi.LabsLeft(g).Where(id => !gg.Bio.Outbreaks.Any(o => o.Lab == id)).Sorted(Ts.By<string>((x, y) => Agi.LabScore(gg, y) - Agi.LabScore(gg, x))).FirstOrDefault();
                if (target is not null && Agi.WhyNotReleaseVirus(g, target) is null) g = Agi.ReleaseVirus(g, target);
            }
        }
        if (Agi.WhyNotMatrix(g) is null && g.Cash > Agi.MatrixCost(g) + Reserve(g, b)) g = Agi.StartMatrix(g);
        if (!careful && bold > 0.1 && g.Matrix is null && Agi.WhyNotGoo(g) is null) g = Agi.ReleaseGoo(g);
        return g with { Popups = [] };
    }

    // ---------- The five strategies ----------

    static GameState CharterMove(GameState s, Brain b)
    {
        var st = StyleOf(b);
        if (st is null || s.Strat?.Charter is not null) return s;
        var ch = st.O("charter")!;
        return Strategy.SetCharter(s, ch.S("main"), ch.Sn("ally"));
    }

    static string? LeaderOf(GameState s)
    {
        var peers = (s.Arena?.Peers ?? []).Where(p => !p.Out).ToList();
        var top = peers.Sorted(Ts.By<PeerLab>((x, y) => (y.Top ?? 0) - (x.Top ?? 0))).FirstOrDefault();
        // TypeScript sorts the filtered array in place, so peers[0] below is the sorted first
        peers = peers.Sorted(Ts.By<PeerLab>((x, y) => (y.Top ?? 0) - (x.Top ?? 0)));
        return top is not null && (top.Top ?? 0) > (BestModel(s)?.Score ?? 0) ? top.Id : peers.FirstOrDefault()?.Id;
    }

    static GameState StrategyMoves(GameState s, Brain b)
    {
        string? main = s.Strat?.Charter?.Main;
        if (main is null) return s;
        var g = s;
        bool rich(double cost) => g.Cash > Reserve(g, b) + cost * 2;
        var targets = Strategy.LabTargets(g);
        if (Strategy.LawOn(g, "licensing") && g.Strat!.Standing < 45)
        {
            if (!g.Algorithms.Contains("tp_policy") && WhyNotUnlock(g, "tp_policy") is null) g = UnlockAlgorithm(g, "tp_policy");
            if (Strategy.WhyNotBrief(g) is null && g.Cash > Reserve(g, b) * 0.5) g = Strategy.BriefGovernment(g);
        }
        foreach (var t in targets)
            if (Strategy.EvidenceOn(g, t.Id) >= 15 && !(main == "covert" && g.Algorithms.Contains("cv_kompromat")) && Strategy.WhyNotTip(g, t.Id) is null) g = Strategy.TipLab(g, t.Id);
        foreach (var bill in g.Strat!.Bills.ToList())
            if (bill.By != Strategy.SelfId(g) && C.Map("LAWS")[bill.Law].Strs("hurts").Contains(main) && rich(Strategy.LobbyCost(g)) && Strategy.WhyNotLobby(g, bill.Law, true) is null) g = Strategy.LobbyBill(g, bill.Law, true);
        switch (main)
        {
            case "trust":
            {
                foreach (var m in g.Models.ToList()) if (Strategy.WhyNotCertify(g, m.Id) is null && rich(Strategy.CertifyCost(g))) g = Strategy.CertifyModel(g, m.Id);
                if (Strategy.WhyNotBrief(g) is null && rich(Strategy.BriefCost(g))) g = Strategy.BriefGovernment(g);
                var law = new[] { "mandatory_evals", "compute_reporting", "licensing", "liability", "treaty" }.FirstOrDefault(l => Strategy.WhyNotPropose(g, l) is null);
                if (law is not null && rich(Strategy.BillCost(g))) g = Strategy.ProposeBill(g, law);
                foreach (var bill in g.Strat.Bills.ToList()) if (bill.By == Strategy.SelfId(g) && rich(Strategy.LobbyCost(g)) && Strategy.WhyNotLobby(g, bill.Law, false) is null) g = Strategy.LobbyBill(g, bill.Law, false);
                break;
            }
            case "market":
            {
                foreach (var m in g.Models.ToList()) if (m.Released && m.Open != true && (m.Price ?? 1) != 0.8 && Strategy.WhyNotSetPrice(g, m.Id, 0.8) is null) g = Strategy.SetPrice(g, m.Id, 0.8);
                var leader = LeaderOf(g);
                if (leader is not null && g.Cash > 3 * Reserve(g, b) && Strategy.WhyNotPriceWar(g) is null) g = Strategy.StartPriceWar(g);
                if (Strategy.WhyNotDeal(g) is null && rich(Strategy.DealCost(g))) g = Strategy.DistributionDeal(g);
                foreach (var t in targets) if (Strategy.WhyNotAcquire(g, t.Id) is null && rich(Strategy.AcquireCost(g, t.Id))) g = Strategy.AcquireLab(g, t.Id);
                foreach (var t in targets) if (Strategy.WhyNotBuyStake(g, t.Id) is null && rich(Strategy.StakeCost(g, t.Id))) g = Strategy.BuyStake(g, t.Id);
                if (Strategy.WhyNotPropose(g, "open_ban") is null && targets.Any(t => Strategy.KnownCharter(g, t.Id)?.Main == "commons") && rich(Strategy.BillCost(g))) g = Strategy.ProposeBill(g, "open_ban");
                break;
            }
            case "covert":
            {
                var leader = LeaderOf(g);
                string[] order = ["scout", "insider", "dirt", "research", "data", "poison", "hack", "weights", "kompromat"];
                foreach (var t in targets)
                {
                    foreach (var op in order)
                    {
                        if ((op == "poison" || op == "hack" || op == "weights") && t.Id != leader) continue;
                        if (Strategy.WhyNotContact(g, t.Id, op) is null && rich(Strategy.ContactCost(g, op)))
                        {
                            g = Strategy.ContactOp(g, t.Id, op);
                            break;
                        }
                    }
                }
                break;
            }
            case "commons":
            {
                if (Strategy.WhyNotReleaseDataset(g) is null) g = Strategy.ReleaseDataset(g);
                if (Strategy.WhyNotPublish(g) is null && g.Points.Get("ml") > Strategy.PaperCost(g) * 3) g = Strategy.PublishResearch(g);
                foreach (var m in g.Models.ToList()) if (Strategy.WhyNotCertify(g, m.Id) is null && rich(Strategy.CertifyCost(g) * 2)) g = Strategy.CertifyModel(g, m.Id);
                break;
            }
            case "frontier":
            {
                foreach (var t in targets) if (!g.Strat.Known.Contains(t.Id) && Strategy.WhyNotContact(g, t.Id, "scout") is null && rich(Strategy.ContactCost(g, "scout"))) g = Strategy.ContactOp(g, t.Id, "scout");
                break;
            }
        }
        return g;
    }
}
