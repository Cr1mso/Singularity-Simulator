// game.ts: your AI on research, renting models, researchers, effort, money, land and construction.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record CostBreakdown(double Overhead, double Salaries, double Elites, double Upkeep, double Buildings, double Farms, double Research, double Rental, double Marketing, double Discount, double Total);

public static partial class G
{
    public static bool SpiesOpen(GameState state) => HasWorker(state, "recon");

    public static Dictionary<string, double> EmptyFieldPoints() => FIELDS_ALL.ToDictionary(f => f, _ => 0.0);

    public static readonly string[] FIELDS_ALL = ["ml", "alignment", "data", "security", "marketing", "buildings", "frontier", "trust", "market", "covert", "commons", "science"];

    public static bool RecruitingOpen(GameState state) =>
        HasWorker(state, "recruiting") || state.Buildings.Any(b => b.Type == "recruiting_office" && b.DaysLeft == 0);

    static Dictionary<string, double> EmptySplit() => EmptyFieldPoints();

    static Model? DeployedModel(GameState state) => state.Models.FirstOrDefault(x => x.Id == state.DeployedModelId);

    public static double AiCopies(GameState state, string? field = null)
    {
        var m = DeployedModel(state);
        double gpus = field is not null ? state.AiSplit.Get(field) : state.ResearchGpus;
        return m is not null ? gpus * UsersPerGpu(state, m) / AI_USERS_EACH : 0;
    }

    public static double AiEffort(GameState state, string? field = null)
    {
        var m = DeployedModel(state);
        if (m is null) return 0;
        if (field is not null) return AiCopies(state, field) * AiSkill(m) * AI_APTITUDE[field];
        return AI_FIELDS.Aggregate(0.0, (n, f) => n + AiCopies(state, f) * AiSkill(m) * AI_APTITUDE[f]);
    }

    static bool AiOnMl(GameState state) => state.DeployedModelId is not null && state.AiSplit.Get("ml") > 0;

    public static double GpusForCopies(GameState state, Model m, double copies = 10) => Math.Max(1, Math.Ceiling(copies * AI_USERS_EACH / UsersPerGpu(state, m)));

    public static string? WhyNotDeploy(GameState state, int modelId)
    {
        if (!state.Models.Any(x => x.Id == modelId)) return "No such model.";
        if (state.DeployedModelId == modelId) return "Already working for you.";
        if (FreeGpus(state) + state.ResearchGpus < 1) return "No free compute to run it on.";
        return null;
    }

    public static GameState DeployModel(GameState state, int modelId)
    {
        if (WhyNotDeploy(state, modelId) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        return state with { DeployedModelId = modelId, News = AddNews(state, $"{m.Name} is now doing research for {state.CompanyName}.") };
    }

    public static GameState SetAiGpus(GameState state, string field, double gpus)
    {
        if (state.DeployedModelId is null) return state;
        if (!FieldOpen(state, field)) return state;
        double n = Math.Max(0, Math.Min(state.AiSplit.Get(field) + FreeGpus(state), Js.Round(gpus)));
        var aiSplit = state.AiSplit.With(field, n);
        return state with { AiSplit = aiSplit, ResearchGpus = AI_FIELDS.Aggregate(0.0, (t, f) => t + aiSplit.Get(f)) };
    }

    // ---------- Renting rival models ----------

    public static double RentPricePerCopy(double raw) => 0.02 * Math.Pow(ToIq(raw), 2);

    public static string? WhyNotRent(GameState state, string rivalId)
    {
        if (!C.Map("RIVAL_BY_ID").TryGetValue(rivalId, out var r) || !RivalAppeared(state, r, state.Date) || RivalModel(state, r).Score <= 0) return "No such model on the market.";
        if (RivalModel(state, r).Score >= C.Num("SUPERINTELLIGENCE")) return $"{r.S("name")} isn't renting out its AGI.";
        return null;
    }

    public static GameState RentModel(GameState state, string rivalId, double copies)
    {
        if (copies <= 0) return state with { Rental = null };
        if (WhyNotRent(state, rivalId) is not null) return state;
        var r = C.Map("RIVAL_BY_ID")[rivalId];
        var news = state.Rental?.RivalId == rivalId ? state.News : AddNews(state, $"{state.CompanyName} is now renting {r.S("name")}'s {RivalModel(state, r).Name} as AI employees.");
        return state with { Rental = new Rental { RivalId = rivalId, Copies = Js.Round(copies) }, News = news };
    }

    public static double RentalCostPerDay(GameState state)
    {
        if (state.Rental is null) return 0;
        return C.Map("RIVAL_BY_ID").TryGetValue(state.Rental.RivalId, out var r) ? state.Rental.Copies * RentPricePerCopy(RivalModel(state, r).Score) : 0;
    }

    public static double RentalEffort(GameState state)
    {
        if (state.Rental is null) return 0;
        if (!C.Map("RIVAL_BY_ID").TryGetValue(state.Rental.RivalId, out var r)) return 0;
        return state.Rental.Copies * 3 * Math.Pow(ToIq(RivalModel(state, r).Score) / 100, 2);
    }

    public static GameState SetAiTask(GameState state, string task) => AI_TASKS.Contains(task) ? state with { AiTask = task } : state;

    public static GameState StopResearchUse(GameState state) => state with { DeployedModelId = null, ResearchGpus = 0, AiSplit = EmptySplit() };

    public static double BuildingBonus(GameState state, string task) => 1 + C.Num("BUILDING_BONUS");

    static double SumTeam(List<double>? t) => (t ?? []).Aggregate(0.0, (n, x) => n + x);

    public static double ResearcherCount(GameState state) => state.Staff.Count(p => p.Task == "research");

    /// <summary>Researchers on a topic ("gather" for getting data).</summary>
    public static double ResearchersOn(GameState state, string field)
    {
        var split = state.ResearchSplit;
        double total = AI_FIELDS.Aggregate(0.0, (n, f) => n + split.Get(f)) + state.DataGatherers;
        double have = ResearcherCount(state);
        double n = field == "gather" ? state.DataGatherers : split.Get(field);
        return total > have && total > 0 ? n * have / total : n;
    }

    public static double IdleResearchers(GameState state) =>
        Math.Max(0, ResearcherCount(state) - AI_FIELDS.Aggregate(0.0, (n, f) => n + state.ResearchSplit.Get(f)) - state.DataGatherers);

    public const double GATHER_TB_PER_DAY = 0.1;

    public static double GatherTbPerDay(GameState state)
    {
        var people = state.Staff.Where(p => p.Task == "research").ToList();
        if (people.Count == 0) return 0;
        double level = people.Aggregate(0.0, (n, p) => n + p.Level) / people.Count;
        double years = Math.Max(0, YearsBetween("2018-01-01", state.Date));
        return ResearchersOn(state, "gather") * (level / 2) * GATHER_TB_PER_DAY * Math.Pow(1.5, years) * AlgoProduct(state, "dataMult") * (Strategy.LawOn(state, "data_privacy") ? 0.7 : 1);
    }

    public static GameState SetGatherers(GameState state, double n) =>
        state with { DataGatherers = Math.Max(0, Math.Min(Js.Round(n), state.DataGatherers + IdleResearchers(state))) };

    public static double ResearchEffort(GameState state, string field)
    {
        var people = state.Staff.Where(p => p.Task == "research").ToList();
        if (people.Count == 0) return 0;
        double level = people.Aggregate(0.0, (n, p) => n + p.Level) / people.Count;
        return ResearchersOn(state, field) * level;
    }

    public static GameState SetResearchers(GameState state, string field, double n)
    {
        double cur = state.ResearchSplit.Get(field);
        double v = Math.Max(0, Math.Min(Js.Round(n), cur + IdleResearchers(state)));
        return state with { ResearchSplit = Merge(EmptySplit(), state.ResearchSplit).With(field, v) };
    }

    public static string? WhyNotResearch(GameState state, string field) => FieldOpen(state, field) ? null : "That skill isn't open yet.";

    /// <summary>Effort per day on each task.</summary>
    public static Dictionary<string, double> Effort(GameState state, bool withAi = true)
    {
        var o = EmptyAssign();
        foreach (var t in C.List("TASKS").Select(x => x.Id))
        {
            double e = state.Staff.Aggregate(0.0, (n, p) => n + (p.Task == t ? p.Level : 0));
            foreach (var id in state.Elites) e += EliteContribution(state, id, t);
            if (t is "ml" or "alignment") e += ResearchEffort(state, t);
            if (!withAi)
            {
                o[t] = e * BuildingBonus(state, t);
                continue;
            }
            string? field = AI_FIELDS.FirstOrDefault(f => FIELD_TASK.GetValueOrDefault(f) == t);
            if (field is not null) e += AiEffort(state, field);
            if (state.AiTask == t) e += RentalEffort(state);
            o[t] = e * BuildingBonus(state, t);
        }
        if (state.Algorithms.Contains("fr_crunch")) foreach (var t in new[] { "ml", "training", "data" }) o[t] *= 1.3;
        return o;
    }

    // ---------- Money ----------

    public static CostBreakdown MonthlyCosts(GameState state)
    {
        double salaries = state.Staff.Aggregate(0.0, (n, p) => n + RoleSalary(state, RoleOf(p)));
        double elites = state.Elites.Aggregate(0.0, (n, id) => n + EliteSalary(state, id));
        double buildings = Js.Round(state.Buildings.Where(b => b.DaysLeft == 0).Aggregate(0.0, (n, b) => n + Building(b.Type).D("upkeep")) * AlgoProduct(state, "upkeepMult"));
        double farms = state.Farms.Where(f => f.DaysLeft == 0).Aggregate(0.0, (n, f) => n + C.Map("FARM_BY_KIND")[f.Kind].D("upkeep"));
        double upkeep = buildings + farms;
        double research = Js.Round(state.ResearchGpus * ComputePowerPrice(state) * 30);
        double rental = Js.Round(RentalCostPerDay(state) * 30);
        double gross = state.Overhead + salaries + elites + upkeep + research + rental;
        double titleCut = state.Elites.Aggregate(0.0, (n, id) => n + (C.Map("POSITION_BY_ID").TryGetValue(state.Positions.GetValueOrDefault(id) ?? "", out var pos) ? pos.D("costCut") : 0));
        double discount = gross * Math.Min(0.6, PerkTotal(state, "costCut") + titleCut + (1 - AlgoProduct(state, "costMult")));
        double marketing = state.Campaigns.Aggregate(0.0, (n, c) => n + c.Budget);
        return new CostBreakdown(state.Overhead, salaries, elites, upkeep, buildings, farms, research, rental, marketing, discount, gross - discount + marketing);
    }

    public static double DailyCosts(GameState state)
    {
        var c = MonthlyCosts(state);
        return (c.Total - c.Marketing) / 30;
    }

    public static double MonthlyNet(GameState state) => state.RevenueToday * 30 - MonthlyCosts(state).Total;

    public static double RunwayMonths(GameState state)
    {
        double burn = MonthlyCosts(state).Total - state.RevenueToday * 30;
        return burn > 0 ? state.Cash / burn : double.PositiveInfinity;
    }

    const double RECRUIT_BASE = 0.01;
    const double RECRUIT_PER_EFFORT = 0.003;
    const int MAX_LEADS = 6;

    public static double RecruitAppeal(GameState state) => Math.Max(0.2, 1 + (state.Approval - 50) / 50);

    public sealed record Rates(Dictionary<string, double> Xp, double Recruit);

    public static Rates GetRates(GameState state)
    {
        var e = Effort(state);
        return new Rates(e, Math.Min(0.08, (RECRUIT_BASE + e.Get("recruiting") * RECRUIT_PER_EFFORT) * LevelPerks(state).Recruit * RecruitAppeal(state) * (state.Algorithms.Contains("cm_fellows") ? 1.5 : 1)));
    }

    // ---------- Land and construction ----------

    public static double LandPrice(GameState state) => C.Num("PLOT_PRICE");

    public static string? WhyNotBuyLand(GameState state, int campus = 0)
    {
        if (campus == 0) return "Your headquarters stands alone. Buy plots in another state: click it on the map.";
        if (!state.Campuses.Any(x => x.Id == campus)) return "You don't have that campus.";
        var grid = CampusGrid(state, campus);
        if (grid.Owned >= grid.Cols * grid.Rows) return "You own every plot here. Buy plots in another state.";
        if (state.Cash < LandPrice(state)) return "Not enough cash.";
        return null;
    }

    public static GameState BuyLand(GameState state, int campus = 0)
    {
        if (WhyNotBuyLand(state, campus) is not null) return state;
        var c = state.Campuses.First(x => x.Id == campus);
        int owned = CampusGrid(state, campus).Owned;
        return state with
        {
            Cash = state.Cash - LandPrice(state),
            Campuses = state.Campuses.Select(x => x.Id == campus ? x with { Owned = owned + 1 } : x).ToList(),
            News = AddNews(state, $"{state.CompanyName} bought another plot in {c.City}."),
        };
    }

    public static string? WhyNotBuild(GameState state, string type, int plot, int campus = 0)
    {
        if (IsHq(type)) return "You already have a headquarters.";
        if (FrontierLab(type) && !HasUnlock(state, $"build:{type}")) return $"Needs {Building(type).S("name").Replace("Laboratory", "Laboratories").Replace("Foundry", "Foundries")} from the Company expansion skill.";
        if (HqBuilding(state).Type != "hq") return "Move into a real headquarters before you build a campus.";
        var why = WhyNotPlot(state, campus, plot);
        if (why is not null) return why;
        if (state.Cash < Building(type).D("cost")) return "Not enough cash.";
        return null;
    }

    public static GameState Build(GameState state, string type, int plot, int campus = 0)
    {
        if (WhyNotBuild(state, type, plot, campus) is not null) return state;
        var def = Building(type);
        var b = new Building { Id = state.NextBuildingId, Type = type, Plot = plot, Campus = campus, DaysLeft = Math.Ceiling(def.D("buildDays") / AlgoProduct(state, "buildSpeed")), Racks = 0, Tier = 1, UpgradeDays = 0, Paid = def.D("cost") };
        return state with
        {
            Cash = state.Cash - def.D("cost"),
            Buildings = state.Buildings.Plus(b),
            NextBuildingId = state.NextBuildingId + 1,
            News = AddNews(state, $"Construction started on a new {def.S("name")}."),
        };
    }
}
