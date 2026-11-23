using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;
using Singularity.Game.Windows;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Views;

/// <summary>
/// Skills (ResearchView.tsx): the fields down the left with their points, and the field's small trees, each laid
/// out left to right from its root. Clicking a skill shows it above the trees, with Learn.
/// </summary>
public partial class SkillsView : LiveView
{
    const int NODE_W = 150, NODE_H = 62, GAP_X = 30, GAP_Y = 8;

    static readonly Dictionary<string, string> FIELD_ICONS = new()
    {
        ["ml"] = "brain", ["alignment"] = "shield", ["data"] = "database", ["security"] = "lock", ["marketing"] = "megaphone", ["buildings"] = "crane",
        ["frontier"] = "rocket", ["trust"] = "capitol", ["market"] = "chart", ["covert"] = "spy", ["commons"] = "people", ["science"] = "atom",
    };

    static readonly Dictionary<string, string> TASK_WORDS = new()
    {
        ["ml"] = "ML research", ["alignment"] = "alignment research", ["data"] = "data engineering", ["security"] = "security", ["pr"] = "public relations", ["fundraising"] = "fundraising",
        ["training"] = "model training", ["recruiting"] = "recruiting", ["law"] = "legal work", ["recon"] = "covert operations", ["product"] = "product and sales", ["policy"] = "policy work",
    };

    string pickField = "ml";
    string? picked;
    readonly VBoxContainer side = V(4);
    readonly VBoxContainer main = V(12);

    public SkillsView(GameScreen s) : base(s)
    {
        var row = H(0);
        row.SizeFlagsVertical = SizeFlags.ExpandFill;
        var sp = new PanelContainer { ThemeTypeVariation = "Bar", CustomMinimumSize = new Vector2(280, 0) };
        sp.AddChild(Scroll(Pad(side, 8)));
        row.AddChild(sp);
        row.AddChild(Scroll(Pad(main, 22, 16, 22, 22)));
        AddChild(row);
    }

    static Obj Algo(string id) => C.Map("ALGORITHM_BY_ID")[id];

    static Obj Branch(string id) => C.Map("BRANCH_BY_ID")[id];

    public override void Refresh()
    {
        var g = S.Game;
        string field = G.FieldOpen(g, pickField) ? pickField : "ml";
        Clear(side);
        Clear(main);
        var perDay = G.PointsPerDayShown(g);
        foreach (var (f, name) in C.StrMap("FIELD_NAMES").Where(kv => G.FieldOpen(g, kv.Key)))
        {
            var id = f;
            var b = B("", () => { pickField = id; picked = null; S.Redraw(); }, kind: f == field ? "Primary" : "Ghost");
            b.Name = $"field-{f}";
            b.CustomMinimumSize = new Vector2(0, 58);
            var inner = H(8, Icons.Rect(FIELD_ICONS.GetValueOrDefault(f, "book"), 26),
                Grow(V(0, L(name, "Strong"), L($"{Fmt.Num(Math.Floor(g.Points.GetValueOrDefault(f)))} pts · +{CampusView.FmtPts(perDay.GetValueOrDefault(f))} a day", "Small"))));
            if (f == field) foreach (var l in inner.FindChildren("*", "Label", true, false).OfType<Label>()) l.AddThemeColorOverride("font_color", Th.OnAccent);
            inner.MouseFilter = MouseFilterEnum.Ignore;
            foreach (var k in inner.FindChildren("*", "Control", true, false).OfType<Control>()) k.MouseFilter = MouseFilterEnum.Ignore;
            var m = Pad(inner, 10, 4, 10, 4);
            m.MouseFilter = MouseFilterEnum.Ignore;
            m.SetAnchorsPreset(LayoutPreset.FullRect);
            b.AddChild(m);
            side.AddChild(b);
        }

        var head = H(12, Icons.Rect(FIELD_ICONS.GetValueOrDefault(field, "book"), 40), Grow(L(C.StrMap("FIELD_NAMES")[field], "H1")));
        if (G.ResearcherCount(g) > 0)
        {
            double idle = G.IdleResearchers(g);
            head.AddChild(L($"Researchers{(idle > 0 ? $" · {idle} free" : "")}", "Small"));
            head.AddChild(ResearchWindow.ResearcherSteps(S, g, field));
        }
        main.AddChild(head);
        if (Fns.IsDoctrine(field)) main.AddChild(P("Choosing your charter (main and ally doctrines) comes in a later update. Until then these skills cost what they cost outside the charter.", "Muted"));
        Detail(g, field);
        if (field == "ml" && !g.Algorithms.Contains("transformer"))
            main.AddChild(Color(P("The transformer hasn't been invented yet, so Generative pretraining is closed. It opens for everyone the day the paper is published.", "Small"), Th.Warn));
        var branches = G.BranchesOf(field);
        foreach (var row in branches.Select(b => b.I("row")).Distinct().OrderBy(r => r))
        {
            var lane = new HFlowContainer();
            lane.AddThemeConstantOverride("h_separation", 40);
            lane.AddThemeConstantOverride("v_separation", 24);
            foreach (var br in branches.Where(b => b.I("row") == row)) lane.AddChild(Tree(g, br));
            main.AddChild(lane);
        }
    }

    bool SealedRoot(GameState g, string id)
    {
        var a = Algo(id);
        return a.Sn("parent") is null && Branch(a.S("branch")).O("gate") is not null && !G.BranchOpen(g, a.S("branch")) && !g.Algorithms.Contains(id);
    }

    static bool IsLocked(GameState g, string id)
    {
        if (g.Algorithms.Contains(id)) return false;
        var a = Algo(id);
        if (Branch(a.S("branch")).O("gate") is not null && !G.BranchOpen(g, a.S("branch"))) return true;
        if (a.Sn("parent") is { } parent) return !g.Algorithms.Contains(parent);
        return G.Prerequisites(id).Any(p => !Algo(p).B("starting") && !g.Algorithms.Contains(p));
    }

    static List<string> ShownNeeds(string id) => Algo(id).Strs("requires").Where(r => !Algo(r).B("starting")).ToList();

    void Detail(GameState g, string field)
    {
        if (picked is null || Algo(picked).S("field") != field) return;
        var sel = Algo(picked);
        var (card, body) = Card();
        if (SealedRoot(g, sel.Id))
        {
            body.AddChild(L("Sealed", "H3"));
            var br = Branch(sel.S("branch"));
            body.AddChild(P($"Opens when: {G.GateText(br.O("gate")!)}"));
            if (br.Sn("why") is { } why) body.AddChild(P(why, "Muted"));
        }
        else if (IsLocked(g, sel.Id))
        {
            body.AddChild(L("Locked", "H3"));
            body.AddChild(P(sel.Sn("parent") is not null ? "Learn the upgrade to its left first, and you'll see what it is." : $"Opens after {string.Join(" and ", ShownNeeds(sel.Id).Select(r => Algo(r).S("name")))}.", "Muted"));
        }
        else
        {
            var year = sel.D("year") > C.Num("LAST_REAL_YEAR") ? "theoretical" : Fmt.Num(sel.D("year"));
            body.AddChild(H(10, L(sel.S("name"), "H3"), L($"· {year}{(sel.N("tier") is { } t && Fns.IsDoctrine(field) ? $" · tier {t}" : "")}", "Small")));
            body.AddChild(P(Fmt.Cap(G.DescribeAlgorithm(sel)) + "."));
            if (sel.Sn("parent") is not null && ShownNeeds(sel.Id).Count > 0)
                body.AddChild(P($"Also needs {string.Join(" and ", ShownNeeds(sel.Id).Select(r => $"{Algo(r).S("name")} ({C.StrMap("FIELD_NAMES")[Algo(r).S("field")]})"))}.", "Muted"));
            var kids = G.ChildrenOf(sel.Id);
            if (kids.Count > 0)
                body.AddChild(P($"Leads to {(g.Algorithms.Contains(sel.Id) ? string.Join(", ", kids.Select(c => c.S("name"))) : Fmt.Plural(kids.Count, "more upgrade", "more upgrades"))}.", "Muted"));
            if (g.Algorithms.Contains(sel.Id))
                body.AddChild(L(G.ActiveAlgorithms(g.Algorithms).Contains(sel.Id) ? "Learned." : "Learned, and replaced by a higher tier.", "Good"));
            else
            {
                var why = G.WhyNotUnlock(g, sel.Id);
                var id = sel.Id;
                var learn = B($"Learn · {Fmt.Num(G.UnlockCost(sel.Id, g))} points", () => Act(x => G.UnlockAlgorithm(x, id)), why, kind: "Primary");
                learn.Name = "unlock";
                body.AddChild(H(0, learn));
                if (why is not null) body.AddChild(P(why, "Why"));
            }
        }
        main.AddChild(card);
    }

    /// <summary>One branch as a tree: each upgrade sits level with the middle of its children.</summary>
    Control Tree(GameState g, Obj branch)
    {
        var members = C.List("ALGORITHMS").Where(a => a.Sn("branch") == branch.Id && !a.B("starting")).ToList();
        bool InBranch(string? id) => id is not null && C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var p) && p.Sn("branch") == branch.Id && !p.B("starting");
        var roots = members.Where(a => !InBranch(a.Sn("parent"))).ToList();
        List<Obj> Kids(string id) => G.ChildrenOf(id).Where(c => c.Sn("branch") == branch.Id).ToList();
        int Leaves(string id) => Math.Max(1, Kids(id).Sum(c => Leaves(c.Id)));
        var pos = new Dictionary<string, Vector2>();
        int depthMax = 0;
        void Place(string id, float top, int depth)
        {
            int h = Leaves(id);
            pos[id] = new Vector2(depth * (NODE_W + GAP_X), top + (h - 1) * (NODE_H + GAP_Y) / 2f);
            depthMax = Math.Max(depthMax, depth);
            float at = top;
            foreach (var c in Kids(id))
            {
                Place(c.Id, at, depth + 1);
                at += Leaves(c.Id) * (NODE_H + GAP_Y);
            }
        }
        float y = 0;
        foreach (var r in roots)
        {
            Place(r.Id, y, 0);
            y += Leaves(r.Id) * (NODE_H + GAP_Y);
        }
        var canvas = new TreeCanvas { CustomMinimumSize = new Vector2((depthMax + 1) * (NODE_W + GAP_X) - GAP_X, Math.Max(0, y - GAP_Y)) };
        foreach (var (id, p) in pos)
        {
            var a = Algo(id);
            if (a.Sn("parent") is { } parent && pos.TryGetValue(parent, out var from))
                canvas.Edges.Add((new Vector2(from.X + NODE_W, from.Y + NODE_H / 2f), new Vector2(p.X, p.Y + NODE_H / 2f), g.Algorithms.Contains(parent)));
        }
        var active = G.ActiveAlgorithms(g.Algorithms);
        foreach (var (id, p) in pos)
        {
            var a = Algo(id);
            bool owned = g.Algorithms.Contains(id), sealedRoot = SealedRoot(g, id), locked = !owned && !sealedRoot && IsLocked(g, id);
            var why = G.WhyNotUnlock(g, id);
            string state = owned ? active.Contains(id) ? "owned" : "replaced" : sealedRoot ? "sealed" : why is null ? "ready" : locked ? "locked" : "open";
            string name = sealedRoot ? "Sealed" : locked ? "Locked" : a.S("name");
            string cost = owned ? "Researched" : sealedRoot ? GateShort(Branch(a.S("branch")).O("gate")!) : locked ? "" : $"{Fmt.Num(G.UnlockCost(id, g))} pts";
            if (a.N("tier") is { } tier && Fns.IsDoctrine(a.S("field"))) cost = $"T{tier} · {cost}";
            var nodeId = id;
            var b = B($"{name}\n{cost}", () => { picked = nodeId; S.Redraw(); }, kind: "Plate");
            b.Name = $"node-{id}";
            b.Position = p;
            b.Size = new Vector2(NODE_W, NODE_H);
            b.CustomMinimumSize = new Vector2(NODE_W, NODE_H);
            b.ClipText = true;
            b.AddThemeFontSizeOverride("font_size", 13);
            b.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            var rarity = new Color(C.StrMap("RARITY_COLORS").GetValueOrDefault(a.Sn("rarity") ?? "common", "#a9b4b0"));
            var (bg, edge, fg) = state switch
            {
                "owned" => (new Color("#1f3d2a"), Th.Good, Th.Text),
                "replaced" => (new Color("#1c2a24"), new Color("#4c7a5a"), Th.Muted),
                "ready" => (new Color("#3a3214"), Th.Brass, Th.Text),
                "sealed" => (new Color("#141225"), Th.Edge, Th.Muted),
                "locked" => (new Color("#141225"), Th.Edge, new Color(Th.Muted, 0.6f)),
                _ => (Th.Panel2, Th.Edge, Th.Text),
            };
            if (picked == id) edge = Th.Signal;
            var box = Th.Box(bg, edge, 2, pad: 6);
            box.ContentMarginLeft = 14;
            var hover = Th.Box(bg.Lightened(0.08f), edge, 2, pad: 6);
            hover.ContentMarginLeft = 14;
            b.AddThemeStyleboxOverride("normal", box);
            b.AddThemeStyleboxOverride("hover", hover);
            b.AddThemeStyleboxOverride("pressed", hover);
            // the rarity, as a stripe down the left (border-left in the web version)
            b.AddChild(new ColorRect { Color = rarity, Position = new Vector2(2, 2), Size = new Vector2(5, NODE_H - 4), MouseFilter = MouseFilterEnum.Ignore });
            b.AddThemeColorOverride("font_color", fg);
            b.AddThemeColorOverride("font_hover_color", fg);
            canvas.AddChild(b);
        }
        return canvas;
    }

    static string GateShort(Obj gate) => gate.S("kind") switch
    {
        "release" => "Release a model",
        "iq" => $"A model of {gate.D("iq")}+",
        "aiResearch" => $"A {gate.D("iq")}+ model on ML research",
        "flagged" => "Catch a misaligned model",
        "frontier" => "The world's best model",
        "incident" => "A public incident",
        "building" => "Build one",
        "staff" => $"{gate.D("n")} people on {TASK_WORDS.GetValueOrDefault(gate.S("task"), gate.S("task"))}",
        "rounds" => $"Raise money {gate.D("n")} times",
        "agent" => "A spy at a rival",
        _ => "",
    };
}

/// <summary>Holds a tree's nodes where they were placed and draws the lines between them.</summary>
public partial class TreeCanvas : Control
{
    public readonly List<(Vector2 From, Vector2 To, bool Done)> Edges = [];

    public override void _Draw()
    {
        foreach (var (a, b, done) in Edges)
        {
            var c = done ? Th.Good : Th.Edge;
            float mid = a.X + 15;
            if (Math.Abs(a.Y - b.Y) < 0.5f) DrawLine(a, b, c, 2);
            else DrawPolyline([a, new Vector2(mid, a.Y), new Vector2(mid, b.Y), b], c, 2);
        }
    }
}
