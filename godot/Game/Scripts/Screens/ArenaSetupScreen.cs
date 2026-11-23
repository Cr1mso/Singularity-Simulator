using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Screens;

/// <summary>Set up a Vanilla game: you against AI labs, or just the AI labs while you watch (ArenaSetupScreen.tsx).</summary>
public partial class ArenaSetupScreen : Control
{
    static readonly string[] Levels = ["easy", "medium", "hard"];
    static readonly Dictionary<string, string> LevelText = new()
    {
        ["easy"] = "The best brain from early in its training. Looks at its lab once a week.",
        ["medium"] = "A well-trained brain that plays it very safe. Looks at its lab every few days.",
        ["hard"] = "The brain that won most in test games. Looks at its lab every day.",
    };

    string mode = "play";
    readonly List<string> bots = ["medium", "medium", "hard"];
    readonly LineEdit founder = new() { Name = "founder-name", Text = Store.Profile.Name, MaxLength = 40, PlaceholderText = "e.g. Ada Okafor" };
    readonly LineEdit company = new() { Name = "company-name", MaxLength = 40 };
    readonly VBoxContainer form = V(10);
    readonly Label error = L("", "Why");

    public ArenaSetupScreen()
    {
        var start = C.One("ARENA_START");
        company.Text = Store.Profile.Company is { Length: > 0 } c ? c : start.S("companyNameSuggestion");
        AddChild(new ColorRect { Color = Th.Ink, AnchorRight = 1, AnchorBottom = 1 });
        form.CustomMinimumSize = new Vector2(640, 0);
        var center = new CenterContainer();
        center.AddChild(form);
        AddChild(StartSelectScreen.Full(Scroll(center)));
        Render();
    }

    void Render()
    {
        var start = C.One("ARENA_START");
        var saved = Store.LoadArena();
        if (founder.GetParent() is Node fp) fp.RemoveChild(founder);
        if (company.GetParent() is Node cp) cp.RemoveChild(company);
        if (error.GetParent() is Node ep) ep.RemoveChild(error);
        Clear(form);
        form.AddChild(B("← Starts", () => Main.App.Starts(), kind: "Link"));
        form.AddChild(L(start.S("name"), "H2"));
        form.AddChild(P(start.S("tagline"), "Muted"));
        if (saved is not null)
            form.AddChild(B($"Resume your game · {saved.Labs.FirstOrDefault(l => l.Seat == "human")?.Name ?? "watching"} · {Fmt.LongDate(saved.Labs[0].State.Date)}", () => Main.App.PlayWorld(saved, true)));

        form.AddChild(L("How you take part", "H4"));
        var group = new ButtonGroup();
        foreach (var (id, name, text) in new[] { ("play", "Play", "Run your own lab against the AI labs. You can watch any of them from their side whenever you like."), ("watch", "Watch", "Only AI labs. Switch between them to see what each one is doing.") })
        {
            var opt = new CheckBox { Name = $"arena-{id}", Text = name, ButtonGroup = group, ButtonPressed = mode == id };
            opt.AddThemeFontOverride("font", Th.Display);
            opt.AddThemeFontSizeOverride("font_size", 22);
            opt.Toggled += on => { if (on && mode != id) { mode = id; CallDeferred(MethodName.Render); } };
            form.AddChild(V(0, opt, Pad(P(text, "Muted"), 30, 0, 0, 4)));
        }
        if (mode == "play")
        {
            form.AddChild(L("Your name", "H4"));
            form.AddChild(founder);
            form.AddChild(L("Company name", "H4"));
            form.AddChild(company);
        }

        form.AddChild(L("AI labs", "H4"));
        int minBots = mode == "watch" ? 2 : 1;
        for (int i = 0; i < bots.Count; i++)
        {
            int k = i;
            var lab = C.Map("RIVAL_BY_ID")[Arena.ARENA_LABS[i]];
            var dot = new ColorRect { Color = new Color(lab.S("color")), CustomMinimumSize = new Vector2(14, 14), SizeFlagsVertical = SizeFlags.ShrinkCenter };
            var pick = new OptionButton { Name = $"arena-bot-{i}" };
            foreach (var l in Levels) pick.AddItem(Fmt.Cap(l));
            pick.Selected = Array.IndexOf(Levels, bots[i]);
            pick.ItemSelected += idx => { bots[k] = Levels[idx]; CallDeferred(MethodName.Render); };
            var row = H(10, dot, Width(L(lab.S("name"), "H3"), 160), pick, Grow(P(LevelText[bots[i]], "Muted")));
            if (bots.Count > minBots) row.AddChild(B("Remove", () => { bots.RemoveAt(k); Render(); }, kind: "Link"));
            form.AddChild(row);
        }
        if (bots.Count < Arena.ARENA_LABS.Length) form.AddChild(H(0, B("+ Add an AI lab", () => { bots.Add("medium"); Render(); }, kind: "Link")));
        form.AddChild(P($"Every lab starts on {Fmt.LongDate(start.S("startDate"))} with {Fmt.Money(start.D("cash"))}, {start.D("gpus")} GPUs, no model and only its founder. Envy's chips come out on their real schedule; nothing else from history happens. The first lab whose AI ascends wins.", "Muted"));
        if (saved is not null) form.AddChild(P("Starting a new game here replaces your saved one.", "Why"));
        form.AddChild(error);
        form.AddChild(H(0, B(mode == "play" ? "Start game" : "Start watching", Go, kind: "Primary")));
    }

    void Go()
    {
        if (mode == "play" && (founder.Text.Trim().Length == 0 || company.Text.Trim().Length == 0)) { error.Text = "Enter a name for your founder and your company."; return; }
        if (bots.Count < (mode == "watch" ? 2 : 1)) return;
        Store.ClearArena();
        var setup = new ArenaSetup(mode == "play" ? (founder.Text.Trim(), company.Text.Trim()) : null, [.. bots]);
        Main.App.PlayWorld(Arena.CreateWorld(setup), false);
    }
}
