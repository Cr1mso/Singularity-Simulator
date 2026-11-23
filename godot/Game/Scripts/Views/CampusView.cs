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
/// Your campuses, plot by plot, with the campus panel beside them (CampusPanel in HqView.tsx). This stands in for
/// the world map until the map is drawn (phase 3): every campus is listed here, and a plot opens in the panel.
/// </summary>
public partial class CampusView : LiveView
{
    int campus;
    int? plot;
    readonly VBoxContainer left = V(14);
    readonly VBoxContainer panel = V(10);

    public CampusView(GameScreen s) : base(s)
    {
        var row = H(16);
        row.SizeFlagsVertical = SizeFlags.ExpandFill;
        var ls = Scroll(Pad(left, 18, 14, 6, 18));
        row.AddChild(ls);
        var side = new PanelContainer { ThemeTypeVariation = "Card", CustomMinimumSize = new Vector2(500, 0), SizeFlagsVertical = SizeFlags.ExpandFill };
        var ps = Scroll(Pad(panel, 0, 0, 14, 0));
        side.AddChild(ps);
        row.AddChild(Pad(side, 0, 14, 18, 14));
        AddChild(row);
    }

    public override void Refresh()
    {
        var g = S.Game;
        if (campus != 0 && !g.Campuses.Any(c => c.Id == campus)) (campus, plot) = (0, null);
        Clear(left);
        Clear(panel);
        DrawCampuses(g);
        if (plot is null) DrawOverview(g);
        else
        {
            var back = B("← Campus overview", () => Go(campus, null), kind: "Link");
            back.Name = "campus-overview";
            panel.AddChild(H(0, back));
            Inspector(g, campus, plot.Value);
        }
    }

    void Go(int c, int? p)
    {
        (campus, plot) = (c, p);
        S.Redraw();
    }

    // ---------------------------------------------------------------- the campuses

    void DrawCampuses(GameState g)
    {
        var head = H(12, Grow(V(0, L("YOUR CAMPUSES", "Eyebrow"), L(g.CompanyName, "H2"))));
        if (!S.Watching)
        {
            var buy = B("Buy a campus in another state", () => S.AddChild(new BuyCampusWindow(S, id => Go(id, null))), kind: "Ghost", icon: "crane");
            buy.Name = "buy-campus";
            head.AddChild(buy);
        }
        left.AddChild(head);
        left.AddChild(P("The world map comes in a later update. Until then every campus is here: click a plot to build on it, hire people and fill its racks with GPUs.", "Muted"));
        foreach (int c in new[] { 0 }.Concat(g.Campuses.Select(x => x.Id)))
        {
            var grid = G.CampusGrid(g, c);
            var (card, body) = Card();
            var title = H(10, Grow(L(G.CampusName(g, c), "H3")));
            if (c != 0) title.AddChild(L($"{grid.Owned} of {grid.Cols * grid.Rows} plots", "Small"));
            body.AddChild(title);
            if (c == 0)
            {
                // the main campus is only the headquarters: one big block
                body.AddChild(PlotButton(g, 0, 0, big: true));
            }
            else
            {
                var gc = Grid(grid.Cols, 6, 6);
                for (int i = 0; i < grid.Cols * grid.Rows; i++) gc.AddChild(PlotButton(g, c, i));
                body.AddChild(gc);
            }
            if (c == campus && plot is null) card.AddThemeStyleboxOverride("panel", Th.Box(Th.Panel, Th.Brass, 2, pad: 14));
            var open = B("Overview", () => Go(c, null), kind: "Link");
            body.AddChild(H(0, open));
            left.AddChild(card);
        }
    }

    Button PlotButton(GameState g, int c, int p, bool big = false)
    {
        var grid = G.CampusGrid(g, c);
        var (b, f) = G.PlotContents(g, c, p);
        string text, icon;
        if (b is not null)
        {
            var def = C.Map("BUILDINGS")[b.Type];
            text = G.GetFacility(g, b.Id)?.Name ?? def.S("name");
            if (b.DaysLeft > 0) text += $"\nbuilding · {Math.Ceiling(b.DaysLeft)}d";
            else if (C.Strs("TIERED").Contains(b.Type)) text += $"\nTier {b.Tier}/{C.Num("MAX_TIER")}";
            icon = Fns.IsHq(b.Type) ? "campus" : b.Type switch { "ml_lab" => "brain", "marketing_pod" => "megaphone", "law_office" => "gavel", "power_plant" => "lightning", "bio_lab" => "dna", "physics_lab" => "atom", "robotics_lab" => "robot", "chip_foundry" => "factory", _ => "crane" };
        }
        else if (f is not null)
        {
            text = C.Map("FARM_BY_KIND")[f.Kind].S("name") + (f.DaysLeft > 0 ? $"\nbuilding · {Math.Ceiling(f.DaysLeft)}d" : "");
            icon = "server";
        }
        else if (p < grid.Owned) { text = "Empty plot"; icon = "pickaxe"; }
        else if (c != 0 && p == grid.Owned) { text = $"For sale\n{Fmt.Money(G.LandPrice(g))}"; icon = "cart"; }
        else { text = "Not for sale"; icon = "lock"; }
        var btn = B(text, () => Go(c, p), kind: "Plate", icon: icon);
        btn.Name = $"plot-{c}-{p}";
        btn.CustomMinimumSize = big ? new Vector2(320, 110) : new Vector2(150, 74);
        btn.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        if (text is "Not for sale") btn.Modulate = new Color(1, 1, 1, 0.45f);
        if (c == campus && p == plot) btn.AddThemeStyleboxOverride("normal", Th.Box(Th.Panel2, Th.Brass, 2, pad: 6));
        return btn;
    }

    // ---------------------------------------------------------------- the overview

    void DrawOverview(GameState g)
    {
        var grid = G.CampusGrid(g, campus);
        panel.AddChild(L((campus == 0 ? "Your main campus · Headquarters" : $"Satellite campus · {grid.Owned} of {grid.Cols * grid.Rows} plots").ToUpperInvariant(), "Eyebrow"));
        panel.AddChild(L(G.CampusName(g, campus).Replace(" (main campus)", ""), "H2"));

        var (c1, b1) = Card("Campus overview");
        var st = Grid(2, 24, 4);
        Stat(st, "Employees", Fmt.Num(g.Staff.Count));
        Stat(st, "Desks in use", $"{g.Staff.Count(p => p.Task != "security") + g.Elites.Count} / {Fmt.Num(G.Desks(g))}");
        Stat(st, "Security posts in use", $"{g.Staff.Count(p => p.Task == "security")} / {Fmt.Num(G.Posts(g))}");
        int going = g.Buildings.Count(b => b.DaysLeft > 0);
        Stat(st, "Buildings", $"{g.Buildings.Count(b => b.DaysLeft == 0)}{(going > 0 ? $" (+{going} going up)" : "")}");
        b1.AddChild(st);
        var byTask = C.List("TASKS").Select(t => (t, n: g.Staff.Count(p => p.Task == t.Id) + g.Elites.Count(id => g.EliteTask.GetValueOrDefault(id) == t.Id))).Where(x => x.n > 0).ToList();
        int idle = g.Staff.Count(p => p.Task is null);
        if (byTask.Count > 0 || idle > 0)
        {
            b1.AddChild(L("Who does what", "H4"));
            var wt = Grid(2, 24, 4);
            foreach (var (t, n) in byTask) Stat(wt, t.S("name"), Fmt.Num(n));
            if (idle > 0) Stat(wt, "Idle", Fmt.Num(idle));
            b1.AddChild(wt);
        }
        b1.AddChild(P("Click a building to hire people, buy server racks and fill them with GPUs.", "Muted"));
        panel.AddChild(c1);

        var (c2, b2) = Card("Compute and power");
        var cs = Grid(2, 24, 4);
        var chip = C.List("CHIP_GENS")[Fns.ChipGenAt(g.Date)];
        Stat(cs, "Compute", $"{G.FlopsText(g.Gpus)} ({Fmt.Num(G.ChipCount(g))} GPUs)");
        Stat(cs, "GPU slots", $"{Fmt.Num(G.ChipCount(g))} / {Fmt.Num(G.GpuSlots(g))}");
        Stat(cs, "Free compute", G.FlopsText(Math.Max(0, G.FreeGpus(g))), tip: "Compute not training, serving or researching.");
        Stat(cs, "Newest chip", $"{chip.S("name")} · {Fmt.Money(G.ChipPrice(g))}");
        b2.AddChild(cs);
        panel.AddChild(c2);

        var (c3, b3) = Card("Output");
        var pts = G.PointsPerDay(g);
        var os = Grid(2, 24, 4);
        foreach (var (f, name) in C.StrMap("FIELD_NAMES"))
            if (G.FieldOpen(g, f) && pts.TryGetValue(f, out var v)) Stat(os, name, $"{FmtPts(v)} pts/day");
        b3.AddChild(os);
        panel.AddChild(c3);

        var costs = G.MonthlyCosts(g);
        var (c4, b4) = Card("Monthly costs");
        var ms = Grid(2, 24, 4);
        Stat(ms, "Staff salaries", Fmt.Money(costs.Salaries));
        if (costs.Research > 0) Stat(ms, "Power for your model doing research", Fmt.Money(costs.Research));
        if (costs.Marketing > 0) Stat(ms, "Campaigns", Fmt.Money(costs.Marketing));
        if (costs.Overhead > 0) Stat(ms, "Rent, legal, other", Fmt.Money(costs.Overhead));
        if (costs.Discount > 0) Stat(ms, "Savings from perks", "−" + Fmt.Money(costs.Discount));
        Stat(ms, "Total", Fmt.Money(costs.Total), "StatValue");
        b4.AddChild(ms);
        panel.AddChild(c4);
    }

    internal static string FmtPts(double n) => n < 10 ? Js.ToFixed(n, 2) : Js.Locale(Js.Round(n));

    // ---------------------------------------------------------------- one plot

    void Inspector(GameState g, int c, int p)
    {
        var (b, farm) = G.PlotContents(g, c, p);
        string title = $"Plot {p + 1}";
        int owned = G.CampusGrid(g, c).Owned;
        if (b is not null)
        {
            var def = C.Map("BUILDINGS")[b.Type];
            if (b.DaysLeft > 0)
            {
                panel.AddChild(L($"{title} · Under construction".ToUpperInvariant(), "Eyebrow"));
                panel.AddChild(L(def.S("name"), "H2"));
                panel.AddChild(Progress(1 - b.DaysLeft / def.D("buildDays")));
                panel.AddChild(P($"{Math.Ceiling(b.DaysLeft)} days until it opens.", "Muted"));
                PlaceActions(g, b, null);
                return;
            }
            if (C.Strs("TIERED").Contains(b.Type)) TierLine(g, b, title);
            else panel.AddChild(L(title.ToUpperInvariant(), "Eyebrow"));
            panel.AddChild(L(G.GetFacility(g, b.Id)?.Name ?? def.S("name"), "H2"));
            if (b.Type != "hq") panel.AddChild(P(def.S("description"), "Muted"));
            bool research = Roles(def).Contains("research");
            if (Fns.IsHq(b.Type) || research) Operations(g, Fns.IsHq(b.Type));
            FacilityBody(g, b.Id);
            PlaceActions(g, b, null);
            return;
        }
        if (farm is not null)
        {
            var def = C.Map("FARM_BY_KIND")[farm.Kind];
            panel.AddChild(L(title.ToUpperInvariant(), "Eyebrow"));
            panel.AddChild(L(def.S("name"), "H2"));
            panel.AddChild(P(def.S("description"), "Muted"));
            if (farm.DaysLeft > 0)
            {
                panel.AddChild(Progress(1 - farm.DaysLeft / def.D("days")));
                panel.AddChild(P($"{Math.Ceiling(farm.DaysLeft)} days until it opens.", "Muted"));
            }
            else FacilityBody(g, -farm.Id);
            PlaceActions(g, null, farm);
            return;
        }
        if (p < owned)
        {
            panel.AddChild(L($"{title} · Empty".ToUpperInvariant(), "Eyebrow"));
            panel.AddChild(L("Build here", "H2"));
            if (G.HqBuilding(g).Type != "hq") panel.AddChild(P("Move into a real headquarters before you build a campus.", "Why"));
            foreach (var type in C.Strs("BUILDING_ORDER").Where(t => !C.Strs("FRONTIER_LABS").Contains(t) || G.HasUnlock(g, $"build:{t}")))
            {
                var def = C.Map("BUILDINGS")[type];
                var roles = def.Sn("roles") == "any" ? "anyone" : string.Join(" and ", Roles(def).Select(t => C.Map("TASK_BY_ID")[t].S("name").ToLowerInvariant()));
                var effect = def.Sn("effect") is { } e ? $" · {e.ToLowerInvariant()}" : "";
                var why = G.WhyNotBuild(g, type, p, c);
                panel.AddChild(Option($"build-{type}", def.S("name"), $"{Fmt.Money(def.D("cost"))} · {def.D("buildDays")} days · {def.D("desks")} desks for {roles} · {def.D("posts")} security posts{effect}", why, () => Act(x => G.Build(x, type, p, c))));
            }
            var small = C.Map("FARM_BY_KIND")["small"];
            var fwhy = G.WhyNotBuyFarm(g, c, p);
            panel.AddChild(Option("build-farm", small.S("name"), $"{Fmt.Money(G.FarmCost(g, "small"))} · {small.D("days")} days · {small.D("racks")} server racks ({Fmt.Num(small.D("racks") * C.Num("RACK_SLOTS"))} GPUs) · {small.D("desks")} desks for data engineers · {small.D("posts")} security posts", fwhy, () => Act(x => G.BuyFarm(x, c, p))));
            return;
        }
        if (c != 0 && p == owned)
        {
            panel.AddChild(L($"{title} · For sale".ToUpperInvariant(), "Eyebrow"));
            panel.AddChild(L("Buy this plot", "H2"));
            panel.AddChild(P("One more plot on this campus, for one more building.", "Muted"));
            var why = G.WhyNotBuyLand(g, c);
            var buy = B($"Buy the plot · {Fmt.Money(G.LandPrice(g))}", () => Act(x => G.BuyLand(x, c)), why, kind: "Primary");
            buy.Name = "buy-land";
            panel.AddChild(H(0, buy));
            if (why is not null) panel.AddChild(P(why, "Why"));
            return;
        }
        panel.AddChild(L(title.ToUpperInvariant(), "Eyebrow"));
        panel.AddChild(L("Not for sale yet", "H2"));
        panel.AddChild(P("Buy the plots next to it first.", "Muted"));
    }

    static List<string> Roles(Obj def) => def.Sn("roles") == "any" ? [] : def.Strs("roles");

    static Control Option(string id, string name, string detail, string? why, Action go)
    {
        var b = B($"{name}\n{detail}{(why is null ? "" : $" · {why}")}", go, why, kind: "Plate");
        b.Name = id;
        b.Alignment = HorizontalAlignment.Left;
        b.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        b.SizeFlagsHorizontal = SizeFlags.ExpandFill;
        b.CustomMinimumSize = new Vector2(200, 0);
        return b;
    }

    void TierLine(GameState g, Building b, string title)
    {
        int next = b.Tier + 1, max = (int)C.Num("MAX_TIER");
        var row = H(10, Grow(L($"{title} · Tier {b.Tier}/{max}".ToUpperInvariant(), "Eyebrow")));
        if (b.UpgradeDays > 0) row.AddChild(Color(L($"Upgrading: {Math.Ceiling(b.UpgradeDays)} days left", "Small"), Th.Warn));
        else if (next <= max)
        {
            var why = G.WhyNotUpgradeBuilding(g, b.Id);
            var up = B($"Upgrade · {Fmt.Money(Fns.TierCost(b.Type, next))}", () => Act(x => G.UpgradeBuilding(x, b.Id)), why, kind: "Ghost",
                tip: $"Tier {next} adds desks, security posts{(C.Map("BUILDINGS")[b.Type].D("maxRacks") > 0 ? " and server racks" : "")}.");
            up.Name = "upgrade-place";
            row.AddChild(up);
        }
        panel.AddChild(row);
    }

    /// <summary>The operations a building offers: all of them at HQ, research at a Research Lab.</summary>
    void Operations(GameState g, bool hq)
    {
        panel.AddChild(L("Operations", "H4"));
        var col = V(6);
        void Op(string id, string text, Func<Modal> open, string? note = null, string? tip = null)
        {
            var b = B(text, () => S.AddChild(open()), kind: "Primary", tip: tip);
            b.Name = $"hq-open-{id}";
            var row = H(10, b);
            if (note is not null) row.AddChild(Grow(P(note, "Muted")));
            col.AddChild(row);
        }
        var run = g.Training;
        if (hq) Op("train", "Train a model", () => new TrainWindow(S), run is null ? null : $"{(run.Kind == "post" ? "Post-training" : "Training")} {run.Name}: {Fmt.Plural(Math.Ceiling(run.DaysLeft), "day", "days")} left", "Pretrain a new model, or post-train one you have.");
        if (hq) Op("deploy", "Deploy a model", () => new DeployWindow(S));
        var rc = G.ResearcherCount(g);
        var idle = G.IdleResearchers(g);
        Op("research", "Research", () => new ResearchWindow(S), null, $"{Fmt.Plural(rc, "researcher", "researchers")}{(idle > 0 ? $", {idle} on nothing" : "")}. Put them, and your own AI, on the skills you want.");
        if (hq && G.INVESTORS_ON)
            Op("investors", "Find investment", () => new InvestorsWindow(S),
                g.Raising is { } r ? $"{C.List("ROUNDS")[r.Round].S("name")} closing: {Fmt.Money(r.Amount)} in {Math.Ceiling(r.DaysLeft)} days" : null);
        if (hq) Op("get-data", "Get data", () => new GetDataWindow(S), null, $"You have {Fmt.Tb(g.Data)} TB of training data.");
        panel.AddChild(col);
    }

    /// <summary>Who works in a place, hiring and letting go, and its racks and GPUs.</summary>
    void FacilityBody(GameState g, int id)
    {
        var f = G.GetFacility(g, id);
        if (f is null) return;
        bool atHq = G.HqBuilding(g).Id == id;
        if (atHq && G.NextHq(g) is { } next)
        {
            var nd = C.Map("BUILDINGS")[next];
            panel.AddChild(L("Move somewhere bigger", "H4"));
            panel.AddChild(P($"{nd.S("name")} · {Fmt.Money(nd.D("cost"))} to move in{(nd.D("upkeep") > 0 ? $" · {Fmt.Money(nd.D("upkeep"))}/mo rent" : " · no rent")}", "Strong"));
            panel.AddChild(P($"{nd.S("description")} Room for {Fmt.Plural(nd.D("maxRacks"), "server rack", "server racks")}{(next == "hq" ? ", and you can build a campus in other states" : "")}. Your racks and GPUs come with you.", "Muted"));
            var why = G.WhyNotMoveHq(g);
            var mv = B($"Move in · {Fmt.Money(nd.D("cost"))}", () => Act(G.MoveHq), why, kind: "Primary");
            mv.Name = "move-hq";
            panel.AddChild(H(0, mv));
            if (why is not null) panel.AddChild(P(why, "Why"));
        }
        var roles = G.RolesAt(f);
        if (!(atHq && roles.Count == 0))
        {
            var use = G.BuildingUse(g.Staff, id);
            var st = Grid(2, 24, 4);
            Stat(st, "Desks in use", $"{use.Desks} / {f.Desks}");
            Stat(st, "Security posts in use", $"{use.Posts} / {f.Posts}");
            panel.AddChild(st);
            panel.AddChild(L("Who works here", "H4"));
            foreach (var r in roles)
            {
                var rid = r.Id;
                var hf = B("Hire/fire", () => S.AddChild(new HireFireWindow(S, id, rid)), kind: "Ghost");
                hf.Name = $"hirefire-{r.Id}";
                var row = H(10, Grow(V(0, L(r.S("plural"), "Strong"), L($"{Fmt.Money(G.RoleHireCost(g, r))} to hire · {Fmt.Money(G.RoleSalary(g, r))}/mo", "Small"))), L(Fmt.Num(G.CountAt(g, id, r.Id)), "H3"), hf);
                panel.AddChild(row);
            }
            var wt = Grid(2, 24, 4);
            Stat(wt, "Upkeep (wages)", $"{Fmt.Money(G.WagesAt(g, id))}/mo");
            panel.AddChild(wt);
        }
        if (f.MaxRacks > 0 || f.Racks > 0)
        {
            double slots = f.Racks * C.Num("RACK_SLOTS"), here = G.GpusAt(g).GetValueOrDefault(id), room = G.FreeSlotsAt(g, id);
            panel.AddChild(L("Server racks and GPUs", "H4"));
            var st = Grid(2, 24, 4);
            Stat(st, "Server racks", $"{f.Racks}{(id > 0 ? $" / {f.MaxRacks}" : "")}");
            Stat(st, "GPUs here", $"{Fmt.Num(here)} / {Fmt.Num(slots)}");
            panel.AddChild(st);
            if (id > 0 && f.Racks < f.MaxRacks)
            {
                var why = G.WhyNotBuyRack(g, id);
                var rb = B($"Buy a server rack · {Fmt.Money(G.RackCost(g, id))}", () => Act(x => G.BuyRack(x, id)), why, kind: "Ghost", tip: $"Room for {C.Num("RACK_SLOTS")} more GPUs");
                rb.Name = "buy-rack";
                panel.AddChild(H(0, rb));
            }
            if (f.Racks > 0)
            {
                var chip = C.List("CHIP_GENS")[Fns.ChipGenAt(g.Date)];
                panel.AddChild(P($"{chip.S("name")} · {Fmt.Money(G.ChipPrice(g))} each · {Fmt.Num(Math.Floor(g.ChipsLeft))} left on the market", "Small"));
                var few = g.Cash < 8 * G.ChipPrice(g) ? new double[] { 1, 2, 4 } : [];
                var buys = few.Concat(new[] { 8, C.Num("RACK_SLOTS"), room }).Where(n => n > 0 && n <= room).Distinct().OrderBy(n => n).ToList();
                var flow = new HFlowContainer();
                flow.AddThemeConstantOverride("h_separation", 6);
                flow.AddThemeConstantOverride("v_separation", 6);
                foreach (var n in buys)
                {
                    var w = G.WhyNotBuyGpus(g, n, id);
                    var gb = B($"{(n == room ? "Fill: " : "+")}{Fmt.Num(n)} {(n == 1 ? "GPU" : "GPUs")} · {Fmt.Money(n * G.ChipPrice(g))}", () => Act(x => G.BuyGpus(x, n, id)), w, kind: "Ghost");
                    gb.Name = n == room ? "buy-gpus-fill" : $"buy-gpus-{n}";
                    flow.AddChild(gb);
                }
                panel.AddChild(flow);
                if (room == 0) panel.AddChild(P("Its racks are full.", "Muted"));
            }
        }
    }

    /// <summary>Upgrade a data center, or sell a place for half of what it cost.</summary>
    void PlaceActions(GameState g, Building? b, Farm? f)
    {
        if (b is not null && Fns.IsHq(b.Type)) return;
        if (f is not null)
        {
            panel.AddChild(L("Upgrade", "H4"));
            if (f.Upgrade is { } up) panel.AddChild(Color(P($"Becoming a {C.Map("FARM_BY_KIND")[up.Kind].S("name").ToLowerInvariant()}: {Math.Ceiling(up.DaysLeft)} days left. It keeps working meanwhile.", "Small"), Th.Warn));
            else if (G.NextFarmKind(f.Kind) is { } nk)
            {
                var nd = C.Map("FARM_BY_KIND")[nk];
                panel.AddChild(P($"Grow it into a {nd.S("name").ToLowerInvariant()}: {Fmt.Num(nd.D("racks"))} racks, {nd.D("desks")} desks, {nd.D("posts")} security posts.", "Muted"));
                var why = G.WhyNotUpgradeFarm(g, f.Id);
                var ub = B($"Upgrade to {nd.S("name")} · {Fmt.Money(G.FarmUpgradeCost(f.Kind))}", () => Act(x => G.UpgradeFarm(x, f.Id)), why, kind: "Primary");
                ub.Name = "upgrade-place";
                panel.AddChild(H(0, ub));
                if (why is not null) panel.AddChild(P(why, "Why"));
            }
            else panel.AddChild(P("As big as data centers get.", "Muted"));
        }
        panel.AddChild(L("Sell", "H4"));
        int? bid = b?.Id, fid = f?.Id;
        var tearWhy = G.WhyNotDemolish(g, bid, fid);
        var value = G.SellValue(g, bid, fid);
        int back = b?.Campus ?? f?.Campus ?? 0;
        var sb = B($"Sell · {Fmt.Money(value.Place)}", () => S.AddChild(new SellWindow(S, bid, fid, () => Go(back, null))), tearWhy, kind: "Ghost", tip: "Get back half of what you paid for it");
        sb.Name = "demolish-place";
        panel.AddChild(H(0, sb));
        if (tearWhy is not null) panel.AddChild(P(tearWhy, "Why"));
    }
}
