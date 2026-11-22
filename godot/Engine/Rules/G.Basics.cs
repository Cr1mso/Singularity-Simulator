// game.ts: helpers, approval, the race, news. The rules are split over G.*.cs files by section, in the
// order they appear in game.ts, with the same names in PascalCase so the two can be read side by side.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public static partial class G
{
    // Numbers in text must print as JavaScript prints them, whatever the player's language.
    static G()
    {
        System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
        System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
    }

    public const int SAVE_VERSION = 62;
    public const int BANKRUPT_DAYS = 45;
    public const int BANKRUPT_WARN = 15;

    public static string AddDays(string iso, double days) => Dates.AddDays(iso, (int)days);
    public static int DaysBetween(string from, string to) => Dates.DaysBetween(from, to);
    static double YearsBetween(string from, string to) => Dates.YearsBetween(from, to);
    static double ClampPct(double x) => Math.Max(0, Math.Min(100, x));

    public static double ApprovalResistance(double approval) => Approval.Resistance(approval);
    public static double MoveApproval(double approval, double delta) => Approval.Move(approval, delta);

    public const bool FUNDING_ROUNDS_ON = true;
    public const bool INVESTORS_ON = true;
    public const bool IPO_ON = false;

    public static int CompanyStage(GameState state)
    {
        var best = BestModel(state, true);
        return best is not null ? C.Nums("COMPANY_STAGE_IQS").Count(iq => ToIq(best.Score) >= iq) : 0;
    }

    public static double RestingApproval(GameState state) =>
        50 + AlgoSum(state, "approvalBase") - (state.Algorithms.Contains("fr_crunch") ? 3 : 0);

    /// <summary><c>[x, next.seed] = rand(next.seed)</c></summary>
    public static double Roll(GameState s)
    {
        int seed = s.Seed;
        double x = Rand.Draw(ref seed);
        s.Seed = seed;
        return x;
    }

    public static string FlopsText(double units)
    {
        double pf = units * 0.125;
        if (pf < 1) return $"{Js.Round(pf * 1000)} TFLOPS";
        if (pf < 1000) return $"{(pf < 10 ? Js.ToFixed(pf, 1) : Js.Locale(Js.Round(pf)))} PFLOPS";
        if (pf < 1e6) return $"{Js.ToFixed(pf / 1000, pf < 1e4 ? 1 : 0)} EFLOPS";
        return $"{Js.ToFixed(pf / 1e6, 1)} ZFLOPS";
    }

    public static string IqText(double raw)
    {
        double iq = ToIq(raw);
        return iq < 10 ? Js.ToFixed(iq, 1) : Js.Locale(Js.Round(iq));
    }

    public const int MOVES_KEPT = 50;

    /// <summary>Add what an action did (the news it made) to the lab's move history.</summary>
    public static GameState LogMoves(GameState before, GameState after)
    {
        if (ReferenceEquals(after, before) || ReferenceEquals(after.News, before.News)) return after;
        var head = before.News.Count > 0 ? before.News[0] : null;
        int n = head is not null ? after.News.IndexOfRef(head) : after.News.Count;
        var fresh = n < 0 ? after.News.Take(Math.Max(0, after.News.Count - before.News.Count)) : after.News.Take(n);
        if (fresh.Count == 0) return after;
        return after with { Moves = fresh.Concat(before.Moves).Take(MOVES_KEPT).ToList() };
    }

    public static List<NewsItem> AddNews(GameState state, string text) =>
        state.News.Prepend(new NewsItem { Date = state.Date, Text = text }, 30);

    static double PerkTotal(GameState state, string key) =>
        state.Elites.Sum(id => C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? e.O("perk")?.D(key) ?? 0 : 0);

    static readonly string[] TaskIds = ["research", "ml", "alignment", "data", "training", "security", "pr", "fundraising", "recruiting", "law", "recon", "product", "policy"];

    static Dictionary<string, double> EmptyAssign() => TaskIds.ToDictionary(t => t, _ => 0.0);

    static Dictionary<string, T> MapTasks<T>(Func<string, T> fn) => C.List("TASKS").ToDictionary(t => t.Id, t => fn(t.Id));

    static Dictionary<string, double> InitialXp(string eliteId) => [];

    public static List<Obj> VisibleRivals(GameState state)
    {
        if (state.Arena is not null) return [];
        return C.List("RIVALS").Where(r => RivalAppeared(state, r, state.Date) && !state.TakenLabs.Contains(r.Id)).ToList();
    }

    static bool RivalAppeared(GameState state, Obj r, string date) => r.S("appearsOn").Le(date);

    public static Obj LeadRival(GameState state) =>
        C.Map("RIVAL_BY_ID").TryGetValue(state.Race.Lead, out var r) ? r : C.List("RIVALS")[0];

    public static Obj RaceLeader(GameState state)
    {
        var lead = LeadRival(state);
        if (state.Date.Ge(C.Str("REAL_END")) && RivalAppeared(state, lead, state.Date)) return lead;
        return VisibleRivals(state).Aggregate(C.List("RIVALS")[0], (best, r) => RivalModel(state, r).Score > RivalModel(state, best).Score ? r : best);
    }

    public static string AscendDate(GameState state) => AddDays(state.Race.SiDate, SiDifficulty(state).N("ascendDays") ?? C.Num("ASCEND_DAYS"));

    static double RaceTime(GameState state, string? date = null)
    {
        date ??= state.Date;
        double total = YearsBetween(C.Str("REAL_END"), state.Race.SiDate);
        return Math.Max(0, Math.Min(1, YearsBetween(C.Str("REAL_END"), date) / Math.Max(0.1, total)));
    }

    public static double RaceProgress(GameState state, string? date = null) => RaceTime(state, date);

    const double RELEASE_GAP = 120;

    static double ReleaseOffset(string id)
    {
        double h = 0;
        foreach (char ch in id) h = (h * 31 + ch) % 9973;
        return 30 + h % (RELEASE_GAP - 10);
    }

    public sealed record RivalBest(string Name, double Score);

    /// <summary>A rival's best model on a date: its real releases, then extrapolated ones.</summary>
    public static RivalBest RivalModel(GameState state, Obj rival, string? date = null)
    {
        date ??= state.Date;
        string realEnd = C.Str("REAL_END");
        bool lead = rival.Id == state.Race.Lead;
        string si = state.Race.SiDate;
        double SUPER = C.Num("SUPERINTELLIGENCE");
        if (lead && date.Gt(si))
        {
            double d = YearsBetween(si, date) * 365.25;
            double rate = Math.Log(C.Num("ASCENSION") / SUPER) / (SiDifficulty(state).N("ascendDays") ?? C.Num("ASCEND_DAYS"));
            return new RivalBest(RivalModel(state, rival, si).Name, SUPER * Math.Exp(rate * d));
        }
        var releases = rival.Objs("releases");
        var real = releases.Where(x => x.S("date").Le(date) && x.S("date").Le(realEnd)).ToList();
        var last = real.Count > 0 ? real[^1] : null;
        RivalBest Last() => last is not null ? new RivalBest(last.S("name"), FromIq(last.D("iq"))) : new RivalBest("", 0);
        if (date.Le(realEnd) || releases.Count == 0) return Last();
        var b = last ?? releases[0];
        double days = YearsBetween(realEnd, date) * 365.25;
        double offset = ReleaseOffset(rival.Id);
        if (days < offset || rival.S("appearsOn").Gt(date)) return Last();
        double k = Math.Floor((days - offset) / RELEASE_GAP) + 1;
        string relDate = AddDays(realEnd, Js.Round(offset + (k - 1) * RELEASE_GAP));
        double target = 150 * (lead ? 1 : rival.D("share"));
        double span = Math.Max(0.1, YearsBetween(realEnd, si));
        double iq = b.D("iq") * Math.Pow(target / b.D("iq"), YearsBetween(realEnd, relDate) / span);
        if (lead && relDate.Ge(si)) iq = 150;
        if (!lead) iq = Math.Min(iq, 145);
        var next = rival.O("next")!;
        return new RivalBest($"{next.S("prefix")}{Js.Str(next.D("start") + k - 1)}", FromIq(iq));
    }

    public static double AiUseShare(GameState state) => Math.Min(1, state.AiUsers / WorldPopulation(state.Date));

    public static double BestReleasedAnywhere(GameState state)
    {
        double mine = BestModel(state, true)?.Score ?? 0;
        return Ts.Max(VisibleRivals(state).Select(r => RivalModel(state, r).Score).Concat(PeerModels(state).Select(p => p.Score)).Prepend(mine));
    }

    public static string GameStage(GameState state)
    {
        double iq = ToIq(BestReleasedAnywhere(state));
        return iq < 30 ? "early" : iq < 90 ? "mid" : "late";
    }

    public static Obj SiDifficulty(GameState state) => C.Map("DIFFICULTY_BY_ID")[state.Race.Difficulty];
}
