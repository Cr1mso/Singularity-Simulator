using Godot;
using Singularity.Engine.Content;

namespace Singularity.Game;

/// <summary>Placeholder title screen until the menus are ported (Phase 2): proves the engine loads inside Godot.</summary>
public partial class Main : Control
{
    public override void _Ready()
    {
        var label = GetNode<Label>("Status");
        int starts = ContentDb.Raw("STARTS").AsArray().Count;
        label.Text = $"Singularity Simulator\nEngine loaded: {System.Linq.Enumerable.Count(ContentDb.Names)} content tables, {starts} starts.";
        GD.Print(label.Text.Replace('\n', ' '));
    }
}
