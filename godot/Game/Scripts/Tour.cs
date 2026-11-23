using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Game.Screens;
using Singularity.Game.Ui;

namespace Singularity.Game;

/// <summary>
/// A screenshot tour (run with <c>-- --shots=&lt;dir&gt;</c>): walks through the menus and a game, pressing the
/// same buttons a player would, saves a PNG of each screen, then quits. Used to check the screens look right.
/// </summary>
public partial class Tour(string dir) : Node
{
    int n;

    public override async void _Ready()
    {
        DirAccess.MakeDirRecursiveAbsolute(dir);
        await Frames(140); // the loading quote, then home
        await Shot("home");
        Main.App.Starts();
        await Shot("starts");
        Main.App.Setup(C.List("STARTS").First(s => s.Id == "garage"));
        await Shot("setup");
        Main.App.Setup(C.One("ARENA_START"));
        await Shot("arena-setup");

        // a story game: the briefing, then each tab and window
        var game = G.CreateGame(C.List("STARTS").First(s => s.Id == "garage"), "Ada Okafor", "Okafor Labs", "easy");
        Main.App.Play(game, false);
        await Shot("briefing");
        Press("briefing-begin");
        await Shot("campus");
        Press("plot-0-0");
        await Shot("hq");
        Press("hirefire-researcher");
        await Shot("hire");
        Press("hf-more");
        Press("hf-more");
        Press("hf-hire");
        Press("hq-open-train");
        await Shot("train");
        Press("start-training");
        await Frames(4);
        CloseAll();
        Press("hq-open-research");
        await Shot("research");
        CloseAll();
        Press("tab-skills");
        await Shot("skills");
        Press("node-pretraining");
        await Shot("skill-picked");
        Press("tab-ops");
        await Shot("ops");
        Press("jump-ai-models");
        await Shot("ai-models");
        CloseAll();
        Press("jump-investors");
        await Shot("investors");
        CloseAll();
        // run the clock until the model is done, then deploy it
        var screen = (GameScreen)Main.App.Current!;
        for (int i = 0; i < 200 && screen.Game.Models.Count == 0; i++) screen.Act(G.Tick);
        while (Modal.Open.Count > 0) { CloseAll(); await Frames(2); }
        Press("tab-ops");
        Press("jump-ai-models");
        Press("open-deploy");
        await Shot("deploy");
        CloseAll();
        Press("game-menu");
        await Shot("menu");
        CloseAll();

        // a letter
        screen.Act(g => g with { Popups = [new Engine.State.Popup { Kind = "letter", Style = "printed", Title = "Welcome aboard", From = "Sand Hill Partners, Menlo Park", Text = "We're delighted to be part of your journey.", Signoff = "Rhea Lindqvist, Partner" }] });
        await Shot("letter");
        Press("popup-ok");

        // Vanilla: you against three AI labs
        var world = Arena.CreateWorld(new ArenaSetup(("Ada Okafor", "Okafor Labs"), ["easy", "medium", "hard"]));
        Main.App.PlayWorld(world, false);
        await Frames(4);
        Press("briefing-begin");
        await Frames(2);
        CloseAll();
        await Frames(2);
        Press("clock-pause");
        Key(Godot.Key.Key5);
        await Frames(240);
        await Shot("arena");
        Press($"lab-{world.Labs[1].Id}");
        await Frames(60);
        await Shot("arena-watching");

        // a start from nothing: the campus card
        var dream = G.CreateGame(C.List("STARTS").First(s => s.Id == "dream"), "Ada Okafor", "Okafor Labs", "easy");
        Main.App.Play(dream, false);
        await Frames(4);
        Press("briefing-begin");
        Press("tab-ops");
        Press("jump-campus-card");
        await Shot("campus-card");
        Press("steal-gpus");
        CloseAll();
        // let it run at full speed for a while with a window open, to catch anything that breaks as days pass
        Press("tab-campus");
        Press("plot-0-0");
        await Frames(2);
        CloseAll();
        await Frames(2);
        Press("clock-pause");
        Key(Godot.Key.Key5);
        Press("hq-open-research");
        await Frames(600);
        await Shot("dream-running");

        GD.Print($"Tour: {n} screenshots in {dir}");
        GetTree().Quit();
    }

    async Task Frames(int count)
    {
        for (int i = 0; i < count; i++) await ToSignal(GetTree(), SceneTree.SignalName.ProcessFrame);
    }

    async Task Shot(string name)
    {
        await Frames(8);
        await ToSignal(RenderingServer.Singleton, RenderingServer.SignalName.FramePostDraw);
        var img = GetViewport().GetTexture().GetImage();
        img.SavePng($"{dir}/{++n:00}-{name}.png");
    }

    static void Press(string name)
    {
        if (Main.App.FindChild(name, true, false) is BaseButton b && !b.Disabled) b.EmitSignal(BaseButton.SignalName.Pressed);
        else GD.Print($"Tour: no button {name} ({(Main.App.FindChild(name, true, false) is BaseButton x ? "disabled" : "missing")}; open: {string.Join(", ", Modal.Open.Select(m => m.GetType().Name))}; {(Main.App.Current as GameScreen)?.BlockedWhy})");
    }

    static void Key(Godot.Key key)
    {
        Input.ParseInputEvent(new InputEventKey { Keycode = key, Pressed = true });
        Input.ParseInputEvent(new InputEventKey { Keycode = key, Pressed = false });
    }

    /// <summary>Close every window; letters are read and put down, as a player would.</summary>
    static void CloseAll()
    {
        foreach (var m in Modal.Open.ToList())
            if (m is PopupWindow && m.FindChild("popup-ok", true, false) is BaseButton ok) ok.EmitSignal(BaseButton.SignalName.Pressed);
            else m.Close();
    }
}
