using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Windows;

static class ModelText
{
    public static string SizeName(string id) => C.List("MODEL_SIZES").FirstOrDefault(s => s.Id == id)?.S("name") ?? "";

    public static string Users(double n) =>
        n >= 1e9 ? $"{Js.ToFixed(n / 1e9, 1)}B" : n >= 1e6 ? $"{Js.ToFixed(n / 1e6, 1)}M" : n >= 1e3 ? $"{Js.ToFixed(n / 1e3, n >= 1e4 ? 0 : 1)}K" : Js.Round(n).ToString();

    public static Obj Algo(string id) => C.Map("ALGORITHM_BY_ID")[id];

    /// <summary>Toggle buttons for algorithms or methods (algo-pick in the web version).</summary>
    public static HFlowContainer Picks(IEnumerable<string> ids, Func<string, bool> on, Action<string> toggle, Func<string, bool>? locked = null)
    {
        var flow = new HFlowContainer();
        flow.AddThemeConstantOverride("h_separation", 6);
        flow.AddThemeConstantOverride("v_separation", 6);
        foreach (var id in ids)
        {
            var a = Algo(id);
            var b = B(a.S("name"), () => toggle(id), locked?.Invoke(id) == true ? "" : null, kind: on(id) ? "Primary" : "Ghost");
            b.TooltipText = G.DescribeAlgorithm(a);
            b.AddThemeFontSizeOverride("font_size", 17);
            flow.AddChild(b);
        }
        return flow;
    }

    /// <summary>A slider with a label above it that follows it as it moves.</summary>
    public static VBoxContainer LiveSlider(string id, Func<double, string> label, double min, double max, double value, Action<double> set, double step = 1)
    {
        var l = L(label(value), "Small");
        var s = Slider(min, max, value, v => { l.Text = label(v); set(v); }, step);
        s.Name = id;
        return V(2, l, s);
    }
}

/// <summary>
/// Train a model (TrainWindow in ModelsView.tsx): a pretraining run, or post-training a model you have. The plan
/// you're setting up is kept while the window is closed, as in the web version.
/// </summary>
public partial class TrainWindow : LiveWindow
{
    static string size = "s";
    static double? gpuPick, dataPick;
    static readonly List<string> algosOff = [];
    string tab = "pre";

    public TrainWindow(GameScreen s) : base(s, "AI models", "Train a model", 820) { }

    protected override void Render(GameState g)
    {
        Content.AddChild(Seg(new[] { ("pre", "Pretraining run", (string?)null), ("post", "Post-training", null) }, tab, t => { tab = t; Again(); }));
        if (tab == "pre") Pre(g);
        else Post(g);
    }

    void Pre(GameState g)
    {
        var run = g.Training;
        if (run is not null)
        {
            Content.AddChild(P(run.Kind == "post"
                ? $"Post-training {run.Name} on {G.FlopsText(run.Plan.Gpus)}."
                : $"Training {run.Name}, a {ModelText.SizeName(run.Plan.Size).ToLowerInvariant()} model on {G.FlopsText(run.Plan.Gpus)} and {Fmt.Num(run.Plan.Data)} TB of data, with {Fmt.Plural(run.Plan.Algorithms.Count, "algorithm", "algorithms")}."));
            Content.AddChild(Progress(1 - run.DaysLeft / run.Days));
            Content.AddChild(P($"{Math.Ceiling(run.DaysLeft)} days left. You'll find out how smart it is when it's done.", "Muted"));
        }
        else
        {
            double maxData = Math.Max(1, Math.Floor(g.Data));
            var known = G.PreAlgorithms(g);
            double free = Math.Max(0, G.FreeGpus(g));
            double gpus = Math.Max(1, Math.Min(free, gpuPick ?? free));
            double sizeMult = C.List("MODEL_SIZES").FirstOrDefault(m => m.Id == size)?.D("computeMult") ?? 1;
            double work45 = 45 * gpus / (sizeMult * 1 * C.Num("GPU_DAYS_PER_TB"));
            double data45 = Math.Floor(work45 <= 1 ? work45 : Math.Pow(work45, 1 / G.DATA_TIME_EXPONENT));
            var plan = new TrainingPlan
            {
                Size = size,
                Gpus = gpus,
                Data = Math.Min(maxData, dataPick ?? Math.Max(1, data45)),
                Passes = 1,
                Algorithms = known.Where(id => ModelText.Algo(id).B("starting") || !algosOff.Contains(id)).ToList(),
            };
            Content.AddChild(L("Model size", "H4"));
            Content.AddChild(Seg(C.List("MODEL_SIZES").Select(m => (m.Id, $"{m.S("name")} {m.S("params")}", g.Gpus < m.D("minCompute") ? $"Needs at least {G.FlopsText(m.D("minCompute"))} of compute" : (string?)null)), size, id => { size = id; Again(); }));
            Content.AddChild(ModelText.LiveSlider("plan-gpus", v => $"Compute: {G.FlopsText(v)} of {G.FlopsText(free)} free", 1, Math.Max(1, free), plan.Gpus, v => { gpuPick = v; Again(); }));
            Content.AddChild(ModelText.LiveSlider("plan-data", v => $"Data: {Fmt.Num(v)} of {Fmt.Num(maxData)} TB", 1, maxData, plan.Data, v => { dataPick = v; Again(); }));
            Content.AddChild(L("Algorithms (each extra one adds 3% to the work)", "H4"));
            Content.AddChild(ModelText.Picks(known, plan.Algorithms.Contains, id => { if (!algosOff.Remove(id)) algosOff.Add(id); Again(); }, id => ModelText.Algo(id).B("starting")));
            var risk = G.MisalignRisk(g, plan.Algorithms);
            var est = G.EstimateScore(g, plan);
            var st = Grid(2, 24, 4);
            Stat(st, "Takes", $"{Fmt.Num(G.PlanDays(g, plan))} days", tip: G.PlanDaysEquation(g, plan));
            Stat(st, "Power bill", Fmt.Money(G.PlanCost(g, plan)));
            Stat(st, "Intelligence", G.CanPredict(g) ? $"{G.IqText(est * (1 - G.SCORE_SPREAD))} to {G.IqText(est * (1 + G.SCORE_SPREAD))}" : "Unknown until it's done");
            Stat(st, "Misalignment risk", $"{Js.Round(risk * 100)}%", risk > 0.25 ? "Why" : "Mono");
            Content.AddChild(st);
            var why = G.WhyNotTrain(g, plan);
            var go = B($"Train · {Fmt.Num(G.PlanDays(g, plan))} days · {Fmt.Money(G.PlanCost(g, plan))}", () => Act(x => G.StartTraining(x, plan)), why, kind: "Primary");
            go.Name = "start-training";
            Content.AddChild(H(0, go));
            if (why is not null) Content.AddChild(P(why, "Why"));
        }
        Content.AddChild(Stats(("ML level / alignment level", $"{Fmt.Num(G.MlLevel(g))} / {Fmt.Num(G.AlignLevel(g))}")));
    }

    void Post(GameState g)
    {
        if (g.Models.Count == 0) { Content.AddChild(P("No models yet. Finish a pretraining run first.", "Muted")); return; }
        foreach (var m in g.Models)
        {
            var left = G.PostMethods(g, m);
            bool can = m.Stage == "base" || left.Count > 0 || G.PROTOCOLS.Values.Any(p => g.Algorithms.Contains(p.Skill));
            var what = m.Stage == "base" ? "Base model" : $"Post-trained{(m.Post.Count > 0 ? " with " + string.Join(", ", m.Post.Select(id => C.Map("ALGORITHM_BY_ID").GetValueOrDefault(id)?.S("name")).Where(x => x is not null)) : "")}";
            what += (m.Rounds > 0 ? $" · {Fmt.Plural(m.Rounds, "more round", "more rounds")}" : "") + (m.Quantized ? " · quantized" : "") + (m.Released ? " · released" : "");
            var id = m.Id;
            var b = B("Post-train", () => S.AddChild(new PostTrainWindow(S, id)), !can ? "No new methods to teach it. Discover more in Skills." : g.Training is not null ? "Wait for the current run to finish." : null, kind: "Ghost");
            b.Name = $"post-{m.Id}";
            var row = new PanelContainer { ThemeTypeVariation = "Row" };
            row.AddChild(H(10, Grow(V(0, H(8, L(m.Name, "Strong"), L(G.IqText(m.Score), "Mono")), L(what, "Small"))), b));
            Content.AddChild(row);
        }
    }
}

/// <summary>Post-train one model: methods, safety or capability, compute, and the other kinds of training skills unlock.</summary>
public partial class PostTrainWindow : LiveWindow
{
    readonly int modelId;
    List<string>? methods;
    double focus = 50;
    double? gpus;
    string? distillSize;

    public PostTrainWindow(GameScreen s, int modelId) : base(s, "Post-training", s.Game.Models.FirstOrDefault(m => m.Id == modelId)?.Name ?? "Model", 720) => this.modelId = modelId;

    protected override void Render(GameState g)
    {
        var m = g.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null) { Content.AddChild(P("That model is gone.", "Muted")); return; }
        var known = G.PostMethods(g, m);
        methods ??= [.. known];
        double free = Math.Max(0, G.FreeGpus(g));
        var plan = new PostPlan(methods.Where(known.Contains).ToList(), focus / 100, Math.Max(1, Math.Min(free, gpus ?? free)));
        Content.AddChild(P((m.Stage == "base"
            ? "A base model only knows how to continue text. Post-training with reinforcement learning teaches it to follow instructions, be useful and stay safe. Every method you add makes it better and takes a little longer."
            : "This model is already post-trained. Another round teaches it the methods it hasn't had yet.") + " You'll see the result when it's done.", "Muted"));
        Content.AddChild(L("Methods", "H4"));
        if (known.Count == 0) Content.AddChild(P("No new methods to add. Research ML and alignment to find some, like instruction tuning or learning from human feedback.", "Muted"));
        else Content.AddChild(ModelText.Picks(known, methods.Contains, id => { if (!methods.Remove(id)) methods.Add(id); Again(); }));
        Content.AddChild(ModelText.LiveSlider("post-focus", v => $"Lean towards {(v < 40 ? "safety" : v > 60 ? "capability" : "a balance")} (safety ← → capability)", 0, 100, focus, v => { focus = v; Again(); }, 5));
        Content.AddChild(ModelText.LiveSlider("post-gpus", v => $"Compute: {G.FlopsText(v)} of {G.FlopsText(free)} free", 1, Math.Max(1, free), plan.Gpus, v => { gpus = v; Again(); }));
        var days = L($"Takes {Fmt.Num(G.PostDays(m, plan))} days · power bill {Fmt.Money(G.PostCost(g, m, plan))}", "Small");
        days.TooltipText = G.PostDaysEquation(m, plan);
        days.MouseFilter = MouseFilterEnum.Stop;
        Content.AddChild(days);
        var why = G.WhyNotPostTrain(g, m.Id, plan);
        if (why is not null) Content.AddChild(P(why, "Why"));
        Protocols(g, m, plan.Gpus);
        var go = B("Start post-training", () => { Act(x => G.StartPostTraining(x, m.Id, plan)); Close(); }, why, kind: "Primary");
        go.Name = "start-post";
        Content.AddChild(H(8, Spacer(), B("Cancel", Close, kind: "Link"), go));
    }

    void Protocols(GameState g, Model m, double gpu)
    {
        var sizes = G.DistillSizes(m);
        if (distillSize is null || !sizes.Contains(distillSize)) distillSize = sizes.LastOrDefault() ?? "s";
        var known = G.PROTOCOLS.Where(kv => g.Algorithms.Contains(kv.Value.Skill)).ToList();
        if (known.Count == 0)
        {
            Content.AddChild(P("Skills in Machine learning and Alignment can unlock other kinds of training here, like distillation or alignment post-training.", "Muted"));
            return;
        }
        Content.AddChild(L("Other kinds of training", "H4"));
        foreach (var (p, def) in known)
        {
            string? sz = p == "distill" ? distillSize : null;
            var why = G.WhyNotProtocol(g, m.Id, p, gpu, sz);
            var extra = p == "round" ? $" Next round: about +{Js.Round(G.RoundGain(m) * 1000) / 10}% intelligence." : "";
            var text = V(2, L(def.Name, "Strong"), P(def.Description + extra, "Small"));
            if (p == "distill" && sizes.Count > 0) text.AddChild(Seg(sizes.Select(id => (id, ModelText.SizeName(id), (string?)null)), distillSize, id => { distillSize = id; Again(); }));
            if (why is not null) text.AddChild(P(why, "Why"));
            var go = B($"{Fmt.Num(G.ProtocolDays(m, p, gpu, sz))} days · {Fmt.Money(G.ProtocolCost(g, m, p, sz))}", () => { Act(x => G.StartProtocol(x, m.Id, p, gpu, sz)); Close(); }, why, kind: "Ghost");
            go.Name = $"protocol-{p}";
            var row = new PanelContainer { ThemeTypeVariation = "Row" };
            row.AddChild(H(10, Grow(text), go));
            Content.AddChild(row);
        }
    }
}

/// <summary>Release models to the public and set the compute serving them (DeployWindow and ModelRow in ModelsView.tsx).</summary>
public partial class DeployWindow : LiveWindow
{
    readonly Dictionary<int, double> releasePick = [];
    readonly HashSet<int> openWeights = [];

    public DeployWindow(GameScreen s) : base(s, "AI models", "Deploy a model", 900) { }

    protected override void Render(GameState g)
    {
        if (g.Models.Count == 0) Content.AddChild(P("No models yet. Train one first, then release it so investors can see it.", "Muted"));
        foreach (var m in g.Models) Row(g, m);
        var top = G.MarketModels(g).FirstOrDefault(x => !x.Mine);
        Content.AddChild(P("To release a model, set aside compute to serve it. Most users go to the smartest model on the market, so a better rival model takes most of yours. Investors only look at released models. Alignment is the chance a model doesn't do something dangerous in public."
            + (top is not null ? $" The smartest rival model is {top.Name} from {top.Owner}, at intelligence {G.IqText(top.Score)}." : ""), "Muted"));
    }

    void Row(GameState g, Model m)
    {
        var (card, body) = Card();
        var tags = new List<string> { ModelText.SizeName(m.Size) };
        if (m.Stage == "base") tags.Add("Base model");
        if (m.Flagged) tags.Add("Red flags");
        if (m.Open == true) tags.Add("Open weights");
        if (m.Certified == true) tags.Add("Certified");
        if (g.DeployedModelId == m.Id) tags.Add("In research");
        var head = H(10, L(m.Name, "H3"), L(G.IqText(m.Score), "StatValue"), Grow(L(string.Join(" · ", tags), "Small")));
        if (!m.Released) head.AddChild(L("Not released", "Muted"));
        body.AddChild(head);
        if (m.Features.Count > 0) body.AddChild(P("Can: " + string.Join(", ", m.Features.Select(id => C.Map("ALGORITHM_BY_ID").GetValueOrDefault(id)?.S("name")).Where(x => x is not null)), "Small"));

        // alignment
        var align = H(10);
        align.AddChild(m.Tested is { } t ? Color(L($"Looks {t}% aligned", "Mono"), t < 40 ? Th.Bad : t < 70 ? Th.Warn : Th.Good) : L("Alignment untested", "Muted"));
        var testWhy = G.WhyNotTestAlignment(g, m.Id);
        var test = B($"Test · {Fmt.Money(G.AlignmentTestCost(m))}", () => Act(x => G.TestAlignment(x, m.Id)), testWhy, kind: "Link",
            tip: "Run alignment tests. They show how aligned it looks, and sometimes catch a model hiding its goals.");
        test.Name = $"test-{m.Id}";
        align.AddChild(test);
        if (g.Algorithms.Contains("tp_audits") && m.Certified != true)
            align.AddChild(B($"Certify · {Fmt.Money(Strategy.CertifyCost(g))}", () => Act(x => Strategy.CertifyModel(x, m.Id)), Strategy.WhyNotCertify(g, m.Id), kind: "Link"));
        if (m.Released)
        {
            var risk = G.IncidentChanceMonthly(g, m);
            align.AddChild(L((risk is null ? "Incident risk unknown" : $"~{Js.Round(risk.Value * 100)}% incident risk/mo") + (m.Incidents > 0 ? $" · {m.Incidents} so far" : ""), "Small"));
        }
        body.AddChild(align);

        var tier = G.PriceTier(m);
        string Cents(double d) => $"{Js.ToFixed(d * 100, 1)}¢";
        double free = Math.Max(0, G.FreeGpus(g)), need = G.GpusToServe(g, m);
        if (m.Released)
        {
            var goal = G.ModelUserGoal(g, m);
            var users = L($"{ModelText.Users(m.Users)} users{(m.Users < goal * 0.99 ? $" → {ModelText.Users(goal)}" : m.Users > goal * 1.01 ? $" ↓ {ModelText.Users(goal)}" : "")}"
                + (G.ModelServed(g, m) < m.Users * 0.99 ? $" · serving {ModelText.Users(G.ModelServed(g, m))}" : ""), "Mono");
            users.TooltipText = G.UsersEquation(g, m);
            users.MouseFilter = MouseFilterEnum.Stop;
            var profit = G.ModelProfit(g, m);
            var pl = L($"${Js.Locale(Js.Round(profit))}/day", "Mono");
            if (profit < 0) pl.AddThemeColorOverride("font_color", Th.Bad);
            body.AddChild(H(16, users, pl, Grow(L($"{(m.Open == true ? "Open weights" : tier.S("name"))} · {Cents(G.RevenuePerUser(g, m))}/user a day · keeps {Js.Round(G.Retention(m) * 100)}%", "Small"))));
            if (m.Open != true && g.Algorithms.Contains("mk_pricing"))
            {
                double[] prices = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];
                body.AddChild(H(8, L("Price", "Small"), Choice(prices.Select(x => $"×{x}"), Math.Max(0, Array.IndexOf(prices, m.Price ?? 1)), i => Act(x => Strategy.SetPrice(x, m.Id, prices[i])))));
            }
            double step = Math.Max(1, Js.Round(Math.Max(m.Serving, need) / 10));
            bool auto = m.AutoServe == true;
            double Cur(GameState x) => x.Models.FirstOrDefault(y => y.Id == m.Id)?.Serving ?? 0;
            var steps = Steppers.Make(G.FlopsText(m.Serving), () => Act(x => G.SetServing(x, m.Id, 0)), () => Act(x => G.SetServing(x, m.Id, Cur(x) - step)), () => Act(x => G.SetServing(x, m.Id, Cur(x) + step)),
                () => Act(x => G.SetServing(x, m.Id, double.PositiveInfinity)), m.Serving > 0 && !auto, free > 0 && !auto, $"serve-{m.Id}");
            steps.AddChild(Check("Auto", auto, on => Act(x => G.SetAutoServe(x, m.Id, on)), "Every day, give it exactly the compute its users need."));
            body.AddChild(H(12, L($"Serving on (needs {G.FlopsText(need)})", "Small"), steps));
        }
        else
        {
            body.AddChild(P($"~{ModelText.Users(G.ModelDemand(g, m))} users in time · needs {G.FlopsText(need)} · {tier.S("name")} · {Cents(G.RevenuePerUser(g, m))} per user a day", "Small"));
            double pick = Math.Min(free, releasePick.GetValueOrDefault(m.Id, Math.Max(1, need)));
            bool canOpen = g.Algorithms.Contains("cm_weights");
            bool open = canOpen && openWeights.Contains(m.Id);
            var why = G.WhyNotRelease(g, m.Id, pick, open);
            var row = H(12);
            row.AddChild(Grow(ModelText.LiveSlider($"release-gpus-{m.Id}", v => $"Serve it on {G.FlopsText(v)} of {G.FlopsText(free)} free", 1, Math.Max(1, free), Math.Max(1, pick), v => { releasePick[m.Id] = v; Again(); })));
            if (canOpen) row.AddChild(Check("Open weights", open, on => { if (on) openWeights.Add(m.Id); else openWeights.Remove(m.Id); Again(); }, "Anyone can use it for free. It earns little, sets a price floor for closed models, and wins developers."));
            var rel = B($"Release on {G.FlopsText(pick)}", () => Act(x => G.ReleaseModel(x, m.Id, pick, open, true)), why, kind: "Primary");
            rel.Name = $"release-{m.Id}";
            row.AddChild(rel);
            body.AddChild(row);
            if (why is not null) body.AddChild(P(why, "Why"));
        }
        Content.AddChild(card);
    }
}

/// <summary>Researchers on each skill and on data collection, and your own AI on research (ResearchWindow in ModelsView.tsx).</summary>
public partial class ResearchWindow : LiveWindow
{
    int? pick;

    public ResearchWindow(GameScreen s) : base(s, "Operations", "Research", 860) { }

    /// <summary>0, −, n, +, Max for researchers on a skill or ("gather") on data collection.</summary>
    public static HBoxContainer ResearcherSteps(GameScreen s, GameState g, string on)
    {
        double Cur(GameState x) => on == "gather" ? x.DataGatherers : x.ResearchSplit.GetValueOrDefault(on);
        GameState Set(GameState x, double v) => on == "gather" ? G.SetGatherers(x, v) : G.SetResearchers(x, on, v);
        double n = Cur(g), idle = G.IdleResearchers(g);
        return Steppers.Make(Fmt.Num(n), () => s.Act(x => Set(x, 0)), () => s.Act(x => Set(x, Cur(x) - 1)), () => s.Act(x => Set(x, Cur(x) + 1)), () => s.Act(x => Set(x, double.PositiveInfinity)), n > 0, idle > 0, $"res-{on}");
    }

    protected override void Render(GameState g)
    {
        double total = G.ResearcherCount(g), idle = G.IdleResearchers(g);
        var (c1, b1) = Card("Researchers");
        b1.AddChild(P(total == 0 ? "No researchers yet. Hire them at your headquarters or a Research Lab."
            : $"{Fmt.Plural(total, "researcher", "researchers")}{(idle > 0 ? $", {idle} on nothing" : "")}. Each earns points in the skill you put them on; on Machine learning and Alignment they also raise your ML and alignment levels.", "Muted"));
        if (total > 0)
        {
            foreach (var f in G.AI_FIELDS.Where(f => G.FieldOpen(g, f)))
                b1.AddChild(H(10, Grow(V(0, L(f == "ml" ? "Machine learning" : C.StrMap("FIELD_NAMES")[f], "Strong"), L($"+{Js.ToFixed(G.ResearchEffort(g, f), 1)} effort", "Small"))), ResearcherSteps(S, g, f)));
            b1.AddChild(H(10, Grow(V(0, L("Data collection", "Strong"), L($"+{Fmt.TbDay(G.GatherTbPerDay(g))} TB of training data a day", "Small"))), ResearcherSteps(S, g, "gather")));
        }
        Content.AddChild(c1);
        AiUse(g);
    }

    void AiUse(GameState g)
    {
        var (card, body) = Card("Your AI on research");
        Content.AddChild(card);
        body.AddChild(P("Copies of one of your models work alongside your researchers, as skilled as its intelligence allows. More compute runs more copies.", "Muted"));
        if (g.Models.Count == 0) { body.AddChild(P("No models yet.", "Muted")); return; }
        var on = g.Models.FirstOrDefault(m => m.Id == g.DeployedModelId);
        var chosen = g.Models.FirstOrDefault(m => m.Id == (pick ?? on?.Id ?? g.Models[0].Id)) ?? g.Models[0];
        var row = H(10, Choice(g.Models.Select(m => $"{m.Name} · intelligence {G.IqText(m.Score)}"), g.Models.IndexOf(chosen), i => { pick = S.Game.Models[i].Id; Again(); }, "research-model"));
        if (on?.Id != chosen.Id)
        {
            var use = B(on is not null ? $"Switch to {chosen.Name}" : $"Use {chosen.Name}", () => Act(x => G.DeployModel(x, chosen.Id)), G.WhyNotDeploy(g, chosen.Id), kind: "Ghost");
            use.Name = "use-research";
            row.AddChild(use);
        }
        if (on is not null) row.AddChild(B("Stop", () => Act(G.StopResearchUse), kind: "Link"));
        body.AddChild(row);
        if (on is null) return;
        var skill = G.AiSkill(on);
        body.AddChild(P($"{on.Name} is doing research: skill {Js.ToFixed(skill, skill < 1 ? 2 : 1)} per copy.", "Small"));
        double free = Math.Max(0, G.FreeGpus(g));
        foreach (var f in G.AI_FIELDS.Where(f => G.FieldOpen(g, f)))
        {
            double split = g.AiSplit.GetValueOrDefault(f);
            double step = Math.Max(1, Js.Round(Math.Max(split, G.GpusForCopies(g, on)) / 10));
            var apt = G.AI_APTITUDE.GetValueOrDefault(f, 1);
            var name = f == "ml" ? "ML research" : C.StrMap("FIELD_NAMES")[f];
            var steps = Steppers.Make(G.FlopsText(split), () => Act(x => G.SetAiGpus(x, f, 0)), () => Act(x => G.SetAiGpus(x, f, x.AiSplit.GetValueOrDefault(f) - step)),
                () => Act(x => G.SetAiGpus(x, f, x.AiSplit.GetValueOrDefault(f) + step)), () => Act(x => G.SetAiGpus(x, f, double.PositiveInfinity)), split > 0, free > 0, $"ai-{f}");
            body.AddChild(H(10, Grow(V(0, L(name, "Strong"), L($"{ModelText.Users(G.AiCopies(g, f))} copies · +{Js.ToFixed(G.AiEffort(g, f), 1)} effort · {(apt == 1 ? "as good as at ML" : $"{Js.Round(apt * 100)}% as good as at ML")}", "Small"))), steps));
        }
        body.AddChild(P($"{G.FlopsText(free)} free. Power for this compute is billed monthly.", "Muted"));
        if (G.DaysToAscend(g) is { } days) body.AddChild(Color(P($"A model in self-improvement ascends in about {Fmt.Num(days)} days at this rate.", "Small"), Th.Good));
        if (on.Score >= C.Num("SUPERINTELLIGENCE") && !g.Algorithms.Contains("rsi")) body.AddChild(Color(P("Learn Recursive self-improvement in Machine learning to let it improve itself.", "Small"), Th.Warn));
    }
}

/// <summary>Get data: researchers on data collection (GetDataWindow in OperationsView.tsx).</summary>
public partial class GetDataWindow : LiveWindow
{
    public GetDataWindow(GameScreen s) : base(s, "Operations · Data", "Get data", 640) { }

    protected override void Render(GameState g)
    {
        double total = G.ResearcherCount(g), idle = G.IdleResearchers(g), scrape = G.AutoScrapeFactors(g).TbPerDay;
        Content.AddChild(P($"You have {Fmt.Tb(g.Data)} TB of training data. Researchers on data collection bring in more every day; the web grows every year, and Data skills make each of them bring in more.", "Muted"));
        if (total == 0) Content.AddChild(P("No researchers yet. Hire them at your headquarters or a Research Lab.", "Muted"));
        else Content.AddChild(H(10, Grow(V(0, L("Researchers on data collection", "Strong"), L($"+{Fmt.TbDay(G.GatherTbPerDay(g))} TB a day{(idle > 0 ? $" · {idle} free" : "")}", "Small"))), ResearchWindow.ResearcherSteps(S, g, "gather")));
        if (scrape > 0.0005) Content.AddChild(P($"Your data engineers' scrapers add {Fmt.TbDay(scrape)} TB a day on their own.", "Muted"));
    }
}
