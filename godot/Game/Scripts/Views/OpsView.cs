using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;
using Singularity.Game.Windows;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Views;

/// <summary>Operations (OperationsView.tsx): a board of tiles, each opening its own window.</summary>
public partial class OpsView : LiveView
{
    sealed record Tile(string Id, string Label, string Icon, Func<GameState, bool> Show, Func<GameState, string> Status, Func<GameState, string?>? Locked = null, Func<GameState, string?>? Alert = null, Func<GameScreen, Modal>? Open = null);

    const string LATER = "Comes in a later update";

    static readonly Tile[] TILES =
    [
        new("gov-case", "Federal case", "badge", g => g.GovCase is not null, g => $"{G.CaseDaysLeft(g)} days left · scrutiny {Js.Round(g.Scrutiny)}/100", _ => LATER),
        new("campus-card", "Old campus card", "idcard", G.CampusCardOpen, g => $"Works for {Math.Max(0, G.DaysBetween(g.Date, g.CampusCardUntil!))} more days", Alert: _ => "ready", Open: s => new CampusCardWindow(s)),
        new("ai-models", "AI models", "chip", _ => true, g => g.Training is { } run ? $"{(run.Kind == "post" ? "Post-training" : "Training")} {run.Name} · {Math.Ceiling(run.DaysLeft)}d" : G.BestModel(g) is { } b ? $"Best: {G.IqText(b.Score)}" : "No models yet",
            Alert: g => g.Training is not null ? "busy" : null, Open: s => new AiModelsWindow(s)),
        new("data", "Data", "database", _ => true, g => $"{Fmt.Tb(g.Data)} TB · +{Fmt.Tb(G.AutoScrapeFactors(g).TbPerDay + G.GatherTbPerDay(g))}/day", Alert: g => g.DataGatherers > 0 ? "busy" : null, Open: s => new GetDataWindow(s)),
        new("investors", "Finance", "moneybag", _ => G.INVESTORS_ON, g => g.Raising is { } r ? $"Round closing in {Math.Ceiling(r.DaysLeft)}d" : $"Worth {Fmt.Money(G.CompanyValuation(g))}", Alert: g => g.Raising is not null ? "busy" : null, Open: s => new InvestorsWindow(s)),
        new("marketing", "Marketing", "megaphone", _ => true, g => $"Approval {Js.Round(g.Approval)}%", _ => LATER),
        new("markets", "Markets", "globe", _ => true, _ => "Where your users come from", _ => LATER),
        new("government", "Government", "capitol", _ => true, _ => "Standing, laws and bills", _ => LATER),
        new("labs", "Other labs", "swords", _ => true, _ => "Deals and dirty tricks", _ => LATER),
        new("spies", "Spies", "spy", _ => true, g => $"{G.VisibleRivals(g).Count} rival labs", _ => LATER),
    ];

    readonly VBoxContainer col = V(14);

    public OpsView(GameScreen s) : base(s)
    {
        AddChild(Scroll(Pad(col, 24, 18, 24, 18)));
    }

    public override void Refresh()
    {
        var g = S.Game;
        Clear(col);
        col.AddChild(V(0, L("MODELS, DATA, MONEY, MARKETING AND SPIES", "Eyebrow"), L("Operations", "H1")));
        var grid = Grid(4, 14, 14);
        foreach (var t in TILES.Where(t => t.Show(g)))
        {
            var lockText = t.Locked?.Invoke(g);
            var alert = lockText is null ? t.Alert?.Invoke(g) : null;
            var tile = t;
            var b = B("", () => { if (tile.Open is not null) S.AddChild(tile.Open(S)); }, lockText, kind: "Tile");
            b.Name = $"jump-{t.Id}";
            b.CustomMinimumSize = new Vector2(250, 170);
            b.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            var inner = V(6);
            inner.MouseFilter = MouseFilterEnum.Ignore;
            inner.Alignment = BoxContainer.AlignmentMode.Center;
            var icon = Icons.Rect(t.Icon, 56);
            icon.SizeFlagsHorizontal = SizeFlags.ShrinkCenter;
            if (lockText is not null) icon.Modulate = new Color(1, 1, 1, 0.35f);
            inner.AddChild(icon);
            inner.AddChild(L(t.Label + (alert is "urgent" ? " !" : alert is "ready" ? " ★" : alert is "busy" ? " ●" : ""), "H3", align: HorizontalAlignment.Center));
            inner.AddChild(L(lockText ?? t.Status(g), "Small", wrap: true, align: HorizontalAlignment.Center));
            foreach (var k in inner.GetChildren().OfType<Control>()) k.MouseFilter = MouseFilterEnum.Ignore;
            var margin = Pad(inner, 10);
            margin.MouseFilter = MouseFilterEnum.Ignore;
            margin.SetAnchorsPreset(LayoutPreset.FullRect);
            b.AddChild(margin);
            grid.AddChild(b);
        }
        col.AddChild(grid);
    }
}

/// <summary>The AI models station: your data and best model, and the Train, Deploy and Research windows (AiModelsCard.tsx).</summary>
public partial class AiModelsWindow : LiveWindow
{
    public AiModelsWindow(GameScreen s) : base(s, "Operations", "AI models", 720) { }

    protected override void Render(GameState g)
    {
        var best = G.BestModel(g);
        int released = g.Models.Count(m => m.Released);
        Content.AddChild(Stats(("Training data", $"{Fmt.Tb(g.Data)} TB"), ("Your best model", best is not null ? G.IqText(best.Score) : "None"), ("Released", released > 0 ? Fmt.Plural(released, "model", "models") : "None")));
        var known = B("Every known model", () => S.AddChild(new KnownModelsWindow(S)), kind: "Ghost");
        known.Name = "models-info";
        Content.AddChild(H(0, known));
        var run = g.Training;
        var inResearch = g.Models.FirstOrDefault(m => m.Id == g.DeployedModelId);
        double rc = G.ResearcherCount(g), idle = G.IdleResearchers(g);
        void Op(string id, string text, Func<Modal> open, string note)
        {
            var b = B(text, () => S.AddChild(open()), kind: "Primary");
            b.Name = id;
            b.CustomMinimumSize = new Vector2(200, 0);
            var row = new PanelContainer { ThemeTypeVariation = "Row" };
            row.AddChild(H(12, b, Grow(P(note, "Small"))));
            Content.AddChild(row);
        }
        Op("open-train", "Train a model", () => new TrainWindow(S), run is not null ? $"{(run.Kind == "post" ? "Post-training" : "Training")} {run.Name}: {Math.Ceiling(run.DaysLeft)} days left." : "Pretrain a new model, or post-train one you have with reinforcement learning.");
        Op("open-deploy", "Deploy a model", () => new DeployWindow(S), g.Models.Count == 0 ? "No models yet." : $"{Fmt.Plural(g.Models.Count, "model", "models")}, {released} released.");
        Op("open-research", "Research", () => new ResearchWindow(S), $"{Fmt.Plural(rc, "researcher", "researchers")}{(idle > 0 ? $", {idle} on nothing" : "")}. Put them, and your own AI, on the skills you want."
            + (inResearch is not null ? $" {inResearch.Name} ({G.IqText(inResearch.Score)}) is doing research." : ""));
    }
}
