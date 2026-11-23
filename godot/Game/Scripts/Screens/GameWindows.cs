using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Screens;

/// <summary>The start's story and your goal, before the clock starts (the briefing in GameScreen.tsx).</summary>
public partial class Briefing : Modal
{
    public Briefing(GameScreen s) : base(null, null, 720, mustAnswer: true)
    {
        PausesGame = true;
        var g = s.MeState;
        var start = Main.StartOf(g);
        var vars = new Dictionary<string, string> { ["founder"] = g.FounderName, ["company"] = g.CompanyName };
        Body.AddChild(L($"{Fmt.LongDate(start.S("startDate"))} · {start.O("hq")?.Sn("city") ?? ""} · {start.S("name")}".ToUpperInvariant(), "Eyebrow"));
        Body.AddChild(L(start.Sn("briefingTitle") ?? start.S("name"), "H2", wrap: true));
        foreach (var p in start.Strs("briefing")) Body.AddChild(P(Fmt.Fill(p, vars)));
        var stats = Stats(("Cash", Fmt.Money(g.Cash)), ("Monthly costs", Fmt.Money(G.MonthlyCosts(g).Total)), ("Staff", Fmt.Num(G.TotalStaff(g))));
        Body.AddChild(stats);
        Body.AddChild(P("Your goal: build an aligned superintelligence before anyone else builds one at all. Don't go bankrupt, don't get seized, and don't build the misaligned kind. Your first job: "
            + (start.Sn("firstJob") ?? "train a model in AI Models and release it. Then pitch it to investors."), "Strong"));
        var go = B("Take charge", () => { Close(); s.CloseBriefing(); }, kind: "Primary");
        go.Name = "briefing-begin";
        Body.AddChild(H(0, go));
    }
}

/// <summary>A letter, a newspaper or a news flash that stops the clock until you put it down.</summary>
public partial class PopupWindow : Modal
{
    static readonly Color Paper = new("#f3ead2"), PaperEdge = new("#b9a679"), InkDark = new("#2a2116"), InkSoft = new("#6b5a3e");

    public PopupWindow(Engine.State.Popup p, string date, Action dismiss) : base(null, null, p.Kind is "letter" or "paper" ? 620 : 560, mustAnswer: true)
    {
        PausesGame = true;
        string ok;
        if (p.Kind is "letter" or "paper")
        {
            Frame.AddThemeStyleboxOverride("panel", Th.Box(Paper, PaperEdge, 2, 6, 34));
            if (p.Kind == "letter")
            {
                if (p.Style == "printed")
                    foreach (var (line, i) in (p.From ?? "").Split(", ").Select((x, i) => (x, i)))
                        Body.AddChild(Ink(L(i == 0 ? line.ToUpperInvariant() : line, i == 0 ? "H3" : "Small", align: HorizontalAlignment.Center), i == 0 ? InkDark : InkSoft));
                else if (p.Style != "handwritten" && p.From is not null) Body.AddChild(Ink(L(p.From, "Small"), InkSoft));
                Body.AddChild(Ink(L(Fmt.LongDate(date), "Small", align: HorizontalAlignment.Right), InkSoft));
                Body.AddChild(Ink(L(p.Title, "H3", wrap: true), InkDark));
                foreach (var t in p.Paragraphs ?? [p.Text]) Body.AddChild(Ink(P(t), InkDark));
                if (p.Signoff is not null) Body.AddChild(Ink(P(p.Style == "printed" ? string.Join(" · ", p.Signoff.Split(", ")) : p.Signoff), InkDark));
                ok = p.Cash > 0 ? $"Cash the check ({Fmt.Money(p.Cash.Value)})" : p.Cash is { } c && c != 0 ? $"Pay {Fmt.Money(-c)}" : "Fold it up";
            }
            else
            {
                Body.AddChild(Ink(L(p.Paper ?? "The Daily", "H2", align: HorizontalAlignment.Center), InkDark));
                Body.AddChild(Ink(L($"{Fmt.LongDate(date)} · Technology", "Small", align: HorizontalAlignment.Center), InkSoft));
                Body.AddChild(new HSeparator());
                Body.AddChild(Ink(L(p.Title, "H2", wrap: true), InkDark));
                if (p.Deck is not null) Body.AddChild(Ink(P(p.Deck, "Strong"), InkSoft));
                Body.AddChild(Ink(P(p.Text), InkDark));
                ok = "Put down the paper";
            }
        }
        else
        {
            var head = H(14, Icons.Rect(p.Kind == "chip" ? "gpu" : "newspaper", 44));
            var titles = V(2, L($"{(p.Kind == "chip" ? "Envy" : "World news")} · {Fmt.LongDate(date)}".ToUpperInvariant(), "Eyebrow"), L(p.Title, "H2", wrap: true));
            head.AddChild(Grow(titles));
            Body.AddChild(head);
            Body.AddChild(P(p.Text));
            ok = p.Kind == "chip" ? "Noted" : "Understood";
        }
        var b = B(ok, () => { Close(); dismiss(); }, kind: "Primary");
        b.Name = "popup-ok";
        Body.AddChild(Gap(4));
        Body.AddChild(H(0, b));
    }

    static T Ink<T>(T c, Color color) where T : Control
    {
        c.AddThemeColorOverride("font_color", color);
        return c;
    }
}

/// <summary>You won, or it's over.</summary>
public partial class GameOverWindow : Modal
{
    public GameOverWindow(GameScreen s, GameOver over, bool canKeepWatching, bool onlyWatching) : base(Fmt.LongDate(over.Date), over.Won ? "You won" : onlyWatching ? "The race is over" : "Game over", 620, mustAnswer: true)
    {
        PausesGame = true;
        Body.AddChild(P(over.Text));
        if (s.World is null) Body.AddChild(P($"Difficulty: {C.Map("DIFFICULTY_BY_ID")[s.MeState.Race.Difficulty].S("name")}.", "Muted"));
        var row = H(8);
        var again = B(onlyWatching ? "Watch a new race" : "Try again", () => { Close(); s.Restart(); }, kind: "Primary");
        again.Name = "over-restart";
        row.AddChild(again);
        if (canKeepWatching) row.AddChild(B("Keep watching", () => { Close(); s.KeepWatching(); }));
        row.AddChild(B("Quit to menu", () => { Close(); s.Quit(); }));
        Body.AddChild(row);
    }
}

/// <summary>The game menu (Escape or Menu).</summary>
public partial class GameMenu : Modal
{
    readonly GameScreen s;
    bool confirming;

    public GameMenu(GameScreen s) : base(null, "Game menu", 440)
    {
        this.s = s;
        PausesGame = true;
        Build();
    }

    void Build()
    {
        while (Body.GetChildCount() > 1) { var c = Body.GetChild(1); Body.RemoveChild(c); c.QueueFree(); }
        var col = V(8);
        Button Item(string text, Action go, string id, string kind = "Ghost")
        {
            var b = B(text, go, kind: kind);
            b.Name = id;
            return b;
        }
        col.AddChild(Item("Back to game", Close, "menu-resume", "Primary"));
        col.AddChild(Item("Settings", s.OpenSettings, "menu-settings-ingame"));
        if (!s.OnlyWatching) col.AddChild(Item("Profile", s.OpenProfile, "menu-profile-ingame"));
        if (confirming)
        {
            var me = s.MeState;
            col.AddChild(P($"Start this run over from the beginning{(s.World is not null ? "" : $", as {me.FounderName} at {me.CompanyName}")}? Your current progress will be lost.", "Small"));
            col.AddChild(H(8, Item("Restart", () => { Close(); s.Restart(); }, "menu-restart-yes", "Primary"), Item("Cancel", () => { confirming = false; Build(); }, "menu-restart-no")));
        }
        else col.AddChild(Item("Restart run", () => { confirming = true; Build(); }, "menu-restart"));
        col.AddChild(Item("Quit to main menu", () => { Close(); s.Quit(); }, "menu-quit"));
        col.AddChild(P("Your game saves automatically. Pick Continue on the main menu to carry on.", "Muted"));
        Body.AddChild(col);
    }
}

/// <summary>Every objective, done or not, with its reward.</summary>
public partial class ObjectivesWindow : LiveWindow
{
    public ObjectivesWindow(GameScreen s) : base(s, null, "Objectives", 640) { }

    protected override void Render(GameState g)
    {
        var current = G.CurrentObjective(g);
        foreach (var o in G.Objectives(g))
        {
            var mark = L(o.Complete ? "✓" : o.Id == current?.Id ? "▶" : "·", o.Complete ? "Good" : "Strong");
            mark.CustomMinimumSize = new Vector2(20, 0);
            var text = V(0, L(o.Text, o.Complete ? "Muted" : "Strong", wrap: true));
            if (!o.Complete) text.AddChild(P(o.Hint, "Muted"));
            var row = H(10, mark, Grow(text), L(G.RewardText(o.Reward), "Small"));
            Content.AddChild(row);
        }
    }
}
