using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;

namespace Singularity.Game;

/// <summary>
/// The app: which screen is showing (the web version's App.tsx). Each screen is a Control that fills the window;
/// switching screens frees the old one.
/// </summary>
public partial class Main : Control
{
    public static Main App { get; private set; } = null!;

    Control? screen;
    string lastStartId = "";

    public override void _Ready()
    {
        App = this;
        SetAnchorsPreset(LayoutPreset.FullRect);
        Theme = Th.Build();
        RenderingServer.SetDefaultClearColor(Th.Ink);
        if (Store.Settings.Fullscreen) DisplayServer.WindowSetMode(DisplayServer.WindowMode.Fullscreen);
        lastStartId = C.One("ARENA_START").Id;
        GD.Print($"Singularity Simulator: {ContentDb.Names.Count()} content tables, {C.List("STARTS").Count} starts.");
        ShowLoading(Home);
        var tour = OS.GetCmdlineUserArgs().FirstOrDefault(a => a.StartsWith("--shots="));
        if (tour is not null) AddChild(new Tour(tour["--shots=".Length..]));
    }

    public void Show(Control next)
    {
        if (screen is not null)
        {
            RemoveChild(screen);
            screen.QueueFree();
        }
        screen = next;
        next.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(next);
        MoveChild(next, 0);
    }

    public Control? Current => screen;

    public void ShowLoading(Action then, int? quote = null) => Show(new LoadingScreen(then, quote));

    public void Home() => Show(new HomeScreen());

    public void Starts() => Show(new StartSelectScreen(lastStartId));

    public void Setup(Obj start)
    {
        lastStartId = start.Id;
        if (start.Id == C.One("ARENA_START").Id) Show(new ArenaSetupScreen());
        else Show(new SetupScreen(start));
    }

    public void Play(GameState game, bool resumed) => Show(new GameScreen(game, null, resumed));

    public void PlayWorld(World world, bool resumed) => Show(new GameScreen(world.Labs[0].State, world, resumed));

    public void Continue()
    {
        var last = Store.LoadLast();
        if (last?.World is not null) PlayWorld(last.World, true);
        else if (last?.Game is not null) Play(last.Game, true);
    }

    public static Obj StartOf(GameState g) => C.List("STARTS").FirstOrDefault(s => s.Id == g.StartId) ?? C.One("ARENA_START");

    public override void _UnhandledInput(InputEvent e)
    {
        if (e is InputEventKey { Pressed: true, Keycode: Key.F11 })
        {
            Store.Settings.Fullscreen = !Store.Settings.Fullscreen;
            Store.SaveSettings();
            DisplayServer.WindowSetMode(Store.Settings.Fullscreen ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed);
        }
    }

    public override void _Notification(int what)
    {
        // closing the window saves the game, like closing the web version's tab
        if (what == NotificationWMCloseRequest && screen is GameScreen gs) gs.SaveNow();
    }
}
