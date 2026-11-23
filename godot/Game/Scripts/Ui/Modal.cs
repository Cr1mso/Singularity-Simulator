using Godot;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Ui;

/// <summary>
/// A window over the screen (modal-scrim + modal in the web version): a dark scrim, a framed panel in the middle,
/// closed by its Close link, Escape, or a click outside (unless it's one you must answer).
/// </summary>
public partial class Modal : Control
{
    public readonly VBoxContainer Body;
    protected readonly PanelContainer Frame;
    readonly bool mustAnswer;
    public Action? OnClosed;

    /// <summary>The game clock stops while this window is open (the menu, settings, letters and so on).</summary>
    public bool PausesGame;

    public Modal(string? eyebrow = null, string? title = null, float width = 640, bool mustAnswer = false, bool closeLink = true)
    {
        this.mustAnswer = mustAnswer;
        SetAnchorsPreset(LayoutPreset.FullRect);
        MouseFilter = MouseFilterEnum.Stop;
        var scrim = new ColorRect { Color = Th.Scrim, AnchorRight = 1, AnchorBottom = 1 };
        scrim.GuiInput += e => { if (!this.mustAnswer && e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left }) Close(); };
        AddChild(scrim);
        Frame = new PanelContainer { ThemeTypeVariation = "Modal", CustomMinimumSize = new Vector2(width, 0) };
        Body = V(10);
        if (title is not null)
        {
            var head = H(12);
            var titles = V(0);
            if (eyebrow is not null) titles.AddChild(L(eyebrow.ToUpperInvariant(), "Eyebrow"));
            titles.AddChild(L(title, "H2", wrap: true));
            head.AddChild(Grow(titles));
            if (closeLink && !mustAnswer) head.AddChild(B("Close", Close, kind: "Link"));
            Body.AddChild(head);
        }
        var scroll = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
        scroll.AddChild(Grow(Body));
        Frame.AddChild(scroll);
        var center = new CenterContainer { AnchorRight = 1, AnchorBottom = 1, MouseFilter = MouseFilterEnum.Ignore };
        center.AddChild(Frame);
        AddChild(center);
        Resized += Fit;
        Body.Resized += Fit;
    }

    /// <summary>As tall as its content, up to most of the window; past that it scrolls.</summary>
    void Fit()
    {
        var scroll = (ScrollContainer)Frame.GetChild(0);
        float max = Size.Y * 0.88f - 52;
        scroll.CustomMinimumSize = new Vector2(0, Math.Min(Body.GetCombinedMinimumSize().Y, Math.Max(120, max)));
    }

    public void Close()
    {
        if (!IsInsideTree() || IsQueuedForDeletion()) return;
        Open.Remove(this); // gone from the list at once, though it's freed at the end of the frame
        OnClosed?.Invoke();
        QueueFree();
    }

    public override void _UnhandledKeyInput(InputEvent e)
    {
        if (e is InputEventKey { Pressed: true, Keycode: Key.Escape } && !mustAnswer && IsTopModal())
        {
            GetViewport().SetInputAsHandled();
            Close();
        }
    }

    /// <summary>Open windows, front last: only the window in front answers Escape.</summary>
    public static readonly List<Modal> Open = [];

    public static bool AnyOpen => Open.Count > 0;

    public override void _EnterTree() => Open.Add(this);

    public override void _ExitTree() => Open.Remove(this);

    bool IsTopModal() => Open.Count > 0 && Open[^1] == this;
}
