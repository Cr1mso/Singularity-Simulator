// game.ts: spies, data centers, campuses and plots, selling, GPUs.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record DemolishFired(Obj Role, double N);

public sealed record DemolishPreviewResult(List<DemolishFired> Fired, double GpusStuck);

public sealed record SellValueResult(double Place, double Gpus, double Total);

public static partial class G
{
    static Obj? Rival(string id) => C.List("RIVALS").FirstOrDefault(r => r.Id == id);

    // ---------- Spies ----------

    public static double SpyChance(GameState state)
    {
        var e = Effort(state);
        return Math.Min(0.95, 0.5 + AlgoSum(state, "recon") + Math.Min(0.15, e.Get("security") * 0.005) + Math.Min(0.15, e.Get("recon") * 0.01));
    }

    public static double AgentCatchChance(GameState state) => Math.Max(0.03, 0.15 - AlgoSum(state, "recon") / 2);

    public static double MoleCatchChance(GameState state) =>
        Math.Min(0.9, 0.05 + 0.3 * (1 - Math.Exp(-Effort(state).Get("security") / 40)) + AlgoSum(state, "counterintel"));

    public static string? WhyNotRecon(GameState state, string rivalId)
    {
        if (!VisibleRivals(state).Any(r => r.Id == rivalId)) return "That lab doesn't exist yet.";
        if (state.Cash < RECON_COST) return "Not enough cash.";
        return ReadyText(state, $"recon:{rivalId}");
    }

    /// <summary><c>{ ...state, ...spyCaught(state, rivalName) }</c></summary>
    static GameState SpyCaught(GameState state, string rivalName)
    {
        var next = state with { Approval = MoveApproval(state.Approval, -6), News = AddNews(state, $"Your people were caught spying on {rivalName}. It's in every paper. Approval −6.") };
        return WithHarm(next, 8, null, $"Your people were caught spying on {rivalName}.");
    }

    public static GameState SendRecon(GameState state, string rivalId)
    {
        if (WhyNotRecon(state, rivalId) is not null) return state;
        var rival = Rival(rivalId)!;
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, Cash = state.Cash - RECON_COST, ReadyOn = state.ReadyOn.With($"recon:{rivalId}", AddDays(state.Date, 30)) };
        if (roll >= ReconChance(state, rivalId)) return SpyCaught(b, rival.S("name"));
        var now = RivalModel(state, rival);
        var soon = RivalModel(state, rival, AddDays(state.Date, 120));
        var lines = new List<string>
        {
            now.Score > 0 ? $"Their best public model is {now.Name}, at intelligence {IqText(now.Score)}." : "They haven't released a model yet.",
            soon.Score > now.Score ? $"Inside, they're testing something at about {IqText(soon.Score)}, likely out within a few months." : "Nothing new looks close to release.",
        };
        if (rival.Id == state.Race.Lead && state.Date.Lt(state.Race.SiDate)) lines.Add($"Their plans aim for AGI around {state.Race.SiDate[..4]}.");
        int moles = state.Moles.Count(m => m.Rival == rivalId);
        if (moles > 0) lines.Add($"They had {(moles == 1 ? "a spy" : $"{moles} spies")} inside your lab. You've found and fired {(moles == 1 ? "them" : "all of them")}.");
        else lines.Add("They don't seem to have anyone inside your lab.");
        return b with
        {
            Moles = state.Moles.Where(m => m.Rival != rivalId).ToList(),
            Popups = state.Popups.Plus(new Popup { Kind = "event", Title = $"Reconnaissance: {rival.S("name")}", Text = string.Join(" ", lines) }),
            News = AddNews(state, $"Your spies came back from {rival.S("name")} with a report."),
        };
    }

    public static string? WhyNotPlantAgent(GameState state, string rivalId)
    {
        if (!SpiesOpen(state)) return "Hire a secret operator first.";
        if (!VisibleRivals(state).Any(r => r.Id == rivalId)) return "That lab doesn't exist yet.";
        if (state.Agents.Any(a => a.Rival == rivalId)) return "You already have someone inside.";
        if (state.Cash < AGENT_COST) return "Not enough cash.";
        return null;
    }

    static GameState PlantAgentNow(GameState state, string rivalId)
    {
        if (WhyNotPlantAgent(state, rivalId) is not null) return state;
        var rival = Rival(rivalId)!;
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, Cash = state.Cash - AGENT_COST };
        if (roll >= SpyChance(state)) return SpyCaught(b, rival.S("name"));
        return b with
        {
            Agents = state.Agents.Plus(new Agent { Id = state.NextPersonId, Rival = rivalId, Since = state.Date }),
            NextPersonId = state.NextPersonId + 1,
            News = AddNews(state, $"Your agent got a job at {rival.S("name")}. Now we wait."),
        };
    }

    public static GameState RecallAgent(GameState state, int agentId) => state with { Agents = state.Agents.Where(a => a.Id != agentId).ToList() };

    /// <summary>Once a month: <c>{ ...state, ...spyMonth(state) }</c>.</summary>
    static GameState SpyMonth(GameState state)
    {
        int seed = state.Seed;
        double roll() => Rand.Draw(ref seed);
        var news = state.News;
        void say(string text) => news = news.Prepend(new NewsItem { Date = state.Date, Text = text }, 40);
        double approval = state.Approval;
        double scrutiny = state.Scrutiny;
        double caseHits = 0;
        var algorithms = state.Algorithms;
        string siDate = state.Race.SiDate;
        var agents = new List<Agent>();
        foreach (var a in state.Agents)
        {
            var rival = Rival(a.Rival);
            if (rival is null) continue;
            if (roll() < AgentCatchChance(state))
            {
                approval = MoveApproval(approval, -6);
                caseHits += 8;
                say($"{rival.S("name")} caught your agent and went to the press. Approval −6.");
                continue;
            }
            agents.Add(a);
            if (roll() < 0.3)
            {
                var have = algorithms;
                var open = C.List("ALGORITHMS").Where(x => x.S("field") == "ml" && !have.Contains(x.Id) && Prerequisites(x.Id).All(p => have.Contains(p))).ToList();
                double r = roll();
                var got = open.ElementAtOrDefault((int)Math.Floor(r * open.Count));
                if (got is not null)
                {
                    algorithms = algorithms.Plus(got.Id);
                    say($"Your agent inside {rival.S("name")} smuggled out {got.S("name")}: {DescribeAlgorithm(got)}.");
                }
            }
        }
        var moles = new List<Mole>();
        foreach (var m in state.Moles)
        {
            var rival = Rival(m.Rival);
            if (rival is null) continue;
            if (roll() < MoleCatchChance(state))
            {
                say($"Your security team caught a spy from {rival.S("name")} copying files. They've been marched out.");
                continue;
            }
            moles.Add(m);
            if (m.Rival == state.Race.Lead && state.Date.Lt(siDate)) siDate = AddDays(siDate, -10);
        }
        var rivals = VisibleRivals(state);
        if (rivals.Count > 0 && moles.Count < 3 && roll() < 0.06)
        {
            var lead = rivals.FirstOrDefault(r => r.Id == state.Race.Lead);
            var from = lead is not null && roll() < 0.5 ? lead : rivals[(int)Math.Floor(roll() * rivals.Count)];
            moles.Add(new Mole { Rival = from.Id, Since = state.Date });
        }
        var outState = state with { Seed = seed, News = news, Approval = approval, Scrutiny = scrutiny, Algorithms = algorithms, Agents = agents, Moles = moles, Race = state.Race with { SiDate = siDate } };
        return caseHits > 0 ? WithHarm(outState, caseHits, null, "A rival lab caught one of your agents and went to the press.") : outState;
    }

    // ---------- Data centers ----------

    static Obj FarmDef(string kind) => C.Map("FARM_BY_KIND")[kind];

    public static double FarmCost(GameState state, string kind) => FarmDef(kind).D("buildCost");

    public static string? WhyNotBuyFarm(GameState state, int campus, int plot)
    {
        if (!HasUnlock(state, "farm:small")) return "Needs Small data centers from the Company expansion skill.";
        if (HqBuilding(state).Type != "hq") return "Move into a real headquarters first.";
        var why = WhyNotPlot(state, campus, plot);
        if (why is not null) return why;
        if (state.Cash < FarmCost(state, "small")) return "Not enough cash.";
        return null;
    }

    public static GameState BuyFarm(GameState state, int campus, int plot)
    {
        if (WhyNotBuyFarm(state, campus, plot) is not null) return state;
        var def = FarmDef("small");
        double days = Math.Ceiling(def.D("days") / AlgoProduct(state, "buildSpeed"));
        double racks = def.D("racks");
        return state with
        {
            Cash = state.Cash - FarmCost(state, "small"),
            Farms = state.Farms.Plus(new Farm { Id = state.Farms.Aggregate(0, (n, f) => Math.Max(n, f.Id)) + 1, Kind = "small", Site = null, Campus = campus, Plot = plot, DaysLeft = days, Upgrade = null, Paid = FarmCost(state, "small") }),
            News = AddNews(state, $"Started building a small data center: {Js.Locale(racks)} server racks with room for {Js.Locale(racks * C.Num("RACK_SLOTS"))} GPUs, ready in {Js.Str(days)} days."),
        };
    }

    public static string? NextFarmKind(string kind)
    {
        var farms = C.List("FARMS");
        int i = -1;
        for (int k = 0; k < farms.Count; k++) if (farms[k].S("kind") == kind) { i = k; break; }
        return i + 1 < farms.Count ? farms[i + 1].S("kind") : null;
    }

    public static double FarmUpgradeCost(string kind)
    {
        var to = NextFarmKind(kind);
        return to is not null ? FarmDef(to).D("buildCost") - FarmDef(kind).D("buildCost") * 0.5 : 0;
    }

    public static string? WhyNotUpgradeFarm(GameState state, int farmId)
    {
        var f = state.Farms.FirstOrDefault(x => x.Id == farmId);
        if (f is null) return "No such data center.";
        if (f.DaysLeft > 0) return "It isn't finished yet.";
        if (f.Upgrade is not null) return "It's already being upgraded.";
        var to = NextFarmKind(f.Kind);
        if (to is null) return "It's as big as data centers get.";
        if (!HasUnlock(state, $"farm:{to}")) return $"Needs {FarmDef(to).S("name")}s from the Company expansion skill.";
        if (state.Cash < FarmUpgradeCost(f.Kind)) return "Not enough cash.";
        return null;
    }

    public static GameState UpgradeFarm(GameState state, int farmId)
    {
        if (WhyNotUpgradeFarm(state, farmId) is not null) return state;
        var f = state.Farms.First(x => x.Id == farmId);
        var to = NextFarmKind(f.Kind)!;
        double days = Math.Ceiling(FarmDef(to).D("days") / 2 / AlgoProduct(state, "buildSpeed"));
        return state with
        {
            Cash = state.Cash - FarmUpgradeCost(f.Kind),
            Farms = state.Farms.Select(x => x.Id == farmId ? x with { Upgrade = new FarmUpgrade { Kind = to, DaysLeft = days }, Paid = PlacePaid(state, farm: x.Id) + FarmUpgradeCost(f.Kind) } : x).ToList(),
            News = AddNews(state, $"Started turning your {FarmDef(f.Kind).S("name").ToLowerInvariant()} into a {FarmDef(to).S("name").ToLowerInvariant()}. Ready in {Js.Str(days)} days."),
        };
    }

    // ---------- Campuses, plots, upgrades, selling ----------

    public static bool HasUnlock(GameState state, string key) => HasUnlock(state.Algorithms, key);

    public static bool HasUnlock(List<string> algorithms, string key) =>
        algorithms.Any(id => C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) && a.Sn("unlock") == key);

    public sealed record Grid(int Cols, int Rows, int Owned);

    public static Grid CampusGrid(GameState state, int campus)
    {
        if (campus == 0) return new Grid(3, 3, (int)Math.Min(state.Land, C.Num("MAX_PLOTS")));
        var c = state.Campuses.FirstOrDefault(x => x.Id == campus);
        var size = C.Map("CAMPUS_SIZES")[c?.Size ?? "small"];
        int cols = size.I("cols"), rows = size.I("rows");
        return new Grid(cols, rows, Math.Min(c?.Owned ?? cols * rows, cols * rows));
    }

    public static string CampusName(GameState state, int campus)
    {
        if (campus == 0) return $"{state.Hq.City} (main campus)";
        return state.Campuses.FirstOrDefault(x => x.Id == campus)?.City ?? "Campus";
    }

    public static (Building? Building, Farm? Farm) PlotContents(GameState state, int campus, int plot) =>
        (state.Buildings.FirstOrDefault(b => b.Campus == campus && b.Plot == plot), state.Farms.FirstOrDefault(f => f.Campus == campus && f.Plot == plot));

    public static string? WhyNotPlot(GameState state, int campus, int plot)
    {
        if (campus != 0 && !state.Campuses.Any(c => c.Id == campus)) return "You don't have that campus.";
        if (plot < 0 || plot >= CampusGrid(state, campus).Owned) return "You don't own this plot.";
        var here = PlotContents(state, campus, plot);
        if (here.Building is not null || here.Farm is not null) return "This plot is taken.";
        return null;
    }

    public static (int Built, int Total) CampusFilled(GameState state, int campus)
    {
        int total = CampusGrid(state, campus).Owned;
        int built = 0;
        for (int i = 0; i < total; i++)
        {
            var here = PlotContents(state, campus, i);
            if (here.Building is not null || here.Farm is not null) built++;
        }
        return (built, total);
    }

    public static int LatestCampus(GameState state) => state.Campuses.Count > 0 ? state.Campuses[^1].Id : 0;

    public static string? WhyNotBuyCampus(GameState state, string size)
    {
        if (HqBuilding(state).Type != "hq") return "Move into a real headquarters first.";
        if (state.Cash < C.Map("CAMPUS_SIZES")[size].D("cost")) return "Not enough cash.";
        return null;
    }

    public static GameState BuyCampus(GameState state, string size, string? where = null)
    {
        if (WhyNotBuyCampus(state, size) is not null) return state;
        int id = state.Campuses.Aggregate(0, (n, c) => Math.Max(n, c.Id)) + 1;
        var cities = C.Strs("CAMPUS_CITIES");
        string city = where ?? (state.Campuses.Count < cities.Count ? cities[state.Campuses.Count] : $"Campus {id}");
        var def = C.Map("CAMPUS_SIZES")[size];
        return state with
        {
            Cash = state.Cash - def.D("cost"),
            Campuses = state.Campuses.Plus(new CampusSite { Id = id, Size = size, City = city, State = where, Owned = size == "lot" ? 1 : null }),
            News = AddNews(state, size == "lot" ? $"{state.CompanyName} bought a plot in {city} for a new campus." : $"{state.CompanyName} bought a {def.S("name").ToLowerInvariant()} in {city} for a new campus."),
        };
    }

    public static string? WhyNotUpgradeBuilding(GameState state, int buildingId)
    {
        var b = state.Buildings.FirstOrDefault(x => x.Id == buildingId);
        if (b is null) return "No such building.";
        if (!C.Strs("TIERED").Contains(b.Type)) return Building(b.Type).S("name") + " can't be upgraded.";
        if (b.DaysLeft > 0) return "It isn't finished yet.";
        if (b.UpgradeDays > 0) return "It's already being upgraded.";
        int tier = b.Tier + 1;
        if (tier > C.Num("MAX_TIER")) return "It's fully upgraded.";
        if (!HasUnlock(state, $"{b.Type}:{tier}")) return $"Needs {Building(b.Type).S("name")}{C.Strs("TIER_NAMES")[tier - 1]} from the Company expansion skill.";
        if (state.Cash < TierCost(b.Type, tier)) return "Not enough cash.";
        return null;
    }

    public static GameState UpgradeBuilding(GameState state, int buildingId)
    {
        if (WhyNotUpgradeBuilding(state, buildingId) is not null) return state;
        var b = state.Buildings.First(x => x.Id == buildingId);
        int tier = b.Tier + 1;
        double days = Math.Ceiling(TierDays(b.Type) / AlgoProduct(state, "buildSpeed"));
        return state with
        {
            Cash = state.Cash - TierCost(b.Type, tier),
            Buildings = state.Buildings.Select(x => x.Id == buildingId ? x with { UpgradeDays = days, Paid = PlacePaid(state, building: x.Id) + TierCost(b.Type, tier) } : x).ToList(),
            News = AddNews(state, $"Builders started upgrading your {Building(b.Type).S("name")} to tier {tier}. Done in {Js.Str(days)} days."),
        };
    }

    public static double PlacePaid(GameState state, int? building = null, int? farm = null)
    {
        var b = building is null ? null : state.Buildings.FirstOrDefault(x => x.Id == building);
        if (b is not null)
        {
            if (b.Paid is not null) return b.Paid.Value;
            double n = Building(b.Type).D("cost") + b.Racks * RackCost(state, b.Id);
            for (int t = 2; t <= b.Tier; t++) n += TierCost(b.Type, t);
            return n;
        }
        var f = farm is null ? null : state.Farms.FirstOrDefault(x => x.Id == farm);
        if (f is null) return 0;
        return f.Paid ?? FarmDef(f.Kind).D("buildCost");
    }

    public const double SELL_SHARE = 0.5;

    public static SellValueResult SellValue(GameState state, int? building = null, int? farm = null)
    {
        double place = Js.Round(PlacePaid(state, building, farm) * SELL_SHARE);
        double stuck = DemolishPreview(state, building, farm).GpusStuck;
        double gpus = stuck > 0 ? GpuSale(state, OldestFirst(state, stuck)).Cash : 0;
        return new SellValueResult(place, gpus, place + gpus);
    }

    public static DemolishPreviewResult DemolishPreview(GameState state, int? building = null, int? farm = null)
    {
        var after = WithoutPlace(state, building, farm);
        int fid = building ?? -(farm ?? 0);
        var moving = state.Staff.Where(p => p.Building == fid).ToList();
        var others = state.Staff.Where(p => p.Building != fid).ToList();
        var places = Facilities(after);
        var fired = new Dictionary<string, double>();
        var seated = new List<Employee>(others);
        foreach (var p in moving)
        {
            var seat = FindSeat(places, seated, p.Task);
            if (seat is not null) seated.Add(p with { Building = seat.Id });
            else fired[RoleOf(p).Id] = fired.GetValueOrDefault(RoleOf(p).Id) + 1;
        }
        double gpusStuck = Math.Max(0, ChipCount(state) - GpuSlots(after));
        return new DemolishPreviewResult(fired.Select(kv => new DemolishFired(C.Map("ROLE_BY_ID")[kv.Key], kv.Value)).ToList(), gpusStuck);
    }

    static GameState WithoutPlace(GameState state, int? building, int? farm) =>
        state with { Buildings = state.Buildings.Where(b => b.Id != building).ToList(), Farms = state.Farms.Where(f => f.Id != farm).ToList() };

    public static string? WhyNotDemolish(GameState state, int? building = null, int? farm = null)
    {
        var b = building is null ? null : state.Buildings.FirstOrDefault(x => x.Id == building);
        var f = farm is null ? null : state.Farms.FirstOrDefault(x => x.Id == farm);
        if (b is null && f is null) return "Nothing to sell.";
        if (b is not null && IsHq(b.Type)) return "You can't sell your headquarters.";
        return null;
    }

    public static GameState Demolish(GameState state, int? building = null, int? farm = null)
    {
        if (WhyNotDemolish(state, building, farm) is not null) return state;
        var preview = DemolishPreview(state, building, farm);
        var value = SellValue(state, building, farm);
        var sold = preview.GpusStuck > 0 ? GpuSale(state, OldestFirst(state, preview.GpusStuck)) : ((List<ChipBatch> Chips, double Cash)?)null;
        int fid = building ?? -(farm ?? 0);
        var next = WithoutPlace(state, building, farm);
        var places = Facilities(next);
        var staff = state.Staff.Where(p => p.Building != fid).ToList();
        foreach (var p in state.Staff.Where(x => x.Building == fid))
        {
            var seat = FindSeat(places, staff, p.Task);
            if (seat is not null) staff.Add(p with { Building = seat.Id });
        }
        var gpuHome = new Dictionary<int, double>(state.GpuHome);
        gpuHome.Remove(fid);
        string name = building is not null && building != 0
            ? Building(state.Buildings.First(b => b.Id == building).Type).S("name")
            : FarmDef(state.Farms.First(f => f.Id == farm).Kind).S("name").ToLowerInvariant();
        double firedN = preview.Fired.Sum(x => x.N);
        string soldText = sold is not null ? $" {Js.Locale(preview.GpusStuck)} GPUs with nowhere to go were sold for ${Js.Locale(value.Gpus)}." : "";
        string firedText = firedN > 0 ? $" {Js.Str(firedN)} {(firedN == 1 ? "person had" : "people had")} nowhere to go and {(firedN == 1 ? "was" : "were")} let go." : "";
        var r = next with
        {
            Staff = staff,
            GpuHome = gpuHome,
            Cash = state.Cash + value.Total,
            News = AddNews(state, $"You sold your {name} for ${Js.Locale(value.Place)}.{soldText}{firedText}"),
        };
        if (sold is not null) { r.Chips = sold.Value.Chips; r.Gpus = ComputeOf(sold.Value.Chips); }
        return r;
    }

    // ---------- GPUs ----------

    public static double GpuSlots(GameState state) => Facilities(state).Where(f => f.Ready).Sum(f => f.Racks * C.Num("RACK_SLOTS"));

    public static double SlotsComing(GameState state) => Facilities(state).Where(f => !f.Ready).Sum(f => f.Racks * C.Num("RACK_SLOTS"));

    public static double ChipCount(GameState state) => state.Chips.Aggregate(0.0, (n, c) => n + c.Count);

    public static double FreeSlots(GameState state) => Math.Max(0, GpuSlots(state) - ChipCount(state));

    static double ComputeOf(List<ChipBatch> chips) => chips.Aggregate(0.0, (n, c) => n + c.Count * ChipGen(c.Gen).D("power") * (c.Boost ?? 1));

    public static double ChipBoost(GameState state) => 1 + state.ChipDesign;

    public static double BatchPaid(ChipBatch c) => c.Paid ?? c.Count * ChipGen(c.Gen).D("price");

    static ChipBatch ShrinkBatch(ChipBatch c, double count)
    {
        double left = Math.Max(0, c.Count - count);
        return c with { Count = left, Paid = c.Count > 0 ? BatchPaid(c) * left / c.Count : 0 };
    }

    static double[] OldestFirst(GameState state, double n)
    {
        var take = state.Chips.Select(_ => 0.0).ToArray();
        var order = Enumerable.Range(0, state.Chips.Count).Sorted(Ts.By<int>((x, y) => state.Chips[x].Gen - state.Chips[y].Gen));
        foreach (int i in order)
        {
            double t = Math.Min(n, state.Chips[i].Count);
            take[i] = t;
            n -= t;
        }
        return take;
    }

    static (List<ChipBatch> Chips, double Cash) GpuSale(GameState state, double[] take)
    {
        double cash = 0;
        var chips = state.Chips.Select((c, i) =>
        {
            double t = Math.Min(i < take.Length ? take[i] : 0, c.Count);
            if (t <= 0) return c;
            cash += BatchPaid(c) * t / c.Count;
            return ShrinkBatch(c, t);
        }).ToList().Where(c => c.Count > 0).ToList();
        return (chips, Js.Round(cash * SELL_SHARE));
    }

    public static double GpuSaleValue(GameState state, int batch, double count) =>
        GpuSale(state, state.Chips.Select((_, i) => i == batch ? count : 0).ToArray()).Cash;

    public static string? WhyNotSellGpus(GameState state, int batch, double count)
    {
        var c = batch >= 0 && batch < state.Chips.Count ? state.Chips[batch] : null;
        if (c is null) return "No such GPUs.";
        if (count < 1 || count > c.Count) return "You don't have that many.";
        return null;
    }

    public static GameState SellGpus(GameState state, int batch, double count)
    {
        if (WhyNotSellGpus(state, batch, count) is not null) return state;
        string name = ChipGen(state.Chips[batch].Gen).S("name");
        var sale = GpuSale(state, state.Chips.Select((_, i) => i == batch ? count : 0).ToArray());
        return state with
        {
            Cash = state.Cash + sale.Cash,
            Chips = sale.Chips,
            Gpus = ComputeOf(sale.Chips),
            News = AddNews(state, $"Sold {Js.Locale(count)} {name} GPUs for ${Js.Locale(sale.Cash)}."),
        };
    }

    /// <summary>Add GPUs of today's generation (as many as fit; the rest are lost), each costing <paramref name="price"/>.</summary>
    static (List<ChipBatch> Chips, double Gpus) InstallChips(GameState state, double count, double price = 0)
    {
        int gen = ChipGenAt(state.Date);
        double n = Math.Min(count, FreeSlots(state));
        if (n <= 0) return (state.Chips, state.Gpus);
        double boost = ChipBoost(state);
        bool same(ChipBatch c) => c.Gen == gen && (c.Boost ?? 1) == boost;
        var have = state.Chips.FirstOrDefault(same);
        var chips = have is not null
            ? state.Chips.Select(c => same(c) ? c with { Count = c.Count + n, Paid = BatchPaid(c) + n * price } : c).ToList()
            : state.Chips.Plus(boost > 1 ? new ChipBatch { Gen = gen, Count = n, Boost = boost, Paid = n * price } : new ChipBatch { Gen = gen, Count = n, Paid = n * price });
        return (chips, ComputeOf(chips));
    }

    public static Dictionary<int, double> GpusAt(GameState state)
    {
        var places = Facilities(state).Where(f => f.Ready).ToList();
        double slots = C.Num("RACK_SLOTS");
        double left = state.Chips.Aggregate(0.0, (n, c) => n + c.Count);
        var output = new Dictionary<int, double>();
        foreach (var f in places)
        {
            double n = Math.Min(Math.Min(state.GpuHome.GetValueOrDefault(f.Id), f.Racks * slots), left);
            output[f.Id] = n;
            left -= n;
        }
        foreach (var f in places)
        {
            double n = Math.Min(f.Racks * slots - output[f.Id], left);
            output[f.Id] += n;
            left -= n;
        }
        return output;
    }

    public static double FreeSlotsAt(GameState state, int facilityId)
    {
        var f = GetFacility(state, facilityId);
        return f is not null && f.Ready ? Math.Max(0, f.Racks * C.Num("RACK_SLOTS") - GpusAt(state).GetValueOrDefault(facilityId)) : 0;
    }

    public static string? WhyNotBuyGpus(GameState state, double count, int? facilityId = null)
    {
        if (count < 1) return "Pick how many.";
        if (count > state.ChipsLeft) return state.ChipsLeft < 1 ? "Envy is sold out until its next chip launches." : $"Only {Js.Locale(Math.Floor(state.ChipsLeft))} left on the market.";
        double room = facilityId is null ? FreeSlots(state) : FreeSlotsAt(state, facilityId.Value);
        if (count > room) return room == 0 ? "Its racks are full. Add a rack, or swap old GPUs for new ones." : "Not enough room in its racks.";
        if (state.Cash < ChipPrice(state) * count) return "Not enough cash.";
        return null;
    }

    public static GameState BuyGpus(GameState state, double count, int? facilityId = null)
    {
        if (WhyNotBuyGpus(state, count, facilityId) is not null) return state;
        var gen = ChipGen(ChipGenAt(state.Date));
        var gpuHome = new Dictionary<int, double>(state.GpuHome);
        if (facilityId is not null) gpuHome[facilityId.Value] = GpusAt(state).GetValueOrDefault(facilityId.Value) + count;
        var installed = InstallChips(state, count, ChipPrice(state));
        return state with
        {
            GpuHome = gpuHome,
            Cash = state.Cash - ChipPrice(state) * count,
            ChipsLeft = state.ChipsLeft - count,
            Chips = installed.Chips,
            Gpus = installed.Gpus,
            News = AddNews(state, $"Bought {Js.Locale(count)} {gen.S("name")} GPUs: +{Js.Locale(Js.Round(count * gen.D("power")))} compute."),
        };
    }

    public static double OldChips(GameState state)
    {
        int gen = ChipGenAt(state.Date);
        return state.Chips.Where(c => c.Gen < gen).Aggregate(0.0, (n, c) => n + c.Count);
    }

    public static string? WhyNotSwapGpus(GameState state, double count)
    {
        if (count < 1 || OldChips(state) < count) return "No old GPUs to swap.";
        if (count > state.ChipsLeft) return "Envy doesn't have that many left to sell.";
        if (state.Cash < ChipPrice(state) * count) return "Not enough cash.";
        return null;
    }

    public static GameState SwapGpus(GameState state, double count)
    {
        if (WhyNotSwapGpus(state, count) is not null) return state;
        int gen = ChipGenAt(state.Date);
        double left = count;
        var kept = state.Chips.Sorted(Ts.By<ChipBatch>((x, y) => x.Gen - y.Gen)).Select(c =>
        {
            if (c.Gen >= gen || left == 0) return c;
            double take = Math.Min(left, c.Count);
            left -= take;
            return ShrinkBatch(c, take);
        }).ToList().Where(c => c.Count > 0).ToList();
        var have = kept.FirstOrDefault(c => c.Gen == gen);
        double cost = ChipPrice(state) * count;
        var chips = have is not null ? kept.Select(c => c.Gen == gen ? c with { Count = c.Count + count, Paid = BatchPaid(c) + cost } : c).ToList() : kept.Plus(new ChipBatch { Gen = gen, Count = count, Paid = cost });
        return state with
        {
            Cash = state.Cash - ChipPrice(state) * count,
            ChipsLeft = state.ChipsLeft - count,
            Chips = chips,
            Gpus = ComputeOf(chips),
            News = AddNews(state, $"Swapped {Js.Locale(count)} old GPUs for {ChipGen(gen).S("name")}s. Compute is now {Js.Locale(Js.Round(ComputeOf(chips)))}."),
        };
    }
}
