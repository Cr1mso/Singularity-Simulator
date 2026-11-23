using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Screens;

/// <summary>A quote while the game gets ready (LoadingScreen.tsx).</summary>
public partial class LoadingScreen : Control
{
    const double MIN_SECONDS = 1.4;
    readonly Action then;
    readonly ProgressBar bar;
    double t;
    bool done;

    public LoadingScreen(Action then, int? quoteIndex = null)
    {
        this.then = then;
        var quotes = C.List("QUOTES");
        var q = quotes[quoteIndex ?? Random.Shared.Next(quotes.Count)];
        AddChild(new ColorRect { Color = Th.Ink, AnchorRight = 1, AnchorBottom = 1 });
        var text = L($"“{q.S("text")}”", wrap: true, align: HorizontalAlignment.Center);
        text.AddThemeFontOverride("font", Th.Body);
        text.AddThemeFontSizeOverride("font_size", 30);
        text.AddThemeColorOverride("font_color", Th.Text);
        var author = L(q.S("author").ToUpperInvariant(), "Eyebrow", align: HorizontalAlignment.Center);
        author.AddThemeFontSizeOverride("font_size", 22);
        var source = L(q.Sn("source") ?? "", "Muted", align: HorizontalAlignment.Center);
        bar = new ProgressBar { MinValue = 0, MaxValue = 1, Step = 0.001, ShowPercentage = false, CustomMinimumSize = new Vector2(560, 4) };
        bar.AddThemeStyleboxOverride("fill", Th.Box(Th.Brass, Th.Brass, 0));
        bar.AddThemeStyleboxOverride("background", Th.Box(Th.Edge, Th.Edge, 0));
        var col = V(18, Width(text, 900), author, source, Gap(30), bar);
        col.Alignment = BoxContainer.AlignmentMode.Center;
        var center = new CenterContainer { AnchorRight = 1, AnchorBottom = 1 };
        center.AddChild(col);
        AddChild(center);
    }

    public override void _Process(double delta)
    {
        t += delta;
        bar.Value = Math.Min(1, t / MIN_SECONDS);
        if (!done && t >= MIN_SECONDS + 0.3)
        {
            done = true;
            then();
        }
    }

    public override void _GuiInput(InputEvent e)
    {
        if (!done && e is InputEventMouseButton { Pressed: true }) { done = true; then(); }
    }
}

/// <summary>The main menu (HomeScreen.tsx): the light home screen with the brass plaque.</summary>
public partial class HomeScreen : Control
{
    static readonly Color Sky = new("#eef3f6"), Navy = new("#1f3a4d"), NavyHi = new("#28506a"), NavyDeep = new("#12242f");

    public HomeScreen()
    {
        MouseFilter = MouseFilterEnum.Stop;
        AddChild(new ColorRect { Color = Sky, AnchorRight = 1, AnchorBottom = 1 });
        var last = Store.LoadLast();

        var plaque = new PanelContainer();
        var ps = Th.Box(new Color("#d9b45e"), new Color("#8f6a28"), 2, pad: 22);
        ps.ShadowColor = new Color(0.24f, 0.27f, 0.31f, 0.25f);
        ps.ShadowSize = 18;
        ps.ShadowOffset = new Vector2(0, 10);
        ps.ContentMarginLeft = ps.ContentMarginRight = 56;
        plaque.AddThemeStyleboxOverride("panel", ps);
        var l1 = L("SINGULARITY", "H1", align: HorizontalAlignment.Center);
        l1.AddThemeFontSizeOverride("font_size", 84);
        l1.AddThemeColorOverride("font_color", new Color("#4a3410"));
        var l2 = L("S I M U L A T O R", "H1", align: HorizontalAlignment.Center);
        l2.AddThemeFontSizeOverride("font_size", 52);
        l2.AddThemeColorOverride("font_color", new Color("#4a3410"));
        var pv = V(0, l1, l2);
        plaque.AddChild(pv);

        var menu = H(14);
        menu.Alignment = BoxContainer.AlignmentMode.Center;
        if (last is not null)
        {
            var g = last.World is not null ? (last.World.Labs.FirstOrDefault(l => l.Brain is null) ?? last.World.Labs[0]).State : last.Game!;
            bool watching = last.World is not null && last.World.Labs.All(l => l.Brain is not null);
            string tag = g.Arena is not null ? (watching ? "Vanilla · watching" : $"Vanilla · {g.CompanyName}") : $"{g.CompanyName} · {g.FounderName}";
            menu.AddChild(MenuItem("Continue", $"{tag} · {Fmt.LongDate(g.Date)}", () => Main.App.Continue(), "menu-continue"));
        }
        menu.AddChild(MenuItem(last is not null ? "New game" : "Singleplayer", null, () => Main.App.Starts(), "menu-singleplayer"));
        menu.AddChild(MenuItem("Multiplayer", "Coming soon", null, "menu-multiplayer"));

        var icons = H(14);
        icons.Alignment = BoxContainer.AlignmentMode.Center;
        icons.AddChild(Round("gear", "Settings", () => AddChild(new SettingsModal())));
        icons.AddChild(Round("person", "Profile", () => AddChild(new ProfileModal())));

        var col = V(36, plaque, menu, icons);
        col.Alignment = BoxContainer.AlignmentMode.Begin;
        var top = new CenterContainer { AnchorRight = 1, AnchorBottom = 1, OffsetTop = 0 };
        var holder = V(0, Gap(110), col);
        top.AddChild(holder);
        top.SizeFlagsVertical = SizeFlags.ShrinkBegin;
        AddChild(top);
        holder.SizeFlagsVertical = SizeFlags.ShrinkBegin;

        var foot = L("Version 0.1 · desktop prototype", "Mono");
        foot.AddThemeColorOverride("font_color", new Color("#6d7d88"));
        foot.AddThemeFontSizeOverride("font_size", 12);
        foot.SetAnchorsPreset(LayoutPreset.BottomRight);
        foot.GrowHorizontal = GrowDirection.Begin;
        foot.GrowVertical = GrowDirection.Begin;
        foot.OffsetRight = -16;
        foot.OffsetBottom = -10;
        AddChild(foot);
    }

    static Button MenuItem(string title, string? tag, Action? onClick, string name)
    {
        var b = new Button { Name = name, CustomMinimumSize = new Vector2(240, 76), Disabled = onClick is null, MouseDefaultCursorShape = CursorShape.PointingHand };
        StyleBoxFlat sb(Color bg, Color border, int drop)
        {
            var s = Th.Box(bg, border, 2, pad: 12);
            s.SetCornerRadiusAll(6);
            s.ShadowColor = NavyDeep;
            s.ShadowOffset = new Vector2(0, drop);
            return s;
        }
        b.AddThemeStyleboxOverride("normal", sb(Navy, Navy, 4));
        b.AddThemeStyleboxOverride("hover", sb(NavyHi, NavyHi, 6));
        b.AddThemeStyleboxOverride("pressed", sb(Navy, Navy, 2));
        b.AddThemeStyleboxOverride("disabled", sb(new Color(1, 1, 1, 0.75f), new Color("#c6d1d8"), 0));
        b.AddThemeStyleboxOverride("focus", new StyleBoxEmpty());
        var title1 = L(title.ToUpperInvariant(), align: HorizontalAlignment.Center);
        title1.AddThemeFontOverride("font", Th.Display);
        title1.AddThemeFontSizeOverride("font_size", 30);
        title1.AddThemeColorOverride("font_color", onClick is null ? new Color("#7b8993") : Colors.White);
        var col = V(0, title1);
        if (tag is not null)
        {
            var t = L(tag, align: HorizontalAlignment.Center);
            t.AddThemeFontSizeOverride("font_size", 12);
            t.AddThemeColorOverride("font_color", onClick is null ? new Color("#8a6d2e") : new Color("#cfe0ea"));
            col.AddChild(t);
        }
        col.Alignment = BoxContainer.AlignmentMode.Center;
        col.MouseFilter = MouseFilterEnum.Ignore;
        foreach (var c in col.GetChildren().OfType<Control>()) c.MouseFilter = MouseFilterEnum.Ignore;
        col.SetAnchorsPreset(LayoutPreset.FullRect);
        b.AddChild(col);
        if (onClick is not null) b.Pressed += onClick;
        return b;
    }

    static Button Round(string icon, string tip, Action onClick)
    {
        var b = new Button { TooltipText = tip, CustomMinimumSize = new Vector2(56, 56), Icon = Icons.Get(icon), ExpandIcon = true, IconAlignment = HorizontalAlignment.Center, MouseDefaultCursorShape = CursorShape.PointingHand };
        StyleBoxFlat sb(Color bg)
        {
            var s = Th.Box(bg, Navy, 2, pad: 12);
            s.SetCornerRadiusAll(28);
            return s;
        }
        b.AddThemeStyleboxOverride("normal", sb(Navy));
        b.AddThemeStyleboxOverride("hover", sb(NavyHi));
        b.AddThemeStyleboxOverride("pressed", sb(NavyDeep));
        b.AddThemeStyleboxOverride("focus", new StyleBoxEmpty());
        b.Pressed += onClick;
        return b;
    }
}

/// <summary>Pick a start (StartSelectScreen.tsx): Vanilla first, then the history starts.</summary>
public partial class StartSelectScreen : Control
{
    readonly List<Obj> choices = [C.One("ARENA_START"), .. C.List("STARTS")];
    Obj selected;
    readonly HBoxContainer row = H(12);
    readonly VBoxContainer detail = V(10);

    public StartSelectScreen(string initialId)
    {
        selected = choices.FirstOrDefault(s => s.Id == initialId) ?? choices[0];
        AddChild(new ColorRect { Color = Th.Ink, AnchorRight = 1, AnchorBottom = 1 });
        var head = H(24, B("← Main menu", () => Main.App.Home(), kind: "Link"), L("Choose your start", "H2"));
        var rowScroll = new ScrollContainer { VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(0, 230) };
        rowScroll.AddChild(row);
        var body = V(20, head, rowScroll, Tall(Scroll(detail)));
        AddChild(Full(Pad(body, 32)));
        Render();
    }

    internal static Control Full(Control c)
    {
        c.SetAnchorsPreset(LayoutPreset.FullRect);
        return c;
    }

    void Render()
    {
        Clear(row);
        foreach (var s in choices)
        {
            bool on = s.Id == selected.Id;
            var card = new Button { Name = $"start-{s.Id}", CustomMinimumSize = new Vector2(220, 210), ToggleMode = true, ButtonPressed = on, MouseDefaultCursorShape = CursorShape.PointingHand };
            var sb = Th.Box(on ? Th.Panel2 : Th.Panel, on ? Th.Brass : Th.Edge, on ? 3 : 2, shadow: 4, pad: 12);
            card.AddThemeStyleboxOverride("normal", sb);
            card.AddThemeStyleboxOverride("hover", Th.Box(Th.Panel2, on ? Th.Brass : Th.Muted, on ? 3 : 2, shadow: 4, pad: 12));
            card.AddThemeStyleboxOverride("pressed", sb);
            card.AddThemeStyleboxOverride("hover_pressed", sb);
            card.AddThemeStyleboxOverride("focus", new StyleBoxEmpty());
            var diff = L(s.S("difficulty").ToUpperInvariant(), "Eyebrow");
            var name = L(s.S("name"), "H3", wrap: true);
            var tag = P(s.S("tagline"), "Muted");
            var meta = L($"{Fmt.LongDate(s.S("startDate"))} · {s.O("hq")!.S("city")}", "Mono");
            meta.AddThemeFontSizeOverride("font_size", 12);
            meta.AddThemeColorOverride("font_color", Th.Muted);
            var col = V(4, H(6, diff, Spacer(), s.B("unlocked") ? new Control() : Icons.Rect("lock", 18)), name, tag, Tall(new Control()), meta);
            col.SetAnchorsPreset(LayoutPreset.FullRect);
            col.OffsetLeft = col.OffsetTop = 12;
            col.OffsetRight = col.OffsetBottom = -12;
            col.MouseFilter = MouseFilterEnum.Ignore;
            foreach (var c in col.FindChildren("*", owned: false).OfType<Control>()) c.MouseFilter = MouseFilterEnum.Ignore;
            card.AddChild(col);
            var pick = s;
            card.Pressed += () => { selected = pick; Render(); };
            card.GuiInput += e => { if (e is InputEventMouseButton { DoubleClick: true } && pick.B("unlocked")) Main.App.Setup(pick); };
            row.AddChild(card);
        }

        Clear(detail);
        var preview = G.CreateGame(selected, "", "", "easy", 1);
        var (main, mb) = Card();
        mb.AddChild(L($"{Fmt.LongDate(selected.S("startDate"))} · {selected.O("hq")!.S("city")}".ToUpperInvariant(), "Eyebrow"));
        mb.AddChild(L(selected.S("name"), "H2"));
        mb.AddChild(P(selected.S("tagline"), "Muted"));
        var stats = Grid(6, 28, 4);
        void stat(string l, string v) => stats.AddChild(V(2, L(l.ToUpperInvariant(), "StatLabel"), L(v, "StatValue")));
        stat("Cash", Fmt.Money(selected.D("cash")));
        stat("Monthly costs", Fmt.Money(G.MonthlyCosts(preview).Total));
        stat("Staff", Js.Locale(G.TotalStaff(preview)));
        stat("Buildings", $"{selected.Strs("buildings").Count} of {Js.Str(selected.D("land"))} plots");
        stat("Approval", $"{Js.Str(selected.N("approval") ?? 50)}%");
        stat("Gov. scrutiny", Js.Str(selected.D("scrutiny")));
        mb.AddChild(stats);

        var (side, sbody) = Card();
        var pros = V(4, L("STRENGTHS", "StatLabel"));
        foreach (var t in selected.Strs("strengths")) pros.AddChild(Color(P("+ " + t, "Small"), Th.Good));
        var cons = V(4, L("WEAKNESSES", "StatLabel"));
        foreach (var t in selected.Strs("weaknesses")) cons.AddChild(Color(P("− " + t, "Small"), Th.Bad));
        sbody.AddChild(H(24, Grow(pros), Grow(cons)));
        var hq = string.Join(", ", selected.Strs("buildings").Select(t => C.Map("BUILDINGS")[t].S("name")));
        sbody.AddChild(P($"Headquarters: {hq}", "Muted"));
        if (selected.B("unlocked")) sbody.AddChild(H(0, B("Next", () => Main.App.Setup(selected), kind: "Primary")));
        else sbody.AddChild(H(8, Icons.Rect("lock", 18), L("This start is locked for now.", "H4")));
        detail.AddChild(H(20, Grow(main), Grow(side)));
    }
}

/// <summary>Name your founder and company and pick a difficulty (SetupScreen.tsx).</summary>
public partial class SetupScreen : Control
{
    public SetupScreen(Obj start)
    {
        bool noCompany = start.B("placeholderCompany");
        AddChild(new ColorRect { Color = Th.Ink, AnchorRight = 1, AnchorBottom = 1 });
        var founder = new LineEdit { Name = "founder-name", Text = Store.Profile.Name, MaxLength = 40, PlaceholderText = "e.g. Ada Okafor", CustomMinimumSize = new Vector2(420, 0) };
        var company = new LineEdit { Name = "company-name", Text = Store.Profile.Company is { Length: > 0 } c ? c : start.S("companyNameSuggestion"), MaxLength = 40, CustomMinimumSize = new Vector2(420, 0) };
        var error = L("", "Why");
        string difficulty = "easy";
        var diffs = V(6);
        var group = new ButtonGroup();
        foreach (var d in C.List("DIFFICULTIES"))
        {
            var opt = new CheckBox { Name = $"diff-{d.Id}", Text = $"{d.S("name")}{(d.B("locked") ? " (locked)" : "")}", ButtonGroup = group, ButtonPressed = d.Id == difficulty, Disabled = d.B("locked") };
            opt.AddThemeFontOverride("font", Th.Display);
            opt.AddThemeFontSizeOverride("font_size", 22);
            var id = d.Id;
            opt.Toggled += on => { if (on) difficulty = id; };
            diffs.AddChild(V(0, opt, Pad(P(d.S("description"), "Muted"), 30, 0, 0, 4)));
        }

        var replacing = Store.LoadGame();
        var form = V(10,
            B("← Choose a different start", () => Main.App.Starts(), kind: "Link"),
            L(noCompany ? "Who are you?" : "Found your company", "H2"),
            L(start.S("name").ToUpperInvariant(), "Eyebrow"),
            L("Your name", "H4"), founder);
        if (noCompany) form.AddChild(P("You don't have a company yet. You'll name one when investors want to put money in.", "Muted"));
        else { form.AddChild(L("Company name", "H4")); form.AddChild(company); }
        form.AddChild(error);
        form.AddChild(L("Difficulty", "H4"));
        form.AddChild(diffs);
        if (replacing is not null) form.AddChild(P($"Starting a new game replaces your saved game ({replacing.CompanyName}, {replacing.FounderName}).", "Warn"));
        void go()
        {
            string f = founder.Text.Trim(), co = company.Text.Trim();
            if (f.Length == 0) { error.Text = "Enter a name for your founder."; return; }
            if (!noCompany && co.Length == 0) { error.Text = "Enter a name for your company."; return; }
            Main.App.Play(G.CreateGame(start, f, co, difficulty), false);
        }
        founder.TextSubmitted += _ => go();
        company.TextSubmitted += _ => go();
        form.AddChild(H(0, B("Start game", go, kind: "Primary")));
        form.CustomMinimumSize = new Vector2(560, 0);
        var center = new CenterContainer();
        center.AddChild(form);
        AddChild(StartSelectScreen.Full(Scroll(center)));
        founder.CallDeferred(Control.MethodName.GrabFocus);
    }
}
