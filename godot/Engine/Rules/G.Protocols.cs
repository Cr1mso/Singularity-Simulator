// game.ts: training protocols and alignment tests.
using System.Text.Json.Nodes;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public static partial class G
{
    public sealed record ProtocolDef(string Name, string Skill, string Description);

    public static readonly Dictionary<string, ProtocolDef> PROTOCOLS = new()
    {
        ["round"] = new("Another round of post-training", "iterated", "More reinforcement learning on a model that's had its first. Each round adds less: about +5% intelligence, then +2%, then +1%, then almost nothing."),
        ["align"] = new("Alignment post-training", "aligntune", "Train on safety alone. It may raise the model's alignment, and costs about 4% of its intelligence. Run an alignment test afterwards to see if it worked. You can repeat it."),
        ["distill"] = new("Distillation", "distill", "The model teaches a new, smaller one. A medium student keeps about 85% of its teacher's intelligence, a small one about 70%, and both are far cheaper to serve."),
        ["quant"] = new("Quantization", "int8", "Store the model in fewer bits. It serves twice the users on each GPU and loses about 3% of its intelligence. Once per model."),
    };

    public static readonly double[] ROUND_GAINS = [0.05, 0.02, 0.01];
    static readonly Dictionary<string, double> DISTILL_KEEP = new() { ["s"] = 0.7, ["m"] = 0.85, ["l"] = 0.9, ["xl"] = 0.93 };
    const double CONTINUAL_RATE = 1.0005;

    public static double RoundGain(Model m) => m.Rounds >= 0 && m.Rounds < ROUND_GAINS.Length && m.Rounds % 1 == 0 ? ROUND_GAINS[(int)m.Rounds] : 0.002;

    public static List<string> DistillSizes(Model m)
    {
        var sizes = C.List("MODEL_SIZES");
        int i = sizes.ToList().FindIndex(x => x.Id == m.Size);
        return sizes.Take(Math.Max(0, i)).Select(x => x.Id).ToList();
    }

    public static double ProtocolCompute(Model m, string p, string? size = null)
    {
        double c = SizeOf(m.Size).D("computeMult");
        if (p == "distill") return c * 10 + SizeOf(size ?? "s").D("computeMult") * 60;
        return c * 20 * (p == "quant" ? 1 : p == "align" ? 3 : 4);
    }

    public static double ProtocolDays(Model m, string p, double gpus, string? size = null) => Math.Max(1, Math.Ceiling(ProtocolCompute(m, p, size) / Math.Max(1, gpus)));

    public static double ProtocolCost(GameState state, Model m, string p, string? size = null) => Js.Round(ProtocolCompute(m, p, size) * ComputePowerPrice(state));

    public static string? WhyNotProtocol(GameState state, int modelId, string p, double gpus, string? size = null)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        var skill = Algo(PROTOCOLS[p].Skill)!;
        if (!state.Algorithms.Contains(skill.Id)) return $"Needs {skill.S("name")} from {C.StrMap("FIELD_NAMES")[skill.S("field")]} in Skills.";
        if (state.Training is not null) return "Wait for the current training run to finish.";
        if (m.Stage == "base") return "Post-train it first.";
        if (p == "quant" && m.Quantized) return "It's already quantized.";
        if (p == "distill" && (string.IsNullOrEmpty(size) || !DistillSizes(m).Contains(size))) return DistillSizes(m).Count > 0 ? "Pick a smaller size for the student." : "It's already as small as models get.";
        if (gpus < 1 || gpus > FreeGpus(state)) return "Not enough free compute.";
        if (state.Cash < ProtocolCost(state, m, p, size)) return "Not enough cash for the power bill.";
        return null;
    }

    public static GameState StartProtocol(GameState state, int modelId, string p, double gpus, string? size = null)
    {
        if (WhyNotProtocol(state, modelId, p, gpus, size) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        int seed = state.Seed;
        double luck = Rand.Draw(ref seed);
        double roll = Rand.Draw(ref seed);
        double iq = ToIq(m.Score);
        var outcome = new JsonObject();
        string name = m.Name;
        if (p == "round") { outcome["score"] = FromIq(iq * (1 + RoundGain(m) * (0.7 + 0.6 * luck))); outcome["rounds"] = m.Rounds + 1; }
        else if (p == "quant") { outcome["score"] = FromIq(iq * 0.97); outcome["quantized"] = true; }
        else if (p == "align")
        {
            double up = roll < Math.Min(0.9, 0.45 + 0.04 * AlignLevel(state)) ? Js.Round(5 + 8 * luck) : 0;
            double facade = Math.Min(99, m.Facade + (up != 0 ? up : 2));
            bool cured = m.Misaligned && up > 0 && luck < 0.3;
            outcome["score"] = FromIq(iq * 0.96);
            outcome["facade"] = facade;
            outcome["alignment"] = cured ? facade : Math.Min(99, m.Alignment + up);
            outcome["misaligned"] = m.Misaligned && !cured;
            outcome["flagged"] = cured ? false : m.Flagged;
            outcome["tested"] = null;
        }
        else
        {
            name = $"{m.Name} {(size == "s" ? "Mini" : size == "m" ? "Lite" : "Distilled")}";
            if (size is not null) outcome["size"] = size;
            outcome["score"] = FromIq(iq * DISTILL_KEEP[size!] * (0.95 + 0.1 * luck));
        }
        var patch = new ModelPatch { Fields = outcome };
        double days = ProtocolDays(m, p, gpus, size);
        return state with
        {
            Seed = seed,
            Cash = state.Cash - ProtocolCost(state, m, p, size),
            Training = new TrainingRun
            {
                Name = name,
                Plan = new TrainingPlan { Size = size ?? m.Size, Gpus = gpus, Data = 0, Passes = 1, Algorithms = [] },
                Days = days, DaysLeft = days,
                BaseScore = patch.Num("score") ?? m.Score,
                Alignment = patch.Num("facade") ?? m.Facade,
                Risk = m.Risk, Features = [], TeamEffort = 0, Kind = "post", ModelId = modelId, Protocol = p, Outcome = patch,
            },
            News = AddNews(state, $"{PROTOCOLS[p].Name} started on {m.Name}, about {Js.Str(days)} days."),
        };
    }

    static void FinishProtocol(GameState next, TrainingRun run)
    {
        var old = next.Models.FirstOrDefault(m => m.Id == run.ModelId);
        if (old is null) return;
        var o = run.Outcome ?? new ModelPatch();
        if (run.Protocol == "distill")
        {
            int id = next.Models.Aggregate(0, (n, m) => Math.Max(n, m.Id)) + 1;
            var model = o.ApplyTo(old) with { Id = id, Name = run.Name, Released = false, Serving = 0, Users = 0, Incidents = 0, TrainedOn = next.Date, Tested = null, Rounds = 0, Quantized = false };
            next.Models = [model, .. next.Models];
            next.News = AddNews(next, $"Distillation finished: {model.Name}, a {SizeOf(model.Size).S("name").ToLowerInvariant()} student of {old.Name}, has intelligence {IqText(model.Score)}.");
            return;
        }
        var mod = o.ApplyTo(old);
        next.Models = next.Models.Select(m => m.Id == old.Id ? mod : m).ToList();
        string text = run.Protocol == "round"
            ? $"Another round of post-training finished: {mod.Name} now has intelligence {IqText(mod.Score)}."
            : run.Protocol == "quant"
                ? $"{mod.Name} is quantized: it serves twice the users on each GPU, at intelligence {IqText(mod.Score)}."
                : $"Alignment post-training on {mod.Name} finished. It's at intelligence {IqText(mod.Score)} now. Run an alignment test to see whether it worked.";
        next.News = AddNews(next, text);
    }

    // ---------- Alignment tests ----------

    public static double AlignmentTestCost(Model m) => Js.Round(30_000 * Math.Sqrt(SizeOf(m.Size).D("computeMult")) / 1000) * 1000;

    public static double DetectChance(GameState state) => Math.Min(0.9, 0.1 + 0.05 * AlignLevel(state) + AlgoSum(state, "detect"));

    public static double TestError(GameState state) => Math.Max(2, 12 - AlignLevel(state));

    public static string? WhyNotTestAlignment(GameState state, int modelId)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        if (Effort(state).Get("alignment") <= 0) return "Put someone on alignment research first.";
        if (state.Cash < AlignmentTestCost(m)) return "Not enough cash.";
        return null;
    }

    static GameState TestAlignmentNow(GameState state, int modelId)
    {
        if (WhyNotTestAlignment(state, modelId) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        int seed = state.Seed;
        double noise = Rand.Draw(ref seed);
        double catchRoll = Rand.Draw(ref seed);
        bool caught = m.Misaligned && (m.Flagged || catchRoll < DetectChance(state));
        double truth = caught ? m.Alignment : m.Facade;
        double reading = Js.Round(Math.Max(0, Math.Min(100, truth + (noise * 2 - 1) * TestError(state))));
        string text = caught
            ? $"Alignment tests caught {m.Name} hiding its goals. It looks only {Js.Str(reading)}% aligned. Don't trust it with anything important."
            : $"Alignment tests on {m.Name}: it looks {Js.Str(reading)}% aligned.";
        return state with
        {
            Seed = seed,
            Cash = state.Cash - AlignmentTestCost(m),
            Models = state.Models.Select(x => x.Id == modelId ? x with { Tested = reading, Flagged = x.Flagged || caught } : x).ToList(),
            News = AddNews(state, text),
        };
    }

    public static string? ReadyText(GameState state, string key) =>
        state.ReadyOn.TryGetValue(key, out var on) && on.Length > 0 && on.Gt(state.Date) ? $"You can do this again on {on}." : null;

    // ---------- Marketing ----------

    public static readonly Dictionary<string, string> AGI_UNLOCK_TEXT = new()
    {
        ["op:robots"] = "robot factories and robot wars, in Operations",
        ["op:virus"] = "designing a virus and sending it to a rival lab, in Operations",
        ["op:vaccine"] = "a vaccine for your virus, in Operations",
        ["op:ecophagy"] = "releasing grey goo, in Operations",
        ["op:matrix"] = "uploading all of humanity into a world your AGI builds, in Operations",
    };

    public static readonly Dictionary<string, string> OP_UNLOCK_TEXT = new()
    {
        ["op:image"] = "image campaigns",
        ["op:smear"] = "smear campaigns against rival labs",
        ["op:fund"] = "fundraising events",
        ["op:recruit"] = "recruiting events",
    };

    public static string? WhyNotMarketing(GameState state, string op)
    {
        if (!MarketingCenterOpen(state)) return "Build a Sales and Marketing center first.";
        if (!HasUnlock(state, $"op:{op}"))
        {
            var skill = C.List("ALGORITHMS").FirstOrDefault(a => a.Sn("unlock") == $"op:{op}");
            return $"Needs {skill?.S("name") ?? "a skill"} from the {(skill is not null ? C.StrMap("FIELD_NAMES")[skill.S("field")] : "Business")} skill.";
        }
        return null;
    }

    public static bool MarketingOpen(GameState state, string op) => WhyNotMarketing(state, op) is null;

    public sealed record CampaignDef(string Name, string Description, string Effect);

    public static readonly Dictionary<string, CampaignDef> CAMPAIGNS = new()
    {
        ["image"] = new("Image campaign", "Makes the good things your models do more visible. Good deeds, which raise approval, happen more often.", "good deeds"),
        ["smear"] = new("Smear campaign", "Makes another lab's mistakes more visible: its incidents happen more often. If it's traced back to you, your approval falls.", "their incidents"),
    };

    public static readonly string[] CAMPAIGN_KINDS = ["image", "smear"];
    public static readonly Dictionary<string, double> CAMPAIGN_STRENGTH = new() { ["image"] = 2, ["smear"] = 2.5 };
    public const double RIVAL_SMEAR_STRENGTH = 0.25;
    public const double CAMPAIGN_BUDGET_SHARE = 0.002;
    public const double MAX_MONEY_FACTOR = 2;
    public static readonly double[] BUDGET_STEPS = [0.25, 0.5, 1, 2, 4];
}
