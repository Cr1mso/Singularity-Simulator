using Godot;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Ui;

/// <summary>
/// A window that shows the game and redraws itself whenever it changes (the web version's windows re-render with
/// the game state). Draw builds its content from scratch; anything it should remember between draws (a slider's
/// pick, a tab) lives in fields.
/// </summary>
public abstract partial class LiveWindow : Modal
{
    protected readonly GameScreen S;
    protected readonly VBoxContainer Content = V(10);

    protected LiveWindow(GameScreen s, string? eyebrow, string title, float width = 640) : base(eyebrow, title, width)
    {
        S = s;
        Body.AddChild(Content);
    }

    public override void _Ready() => Refresh();

    public void Refresh()
    {
        Clear(Content);
        Render(S.Game);
    }

    protected abstract void Render(GameState g);

    protected void Act(Func<GameState, GameState> fn) => S.Act(fn);

    /// <summary>Redraw soon, after something only this window keeps (a slider, a tab) changed.</summary>
    protected void Again() => S.Redraw();
}

/// <summary>A tab of the game screen (Campus, Skills, Operations), redrawn the same way.</summary>
public abstract partial class LiveView : VBoxContainer
{
    protected readonly GameScreen S;

    protected LiveView(GameScreen s)
    {
        S = s;
        SizeFlagsHorizontal = SizeFlags.ExpandFill;
        SizeFlagsVertical = SizeFlags.ExpandFill;
    }

    public abstract void Refresh();

    protected void Act(Func<GameState, GameState> fn) => S.Act(fn);
}
