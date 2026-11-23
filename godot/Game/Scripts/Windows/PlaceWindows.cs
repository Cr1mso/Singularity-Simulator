using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Windows;

/// <summary>Buy the first plot of a campus in another state (BuyCampusWindow in HqView.tsx; the map picks the state there).</summary>
public partial class BuyCampusWindow : LiveWindow
{
    static readonly string[] States = [.. C.Raw("STATE_TERRAIN").AsObject().Select(kv => kv.Key).Where(s => s is not "California" and not "District of Columbia").OrderBy(s => s)];
    readonly Action<int> onBought;
    int pick = Array.IndexOf(States, "Texas");

    public BuyCampusWindow(GameScreen s, Action<int> onBought) : base(s, "A new campus", "Buy land in another state", 600) => this.onBought = onBought;

    protected override void Render(GameState g)
    {
        var size = C.Map("CAMPUS_SIZES")["lot"];
        Content.AddChild(P($"You can buy land in another state whenever you like. A campus there has room for {size.I("cols")}×{size.I("rows")} plots: you buy the first now and more whenever you need them, {Fmt.Money(C.Num("PLOT_PRICE"))} each. Build anything there except a second headquarters.", "Muted"));
        Content.AddChild(H(12, Width(L("State", "Small"), 80), Choice(States, pick, i => { pick = i; Again(); }, "campus-state")));
        var why = G.WhyNotBuyCampus(g, "lot");
        int nextId = g.Campuses.Select(c => c.Id).DefaultIfEmpty(0).Max() + 1;
        var state = States[pick];
        var buy = B($"Buy the first plot in {state} · {Fmt.Money(size.D("cost"))}", () =>
        {
            Act(x => G.BuyCampus(x, "lot", state));
            Close();
            onBought(nextId);
        }, why, kind: "Primary");
        buy.Name = "buy-campus-lot";
        Content.AddChild(H(0, buy));
        if (why is not null) Content.AddChild(P(why, "Why"));
        Content.AddChild(P("How many campuses each state has room for comes with the world map.", "Muted"));
    }
}

/// <summary>Hire or let go several people of one role at once (HireFirePopup in HqView.tsx).</summary>
public partial class HireFireWindow : LiveWindow
{
    readonly int facilityId;
    readonly string roleId;
    int n = 1;

    public HireFireWindow(GameScreen s, int facilityId, string roleId) : base(s, G.GetFacility(s.Game, facilityId)?.Name ?? "", C.Map("ROLE_BY_ID")[roleId].S("plural"), 560)
    {
        this.facilityId = facilityId;
        this.roleId = roleId;
    }

    protected override void Render(GameState g)
    {
        var role = C.Map("ROLE_BY_ID")[roleId];
        double have = G.CountAt(g, facilityId, roleId), canHire = G.MaxHire(g, facilityId, roleId);
        double cost = G.RoleHireCost(g, role), wage = G.RoleSalary(g, role);
        double top = Math.Max(Math.Max(canHire, have), 1), maxN = canHire > 0 ? canHire : Math.Max(have, 1);
        n = (int)Math.Clamp(n, 1, top);
        var st = Grid(2, 24, 4);
        Stat(st, "Working here", Fmt.Num(have));
        Stat(st, $"Sign-on cost for {n}", $"{Fmt.Money(n * cost)} ({Fmt.Money(cost)} each)");
        Stat(st, $"Wages for {n}", $"{Fmt.Money(n * wage)}/mo ({Fmt.Money(wage)} each)");
        Stat(st, "Room for", $"{Fmt.Num(canHire)} more");
        Content.AddChild(st);
        var steps = H(6, L("How many", "Small"));
        steps.AddChild(B("1", () => { n = 1; Again(); }, n <= 1 ? "" : null, kind: "Step"));
        steps.AddChild(new HoldButton("−", () => { n = Math.Max(1, n - 1); Again(); }, n <= 1) { Name = "hf-less" });
        var v = L(n.ToString(), "Mono", align: HorizontalAlignment.Center);
        v.CustomMinimumSize = new Vector2(48, 0);
        steps.AddChild(v);
        steps.AddChild(new HoldButton("+", () => { n = (int)Math.Min(top, n + 1); Again(); }, n >= top) { Name = "hf-more" });
        steps.AddChild(B("Max", () => { n = (int)maxN; Again(); }, n == maxN ? "" : null, kind: "Step", tip: "As many as you have room and cash for"));
        Content.AddChild(steps);
        string? hireWhy = n > canHire ? G.WhyNotHireRole(g, facilityId, roleId) ?? (n > 1 ? $"Room and cash for {canHire} more." : null) : null;
        if (canHire == 0 && hireWhy is null) hireWhy = G.WhyNotHireRole(g, facilityId, roleId) ?? "No room.";
        string? fireWhy = n > have ? have == 0 ? "Nobody to let go." : $"Only {have} here." : null;
        if (hireWhy is not null) Content.AddChild(P(hireWhy, "Why"));
        int count = n;
        var fire = B($"Fire {n}", () => { Act(x => G.FireMany(x, facilityId, roleId, count)); Close(); }, fireWhy, kind: "Ghost");
        fire.Name = "hf-fire";
        var hire = B($"Hire {n} · {Fmt.Money(n * cost)}", () => { Act(x => G.HireMany(x, facilityId, roleId, count)); Close(); }, hireWhy, kind: "Primary");
        hire.Name = "hf-hire";
        Content.AddChild(H(8, Spacer(), B("Cancel", Close, kind: "Link"), fire, hire));
    }
}

/// <summary>Sell a building or data center for half of what it cost, after saying who loses their desk.</summary>
public partial class SellWindow : LiveWindow
{
    readonly int? building, farm;
    readonly Action after;

    public SellWindow(GameScreen s, int? building, int? farm, Action after) : base(s, "Sell", "Sell this place?", 560)
    {
        this.building = building;
        this.farm = farm;
        this.after = after;
    }

    protected override void Render(GameState g)
    {
        var preview = G.DemolishPreview(g, building, farm);
        var value = G.SellValue(g, building, farm);
        if (preview.Fired.Count > 0)
        {
            double total = preview.Fired.Sum(x => x.N);
            var who = string.Join(", ", preview.Fired.Select(x => $"{Fmt.Num(x.N)} {(x.N == 1 ? x.Role.S("name") : x.Role.S("plural")).ToLowerInvariant()}"));
            Content.AddChild(Color(P($"There {(total == 1 ? "is no desk" : "are no desks")} for {who} anywhere else. They will be fired. Are you sure you want to go ahead?"), Th.Warn));
        }
        else Content.AddChild(P("Everyone who works here will move to free desks in your other buildings. Are you sure?"));
        var gpus = preview.GpusStuck > 0 ? $" Its {Fmt.Num(preview.GpusStuck)} GPUs have no other racks to go to, so they are sold too (oldest first) for {Fmt.Money(value.Gpus)}." : "";
        Content.AddChild(P($"You get back half of what you paid: {Fmt.Money(value.Place)}.{gpus}", "Small"));
        var go = B($"Sell for {Fmt.Money(value.Total)}", () => { Act(x => G.Demolish(x, building, farm)); Close(); after(); }, G.WhyNotDemolish(g, building, farm), kind: "Primary");
        go.Name = "demolish-confirm";
        Content.AddChild(H(8, Spacer(), B("Cancel", Close, kind: "Link"), go));
    }
}
