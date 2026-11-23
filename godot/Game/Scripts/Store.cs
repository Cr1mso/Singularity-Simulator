using System.Text.Json;
using System.Text.Json.Nodes;
using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Engine.State;

namespace Singularity.Game;

/// <summary>Settings the player can change (the web version's settings.ts, the parts this version has so far).</summary>
public sealed class Settings
{
    public string Autosave { get; set; } = "monthly"; // off, monthly, yearly
    public string TwidRate { get; set; } = "normal"; // off, few, normal, lots
    public string DateFormat { get; set; } = "dmy"; // dmy, mdy, iso
    public bool Fullscreen { get; set; }
}

/// <summary>Your profile: the name and company new games start with (profile.ts).</summary>
public sealed class Profile
{
    public string Name { get; set; } = "";
    public string Company { get; set; } = "";
}

/// <summary>The game you played last, whichever kind: Continue opens this one.</summary>
public sealed record LastGame(GameState? Game, World? World, DateTime SavedAt);

/// <summary>
/// Settings, profile and saves, in the user data folder. A save is the same file as the web version's
/// ({ version, savedAt, game } or { version, savedAt, world }), so saves move between the two.
/// </summary>
public static class Store
{
    const string SettingsFile = "user://settings.json";
    const string ProfileFile = "user://profile.json";
    public const string GameFile = "user://save.json";
    public const string ArenaFile = "user://arena.json";

    static readonly JsonSerializerOptions Plain = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, WriteIndented = true };

    public static Settings Settings { get; private set; } = Read<Settings>(SettingsFile) ?? new();
    public static Profile Profile { get; private set; } = Read<Profile>(ProfileFile) ?? new();

    public static readonly Dictionary<string, double> TWID_RATES = new() { ["off"] = 0, ["few"] = 0.4, ["normal"] = 1, ["lots"] = 2.5 };

    public static void SaveSettings() => Write(SettingsFile, JsonSerializer.Serialize(Settings, Plain));
    public static void SaveProfile() => Write(ProfileFile, JsonSerializer.Serialize(Profile, Plain));

    static T? Read<T>(string path) where T : class
    {
        try
        {
            if (!Godot.FileAccess.FileExists(path)) return null;
            return JsonSerializer.Deserialize<T>(Godot.FileAccess.GetFileAsString(path), Plain);
        }
        catch { return null; }
    }

    static string? ReadText(string path) => Godot.FileAccess.FileExists(path) ? Godot.FileAccess.GetFileAsString(path) : null;

    static void Write(string path, string text)
    {
        // write beside it, then swap, so a crash mid-write never leaves half a save
        string tmp = path + ".tmp";
        using (var f = Godot.FileAccess.Open(tmp, Godot.FileAccess.ModeFlags.Write))
        {
            if (f is null) return;
            f.StoreString(text);
        }
        DirAccess.RenameAbsolute(ProjectSettings.GlobalizePath(tmp), ProjectSettings.GlobalizePath(path));
    }

    static string Envelope(string key, string json) =>
        $"{{\"version\":{G.SAVE_VERSION},\"savedAt\":\"{DateTime.UtcNow:yyyy-MM-ddTHH:mm:ss.fffZ}\",\"{key}\":{json}}}";

    public static void SaveGame(GameState g) => Write(GameFile, Envelope("game", StateJson.Write(g)));

    public static void SaveArena(World w) => Write(ArenaFile, Envelope("world", StateJson.Write(w)));

    public static void ClearArena()
    {
        if (Godot.FileAccess.FileExists(ArenaFile)) DirAccess.RemoveAbsolute(ProjectSettings.GlobalizePath(ArenaFile));
    }

    static Obj? StartById(string? id) => C.List("STARTS").FirstOrDefault(s => s.Id == id) ?? (C.One("ARENA_START").Id == id ? C.One("ARENA_START") : null);

    /// <summary>A saved story game, upgraded if it's from an older version. Null if there's none or it can't be read.</summary>
    public static GameState? LoadGame(string? text = null) => ParseGame(text ?? ReadText(GameFile));

    public static GameState? ParseGame(string? text)
    {
        try
        {
            if (text is null) return null;
            var file = JsonNode.Parse(text)!.AsObject();
            var game = file["game"]?.AsObject();
            var start = StartById(game?["startId"]?.GetValue<string>());
            if (game is null || start is null || game["date"] is null) return null;
            int version = file["version"]?.GetValue<int>() ?? 0;
            return version == G.SAVE_VERSION ? StateJson.Read<GameState>(game.ToJsonString()) : G.UpgradeSave(start, game.ToJsonString());
        }
        catch (Exception e)
        {
            GD.PushWarning($"Couldn't read the saved game: {e.Message}");
            return null;
        }
    }

    public static World? LoadArena()
    {
        try
        {
            string? text = ReadText(ArenaFile);
            if (text is null) return null;
            var file = JsonNode.Parse(text)!.AsObject();
            var world = file["world"]?.AsObject();
            if (world?["labs"] is not JsonArray labs || labs.Count == 0) return null;
            int version = file["version"]?.GetValue<int>() ?? 0;
            var w = StateJson.Read<World>(world.ToJsonString());
            if (version == G.SAVE_VERSION) return w;
            var start = C.One("ARENA_START");
            var upgraded = new List<ArenaLab>();
            foreach (var (lab, node) in w.Labs.Zip(labs))
            {
                var s = G.UpgradeSave(start, node!["state"]!.ToJsonString());
                if (s is null) return null;
                upgraded.Add(lab with { State = s with { Arena = s.Arena ?? new ArenaInfo { Self = lab.Id } } });
            }
            return w with { Labs = upgraded };
        }
        catch (Exception e)
        {
            GD.PushWarning($"Couldn't read the saved Vanilla game: {e.Message}");
            return null;
        }
    }

    static DateTime SavedAt(string path)
    {
        try
        {
            string? text = ReadText(path);
            if (text is null) return DateTime.MinValue;
            return DateTime.TryParse(JsonNode.Parse(text)?["savedAt"]?.GetValue<string>(), out var t) ? t : DateTime.MinValue;
        }
        catch { return DateTime.MinValue; }
    }

    public static LastGame? LoadLast()
    {
        var solo = LoadGame();
        var world = LoadArena();
        var soloAt = SavedAt(GameFile);
        var worldAt = SavedAt(ArenaFile);
        if (world is not null && world.Over is null && (solo is null || worldAt >= soloAt)) return new LastGame(null, world, worldAt);
        if (solo is not null) return new LastGame(solo, null, soloAt);
        return world is not null ? new LastGame(null, world, worldAt) : null;
    }
}
