// game.ts: compute, pretraining and post-training.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record PostPlan(List<string> Methods, double Focus, double Gpus);

public static partial class G
{
    static Obj ChipGen(int gen) => C.List("CHIP_GENS")[gen];

    public static double GpuPower(string date) => ChipGen(ChipGenAt(date)).D("power");

    public static double GpuPrice(string date) => ChipGen(ChipGenAt(date)).D("price");

    public static double ChipPrice(GameState state) => Js.Round(GpuPrice(state.Date) * state.ChipShock);

    const double OPEN_MARKET = 0.15;

    static double MarketShare(int gen) => Js.Round(ChipGen(gen).D("supply") * OPEN_MARKET);

    public static double ComputePowerPrice(GameState state) => PowerPrice(state) / GpuPower(state.Date);

    public static double PowerPrice(GameState state)
    {
        bool own = state.Buildings.Any(b => b.Type == "power_plant" && b.DaysLeft == 0);
        return C.Num("POWER_COST_PER_GPU_DAY") * (own ? 1 - C.Num("OWN_POWER_DISCOUNT") : 1);
    }

    public static bool HasOwnPower(GameState state) => state.Buildings.Any(b => b.Type == "power_plant" && b.DaysLeft == 0);

    static Obj SizeOf(string id) => C.List("MODEL_SIZES").FirstOrDefault(m => m.Id == id) ?? C.List("MODEL_SIZES")[0];

    static double EffectivePasses(double passes) => 1 + 0.5 * (Math.Max(1, passes) - 1);

    public const double DATA_TIME_EXPONENT = 2.0 / 3;

    public static double DataWork(double tb) => tb <= 1 ? tb : Math.Pow(tb, DATA_TIME_EXPONENT);

    public static double PlanCompute(GameState state, TrainingPlan plan) =>
        SizeOf(plan.Size).D("computeMult") * DataWork(plan.Data) * plan.Passes * C.Num("GPU_DAYS_PER_TB") * AlgorithmOverhead(plan.Algorithms) / AlgoProduct(state, "computeEff");

    static double SoftCap(double x, double cap) => x <= cap ? x : cap * Math.Pow(x / cap, C.Num("PAST_CAP_EXPONENT"));

    public static double ParamCap(GameState state) => C.Num("BASE_PARAM_CAP") * AlgoProduct(state, "paramCap");

    public static double DataCap(GameState state) => C.Num("BASE_DATA_CAP") * AlgoProduct(state, "dataCap");

    public static double AlgorithmOverhead(List<string> algorithms) => 1 + 0.03 * Math.Max(0, algorithms.Count - 1);

    public static double PlanDays(GameState state, TrainingPlan plan) => Math.Max(1, Math.Ceiling(PlanCompute(state, plan) / Math.Max(1, plan.Gpus)));

    static string N2(double x) => Js.Locale(x, 2);

    public static string PlanDaysEquation(GameState state, TrainingPlan plan)
    {
        var size = SizeOf(plan.Size);
        double eff = AlgoProduct(state, "computeEff");
        double speed = Strategy.TrainSpeedMult(state);
        double need = PlanCompute(state, plan);
        var lines = new List<string>
        {
            "Days = compute needed ÷ compute used (rounded up, at least 1)",
            $"Compute needed = size × data work{(plan.Passes > 1 ? " × passes" : "")} × GPU-days per TB × method overhead ÷ compute efficiency",
            $"  size ({size.S("name")}): ×{N2(size.D("computeMult"))}",
            $"  data work: {N2(plan.Data)} TB{(plan.Data > 1 ? $" ^ {N2(DATA_TIME_EXPONENT)}" : "")} = {N2(DataWork(plan.Data))}",
        };
        if (plan.Passes > 1) lines.Add($"  passes: ×{Js.Str(plan.Passes)}");
        lines.Add($"  GPU-days per TB: {N2(C.Num("GPU_DAYS_PER_TB"))}");
        lines.Add($"  method overhead: 1 + 0.03 × {Math.Max(0, plan.Algorithms.Count - 1)} extra methods = ×{N2(AlgorithmOverhead(plan.Algorithms))}");
        lines.Add($"  compute efficiency (skills): ÷{N2(eff)}");
        lines.Add($"  = {N2(need)} GPU-days");
        lines.Add($"Days = {N2(need)} ÷ {N2(Math.Max(1, plan.Gpus))} GPUs = {Js.Locale(PlanDays(state, plan))}");
        if (speed != 1) lines.Add($"Then each day of work takes {N2(1 / speed)} days on the calendar (training speed ×{N2(speed)}): about {Js.Locale(Math.Ceiling(PlanDays(state, plan) / speed))} days");
        return string.Join("\n", lines);
    }

    public static double PlanCost(GameState state, TrainingPlan plan) => Js.Round(PlanCompute(state, plan) * ComputePowerPrice(state));

    public static double PlanBaseScore(GameState state, TrainingPlan plan)
    {
        double work = SoftCap(SizeOf(plan.Size).D("computeMult"), ParamCap(state)) * SoftCap(plan.Data, DataCap(state)) * EffectivePasses(plan.Passes);
        double ml = 1 + 0.08 * (MlLevel(state) - 1);
        var algos = plan.Algorithms.Where(id => state.Algorithms.Contains(id)).ToList();
        double small = plan.Size is "s" or "m" ? ChosenProduct(algos, "smallMult") : 1;
        return 8 * Math.Pow(Math.Max(0.01, work), 0.405) * ChosenProduct(algos, "scoreMult") * ml * small;
    }

    public const double SCORE_SPREAD = 0.2;

    public static bool CanPredict(GameState state) => state.Algorithms.Contains("scaling");

    public static double TeamBonus(double avgEffort) => 1 + Math.Min(0.5, avgEffort * 0.03);

    public static double EstimateScore(GameState state, TrainingPlan plan) => PlanBaseScore(state, plan) * TeamBonus(Effort(state).Get("training"));

    public static string? WhyNotTrain(GameState state, TrainingPlan plan)
    {
        var size = SizeOf(plan.Size);
        if (state.Training is not null) return "A training run is already in progress.";
        if (plan.Gpus < 1 || plan.Gpus > FreeGpus(state)) return "You don't have that much free compute. Some may be serving released models.";
        if (plan.Gpus < size.D("minCompute")) return $"A {size.S("name").ToLowerInvariant()} model needs at least {FlopsText(size.D("minCompute"))} of compute.";
        if (plan.Data <= 0 || plan.Data > state.Data + 1e-9) return "You don't have that much data.";
        if (plan.Passes < 1 || plan.Passes > C.Num("MAX_PASSES")) return $"Between 1 and {Js.Str(C.Num("MAX_PASSES"))} passes.";
        if (plan.Algorithms.Any(id => !state.Algorithms.Contains(id))) return "You haven't discovered one of those algorithms.";
        if (state.Cash < PlanCost(state, plan)) return "Not enough cash for the power bill.";
        return null;
    }

    public static GameState StartTraining(GameState state, TrainingPlan plan)
    {
        if (WhyNotTrain(state, plan) is not null) return state;
        string prefix = Ts.FirstWord(state.CompanyName) is { Length: > 0 } w ? w : "Model";
        string name = $"{prefix}-{state.Models.Count + 1}";
        double days = PlanDays(state, plan);
        var r = state with { };
        if (Strategy.Unlicensed(state)) Harm(r, state, Strategy.UNLICENSED_HARM, $"{state.CompanyName} started a training run without a licence.");
        r.Cash = state.Cash - PlanCost(state, plan);
        r.Training = new TrainingRun
        {
            Name = name, Plan = plan, Days = days, DaysLeft = days, BaseScore = PlanBaseScore(state, plan), Alignment = BaseAlignment(state),
            Risk = MisalignRisk(state, plan.Algorithms), Features = [], TeamEffort = 0, Kind = "pre",
        };
        r.News = AddNews(state, $"Training run {name} started: a {SizeOf(plan.Size).S("name").ToLowerInvariant()} model on {FlopsText(plan.Gpus)}, about {Js.Str(days)} days.");
        return r;
    }

    // ---------- Post-training ----------

    public static double PostCompute(Model m, PostPlan plan) => SizeOf(m.Size).D("computeMult") * 20 * (4 + plan.Methods.Count);

    public static double PostDays(Model m, PostPlan plan) => Math.Max(1, Math.Ceiling(PostCompute(m, plan) / Math.Max(1, plan.Gpus)));

    public static string PostDaysEquation(Model m, PostPlan plan)
    {
        var size = SizeOf(m.Size);
        double need = PostCompute(m, plan);
        return string.Join("\n",
            "Days = compute needed ÷ compute used (rounded up, at least 1)",
            "Compute needed = size × 20 × (4 + methods)",
            $"  = {N2(size.D("computeMult"))} ({size.S("name")}) × 20 × (4 + {plan.Methods.Count}) = {N2(need)} GPU-days",
            $"Days = {N2(need)} ÷ {N2(Math.Max(1, plan.Gpus))} GPUs = {Js.Locale(PostDays(m, plan))}");
    }

    public static double PostCost(GameState state, Model m, PostPlan plan) => Js.Round(PostCompute(m, plan) * ComputePowerPrice(state));

    sealed record PostOutcome(double Score, double Facade, double Risk, List<string> Features);

    static PostOutcome PostResult(Model m, PostPlan plan)
    {
        var methods = plan.Methods.Select(Algo).Where(a => a is not null).Select(a => a!).ToList();
        bool first = m.Stage == "base";
        double gain = (first ? 1.05 : 1) * methods.Aggregate(1.0, (x, a) => x * (a.N("scoreMult") ?? 1));
        double align = ((first ? 20 : 0) + methods.Aggregate(0.0, (n, a) => n + a.D("alignBonus"))) * (1.5 - plan.Focus);
        return new PostOutcome(
            m.Score * Math.Pow(gain, 0.5 + plan.Focus),
            Js.Round(Math.Min(99, m.Facade + align)),
            Math.Min(0.95, m.Risk * methods.Aggregate(1.0, (x, a) => x * (a.N("riskMult") ?? 1))),
            methods.Where(a => a.B("feature")).Select(a => a.Id).ToList());
    }

    public static string? WhyNotPostTrain(GameState state, int modelId, PostPlan plan)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) return "No such model.";
        if (m.Stage == "post" && plan.Methods.Count == 0) return "Pick at least one method it hasn't been trained with.";
        if (plan.Methods.Any(id => m.Post.Contains(id))) return "It has already been trained with one of those methods.";
        if (state.Training is not null) return "Wait for the current training run to finish.";
        if (plan.Gpus < 1 || plan.Gpus > FreeGpus(state)) return "Not enough free compute.";
        var methods = PostMethods(state);
        if (plan.Methods.Any(id => !methods.Contains(id))) return "You haven't discovered one of those methods.";
        if (state.Cash < PostCost(state, m, plan)) return "Not enough cash for the power bill.";
        return null;
    }

    public static GameState StartPostTraining(GameState state, int modelId, PostPlan plan)
    {
        if (WhyNotPostTrain(state, modelId, plan) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        double days = PostDays(m, plan);
        var r = PostResult(m, plan);
        return state with
        {
            Cash = state.Cash - PostCost(state, m, plan),
            Training = new TrainingRun
            {
                Name = m.Name,
                Plan = new TrainingPlan { Size = m.Size, Gpus = plan.Gpus, Data = 0, Passes = 1, Algorithms = plan.Methods },
                Days = days, DaysLeft = days, BaseScore = r.Score, Alignment = r.Facade, Risk = r.Risk, Features = r.Features,
                TeamEffort = 0, Kind = "post", ModelId = modelId,
            },
            News = AddNews(state, $"Post-training {m.Name} started, about {Js.Str(days)} days."),
        };
    }
}
