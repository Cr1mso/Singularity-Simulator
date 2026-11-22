using Singularity.Engine.Core;

namespace Singularity.Engine.Content;

/// <summary>
/// The functions in src/content, which can't travel in content.json (see its "skipped" list), and the
/// few private constants they use. Names match TypeScript in PascalCase.
/// </summary>
public static class Fns
{
    // ---------- algorithms.ts ----------

    public static double CostForYear(double year)
    {
        double raw = 25 * Math.Pow(2.6, year - 2017);
        double step = raw < 100 ? 5 : raw < 1000 ? 10 : raw < 10_000 ? 100 : raw < 100_000 ? 1000 : raw < 1_000_000 ? 10_000 : 100_000;
        return Math.Max(5, Js.Round(raw / step) * step);
    }

    public static bool IsDoctrine(string field) => C.Strs("DOCTRINES").Contains(field);

    // ---------- aspects.ts ----------

    static readonly string[] ResearchAspects = ["research", "math", "safety"];

    public static double AspectLevel(double xp) =>
        Math.Min(C.Num("MAX_ELITE_LEVEL"), Math.Floor((1 + Math.Sqrt(1 + Math.Max(0, xp) / 7.5)) / 2));

    public static double AspectXpFor(double level) => 30 * level * (level - 1);

    public static List<string> TasksFor(string aspect) =>
        C.Raw("TASK_ASPECTS").AsObject().Where(kv => kv.Value!.AsArray().Any(a => a!.GetValue<string>() == aspect)).Select(kv => kv.Key).ToList();

    public static string TierName(int level, string aspect) =>
        ResearchAspects.Contains(aspect) ? C.Strs("RESEARCH_TIERS")[level - 1] : C.List("TIERS")[level - 1].S("name");

    // ---------- buildings.ts ----------

    public static bool IsHq(string type) => C.Strs("HQ_TIERS").Contains(type);

    public static double TierCost(string type, int tier)
    {
        if (type == "hq") return tier == 2 ? 1_000_000 : 5_000_000;
        return C.Map("BUILDINGS")[type].D("cost") * (tier == 2 ? 1 : 2.5);
    }

    public static double TierDays(string type) => type == "hq" ? 60 : Js.Round(C.Map("BUILDINGS")[type].D("buildDays") * 0.75);

    // ---------- capabilities.ts ----------

    public static int CapabilityLevel(double iq)
    {
        int level = -1;
        var caps = C.List("CAPABILITIES");
        for (int i = 0; i < caps.Count; i++) if (iq >= caps[i].D("iq")) level = i;
        return level;
    }

    public static double UsersForIq(double iq)
    {
        int level = CapabilityLevel(iq);
        return level < 0 ? C.Num("USERS_BEFORE_CAPABILITIES") : C.List("CAPABILITIES")[level].D("users");
    }

    // ---------- chips.ts ----------

    public static int ChipGenAt(string date)
    {
        var gens = C.List("CHIP_GENS");
        int g = 0;
        while (g + 1 < gens.Count && string.CompareOrdinal(gens[g + 1].S("released"), date) <= 0) g++;
        return g;
    }

    // ---------- difficulty.ts ----------

    const double IqPower = 0.375;
    const double RawAtSi = 100_000;

    public static double ToIq(double raw) => C.Num("SI_IQ") * Math.Pow(Math.Max(0, raw) / RawAtSi, IqPower);

    public static double FromIq(double iq) => RawAtSi * Math.Pow(iq / C.Num("SI_IQ"), 1 / IqPower);

    // ---------- doctrines.ts ----------

    public static bool ForbiddenPair(string a, string b) =>
        C.Raw("FORBIDDEN_PAIRS").AsArray().Any(p =>
        {
            string x = p![0]!.GetValue<string>(), y = p[1]!.GetValue<string>();
            return (x == a && y == b) || (x == b && y == a);
        });

    // ---------- elites.ts ----------

    public static List<string> AbilitiesOf(string id) =>
        C.Raw("ABILITIES")[id] is { } a ? a.AsArray().Select(x => x!.GetValue<string>()).ToList() : [];

    public static double EliteEquity(string id)
    {
        var e = C.List("ELITES").FirstOrDefault(x => x.Id == id);
        if (e?.N("equity") is double eq) return eq;
        return e is not null ? Math.Min(0.06, Math.Max(0.005, Js.Round(e.D("signingBonus") / 20_000) / 1000)) : 0;
    }

    public static double SkillAt(Obj elite, string task)
    {
        if (!AbilitiesOf(elite.Id).Contains(task)) return 0;
        var stats = elite.O("stats")!;
        return C.Raw("TASK_STATS")[task]!.AsObject().Aggregate(0.0, (n, kv) => n + stats.D(kv.Key) * (kv.Value?.GetValue<double>() ?? 0));
    }

    // ---------- history.ts ----------

    static readonly (string Date, double Users)[] AiUsers =
    [
        ("2016-01-01", 0.05), ("2017-06-01", 1), ("2018-01-01", 1.5), ("2020-06-01", 5), ("2022-11-29", 15),
        ("2023-01-31", 100), ("2023-06-01", 180), ("2024-01-01", 250), ("2024-08-01", 400), ("2025-02-01", 600),
        ("2025-08-01", 900), ("2026-01-01", 1_200), ("2027-01-01", 2_000), ("2028-01-01", 3_000),
        ("2030-01-01", 4_500), ("2035-01-01", 6_000), ("2045-01-01", 7_000),
    ];

    public static double AiUsersOn(string date)
    {
        double t = Dates.EpochMs(date);
        for (int i = 1; i < AiUsers.Length; i++)
        {
            var (d1, v1) = AiUsers[i];
            if (t <= Dates.EpochMs(d1))
            {
                var (d0, v0) = AiUsers[i - 1];
                double f = Math.Max(0, (t - Dates.EpochMs(d0)) / (Dates.EpochMs(d1) - Dates.EpochMs(d0)));
                return v0 * Math.Pow(v1 / v0, f);
            }
        }
        return AiUsers[^1].Users;
    }

    public static double WorldPopulation(string date)
    {
        double year = double.Parse(date[..4]) + double.Parse(date.Substring(5, 2)) / 12;
        return 7_400 + 75 * (year - 2016);
    }

    // ---------- roles.ts ----------

    public static Obj RoleFor(string? task, int level = 2) =>
        C.List("ROLES").FirstOrDefault(r => r.Sn("task") == task) ?? C.Map("ROLE_BY_ID")["data"];

    // ---------- twids.ts ----------

    public static double AmbientWeight(string author, string date, bool agi)
    {
        double w = C.NumMap("AMBIENT_WEIGHT").TryGetValue(author, out var x) ? x : 1;
        if (author == "duck" && string.CompareOrdinal(date, "2023-08-24") >= 0 && string.CompareOrdinal(date, "2024-11-05") <= 0) return w * 3;
        if (agi && author is "stan" or "leon" or "dorian" or "rooz") return w * 2;
        return w;
    }

    public static bool AuthorActive(string author, string date) => author switch
    {
        "duck" => string.CompareOrdinal(date, "2021-01-08") < 0 || string.CompareOrdinal(date, "2023-08-24") >= 0,
        "coffee" => string.CompareOrdinal(date, "2019-04-25") >= 0,
        "dorian" => string.CompareOrdinal(date, "2021-05-28") >= 0,
        _ => true,
    };

    public static string PresidentOn(string date) =>
        string.CompareOrdinal(date, "2021-01-20") >= 0 && string.CompareOrdinal(date, "2025-01-20") < 0 ? "coffee" : "duck";
}
