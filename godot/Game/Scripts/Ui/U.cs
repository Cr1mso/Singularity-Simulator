using Godot;

namespace Singularity.Game.Ui;

/// <summary>Small builders for the controls every screen uses, so screens read like the web version's JSX.</summary>
public static class U
{
    public static Label L(string text, string? kind = null, bool wrap = false, HorizontalAlignment align = HorizontalAlignment.Left)
    {
        var l = new Label { Text = text, HorizontalAlignment = align, MouseFilter = Control.MouseFilterEnum.Pass };
        if (kind is not null) l.ThemeTypeVariation = kind;
        if (wrap)
        {
            l.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            l.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
            l.CustomMinimumSize = new Vector2(60, 0);
        }
        return l;
    }

    /// <summary>Wrapped body text.</summary>
    public static Label P(string text, string? kind = null) => L(text, kind, wrap: true);

    /// <summary>
    /// A button. With <paramref name="why"/> set it is disabled and says why on hover (the web version's whyNot... pattern).
    /// </summary>
    public static Button B(string text, Action onClick, string? why = null, string? kind = null, string? icon = null, string? tip = null)
    {
        // no keyboard focus: Space is the pause key, and a focused button would take it
        var b = new Button { Text = text, Disabled = why is not null, TooltipText = why ?? tip ?? "", MouseDefaultCursorShape = Control.CursorShape.PointingHand, FocusMode = Control.FocusModeEnum.None };
        if (kind is not null) b.ThemeTypeVariation = kind;
        if (icon is not null)
        {
            b.Icon = Icons.Get(icon);
            b.ExpandIcon = false;
            b.AddThemeConstantOverride("icon_max_width", 22);
        }
        b.Pressed += onClick;
        return b;
    }

    public static VBoxContainer V(int gap = 8, params Control[] kids)
    {
        var v = new VBoxContainer();
        v.AddThemeConstantOverride("separation", gap);
        foreach (var k in kids) v.AddChild(k);
        return v;
    }

    public static HBoxContainer H(int gap = 8, params Control[] kids)
    {
        var h = new HBoxContainer();
        h.AddThemeConstantOverride("separation", gap);
        foreach (var k in kids) h.AddChild(k);
        return h;
    }

    public static GridContainer Grid(int columns, int hgap = 16, int vgap = 6)
    {
        var g = new GridContainer { Columns = columns };
        g.AddThemeConstantOverride("h_separation", hgap);
        g.AddThemeConstantOverride("v_separation", vgap);
        return g;
    }

    /// <summary>A card (side-card in the web version): a framed panel holding a column.</summary>
    public static (PanelContainer Card, VBoxContainer Body) Card(string? title = null, string kind = "Card", int gap = 8)
    {
        var p = new PanelContainer { ThemeTypeVariation = kind };
        var v = V(gap);
        p.AddChild(v);
        if (title is not null) v.AddChild(L(title, "H3"));
        return (p, v);
    }

    public static Control Gap(int h = 8) => new Control { CustomMinimumSize = new Vector2(0, h), MouseFilter = Control.MouseFilterEnum.Ignore };

    public static Control Spacer() => new Control { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore };

    public static T Grow<T>(T c) where T : Control
    {
        c.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        return c;
    }

    public static T Tall<T>(T c) where T : Control
    {
        c.SizeFlagsVertical = Control.SizeFlags.ExpandFill;
        return c;
    }

    public static T Width<T>(T c, float w) where T : Control
    {
        c.CustomMinimumSize = new Vector2(w, c.CustomMinimumSize.Y);
        return c;
    }

    /// <summary>A label and value row for a stat list (rate-list in the web version).</summary>
    public static void Stat(GridContainer g, string label, string value, string valueKind = "Mono", string? tip = null)
    {
        var l = Grow(L(label, "Small"));
        var v = L(value, valueKind, align: HorizontalAlignment.Right);
        if (tip is not null) { l.TooltipText = tip; v.TooltipText = tip; l.MouseFilter = v.MouseFilter = Control.MouseFilterEnum.Stop; }
        g.AddChild(l);
        g.AddChild(v);
    }

    public static GridContainer Stats(params (string Label, string Value)[] rows)
    {
        var g = Grid(2, 24, 4);
        foreach (var (l, v) in rows) Stat(g, l, v);
        return g;
    }

    public static ProgressBar Progress(double fraction)
    {
        var p = new ProgressBar { MinValue = 0, MaxValue = 1, Step = 0.001, Value = Math.Clamp(fraction, 0, 1), ShowPercentage = false, CustomMinimumSize = new Vector2(0, 12) };
        p.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        return p;
    }

    public static HSlider Slider(double min, double max, double value, Action<double> onChange, double step = 1)
    {
        var s = new HSlider { MinValue = min, MaxValue = Math.Max(min, max), Step = step, Value = value, CustomMinimumSize = new Vector2(200, 24), SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        s.ValueChanged += v => onChange(v);
        return s;
    }

    public static CheckBox Check(string text, bool on, Action<bool> onToggle, string? tip = null)
    {
        var c = new CheckBox { Text = text, ButtonPressed = on, TooltipText = tip ?? "" };
        c.Toggled += v => onToggle(v);
        return c;
    }

    public static HSeparator Rule() => new();

    /// <summary>Drop-down lists open right now: the screen doesn't redraw under an open list.</summary>
    public static int OpenLists;

    /// <summary>A drop-down list (a select in the web version).</summary>
    public static OptionButton Choice(IEnumerable<string> items, int selected, Action<int> onPick, string? name = null)
    {
        var o = new OptionButton { FocusMode = Control.FocusModeEnum.None };
        if (name is not null) o.Name = name;
        foreach (var i in items) o.AddItem(i);
        o.Selected = selected;
        o.ItemSelected += i => onPick((int)i);
        o.GetPopup().AboutToPopup += () => OpenLists++;
        o.GetPopup().PopupHide += () => OpenLists = Math.Max(0, OpenLists - 1);
        o.TreeExiting += () => { if (o.GetPopup().Visible) OpenLists = Math.Max(0, OpenLists - 1); };
        return o;
    }

    /// <summary>Buttons of which one is on (seg in the web version).</summary>
    public static HBoxContainer Seg<T>(IEnumerable<(T Id, string Text, string? Why)> items, T on, Action<T> pick, string? tip = null)
    {
        var h = H(4);
        foreach (var (id, text, why) in items)
        {
            var b = B(text, () => pick(id), why, kind: Equals(id, on) ? "Primary" : "Ghost", tip: tip);
            h.AddChild(b);
        }
        return h;
    }

    /// <summary>Scrolls its content vertically; the content fills the width.</summary>
    public static ScrollContainer Scroll(Control content)
    {
        var s = new ScrollContainer { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled, SizeFlagsVertical = Control.SizeFlags.ExpandFill, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        content.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        s.AddChild(content);
        return s;
    }

    /// <summary>Margins around a control.</summary>
    public static MarginContainer Pad(Control c, int all) => Pad(c, all, all, all, all);

    public static MarginContainer Pad(Control c, int left, int top, int right, int bottom)
    {
        var m = new MarginContainer();
        m.AddThemeConstantOverride("margin_left", left);
        m.AddThemeConstantOverride("margin_top", top);
        m.AddThemeConstantOverride("margin_right", right);
        m.AddThemeConstantOverride("margin_bottom", bottom);
        m.AddChild(c);
        return m;
    }

    public static void Clear(Node n)
    {
        foreach (var c in n.GetChildren())
        {
            n.RemoveChild(c);
            c.QueueFree();
        }
    }

    /// <summary>Text coloured by meaning, like the web version's good/warn/bad classes.</summary>
    public static Label Tone(string text, double value, double warnBelow = 0, double badBelow = 0, bool wrap = false)
    {
        var l = L(text, "Mono", wrap);
        if (value < badBelow) l.AddThemeColorOverride("font_color", Th.Bad);
        else if (value < warnBelow) l.AddThemeColorOverride("font_color", Th.Warn);
        return l;
    }

    public static T Color<T>(T c, Color color) where T : Control
    {
        c.AddThemeColorOverride("font_color", color);
        return c;
    }
}
