using Godot;

namespace Singularity.Game.Ui;

/// <summary>
/// The Arcade look of the web version (styles.css, html[data-skin="arcade"]): deep night blues, neon accents, Jersey 10 for
/// headings and buttons, IBM Plex for text. Built in code so every colour lives in one place.
/// </summary>
public static class Th
{
    public static readonly Color Ink = new("#0d0b1e");
    public static readonly Color Panel = new("#171433");
    public static readonly Color Panel2 = new("#221d47");
    public static readonly Color Edge = new("#3d3678");
    public static readonly Color Text = new("#ece8ff");
    public static readonly Color Muted = new("#9d96cc");
    public static readonly Color Brass = new("#ffcc4d");
    public static readonly Color BrassDim = new("#8f6f2a");
    public static readonly Color Signal = new("#45e0d0");
    public static readonly Color Good = new("#6ee36a");
    public static readonly Color Warn = new("#ffb347");
    public static readonly Color Bad = new("#ff5a6e");
    public static readonly Color OnAccent = new("#1a1404");
    public static readonly Color Scrim = new(0.02f, 0.016f, 0.05f, 0.72f);

    public static Font Display = null!; // Jersey 10
    public static Font Body = null!; // IBM Plex Sans
    public static Font BodyBold = null!;
    public static Font Mono = null!; // IBM Plex Mono

    public static Theme Build()
    {
        Display = GD.Load<FontFile>("res://Fonts/Jersey10-Regular.ttf");
        var plex = GD.Load<FontFile>("res://Fonts/IBMPlexSans-Var.ttf");
        Body = Weight(plex, 400);
        BodyBold = Weight(plex, 600);
        Mono = GD.Load<FontFile>("res://Fonts/IBMPlexMono-Medium.ttf");

        var t = new Theme { DefaultFont = Body, DefaultFontSize = 16 };

        // text
        t.SetColor("font_color", "Label", Text);
        t.SetStylebox("normal", "Label", new StyleBoxEmpty());
        Variation(t, "Muted", "Label", font: Body, size: 14, color: Muted);
        Variation(t, "Small", "Label", font: Body, size: 14, color: Text);
        Variation(t, "Strong", "Label", font: BodyBold, size: 16, color: Text);
        Variation(t, "Mono", "Label", font: Mono, size: 15, color: Text);
        Variation(t, "Eyebrow", "Label", font: Display, size: 18, color: Brass);
        Variation(t, "H1", "Label", font: Display, size: 64, color: Text);
        Variation(t, "H2", "Label", font: Display, size: 40, color: Text);
        Variation(t, "H3", "Label", font: Display, size: 26, color: Text);
        Variation(t, "H4", "Label", font: Display, size: 20, color: Muted);
        Variation(t, "Good", "Label", font: Body, size: 14, color: Good);
        Variation(t, "Warn", "Label", font: Body, size: 14, color: Warn);
        Variation(t, "Why", "Label", font: Body, size: 14, color: Bad);
        Variation(t, "StatLabel", "Label", font: Display, size: 15, color: Muted);
        Variation(t, "StatValue", "Label", font: Mono, size: 17, color: Text);
        t.SetColor("default_color", "RichTextLabel", Text);
        t.SetFont("normal_font", "RichTextLabel", Body);
        t.SetFont("bold_font", "RichTextLabel", BodyBold);
        t.SetFontSize("normal_font_size", "RichTextLabel", 16);
        t.SetFontSize("bold_font_size", "RichTextLabel", 16);

        // panels
        t.SetStylebox("panel", "PanelContainer", Box(Panel, Edge, 2, shadow: 4));
        t.SetTypeVariation("Card", "PanelContainer");
        t.SetStylebox("panel", "Card", Box(Panel, Edge, 2, shadow: 4, pad: 16));
        t.SetTypeVariation("Modal", "PanelContainer");
        var modal = Box(Panel, Edge, 3, shadow: 10, pad: 24);
        modal.BorderColor = Edge;
        modal.BorderWidthTop = 3;
        t.SetStylebox("panel", "Modal", modal);
        t.SetTypeVariation("Bar", "PanelContainer");
        t.SetStylebox("panel", "Bar", Box(new Color("#0a0918"), Edge, 0, pad: 8, bottomBorder: 2));
        t.SetTypeVariation("Row", "PanelContainer");
        t.SetStylebox("panel", "Row", Box(Panel2, Edge, 1, pad: 8));
        t.SetTypeVariation("Toast", "PanelContainer");
        t.SetStylebox("panel", "Toast", Box(new Color("#0d0b1ef0"), Brass, 2, pad: 12, shadow: 4));

        // buttons: plain, primary (brass), ghost (outline), tab, link
        ButtonStyle(t, "Button", Panel2, Text, Edge, Display, 21);
        t.SetTypeVariation("Primary", "Button");
        ButtonStyle(t, "Primary", Brass, OnAccent, OnAccent, Display, 23);
        t.SetTypeVariation("Ghost", "Button");
        ButtonStyle(t, "Ghost", new Color(0, 0, 0, 0), Text, Edge, Display, 19);
        t.SetTypeVariation("Tab", "Button");
        ButtonStyle(t, "Tab", new Color(0, 0, 0, 0), Muted, new Color(0, 0, 0, 0), Display, 24, tab: true);
        t.SetTypeVariation("Link", "Button");
        ButtonStyle(t, "Link", new Color(0, 0, 0, 0), Signal, new Color(0, 0, 0, 0), Body, 15, link: true);
        t.SetTypeVariation("Tile", "Button");
        ButtonStyle(t, "Tile", Panel, Text, Edge, Display, 24, pad: 14);
        t.SetTypeVariation("Plate", "Button");
        ButtonStyle(t, "Plate", Panel2, Text, Edge, Body, 14, pad: 6);
        t.SetTypeVariation("Step", "Button");
        ButtonStyle(t, "Step", Panel2, Text, Edge, Mono, 16, pad: 4);

        // inputs
        var field = Box(new Color("#0a0918"), Edge, 2, pad: 8);
        t.SetStylebox("normal", "LineEdit", field);
        var focus = Box(new Color("#0a0918"), Brass, 2, pad: 8);
        t.SetStylebox("focus", "LineEdit", focus);
        t.SetColor("font_color", "LineEdit", Text);
        t.SetColor("font_placeholder_color", "LineEdit", Muted);
        t.SetColor("caret_color", "LineEdit", Brass);
        t.SetFontSize("font_size", "LineEdit", 18);
        var track = Box(Panel2, Edge, 1);
        track.ContentMarginTop = track.ContentMarginBottom = 3;
        t.SetStylebox("slider", "HSlider", track);
        var fill = Box(BrassDim, BrassDim, 0);
        fill.ContentMarginTop = fill.ContentMarginBottom = 3;
        t.SetStylebox("grabber_area", "HSlider", fill);
        t.SetStylebox("grabber_area_highlight", "HSlider", fill);
        t.SetIcon("grabber", "HSlider", Grabber(Brass));
        t.SetIcon("grabber_highlight", "HSlider", Grabber(Text));
        t.SetColor("font_color", "CheckBox", Text);
        t.SetColor("font_hover_color", "CheckBox", Brass);
        t.SetFont("font", "CheckBox", Body);
        t.SetFontSize("font_size", "CheckBox", 15);
        foreach (var s in new[] { "normal", "hover", "pressed", "hover_pressed", "focus" }) t.SetStylebox(s, "CheckBox", new StyleBoxEmpty());
        t.SetFont("font", "OptionButton", Body);
        t.SetFontSize("font_size", "OptionButton", 15);
        t.SetStylebox("panel", "PopupMenu", Box(Panel, Edge, 2, pad: 6));
        t.SetColor("font_color", "PopupMenu", Text);
        t.SetColor("font_hover_color", "PopupMenu", Brass);
        t.SetStylebox("hover", "PopupMenu", Box(Panel2, Panel2, 0));
        t.SetStylebox("panel", "TooltipPanel", Box(new Color("#0a0918"), Edge, 2, pad: 8));
        t.SetColor("font_color", "TooltipLabel", Text);
        t.SetFontSize("font_size", "TooltipLabel", 14);

        // progress bars
        t.SetStylebox("background", "ProgressBar", Box(Panel2, Edge, 1));
        t.SetStylebox("fill", "ProgressBar", Box(Signal, Signal, 0));
        t.SetFontSize("font_size", "ProgressBar", 1);
        t.SetColor("font_color", "ProgressBar", new Color(0, 0, 0, 0));

        // scrollbars: thin
        var bar = Box(Edge, Edge, 0);
        bar.ContentMarginLeft = bar.ContentMarginRight = 3;
        t.SetStylebox("grabber", "VScrollBar", bar);
        t.SetStylebox("grabber_highlight", "VScrollBar", Box(Muted, Muted, 0));
        t.SetStylebox("grabber_pressed", "VScrollBar", Box(Brass, Brass, 0));
        t.SetStylebox("scroll", "VScrollBar", new StyleBoxEmpty { ContentMarginLeft = 4, ContentMarginRight = 4 });
        t.SetStylebox("separator", "HSeparator", new StyleBoxLine { Color = Edge, Thickness = 2 });
        return t;
    }

    static Font Weight(FontFile f, int weight)
    {
        var v = new FontVariation { BaseFont = f };
        var ts = TextServerManager.Singleton.GetPrimaryInterface();
        v.VariationOpentype = new Godot.Collections.Dictionary { { ts.NameToTag("wght"), weight } };
        return v;
    }

    static void Variation(Theme t, string name, string baseType, Font font, int size, Color color)
    {
        t.SetTypeVariation(name, baseType);
        t.SetFont("font", name, font);
        t.SetFontSize("font_size", name, size);
        t.SetColor("font_color", name, color);
    }

    public static StyleBoxFlat Box(Color bg, Color border, int width, int shadow = 0, int pad = 0, int bottomBorder = -1)
    {
        var b = new StyleBoxFlat { BgColor = bg, BorderColor = border };
        b.SetBorderWidthAll(width);
        if (bottomBorder >= 0) b.BorderWidthBottom = bottomBorder;
        if (shadow > 0)
        {
            b.ShadowColor = new Color(0, 0, 0, 0.4f);
            b.ShadowOffset = new Vector2(shadow, shadow);
            b.ShadowSize = 0;
        }
        b.SetContentMarginAll(pad);
        return b;
    }

    static void ButtonStyle(Theme t, string type, Color bg, Color fg, Color border, Font font, int size, int pad = 0, bool tab = false, bool link = false)
    {
        int px = pad > 0 ? pad : link ? 2 : 14, py = pad > 0 ? pad : link ? 0 : 5;
        StyleBoxFlat make(Color b, Color e)
        {
            var s = Box(b, e, link || tab ? 0 : 2);
            s.ContentMarginLeft = s.ContentMarginRight = px;
            s.ContentMarginTop = s.ContentMarginBottom = py;
            if (tab) { s.BorderWidthBottom = 3; s.BorderColor = e; }
            return s;
        }
        var hoverBg = link || tab ? bg : bg.A < 0.1f ? new Color(1, 1, 1, 0.06f) : bg.Lightened(0.12f);
        t.SetStylebox("normal", type, make(bg, border));
        t.SetStylebox("hover", type, make(hoverBg, tab ? Muted : border));
        t.SetStylebox("pressed", type, make(tab ? bg : bg.Darkened(0.15f), tab ? Brass : border));
        t.SetStylebox("hover_pressed", type, make(tab ? bg : bg.Darkened(0.1f), tab ? Brass : border));
        t.SetStylebox("disabled", type, make(link || tab ? bg : new Color(bg, bg.A * 0.35f), Edge));
        t.SetStylebox("focus", type, new StyleBoxEmpty());
        t.SetFont("font", type, font);
        t.SetFontSize("font_size", type, size);
        t.SetColor("font_color", type, fg);
        t.SetColor("font_hover_color", type, link ? Text : tab ? Text : fg);
        t.SetColor("font_pressed_color", type, tab ? Brass : fg);
        t.SetColor("font_hover_pressed_color", type, tab ? Brass : fg);
        t.SetColor("font_focus_color", type, fg);
        t.SetColor("font_disabled_color", type, new Color(Muted, 0.6f));
        t.SetColor("icon_normal_color", type, Colors.White);
        t.SetConstant("h_separation", type, 8);
    }

    static Texture2D Grabber(Color c)
    {
        var img = Image.CreateEmpty(14, 18, false, Image.Format.Rgba8);
        img.Fill(c);
        for (int x = 0; x < 14; x++) { img.SetPixel(x, 0, OnAccent); img.SetPixel(x, 17, OnAccent); }
        for (int y = 0; y < 18; y++) { img.SetPixel(0, y, OnAccent); img.SetPixel(13, y, OnAccent); }
        return ImageTexture.CreateFromImage(img);
    }
}
