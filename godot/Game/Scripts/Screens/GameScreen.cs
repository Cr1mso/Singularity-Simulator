using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Ui;
using Singularity.Game.Views;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Screens;

/// <summary>
/// A game in progress (GameScreen.tsx): the tabs, the bottom bar with the clock, letters and news, the briefing,
/// the game menu and game over. Holds the game (or, in Vanilla, the world of labs) and runs the clock.
/// Everything on screen is redrawn from the state after it changes, a few times a second at most.
/// </summary>
public partial class GameScreen : Control
{
    static readonly int[] SPEED_MS = [1000, 500, 250, 100, 33];

    GameState solo;
    World? world;
    string viewLab;
    bool keepWatching, paused = true, briefingOpen, overShown;
    int speed = 1;
    double clock;

    // redrawing
    bool dirty = true, dirtyNow, wasBlocked;
    double sinceDraw, deferred;

    // saving
    object? savedWhat;
    bool actionPending;
    string lastDate;

    // the news toast
    NewsItem? lastNews;
    PanelContainer? toast;
    double toastLeft;

    string tab = "campus";
    LiveView? view;
    readonly VBoxContainer root = V(0);
    readonly HBoxContainer tabs = H(4);
    readonly HBoxContainer strip = H(6);
    readonly Control viewHost = new() { SizeFlagsVertical = SizeFlags.ExpandFill, SizeFlagsHorizontal = SizeFlags.ExpandFill };
    readonly HBoxContainer bar = H(18);
    PopupWindow? popupOpen;

    public GameScreen(GameState game, World? world, bool resumed)
    {
        solo = game;
        this.world = world;
        viewLab = world?.Labs.FirstOrDefault(l => l.Seat == "human")?.Id ?? world?.Labs[0].Id ?? Arena.YOU;
        briefingOpen = !resumed && (world is null || Human is not null);
        lastDate = Game.Date;
        lastNews = Game.News.FirstOrDefault();
        if (resumed) savedWhat = (object?)world ?? game;

        AddChild(new ColorRect { Color = Th.Ink, AnchorRight = 1, AnchorBottom = 1 });
        root.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(root);
        var tabBar = new PanelContainer { ThemeTypeVariation = "Bar" };
        tabBar.AddChild(tabs);
        root.AddChild(tabBar);
        if (world is not null)
        {
            var sp = new PanelContainer { ThemeTypeVariation = "Bar" };
            var sc = new ScrollContainer { VerticalScrollMode = ScrollContainer.ScrollMode.Disabled, CustomMinimumSize = new Vector2(0, 64) };
            sc.AddChild(strip);
            sp.AddChild(sc);
            root.AddChild(sp);
        }
        root.AddChild(viewHost);
        var bottom = new PanelContainer { ThemeTypeVariation = "Bar" };
        bottom.AddChild(bar);
        root.AddChild(bottom);
        ShowTab("campus");
    }

    public override void _Ready()
    {
        if (Store.Settings.Autosave != "off") Save();
        if (briefingOpen) AddChild(new Briefing(this));
        Paint();
    }

    // ---------------------------------------------------------------- the game and the labs

    ArenaLab? Human => world?.Labs.FirstOrDefault(l => l.Seat == "human");
    ArenaLab? Viewed => world?.Labs.FirstOrDefault(l => l.Id == viewLab);

    /// <summary>Looking at an AI lab in Vanilla: look, don't touch.</summary>
    public bool Watching => world is not null && Viewed?.Seat != "human";

    /// <summary>The lab on screen.</summary>
    public GameState Game => Viewed?.State ?? solo;

    /// <summary>Your own lab: the one letters, game over and the briefing are about.</summary>
    GameState Me => world is not null ? Human?.State ?? Game : solo;

    public World? World => world;

    void SetGame(Func<GameState, GameState> fn)
    {
        if (world is not null) { if (!Watching) world = Arena.UpdateLab(world, viewLab, fn); }
        else solo = fn(solo);
    }

    void SetMe(Func<GameState, GameState> fn)
    {
        if (world is not null) { if (Human is { } h) world = Arena.UpdateLab(world, h.Id, fn); }
        else solo = fn(solo);
        Changed(true);
    }

    /// <summary>A player action: logged in the move history, saved, and shown at once.</summary>
    public void Act(Func<GameState, GameState> fn)
    {
        if (Watching) return;
        actionPending = true;
        SetGame(g => G.LogMoves(g, fn(g)));
        Changed(true);
    }

    /// <summary>Redraw soon (something only a window keeps changed).</summary>
    public void Redraw() => dirtyNow = dirty = true;

    void Changed(bool now)
    {
        dirty = true;
        if (now) dirtyNow = true;
        // autosave after an action, and at the start of each game month or year
        var g = Game;
        var mode = Store.Settings.Autosave;
        bool newPeriod = mode == "yearly" ? lastDate[..4] != g.Date[..4] : lastDate[..7] != g.Date[..7];
        lastDate = g.Date;
        if (mode != "off" && (actionPending || newPeriod))
        {
            actionPending = false;
            Save();
        }
        // a new headline shows for a few seconds
        var news = g.News.FirstOrDefault();
        if (news is not null && !ReferenceEquals(news, lastNews) && news != lastNews) ShowToast(news.Text);
        lastNews = news;
    }

    void Save()
    {
        object what = (object?)world ?? solo;
        if (ReferenceEquals(savedWhat, what)) return;
        if (world is not null) Store.SaveArena(world);
        else Store.SaveGame(solo);
        savedWhat = what;
    }

    /// <summary>Closing the window or quitting saves (unless autosave is off).</summary>
    public void SaveNow()
    {
        if (Store.Settings.Autosave != "off") Save();
    }

    // ---------------------------------------------------------------- the clock

    bool Blocked => briefingOpen || Modal.Open.Any(m => m.PausesGame) || Me.Popups.Count > 0 && !(world is not null && Human is null) || Over is not null;

    bool Running => !paused && !Blocked;

    internal string BlockedWhy => $"briefing {briefingOpen}, modals {Modal.Open.Count(m => m.PausesGame)}, popups {Me.Popups.Count}, over {Over is not null}, dirty {dirty}";

    GameOver? Over
    {
        get
        {
            if (world is not null)
            {
                if (world.Over is { } wo) return new GameOver { Date = wo.Date, Text = wo.Text, Won = Human is not null && wo.Winner == Human.Id };
                return Human?.State.GameOver is { } go && !keepWatching ? go : null;
            }
            return solo.GameOver;
        }
    }

    void Step()
    {
        double rate = Store.TWID_RATES.GetValueOrDefault(Store.Settings.TwidRate, 1);
        GameState Rate(GameState g) => g.TwidRate == rate ? g : g with { TwidRate = rate };
        if (world is not null) world = Arena.WorldTick(world.Labs.Any(l => l.Seat == "human") ? Arena.UpdateLab(world, Arena.YOU, Rate) : world);
        else solo = G.Tick(Rate(solo));
        Changed(false);
    }

    public override void _Process(double delta)
    {
        if (Running)
        {
            clock += delta * 1000;
            if (clock >= SPEED_MS[speed - 1])
            {
                clock = Math.Min(clock - SPEED_MS[speed - 1], SPEED_MS[speed - 1]);
                Step();
            }
        }
        else clock = 0;

        if (toast is not null && (toastLeft -= delta) <= 0) { toast.QueueFree(); toast = null; }

        // a window opening or closing can stop or start the clock: show it
        if (Blocked != wasBlocked) { wasBlocked = Blocked; Redraw(); }
        sinceDraw += delta;
        if (!dirty) return;
        // don't pull controls out from under the mouse: wait while a button is held, a list is open or a name is being typed
        if (Input.IsMouseButtonPressed(MouseButton.Left) || OpenLists > 0 || GetViewport().GuiGetFocusOwner() is LineEdit) return;
        if (!dirtyNow)
        {
            if (sinceDraw < 0.25) return;
            // let a tooltip be read: hold off for a while when the mouse rests on something that has one
            var hover = GetViewport().GuiGetHoveredControl();
            if (hover is not null && hover.TooltipText.Length > 0 && (deferred += delta) < 2.5) return;
        }
        Paint();
    }

    void Paint()
    {
        dirty = dirtyNow = false;
        sinceDraw = deferred = 0;
        DrawTabs();
        DrawStrip();
        DrawBar();
        view?.Refresh();
        foreach (var w in Modal.Open.OfType<LiveWindow>().ToList()) w.Refresh();
        CheckPopups();
    }

    void CheckPopups()
    {
        if (briefingOpen || overShown) return;
        if (Over is { } over)
        {
            overShown = true;
            popupOpen?.Close();
            AddChild(new GameOverWindow(this, over, world is not null && world.Over is null, world is not null && Human is null));
            return;
        }
        if (world is not null && Human is null) return; // only watching: nobody writes to you
        if (popupOpen is null && Me.Popups.FirstOrDefault() is { } p)
        {
            popupOpen = new PopupWindow(p, Me.Date, () => SetMe(G.DismissPopup));
            popupOpen.OnClosed = () => { popupOpen = null; Redraw(); };
            AddChild(popupOpen);
        }
    }

    // ---------------------------------------------------------------- tabs, the lab strip and the bottom bar

    public void ShowTab(string id)
    {
        tab = id;
        if (view is not null) { viewHost.RemoveChild(view); view.QueueFree(); }
        view = id switch
        {
            "skills" => new SkillsView(this),
            "ops" => new OpsView(this),
            _ => new CampusView(this),
        };
        view.SetAnchorsPreset(LayoutPreset.FullRect);
        viewHost.AddChild(view);
        viewHost.MoveChild(view, 0);
        view.Refresh();
        DrawTabs();
    }

    void DrawTabs()
    {
        var g = Game;
        Clear(tabs);
        Button Tab(string id, string text, string icon)
        {
            var b = B(text, () => ShowTab(id), kind: "Tab", icon: icon);
            b.Name = $"tab-{id}";
            b.ToggleMode = true;
            b.ButtonPressed = tab == id;
            return b;
        }
        tabs.AddChild(Tab("campus", "Campus", "campus"));
        tabs.AddChild(Tab("skills", "Skills", "brain"));
        tabs.AddChild(Tab("ops", g.Campaigns.Count > 0 || g.Training is not null ? "Operations ●" : "Operations", "ops"));
        tabs.AddChild(Spacer());
        var obj = G.CurrentObjective(g);
        var ob = B(obj is not null ? $"Objective: {obj.Text} ▾" : "Objective: All done ▾", () => AddChild(new ObjectivesWindow(this)), kind: "Ghost", icon: "flag", tip: obj?.Hint);
        ob.Name = "objectives";
        tabs.AddChild(ob);
    }

    void DrawStrip()
    {
        if (world is null) return;
        Clear(strip);
        foreach (var l in world.Labs.OrderByDescending(Arena.LabScore))
        {
            var best = G.BestModel(l.State, true);
            var meta = $"{(l.Seat == "human" ? "you" : l.Seat)} · {(best is not null ? G.IqText(best.Score) : "no model")} · {Fmt.Money(l.State.Cash)}{(l.State.GameOver is { } go ? go.Won ? " · won" : " · out" : "")}";
            var id = l.Id;
            var b = B($"{l.Name}\n{meta}", () => { viewLab = id; Redraw(); }, kind: l.Id == viewLab ? "Primary" : "Ghost",
                tip: l.Seat == "human" ? "Your lab" : $"AI lab ({l.Seat}). Click to see it from their side.");
            b.Name = $"lab-{l.Id}";
            b.AddThemeFontSizeOverride("font_size", 16);
            var dot = new ColorRect { Color = new Color(l.Color), CustomMinimumSize = new Vector2(10, 40), SizeFlagsVertical = SizeFlags.ShrinkCenter, MouseFilter = MouseFilterEnum.Ignore };
            if (l.State.GameOver is { Won: false }) b.Modulate = new Color(1, 1, 1, 0.5f);
            strip.AddChild(H(4, dot, b));
        }
        if (Watching && Viewed is { } v)
            strip.AddChild(Color(L($"Watching {v.Name} ({v.Seat} AI): look, don't touch.", "Small"), Th.Warn));
    }

    void DrawBar()
    {
        var g = Game;
        Clear(bar);
        var who = V(0, L(g.CompanyName, "H4"), L(g.FounderName, "Small"));
        if (!Watching)
        {
            var pb = B("", () => AddChild(new ProfileModal(world is null || Human is not null ? n => SetMe(x => G.RenameFounder(x, n)) : null)), kind: "Ghost", icon: "person", tip: "Profile");
            pb.Name = "tb-profile";
            bar.AddChild(pb);
        }
        bar.AddChild(who);
        var runway = G.RunwayMonths(g);
        Stat2("Cash", Fmt.Money(g.Cash), g.Cash < 0 || runway < 3 ? Th.Bad : runway < 6 ? Th.Warn : null, double.IsInfinity(runway) ? "Cash on hand. You aren't losing money." : $"Cash on hand. At this rate it lasts about {Js.ToFixed(Math.Max(0, runway), 0)} more months.", "coin");
        if (g.Cash < 0 && g.BankruptDays is { } bd)
            Stat2("Bankrupt in", Fmt.Plural(bd, "day", "days"), Th.Bad, "Get your cash above zero before the clock runs out, or the company goes bankrupt.", "skull");
        var net = G.MonthlyNet(g);
        Stat2("Net revenue", $"{(net > 0 ? "+" : "")}{Fmt.Money(net)}/mo", net < 0 ? Th.Bad : net > 0 ? Th.Good : null,
            $"Net per month at today's rate: your models earn {Fmt.Money(g.RevenueToday * 30)} after serving power, and monthly costs are {Fmt.Money(G.MonthlyCosts(g).Total)}.", "chart");
        var best = G.BestKnownModel(g);
        Stat2("Best known model", best is not null ? G.IqText(best.Score) : "None", null,
            best is not null ? $"{best.Name} ({best.Owner}{(best.Status == "yours" ? ", unreleased" : best.Status == "spied" ? ", seen by your spies" : "")}): the smartest model you know of." : "No models yet.", "chip");
        Stat2("Using AI", AiShareText(G.AiUseShare(g)), null, $"About {Js.Locale(Js.Round(g.AiUsers * 1e6))} people use AI.", "people");
        bar.AddChild(Spacer());

        if (paused && !Blocked) bar.AddChild(L("PAUSED · SPACE TO RESUME", "Eyebrow"));
        var date = L(Fmt.LongDate(g.Date), "H3");
        date.Name = "clock-date";
        if (!Running) date.Modulate = new Color(1, 1, 1, 0.6f);
        bar.AddChild(date);
        var pause = B(paused ? "▶" : "❚❚", () => { paused = !paused; Redraw(); }, Blocked ? "" : null, kind: "Step", tip: paused ? "Resume (Space)" : "Pause (Space)");
        pause.Name = "clock-pause";
        pause.TooltipText = paused ? "Resume (Space)" : "Pause (Space)";
        bar.AddChild(pause);
        bar.AddChild(B("−", () => SetSpeed(speed - 1), kind: "Step", tip: "Slower (−)"));
        var pips = H(3);
        for (int n = 1; n <= 5; n++)
        {
            int k = n;
            var pip = new Button { CustomMinimumSize = new Vector2(12, 22), ThemeTypeVariation = "Step", FocusMode = FocusModeEnum.None, TooltipText = $"Speed {n} ({n})" };
            pip.AddThemeStyleboxOverride("normal", Th.Box(n <= speed ? Th.Brass : Th.Panel2, Th.Edge, 1));
            pip.AddThemeStyleboxOverride("hover", Th.Box(n <= speed ? Th.Brass : Th.Edge, Th.Edge, 1));
            pip.Pressed += () => SetSpeed(k);
            pips.AddChild(pip);
        }
        bar.AddChild(pips);
        bar.AddChild(B("+", () => SetSpeed(speed + 1), kind: "Step", tip: "Faster (+)"));
        var menu = B("Menu", OpenMenu, briefingOpen ? "" : null, kind: "Ghost");
        menu.Name = "game-menu";
        menu.TooltipText = "";
        bar.AddChild(menu);
    }

    void Stat2(string label, string value, Color? tone, string tip, string icon)
    {
        var l = H(4, Icons.Rect(icon, 14), L(label.ToUpperInvariant(), "StatLabel"));
        var v = L(value, "StatValue");
        if (tone is { } c) v.AddThemeColorOverride("font_color", c);
        var box = V(0, l, v);
        box.TooltipText = tip;
        box.MouseFilter = MouseFilterEnum.Stop;
        foreach (var c2 in new Control[] { l, v }) c2.MouseFilter = MouseFilterEnum.Pass;
        bar.AddChild(box);
    }

    static string AiShareText(double x)
    {
        double pct = x * 100;
        return $"{(pct < 0.1 ? Js.ToFixed(pct, 3) : pct < 10 ? Js.ToFixed(pct, 1) : Js.ToFixed(pct, 0))}%";
    }

    void SetSpeed(int s)
    {
        speed = Math.Clamp(s, 1, 5);
        Redraw();
    }

    void ShowToast(string text)
    {
        toast?.QueueFree();
        toast = new PanelContainer { ThemeTypeVariation = "Toast", MouseFilter = MouseFilterEnum.Ignore };
        var l = P(text);
        l.CustomMinimumSize = new Vector2(420, 0);
        toast.AddChild(l);
        toast.SetAnchorsPreset(LayoutPreset.BottomRight);
        toast.GrowHorizontal = GrowDirection.Begin;
        toast.GrowVertical = GrowDirection.Begin;
        toast.Position = viewHost.Size - new Vector2(16, 16);
        viewHost.AddChild(toast);
        toast.OffsetRight = -16;
        toast.OffsetBottom = -16;
        toastLeft = 5;
    }

    // ---------------------------------------------------------------- keys, the menu, restart and quit

    public override void _UnhandledKeyInput(InputEvent e)
    {
        if (e is not InputEventKey { Pressed: true, Echo: false } k) return;
        if (k.Keycode == Key.Escape)
        {
            if (briefingOpen || Modal.AnyOpen) return;
            OpenMenu();
            GetViewport().SetInputAsHandled();
            return;
        }
        if (Blocked) return;
        if (k.Keycode == Key.Space) { paused = !paused; Redraw(); GetViewport().SetInputAsHandled(); }
        else if (k.Keycode is >= Key.Key1 and <= Key.Key5) SetSpeed((int)(k.Keycode - Key.Key1) + 1);
        else if (k.Keycode is Key.Equal or Key.Plus or Key.KpAdd) SetSpeed(speed + 1);
        else if (k.Keycode is Key.Minus or Key.KpSubtract) SetSpeed(speed - 1);
    }

    void OpenMenu()
    {
        if (briefingOpen || Modal.Open.OfType<GameMenu>().Any()) return;
        AddChild(new GameMenu(this));
    }

    internal void CloseBriefing()
    {
        briefingOpen = false;
        Redraw();
    }

    internal void OpenSettings() => AddChild(new SettingsModal());

    internal void OpenProfile() => AddChild(new ProfileModal(world is null || Human is not null ? n => SetMe(x => G.RenameFounder(x, n)) : null));

    internal bool OnlyWatching => world is not null && Human is null;

    internal GameState MeState => Me;

    internal void Restart()
    {
        if (world is not null) { Main.App.Show(new ArenaSetupScreen()); return; }
        var me = Me;
        var start = Main.StartOf(me);
        Main.App.ShowLoading(() => Main.App.Play(G.CreateGame(start, me.FounderName, me.CompanyName, me.Race.Difficulty), false));
    }

    internal void Quit()
    {
        SaveNow();
        Main.App.Home();
    }

    internal void KeepWatching()
    {
        keepWatching = true;
        overShown = false;
        Redraw();
    }
}
