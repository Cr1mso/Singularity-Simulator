using System.Text.Json.Nodes;
using Godot;

namespace Singularity.Game.Ui;

/// <summary>The web version's 16x16 pixel icons (Data/icons.json, from src/ui/pixel/iconData.ts), as textures.</summary>
public static class Icons
{
    static readonly Dictionary<string, Texture2D> Cache = [];
    static JsonObject? data;
    static Dictionary<char, Color>? palette;

    static void Load()
    {
        if (data is not null) return;
        using var s = typeof(Icons).Assembly.GetManifestResourceStream("icons.json")!;
        data = JsonNode.Parse(s)!.AsObject();
        palette = data["palette"]!.AsObject().ToDictionary(kv => kv.Key[0], kv => new Color(kv.Value!.GetValue<string>()));
    }

    public static bool Has(string name)
    {
        Load();
        return data!["icons"]![name] is not null;
    }

    public static Texture2D? Get(string name)
    {
        if (Cache.TryGetValue(name, out var t)) return t;
        Load();
        if (data!["icons"]![name] is not JsonArray rows) return null;
        var img = Image.CreateEmpty(16, 16, false, Image.Format.Rgba8);
        img.Fill(new Color(0, 0, 0, 0));
        for (int y = 0; y < rows.Count && y < 16; y++)
        {
            string row = rows[y]!.GetValue<string>();
            for (int x = 0; x < row.Length && x < 16; x++)
                if (row[x] != '.' && palette!.TryGetValue(row[x], out var c)) img.SetPixel(x, y, c);
        }
        return Cache[name] = ImageTexture.CreateFromImage(img);
    }

    /// <summary>An icon at a size, drawn crisp.</summary>
    public static TextureRect Rect(string name, int size = 24) => new()
    {
        Texture = Get(name),
        CustomMinimumSize = new Vector2(size, size),
        ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize,
        StretchMode = TextureRect.StretchModeEnum.KeepAspectCentered,
        TextureFilter = CanvasItem.TextureFilterEnum.Nearest,
        MouseFilter = Control.MouseFilterEnum.Ignore,
        SizeFlagsVertical = Control.SizeFlags.ShrinkCenter,
    };
}
