// game.ts: research points, skill costs and descriptions.
using System.Text.RegularExpressions;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record OutputPart(string Label, double Value);

public sealed record FieldBreakdown(List<OutputPart> Sources, List<OutputPart> Mults, List<OutputPart> Extras, double Total, string? Note);

public static partial class G
{
    static List<string> StartingAlgorithms(Obj start)
    {
        string startDate = start.S("startDate");
        int year = int.Parse(startDate[..4]);
        var o = new List<string>();
        var history = C.List("HISTORY");
        foreach (var a in C.List("ALGORITHMS"))
        {
            bool known = (start.Id == "defectors" && a.Id == "transformer")
                || (!history.Any(h => h.Sn("unlock") == a.Id && h.S("date").Gt(startDate)) && (a.B("starting") || a.D("year") < year));
            if (known && Prerequisites(a.Id).All(p => o.Contains(p))) o.Add(a.Id);
        }
        return o;
    }

    public static double UnlockCost(string id, GameState? state = null) =>
        Js.Round((Algo(id)?.N("cost") ?? 0) * (state is not null ? Strategy.DoctrineCostMult(state, id) : 1));

    static string? SpeedsField(string id)
    {
        var a = Algo(id);
        return a is null ? null : a.Sn("researchField") ?? a.S("field");
    }

    public static Dictionary<string, double> PointsPerDay(GameState state, Dictionary<string, double>? e = null)
    {
        e ??= Effort(state, false);
        var active = ActiveAlgorithms(state.Algorithms);
        double Mult(string f) => active.Aggregate(1.0, (m, id) => m * (SpeedsField(id) == f ? Algo(id)?.N("researchMult") ?? 1 : 1));
        var o = EmptySplit();
        foreach (var f in AI_FIELDS)
        {
            double people = FIELD_SOURCES[f].Aggregate(0.0, (n, kv) => n + e.Get(kv.Key) * kv.Value);
            double researchers = f is "ml" or "alignment" ? 0 : ResearchEffort(state, f);
            o[f] = (people + researchers + AiEffort(state, f) + (f == "science" ? LabScience(state) : 0)) * C.Num("POINTS_PER_EFFORT") * Mult(f);
        }
        return o;
    }

    public static Dictionary<string, double> PointsPerDayShown(GameState state)
    {
        var o = EmptySplit();
        foreach (var f in AI_FIELDS) o[f] = GetFieldBreakdown(state, f).Total;
        return o;
    }

    public static FieldBreakdown GetFieldBreakdown(GameState state, string f)
    {
        double PPE = C.Num("POINTS_PER_EFFORT");
        var sources = new List<OutputPart>();
        var model = DeployedModel(state);
        bool crunch = state.Algorithms.Contains("fr_crunch");
        var crunched = new HashSet<string> { "ml", "training", "data" };
        double ai = 0;
        bool usedCrunch = false;
        foreach (var (t, w) in FIELD_SOURCES[f])
        {
            if (w == 0) continue;
            double c = crunch && crunched.Contains(t) ? 1.3 : 1;
            double k = PPE * w * BuildingBonus(state, t) * c;
            int before = sources.Count;
            var staff = state.Staff.Where(p => p.Task == t).ToList();
            if (staff.Count > 0) sources.Add(new($"{staff.Count} {(staff.Count == 1 ? "employee" : "employees")} on {TaskLower(t)}", staff.Aggregate(0.0, (n, p) => n + p.Level) * k));
            foreach (var id in state.Elites)
            {
                double v = EliteContribution(state, id, t);
                if (v > 0) sources.Add(new($"{EliteName(state, id)} ({TaskLower(t)})", v * k));
            }
            string? aiField = AI_FIELDS.FirstOrDefault(x => FIELD_TASK.GetValueOrDefault(x) == t);
            if (aiField is not null) ai += AiEffort(state, aiField) * k;
            if (state.AiTask == t && state.Rental is not null)
            {
                C.Map("RIVAL_BY_ID").TryGetValue(state.Rental.RivalId, out var r);
                double v = RentalEffort(state) * k;
                if (v > 0 && r is not null) sources.Add(new($"Rented {RivalModel(state, r).Name} ({TaskLower(t)})", v));
            }
            if (c > 1 && (sources.Count > before || (aiField is not null && AiEffort(state, aiField) > 0))) usedCrunch = true;
        }
        {
            double n = ResearchersOn(state, f);
            double w = f is "ml" or "alignment" ? BuildingBonus(state, f) * (crunch && f == "ml" ? 1.3 : 1) : 1;
            if (n > 0) sources.Add(new($"{Js.Str(Js.Round(n))} {(Js.Round(n) == 1 ? "researcher" : "researchers")}", ResearchEffort(state, f) * PPE * w));
        }
        ai += AiEffort(state, f) * PPE;
        if (ai > 0) sources.Add(new($"{model?.Name ?? "Your AI"} (your AI)", ai));
        if (f == "science")
        {
            int labs = state.Buildings.Count(b => FrontierLab(b.Type) && b.DaysLeft == 0);
            if (labs > 0) sources.Add(new($"{labs} frontier {(labs == 1 ? "lab" : "labs")}", LabScience(state) * PPE));
        }
        var mults = ActiveAlgorithms(state.Algorithms)
            .Where(id => SpeedsField(id) == f && (Algo(id)?.N("researchMult") ?? 1) != 1)
            .Select(id => new OutputPart(Algo(id)!.S("name"), Algo(id)!.D("researchMult"))).ToList();
        var extras = new List<OutputPart>();
        double community = Strategy.CommunityPoints(state);
        if (community > 0 && f == "commons") extras.Add(new("People using your open models", community));
        if (community > 0 && f == "ml" && state.Algorithms.Contains("cm_research")) extras.Add(new("Community research (open models)", community * 0.5));
        double total = sources.Aggregate(0.0, (n, p) => n + p.Value) * mults.Aggregate(1.0, (m, p) => m * p.Value) + extras.Aggregate(0.0, (n, p) => n + p.Value);
        return new FieldBreakdown(sources, mults, extras, total, usedCrunch ? "Includes ×1.3 from Crunch culture." : null);
    }

    static string TaskLower(string t)
    {
        string n = C.Map("TASK_BY_ID")[t].S("name");
        return Regex.IsMatch(n, "^[A-Z][A-Z]") ? n : n.Length > 0 ? char.ToLowerInvariant(n[0]) + n[1..] : n;
    }

    public static (List<OutputPart> Parts, string? Note) OutputBreakdown(GameState state, string key)
    {
        var model = DeployedModel(state);
        if (key == "compute")
            return (state.Chips.Sorted(Ts.By<ChipBatch>((x, y) => y.Gen - x.Gen)).Select(c => new OutputPart($"{Js.Locale(c.Count)} × {C.List("CHIP_GENS")[c.Gen].S("name")}", c.Count * C.List("CHIP_GENS")[c.Gen].D("power"))).ToList(), null);
        double RACK_SLOTS = C.Num("RACK_SLOTS");
        if (key == "slots")
            return (Facilities(state).Where(f => f.Ready && f.Racks > 0).Select(f => new OutputPart($"{f.Name}: {Js.Str(f.Racks)} {(f.Racks == 1 ? "rack" : "racks")}", f.Racks * RACK_SLOTS)).ToList(), $"Each server rack holds {Js.Str(RACK_SLOTS)} GPUs.");
        var fb = GetFieldBreakdown(state, key);
        double mult = fb.Mults.Aggregate(1.0, (m, p) => m * p.Value);
        return ([.. fb.Sources.Select(p => p with { Value = p.Value * mult }), .. fb.Extras], mult > 1.001 ? $"Includes ×{Js.ToFixed(mult, 2)} from upgrades." : fb.Note);
    }

    public static List<string> Prerequisites(string id)
    {
        var a = Algo(id)!;
        var r = new List<string>();
        if (a.Sn("parent") is string p && p.Length > 0) r.Add(p);
        r.AddRange(a.Strs("requires"));
        return r;
    }

    public static string? WhyNotUnlock(GameState state, string id)
    {
        var a = Algo(id);
        if (a is null) return "No such upgrade.";
        if (state.Algorithms.Contains(id)) return "Already researched.";
        var paper = C.List("HISTORY").FirstOrDefault(h => h.Sn("unlock") == id);
        if (paper is not null && paper.S("date").Gt(state.Date)) return "Nobody has invented this yet. It arrives when the paper is published.";
        var branch = C.Map("BRANCH_BY_ID")[a.S("branch")];
        var gate = branch.O("gate");
        if (string.IsNullOrEmpty(a.Sn("parent")) && gate is not null && !BranchOpen(state, branch.Id)) return $"Sealed. Opens when: {GateText(gate)}";
        var missing = Prerequisites(id).Where(p => !state.Algorithms.Contains(p)).ToList();
        if (missing.Count > 0) return $"Needs {string.Join(" and ", missing.Select(p => Algo(p)!.S("name")))} first.";
        var charter = Strategy.WhyNotDoctrineSkill(state, id);
        if (charter is not null) return charter;
        if (state.Points.Get(a.S("field")) < UnlockCost(id, state)) return $"Needs {Js.Locale(UnlockCost(id, state))} points.";
        return null;
    }

    public static GameState UnlockAlgorithm(GameState state, string id)
    {
        if (WhyNotUnlock(state, id) is not null) return state;
        var a = Algo(id)!;
        string field = a.S("field");
        return state with
        {
            Points = state.Points.With(field, state.Points.Get(field) - UnlockCost(id, state)),
            Algorithms = state.Algorithms.Plus(id),
            News = AddNews(state, $"Researched {a.S("name")}: {DescribeAlgorithm(a)}."),
        };
    }

    public static double AlgoSum(GameState state, string key) => AlgoSum(state.Algorithms, key);

    public static double AlgoSum(List<string> algorithms, string key) =>
        ActiveAlgorithms(algorithms).Aggregate(0.0, (n, id) => n + (Algo(id)?.N(key) ?? 0));

    public static double AlgoProduct(GameState state, string key) => AlgoProduct(state.Algorithms, key);

    public static double AlgoProduct(List<string> algorithms, string key) =>
        ActiveAlgorithms(algorithms).Aggregate(1.0, (m, id) => m * (Algo(id)?.N(key) ?? 1));

    static string Plural(string name)
    {
        if (name.EndsWith('s')) return Regex.IsMatch(name, "(quarters)$", RegexOptions.IgnoreCase) ? name : $"{name}es";
        if (Regex.IsMatch(name, "[^aeiou]y$")) return $"{name[..^1]}ies";
        return $"{name}s";
    }

    static string R(double x) => Js.Str(Js.Round(x));

    public static string DescribeAlgorithm(Obj a)
    {
        var parts = new List<string>();
        bool T(string k) => a.N(k) is double v && v != 0 && !double.IsNaN(v);
        double V(string k) => a.D(k);
        var fieldNames = C.StrMap("FIELD_NAMES");
        if (a.B("starting")) parts.Add("the foundation everything else builds on");
        if (!string.IsNullOrEmpty(a.Sn("effect"))) parts.Add(a.S("effect"));
        if (T("researchMult"))
        {
            string fn = fieldNames[a.Sn("researchField") ?? a.S("field")];
            parts.Add(V("researchMult") >= 2 ? $"{Js.Str(V("researchMult"))}× {fn} points" : $"+{R((V("researchMult") - 1) * 100)}% {fn} points");
        }
        if (a.B("feature")) parts.Add("a product feature you add in post-training");
        if (T("scoreMult")) parts.Add($"models {R((V("scoreMult") - 1) * 100)}% stronger");
        if (T("smallMult")) parts.Add($"small and medium models {R((V("smallMult") - 1) * 100)}% stronger");
        if (T("serveMult")) parts.Add($"each GPU serves {Js.Str(V("serveMult"))}× the users");
        if (T("demandMult")) parts.Add($"{R((V("demandMult") - 1) * 100)}% more demand for models that have it");
        if (T("revenueMult")) parts.Add($"{R((V("revenueMult") - 1) * 100)}% more money per user");
        if (T("alignBonus")) parts.Add($"{(V("alignBonus") > 0 ? "+" : "")}{Js.Str(V("alignBonus"))}% alignment");
        if (T("riskMult")) parts.Add($"misalignment risk {(V("riskMult") < 1 ? "down" : "up")} {R(Math.Abs(1 - V("riskMult")) * 100)}%");
        if (T("paramCap")) parts.Add($"bigger models keep paying off (size limit ×{Js.Str(V("paramCap"))})");
        if (T("dataCap")) parts.Add($"more data keeps paying off (data limit ×{Js.Str(V("dataCap"))})");
        if (T("computeEff")) parts.Add($"training needs {R((1 - 1 / V("computeEff")) * 100)}% less compute");
        if (T("dataMult")) parts.Add($"data operations bring in ×{Js.Str(V("dataMult"))}");
        if (T("detect")) parts.Add($"alignment tests {R(V("detect") * 100)}% likelier to catch a hidden problem");
        if (T("defense")) parts.Add($"blocks {R(V("defense") * 100)}% more sabotage");
        if (T("counterintel")) parts.Add($"+{R(V("counterintel") * 100)}% a month to catch rival spies");
        if (T("recon")) parts.Add($"your spies and covert jobs {R(V("recon") * 100)}% likelier to succeed");
        if (T("demandAll")) parts.Add($"{R((V("demandAll") - 1) * 100)}% more demand for every model");
        if (T("approvalShield")) parts.Add($"incidents cost {R((1 - V("approvalShield")) * 100)}% less approval");
        if (T("deskMult")) parts.Add($"campus buildings hold {R((V("deskMult") - 1) * 100)}% more people");
        if (T("rackBonus")) parts.Add($"+{Js.Str(V("rackBonus"))} server {(V("rackBonus") == 1 ? "rack" : "racks")} in every building that has room for two");
        if (T("buildSpeed")) parts.Add($"buildings go up {Js.Str(V("buildSpeed"))}× faster");
        if (T("upkeepMult")) parts.Add($"building upkeep {R((1 - V("upkeepMult")) * 100)}% lower");
        if (T("legalDefense")) parts.Add($"+{Js.Str(V("legalDefense"))} defense at trial");
        if (T("caseShield")) parts.Add($"harm adds {R((1 - V("caseShield")) * 100)}% less scrutiny");
        if (T("lawsuitPower")) parts.Add(V("lawsuitPower") == 1 ? "you can sue rival labs" : $"lawsuits {Js.Str(V("lawsuitPower"))}× as strong");
        if (T("cashYield")) parts.Add($"your cash earns {R(V("cashYield") * 100)}% a year");
        if (T("valuationMult")) parts.Add($"investor offers {R((V("valuationMult") - 1) * 100)}% higher");
        if (T("costMult")) parts.Add($"monthly costs {R((1 - V("costMult")) * 100)}% lower");
        if (T("bribeShield")) parts.Add($"a refused bribe hurts {R((1 - V("bribeShield")) * 100)}% less");
        string? unlock = a.Sn("unlock");
        if (!string.IsNullOrEmpty(unlock) && AGI_UNLOCK_TEXT.TryGetValue(unlock, out var agiText)) parts.Add($"unlocks {agiText}");
        else if (unlock?.StartsWith("op:") == true) parts.Add($"lets your Marketing Center run {OP_UNLOCK_TEXT.GetValueOrDefault(unlock) ?? "a new operation"}");
        if (unlock?.StartsWith("farm:") == true)
        {
            string farmName = C.Map("FARM_BY_KIND").TryGetValue(unlock[5..], out var farm) ? farm.S("name") : "bigger data center";
            parts.Add($"lets you {(unlock == "farm:small" ? "build" : "upgrade data centers to")} {Plural(farmName)}");
        }
        else if (!string.IsNullOrEmpty(unlock) && Regex.IsMatch(unlock, @"^[a-z_]+:\d$"))
        {
            var bits = unlock.Split(':');
            string bname = C.Map("BUILDINGS").TryGetValue(bits[0], out var bd) ? bd.S("name") : "building";
            parts.Add($"lets you upgrade {Plural(bname)} to tier {C.Strs("TIER_NAMES")[int.Parse(bits[1]) - 1].Trim()}");
        }
        if (unlock?.StartsWith("build:") == true) parts.Add($"lets you build {Plural(C.Map("BUILDINGS").TryGetValue(unlock[6..], out var nb) ? nb.S("name") : "new building")}");
        foreach (var src in C.List("DATA_SOURCES")) if (src.Sn("needs") == a.Id) parts.Add($"unlocks “{src.S("name")}” in Operations → Data");
        if (T("approvalBase")) parts.Add($"approval settles {Js.Str(V("approvalBase"))} points higher");
        if (T("smearPower")) parts.Add($"smear campaigns' skills factor +{Js.Str(V("smearPower"))}");
        if (T("smearStealth")) parts.Add($"smear campaigns {R(V("smearStealth") * 100)} points less likely to be traced to you");
        if (T("recruitEventBonus")) parts.Add($"recruiting events {R(V("recruitEventBonus") * 100)} points likelier to find talent");
        if (T("fundEventMult")) parts.Add($"fundraising events raise {R((V("fundEventMult") - 1) * 100)}% more");
        if (T("campaignPower")) parts.Add($"every campaign's skills factor +{Js.Str(V("campaignPower"))}");
        if (T("poachBonus")) parts.Add($"+{R(V("poachBonus") * 100)}% chance poaching lands someone");
        if (T("sabotagePower")) parts.Add(V("sabotagePower") == 1 ? "you can sabotage rival labs" : V("sabotagePower") < 1 ? $"sabotage {R(V("sabotagePower") * 100)}% stronger" : $"sabotage {Js.Str(V("sabotagePower"))}× as strong");
        string? family = a.Sn("family");
        if (!string.IsNullOrEmpty(family))
        {
            var all = C.List("ALGORITHMS");
            int first = all.ToList().FindIndex(x => x.Sn("family") == family);
            int me = all.ToList().FindIndex(x => x.Id == a.Id);
            if (first < me) parts.Add("replaces the tier below");
        }
        return string.Join(", ", parts);
    }
}
