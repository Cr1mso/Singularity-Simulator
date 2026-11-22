// game.ts: what people cost, getting data and scraping.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;

namespace Singularity.Engine.Rules;

public static partial class G
{
    public static double StaffCostMult(GameState state) => 1 + Math.Min(4, AiUseShare(state) * 25);

    public static double StarCostMult(GameState state) => Math.Min(100, 1 + 80 * Math.Pow(AiUseShare(state) / 0.1, 1.5));

    public static double RoleHireCost(GameState state, Obj r) => Js.Round(r.D("hireCost") * StaffCostMult(state) / 1000) * 1000;

    public static double RoleSalary(GameState state, Obj r) => Js.Round(r.D("salary") * StaffCostMult(state) / 100) * 100;

    public static double SigningBonus(GameState state, string id) =>
        C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? Js.Round(e.D("signingBonus") * StarCostMult(state) / 10_000) * 10_000 : 0;

    public static double EliteSalary(GameState state, string id)
    {
        if (!C.Map("ELITE_BY_ID").TryGetValue(id, out var e)) return 0;
        if (e.B("fixedSalary")) return e.D("salary");
        return Js.Round(e.D("salary") * Math.Sqrt(StarCostMult(state)) / 100) * 100;
    }

    // ---------- Getting data ----------

    public static double DataTeamMult(GameState state) => 1 + Math.Min(1, Effort(state).Get("data") * 0.05);

    static Obj DataSource(string id) => C.Map("DATA_SOURCE_BY_ID")[id];

    public static double DataSourceTb(GameState state, string id)
    {
        double years = Math.Max(0, YearsBetween("2018-01-01", state.Date));
        return DataSource(id).D("tb") * Math.Pow(1.5, years) * AlgoProduct(state, "dataMult") * DataTeamMult(state);
    }

    public static bool DataSourceVisible(GameState state, string id)
    {
        if (!C.Map("DATA_SOURCE_BY_ID").TryGetValue(id, out var src)) return false;
        string? needs = src.Sn("needs");
        return needs is null || src.B("alwaysShown") || state.Algorithms.Contains(needs);
    }

    public static double DataSourceCost(GameState state, string id)
    {
        double years = Math.Max(0, YearsBetween("2018-01-01", state.Date));
        return Js.Round(DataSource(id).D("cost") * Math.Pow(1.25, years) * (Strategy.LawOn(state, "data_privacy") ? 1.5 : 1) / 1000) * 1000;
    }

    public static string? WhyNotGetData(GameState state, string id)
    {
        if (!C.Map("DATA_SOURCE_BY_ID").TryGetValue(id, out var src)) return "No such source.";
        string? needs = src.Sn("needs");
        if (needs is not null && !state.Algorithms.Contains(needs)) return $"Needs {(C.Map("ALGORITHM_BY_ID").TryGetValue(needs, out var a) ? a.S("name") : needs)} from the Data skill.";
        if (src.B("needsModel") && state.Models.Count == 0) return "Needs a model of your own to write the data.";
        if (state.Cash < DataSourceCost(state, id)) return "Not enough cash.";
        return ReadyText(state, $"data:{id}");
    }

    public static GameState GetData(GameState state, string id)
    {
        if (WhyNotGetData(state, id) is not null) return state;
        var src = DataSource(id);
        double tb = DataSourceTb(state, id);
        return state with
        {
            Cash = state.Cash - DataSourceCost(state, id),
            Data = state.Data + tb,
            ReadyOn = state.ReadyOn.With($"data:{id}", AddDays(state.Date, src.D("cooldownDays"))),
            News = AddNews(state, $"{src.S("name")}: +{(tb < 10 ? Js.ToFixed(tb, 1) : Js.Locale(Js.Round(tb)))} TB of training data."),
        };
    }

    public const double SCRAPE_TB_PER_DAY = 0.15;

    public static double DataStaff(GameState state) => state.Staff.Count(p => p.Task == "data");

    public static List<string> ScrapeLeads(GameState state) =>
        state.Elites.Where(id => AbilitiesOf(id).Contains("data") && state.Scrape?.Lead != id && !state.Campaigns.Any(c => c.Lead == id)).ToList();

    public sealed record ScrapeFactors(double Talent, double Team, double Skills, double Base, double TbPerDay);

    public static ScrapeFactors GetScrapeFactors(GameState state, string lead, double staff)
    {
        double talent = lead.Length > 0 ? 0.5 + TaskSkill(state, lead, "data") / 10 : 0;
        double team = 1 + Math.Min(2, Math.Max(0, staff) * 0.1);
        double skills = AlgoProduct(state, "dataMult");
        double b = SCRAPE_TB_PER_DAY * Math.Pow(1.5, Math.Max(0, YearsBetween("2018-01-01", state.Date)));
        return new ScrapeFactors(talent, team, skills, b, b * talent * team * skills * (Strategy.LawOn(state, "data_privacy") ? 0.7 : 1));
    }

    public static string? WhyNotScrape(GameState state, string lead, double staff)
    {
        if (state.Scrape is not null) return "You're already scraping.";
        if (lead.Length == 0) return ScrapeLeads(state).Count > 0 ? "Pick someone to run it." : "Needs talent who can do data engineering.";
        if (!ScrapeLeads(state).Contains(lead)) return "They can't run this.";
        if (staff < 0 || staff > DataStaff(state)) return "Not that many data engineers.";
        return null;
    }

    public static GameState StartScrape(GameState state, string lead, double staff)
    {
        if (WhyNotScrape(state, lead, staff) is not null) return state;
        var lent = LendElite(state, lead, "data");
        return lent with { Scrape = new Scrape { Lead = lead, Staff = Math.Floor(staff), Since = state.Date }, News = AddNews(state, $"{EliteName(state, lead)} is writing scrapers for the corners of the web the big crawls miss.") };
    }

    public static GameState ChangeScrape(GameState state, double staff)
    {
        if (state.Scrape is null || staff < 0 || staff > DataStaff(state)) return state;
        return state with { Scrape = state.Scrape with { Staff = Math.Floor(staff) } };
    }

    public static GameState StopScrape(GameState state, string? why = null)
    {
        var c = state.Scrape;
        if (c is null) return state;
        var next = state with { Scrape = null, News = AddNews(state, why ?? "You've stopped scraping.") };
        if (next.EliteLoans.TryGetValue(c.Lead, out var loan) && loan.To == "data") next = ReturnElite(next, c.Lead);
        return next;
    }

    public static ScrapeFactors AutoScrapeFactors(GameState state)
    {
        var f = GetScrapeFactors(state, "", DataStaff(state));
        double tbPerDay = f.Base * f.Team * f.Skills * (Strategy.LawOn(state, "data_privacy") ? 0.7 : 1);
        return f with { Talent = 1, TbPerDay = tbPerDay };
    }

    static void ScrapeDay(GameState next) => next.Data += AutoScrapeFactors(next).TbPerDay + GatherTbPerDay(next);

    public static string EliteName(GameState state, string id)
    {
        if (id == "you") return state.FounderName.Length > 0 ? state.FounderName : "You";
        return C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? e.S("name") : id;
    }
}
