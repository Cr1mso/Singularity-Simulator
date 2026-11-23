using Godot;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Ui;

/// <summary>A − or + that repeats while held, faster the longer you hold it (HoldButton.tsx).</summary>
public partial class HoldButton : Button
{
    readonly Action step;
    double held = -1, next;

    public HoldButton(string text, Action step, bool disabled = false, string tip = "")
    {
        this.step = step;
        Text = text;
        Disabled = disabled;
        TooltipText = tip;
        ThemeTypeVariation = "Step";
        FocusMode = FocusModeEnum.None;
        CustomMinimumSize = new Vector2(30, 0);
        ButtonDown += () => { held = 0; next = 0.4; step(); };
        ButtonUp += () => held = -1;
        MouseExited += () => held = -1;
    }

    public override void _Process(double delta)
    {
        if (held < 0 || Disabled) return;
        held += delta;
        if (held >= next)
        {
            step();
            next = held + Math.Max(0.03, 0.12 - held * 0.03);
        }
    }
}

public static class Steppers
{
    /// <summary>0, −, the value, +, Max (every − / + stepper in the web version).</summary>
    public static HBoxContainer Make(string value, Action zero, Action less, Action more, Action max, bool canLess, bool canMore, string id = "", string zeroText = "0")
    {
        var h = H(4);
        h.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        var z = B(zeroText, zero, canLess ? null : "", kind: "Step");
        z.TooltipText = "";
        h.AddChild(z);
        h.AddChild(new HoldButton("−", less, !canLess) { Name = $"{id}-less" });
        var v = L(value, "Mono", align: HorizontalAlignment.Center);
        v.CustomMinimumSize = new Vector2(64, 0);
        h.AddChild(v);
        h.AddChild(new HoldButton("+", more, !canMore) { Name = $"{id}-more" });
        var m = B("Max", max, canMore ? null : "", kind: "Step");
        m.TooltipText = "";
        h.AddChild(m);
        return h;
    }
}

/// <summary>Settings: the parts of the web version's settings that this version has.</summary>
public partial class SettingsModal : Modal
{
    public SettingsModal() : base("Settings", "Settings", 560)
    {
        PausesGame = true;
        var s = Store.Settings;
        Body.AddChild(L("General", "H3"));
        Body.AddChild(Choice("Autosave", ["off", "monthly", "yearly"], ["Off", "Every game month", "Every game year"], s.Autosave, v => s.Autosave = v));
        Body.AddChild(Choice("Twiddle posts", ["off", "few", "normal", "lots"], ["Off", "A few", "Normal", "Lots"], s.TwidRate, v => s.TwidRate = v));
        Body.AddChild(L("Visual", "H3"));
        Body.AddChild(Choice("Dates", ["dmy", "mdy", "iso"], ["6 Dec 2017", "Dec 6, 2017", "2017-12-06"], s.DateFormat, v => s.DateFormat = v));
        Body.AddChild(Check("Full screen (F11)", s.Fullscreen, on =>
        {
            s.Fullscreen = on;
            Store.SaveSettings();
            DisplayServer.WindowSetMode(on ? DisplayServer.WindowMode.Fullscreen : DisplayServer.WindowMode.Windowed);
        }));
        Body.AddChild(P("Sound, themes and the rest of the web version's settings come with later updates.", "Muted"));
    }

    static HBoxContainer Choice(string label, string[] ids, string[] names, string current, Action<string> set)
    {
        var pick = new OptionButton();
        for (int i = 0; i < ids.Length; i++) pick.AddItem(names[i]);
        pick.Selected = Math.Max(0, Array.IndexOf(ids, current));
        pick.ItemSelected += i => { set(ids[i]); Store.SaveSettings(); };
        return H(12, Width(L(label, "Small"), 160), pick);
    }
}

/// <summary>Your name and the company name new games start with (ProfileModal.tsx, without the portrait for now).</summary>
public partial class ProfileModal : Modal
{
    public ProfileModal(Action<string>? onRename = null) : base("Profile", "Profile", 520)
    {
        PausesGame = true;
        var name = new LineEdit { Text = Store.Profile.Name, MaxLength = 40, PlaceholderText = "e.g. Ada Okafor" };
        var company = new LineEdit { Text = Store.Profile.Company, MaxLength = 40, PlaceholderText = "Each start's own suggestion" };
        Body.AddChild(L("Your name", "H4"));
        Body.AddChild(name);
        Body.AddChild(P(onRename is not null ? "New games start with it, and your founder in this game takes it too." : "New games start with it.", "Muted"));
        Body.AddChild(L("Default company name", "H4"));
        Body.AddChild(company);
        Body.AddChild(H(0, B("Save", () =>
        {
            Store.Profile.Name = name.Text.Trim();
            Store.Profile.Company = company.Text.Trim();
            Store.SaveProfile();
            if (onRename is not null && Store.Profile.Name.Length > 0) onRename(Store.Profile.Name);
            Close();
        }, kind: "Primary")));
    }
}
