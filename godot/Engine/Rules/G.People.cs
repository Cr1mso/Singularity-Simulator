// game.ts: people and places: facilities, hiring, headquarters, talent, levels, which skills are open.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

/// <summary>A place people work and GPUs live: a campus building (positive id) or a data center (negative id).</summary>
public sealed record Facility(int Id, string Name, List<string>? Roles, double Desks, double Posts, double Racks, double MaxRacks, bool Ready)
{
    /// <summary>roles === "any"</summary>
    public bool AnyRole => Roles is null;
}

public static partial class G
{
    static Obj Building(string type) => C.Map("BUILDINGS")[type];

    public static double TeamSize(GameState state, string? task = null) => task is not null ? state.Staff.Count(p => p.Task == task) : state.Staff.Count;

    public static double TotalStaff(GameState state) => state.Staff.Count + state.Elites.Count;

    public static double Desks(GameState state) => Facilities(state).Where(f => f.Id > 0 && f.Ready).Sum(f => f.Desks);

    static double BuildingDesks(List<string> algorithms, string type) =>
        IsHq(type) ? Building(type).D("desks") : Math.Floor(Building(type).D("desks") * AlgoProduct(algorithms, "deskMult"));

    public static double BuildingRacks(List<string> algorithms, string type)
    {
        double max = Building(type).D("maxRacks");
        return max >= 2 ? max + AlgoSum(algorithms, "rackBonus") : max;
    }

    public static double Posts(GameState state) => state.Buildings.Where(b => b.DaysLeft == 0).Sum(b => Building(b.Type).D("posts"));

    static List<string>? RolesOf(Obj def) => def.Json["roles"] is System.Text.Json.Nodes.JsonArray ? def.Strs("roles") : null;

    public static List<Facility> Facilities(GameState state)
    {
        var tierDesks = C.Nums("TIER_DESKS");
        var tierRacks = C.Nums("TIER_RACKS");
        var tierPosts = C.Nums("TIER_POSTS");
        var tierNames = C.Strs("TIER_NAMES");
        var campus = state.Buildings.Select(b =>
        {
            var def = Building(b.Type);
            int t = b.Tier - 1;
            double desks = Math.Floor(BuildingDesks(state.Algorithms, b.Type) * tierDesks[t]);
            double maxRacks = BuildingRacks(state.Algorithms, b.Type) + (def.D("maxRacks") > 0 ? tierRacks[t] : 0);
            return new Facility(b.Id, def.S("name") + tierNames[t], RolesOf(def), desks, Math.Floor(def.D("posts") * tierPosts[t]), b.Racks, maxRacks, b.DaysLeft == 0);
        });
        var sites = state.Farms.Select(f =>
        {
            var def = C.Map("FARM_BY_KIND")[f.Kind];
            return new Facility(-f.Id, def.S("name"), ["data"], def.D("desks"), def.D("posts"), def.D("racks"), def.D("racks"), f.DaysLeft == 0);
        });
        return [.. campus, .. sites];
    }

    public static Facility? GetFacility(GameState state, int id) => Facilities(state).FirstOrDefault(f => f.Id == id);

    public static bool FacilityAllows(List<string>? roles, double posts, string? task)
    {
        if (task == "security") return posts > 0;
        return task is null || roles is null || roles.Contains(task);
    }

    public static bool FacilityAllows(Facility f, string? task) => FacilityAllows(f.Roles, f.Posts, task);

    public static bool BuildingAllows(string type, string? task) => FacilityAllows(RolesOf(Building(type)), Building(type).D("posts"), task);

    public static List<Obj> RolesAt(Facility f) => C.List("ROLES").Where(r => FacilityAllows(f, r.Sn("task"))).ToList();

    public static (double Desks, double Posts) BuildingUse(List<Employee> staff, int buildingId)
    {
        var here = staff.Where(p => p.Building == buildingId).ToList();
        int guards = here.Count(p => p.Task == "security");
        return (here.Count - guards, guards);
    }

    static bool HasRoom(Facility f, List<Employee> staff, string? task)
    {
        if (!f.Ready || !FacilityAllows(f, task)) return false;
        var use = BuildingUse(staff, f.Id);
        return task == "security" ? use.Posts < f.Posts : use.Desks < f.Desks;
    }

    static Facility? FindSeat(List<Facility> places, List<Employee> staff, string? task)
    {
        var open = places.Where(f => HasRoom(f, staff, task)).ToList();
        return open.FirstOrDefault(f => !f.AnyRole) ?? open.FirstOrDefault();
    }

    /// <summary>Give everyone a place that allows their work (changes <paramref name="g"/> in place, as in TypeScript).</summary>
    static void SettleStaff(GameState g)
    {
        // TypeScript changes the employee objects themselves (p.building = ...): copy them first, so states sharing them don't change.
        g.Staff = g.Staff.Select(p => p with { }).ToList();
        g.Buildings = [.. g.Buildings];
        g.Farms = [.. g.Farms];
        foreach (var p in g.Staff)
        {
            var places = Facilities(g);
            var here = places.FirstOrDefault(f => f.Id == p.Building);
            if (here is not null && FacilityAllows(here, p.Task)) continue;
            var seat = FindSeat(places, g.Staff, p.Task);
            string? type = C.Strs("BUILDING_ORDER").FirstOrDefault(t => BuildingAllows(t, p.Task));
            if (seat is null && p.Task == "data")
            {
                var at = TakePlot(g);
                int id = g.Farms.Aggregate(0, (n, f) => Math.Max(n, f.Id)) + 1;
                g.Farms.Add(new Farm { Id = id, Kind = "small", Site = null, Campus = at.Campus, Plot = at.Plot, DaysLeft = 0, Upgrade = null });
                seat = GetFacility(g, -id);
            }
            else if (seat is null && type is not null)
            {
                var at = TakePlot(g);
                var b = new Building { Id = g.NextBuildingId++, Type = type, Plot = at.Plot, Campus = at.Campus, DaysLeft = 0, Racks = 0, Tier = 1, UpgradeDays = 0 };
                g.Buildings.Add(b);
                seat = GetFacility(g, b.Id);
            }
            p.Building = (seat ?? places.FirstOrDefault(f => FacilityAllows(f, p.Task) && f.Id != 0))?.Id ?? 0;
        }
    }

    public static Obj RoleOf(Employee p) => RoleFor(p.Task, p.Level);

    public static double CountAt(GameState state, int facilityId, string roleId) => state.Staff.Count(p => p.Building == facilityId && RoleOf(p).Id == roleId);

    public static double WagesAt(GameState state, int facilityId) => state.Staff.Where(p => p.Building == facilityId).Sum(p => RoleSalary(state, RoleOf(p)));

    public static string? WhyNotHireRole(GameState state, int facilityId, string roleId)
    {
        var f = GetFacility(state, facilityId);
        if (f is null || !C.Map("ROLE_BY_ID").TryGetValue(roleId, out var role)) return "Nobody to hire.";
        if (!f.Ready) return "It isn't finished yet.";
        string task = role.S("task");
        if (!FacilityAllows(f, task)) return $"Nobody here can do {C.Map("TASK_BY_ID")[task].S("name").ToLowerInvariant()}.";
        if (!HasRoom(f, state.Staff, task)) return task == "security" ? "Every security post here is taken." : "Every desk here is taken.";
        if (state.Cash < RoleHireCost(state, role)) return "Not enough cash.";
        return null;
    }

    public static GameState HireRole(GameState state, int facilityId, string roleId)
    {
        if (WhyNotHireRole(state, facilityId, roleId) is not null) return state;
        var role = C.Map("ROLE_BY_ID")[roleId];
        var p = new Employee { Id = state.NextPersonId, Aspect = role.S("aspect"), Level = role.I("level"), Task = role.S("task"), Days = 0, Building = facilityId };
        var researchSplit = role.S("task") == "research" && IdleResearchers(state) == 0
            ? Merge(EmptySplit(), state.ResearchSplit).With("ml", state.ResearchSplit.Get("ml") + 1)
            : state.ResearchSplit;
        return state with { Cash = state.Cash - RoleHireCost(state, role), Staff = state.Staff.Plus(p), NextPersonId = state.NextPersonId + 1, ResearchSplit = researchSplit };
    }

    /// <summary><c>{ ...a, ...b }</c> for number records.</summary>
    static Dictionary<string, double> Merge(Dictionary<string, double> a, Dictionary<string, double> b)
    {
        var r = new Dictionary<string, double>(a);
        foreach (var (k, v) in b) r[k] = v;
        return r;
    }

    public static GameState FireRole(GameState state, int facilityId, string roleId)
    {
        var here = state.Staff.Where(p => p.Building == facilityId && RoleOf(p).Id == roleId).Sorted(Ts.By<Employee>((a, b) => a.Days - b.Days));
        if (here.Count == 0) return state;
        var o = state with { Staff = state.Staff.Where(p => p.Id != here[0].Id).ToList() };
        return here[0].Task == "research" ? FitResearch(o) : o;
    }

    public static GameState FitResearch(GameState state)
    {
        var split = Merge(EmptySplit(), state.ResearchSplit);
        double gatherers = state.DataGatherers;
        double over = AI_FIELDS.Sum(f => split[f]) + gatherers - ResearcherCount(state);
        if (over <= 0) return state;
        while (over > 0 && gatherers > 0 && gatherers >= Ts.Max(AI_FIELDS.Select(f => split[f]))) { gatherers--; over--; }
        while (over > 0)
        {
            string f = AI_FIELDS.Aggregate((a, b) => split[b] > split[a] ? b : a);
            if (split[f] <= 0) break;
            split[f]--;
            over--;
        }
        return state with { ResearchSplit = split, DataGatherers = gatherers };
    }

    public static double MaxHire(GameState state, int facilityId, string roleId)
    {
        var f = GetFacility(state, facilityId);
        if (f is null || !C.Map("ROLE_BY_ID").TryGetValue(roleId, out var role) || !f.Ready || !FacilityAllows(f, role.S("task"))) return 0;
        var use = BuildingUse(state.Staff, facilityId);
        double room = role.S("task") == "security" ? f.Posts - use.Posts : f.Desks - use.Desks;
        return Math.Max(0, Math.Min(room, Math.Floor(state.Cash / RoleHireCost(state, role))));
    }

    public static GameState HireMany(GameState state, int facilityId, string roleId, double n)
    {
        var g = state;
        for (int i = 0; i < n; i++)
        {
            var next = HireRole(g, facilityId, roleId);
            if (ReferenceEquals(next, g)) break;
            g = next;
        }
        if (ReferenceEquals(g, state)) return g;
        int hired = g.Staff.Count - state.Staff.Count;
        var role = C.Map("ROLE_BY_ID")[roleId];
        return g with { News = AddNews(g, $"Hired {hired} {LowerFirst(hired == 1 ? role.S("name") : role.S("plural"))}.") };
    }

    static string LowerFirst(string t) =>
        t.Length >= 2 && char.IsAsciiLetterUpper(t[0]) && char.IsAsciiLetterLower(t[1]) ? char.ToLowerInvariant(t[0]) + t[1..] : t;

    public static GameState FireMany(GameState state, int facilityId, string roleId, double n)
    {
        var g = state;
        for (int i = 0; i < n; i++) g = FireRole(g, facilityId, roleId);
        int gone = state.Staff.Count - g.Staff.Count;
        if (gone == 0) return g;
        var role = C.Map("ROLE_BY_ID")[roleId];
        return g with { News = AddNews(g, $"Let {gone} {LowerFirst(gone == 1 ? role.S("name") : role.S("plural"))} go.") };
    }

    public static string? WhyNotBuyRack(GameState state, int buildingId)
    {
        var b = state.Buildings.FirstOrDefault(x => x.Id == buildingId);
        if (b is null) return "No such building.";
        if (b.DaysLeft > 0) return "It isn't finished yet.";
        if (b.Racks >= (GetFacility(state, b.Id)?.MaxRacks ?? 0)) return Building(b.Type).D("maxRacks") != 0 ? "No room for another rack here." : "This building can't hold server racks.";
        if (state.Cash < RackCost(state, buildingId)) return "Not enough cash.";
        return null;
    }

    public static double RackCost(GameState state, int buildingId)
    {
        var b = state.Buildings.FirstOrDefault(x => x.Id == buildingId);
        return (b is not null ? Building(b.Type).N("rackCost") : null) ?? C.Num("RACK_COST");
    }

    // ---------- Headquarters ----------

    public static Building HqBuilding(GameState state) => state.Buildings.FirstOrDefault(b => IsHq(b.Type)) ?? state.Buildings[0];

    public static string? NextHq(GameState state) => HqBuilding(state).Type == "hq" ? null : "hq";

    public static string? WhyNotMoveHq(GameState state)
    {
        var to = NextHq(state);
        if (to is null) return "You already have a headquarters.";
        if (state.Cash < Building(to).D("cost")) return "Not enough cash.";
        return null;
    }

    public static GameState MoveHq(GameState state)
    {
        var to = NextHq(state);
        if (to is null || WhyNotMoveHq(state) is not null) return state;
        var def = Building(to);
        var from = HqBuilding(state);
        double upkeep = def.D("upkeep");
        return state with
        {
            Cash = state.Cash - def.D("cost"),
            Buildings = state.Buildings.Select(b => b.Id == from.Id ? b with { Type = to } : b).ToList(),
            News = AddNews(state, $"{state.CompanyName} moved into {(to == "hq" ? "a real headquarters" : $"a {def.S("name").ToLowerInvariant()}")}.{(upkeep != 0 ? $" Rent is ${Js.Locale(upkeep)} a month." : "")}"),
        };
    }

    public static GameState BuyRack(GameState state, int buildingId)
    {
        if (WhyNotBuyRack(state, buildingId) is not null) return state;
        return state with
        {
            Cash = state.Cash - RackCost(state, buildingId),
            Buildings = state.Buildings.Select(b => b.Id == buildingId ? b with { Racks = b.Racks + 1, Paid = PlacePaid(state, building: b.Id) + RackCost(state, buildingId) } : b).ToList(),
            News = AddNews(state, $"Installed a server rack: room for {C.Num("RACK_SLOTS")} more GPUs."),
        };
    }

    public static bool CanWorkOn(Employee p, string task) => TasksFor(p.Aspect).Contains(task);

    public static GameState AssignEmployee(GameState state, int employeeId, string? task)
    {
        var p = state.Staff.FirstOrDefault(x => x.Id == employeeId);
        if (p is null || (task is not null && !CanWorkOn(p, task))) return state;
        var f = GetFacility(state, p.Building);
        if (f is not null && !FacilityAllows(f, task)) return state;
        var others = state.Staff.Where(x => x.Id != employeeId).ToList();
        if (f is not null && (task == "security") != (p.Task == "security") && !HasRoom(f, others, task)) return state;
        return state with { Staff = state.Staff.Select(x => x.Id == employeeId ? x with { Task = task } : x).ToList() };
    }

    public static string? WhyNotAssign(GameState state, int employeeId, string? task)
    {
        var p = state.Staff.FirstOrDefault(x => x.Id == employeeId);
        if (p is null) return "No such person.";
        if (task is not null && !CanWorkOn(p, task)) return "Not their specialty.";
        var f = GetFacility(state, p.Building);
        if (f is not null && !FacilityAllows(f, task)) return $"Nobody in the {f.Name} can do that.";
        return ReferenceEquals(AssignEmployee(state, employeeId, task), state) ? "No free desk or post for that in their building." : null;
    }

    public static GameState AddWorker(GameState state, string task)
    {
        var idle = state.Staff.Where(x => x.Task is null && CanWorkOn(x, task)).Sorted(Ts.By<Employee>((a, b) => b.Level - a.Level));
        foreach (var p in idle)
        {
            var next = AssignEmployee(state, p.Id, task);
            if (!ReferenceEquals(next, state)) return next;
        }
        return state;
    }

    public static GameState RemoveWorker(GameState state, string task)
    {
        var p = state.Staff.Where(x => x.Task == task).Sorted(Ts.By<Employee>((a, b) => a.Level - b.Level)).FirstOrDefault();
        return p is not null ? AssignEmployee(state, p.Id, null) : state;
    }

    public static GameState FireEmployee(GameState state, int employeeId) => state with { Staff = state.Staff.Where(x => x.Id != employeeId).ToList() };

    static string? FirstTask(string aspect) => TasksFor(aspect).FirstOrDefault();

    public static string? WhyNotHireCandidate(GameState state, int candidateId)
    {
        var c = state.Candidates.FirstOrDefault(x => x.Id == candidateId);
        if (c is null) return "This lead has gone cold.";
        if (c.Kind == "elite") return WhyNotHireElite(state, c.EliteId!, c.Free ?? false);
        if (FindSeat(Facilities(state), state.Staff, FirstTask(c.Aspect!)) is null) return "No free desk for them. Build more on your campus, or let someone go.";
        if (state.Cash < RoleHireCost(state, RoleFor(FirstTask(c.Aspect!), c.Level ?? 2))) return "Not enough cash.";
        return null;
    }

    public static GameState HireCandidate(GameState state, int candidateId)
    {
        var c = state.Candidates.FirstOrDefault(x => x.Id == candidateId);
        if (c is null || WhyNotHireCandidate(state, candidateId) is not null) return state;
        if (c.Kind == "elite") return HireElite(state, c.EliteId!, c.Free ?? false);
        string? task = FirstTask(c.Aspect!);
        var seat = FindSeat(Facilities(state), state.Staff, task);
        var role = RoleFor(task, c.Level ?? 2);
        var p = new Employee { Id = state.NextPersonId, Aspect = c.Aspect!, Level = role.I("level"), Task = task, Days = 0, Building = seat?.Id ?? 0 };
        return state with
        {
            Cash = state.Cash - RoleHireCost(state, role),
            Staff = state.Staff.Plus(p),
            NextPersonId = state.NextPersonId + 1,
            Candidates = state.Candidates.Where(x => x.Id != candidateId).ToList(),
        };
    }

    public static GameState PassOnCandidate(GameState state, int candidateId) => state with { Candidates = state.Candidates.Where(c => c.Id != candidateId).ToList() };

    // ---------- Executive skills ----------

    static string BestTaskFor(string eliteId)
    {
        if (eliteId == COVERT_SPY) return "recon";
        C.Map("ELITE_BY_ID").TryGetValue(eliteId, out var e);
        return C.List("TASKS").Select(t => t.Id).Sorted(Ts.By<string>((x, y) => e is not null ? SkillAt(e, y) - SkillAt(e, x) : 0))[0];
    }

    public static double TaskSkill(GameState state, string eliteId, string task) =>
        C.Map("ELITE_BY_ID").TryGetValue(eliteId, out var e) ? SkillAt(e, task) : 0;

    public static bool Qualifies(GameState state, string eliteId, Obj pos)
    {
        var tasks = pos.Strs("tasks");
        if (pos.N("minSkill") is double min) return tasks.Any(t => TaskSkill(state, eliteId, t) >= min);
        int have = tasks.Count(t => TaskSkill(state, eliteId, t) >= 3);
        return have >= Math.Ceiling(tasks.Count / 2.0) || (tasks.Count == 1 && TaskSkill(state, eliteId, tasks[0]) >= 1);
    }

    public static string? Holder(GameState state, string positionId) =>
        state.Elites.FirstOrDefault(id => state.Positions.TryGetValue(id, out var p) && p == positionId);

    public static string? WhyNotPosition(GameState state, string eliteId, string positionId)
    {
        if (!C.Map("POSITION_BY_ID").TryGetValue(positionId, out var pos)) return "No such position.";
        if (!Qualifies(state, eliteId, pos)) return "Doesn't have the skills for it.";
        var current = Holder(state, positionId);
        if (pos.B("unique") && current is not null && current != eliteId) return $"{C.Map("ELITE_BY_ID")[current].S("name")} holds it.";
        return null;
    }

    public static GameState SetPosition(GameState state, string eliteId, string? positionId)
    {
        if (!state.Elites.Contains(eliteId) || (positionId is not null && WhyNotPosition(state, eliteId, positionId) is not null)) return state;
        return state with { Positions = state.Positions.With(eliteId, positionId) };
    }

    public static double EliteContribution(GameState state, string eliteId, string task)
    {
        if (state.EliteTask.GetValueOrDefault(eliteId) != task) return 0;
        C.Map("POSITION_BY_ID").TryGetValue(state.Positions.GetValueOrDefault(eliteId) ?? "", out var pos);
        return TaskSkill(state, eliteId, task) * (pos is not null && pos.Strs("tasks").Contains(task) ? pos.D("mult") : 1);
    }

    public static string? WhyNotEliteTask(GameState state, string eliteId, string task)
    {
        if (!state.Elites.Contains(eliteId)) return "Not on your team.";
        if (TaskSkill(state, eliteId, task) < 1) return "Doesn't have the skills for it.";
        return null;
    }

    public static GameState SetEliteTask(GameState state, string eliteId, string? task)
    {
        if (task is not null && WhyNotEliteTask(state, eliteId, task) is not null) return state;
        return state with { EliteTask = state.EliteTask.With(eliteId, task), EliteLoans = state.EliteLoans.Without(eliteId) };
    }

    public static GameState LendElite(GameState state, string eliteId, string task)
    {
        string? prev = state.EliteTask.GetValueOrDefault(eliteId);
        var old = state.EliteLoans.GetValueOrDefault(eliteId);
        var next = SetEliteTask(state, eliteId, task);
        if (ReferenceEquals(next, state)) return state;
        return next with { EliteLoans = next.EliteLoans.With(eliteId, new EliteLoan { From = old is not null ? old.From : prev, To = task }) };
    }

    public static GameState ReturnElite(GameState state, string eliteId)
    {
        var loan = state.EliteLoans.GetValueOrDefault(eliteId);
        return SetEliteTask(state, eliteId, loan?.From);
    }

    public static GameState ReturnLoans(GameState state, string task)
    {
        var o = state;
        foreach (var (id, loan) in state.EliteLoans)
        {
            if (loan.To != task) continue;
            if (o.EliteTask.GetValueOrDefault(id) == task && o.Elites.Contains(id))
            {
                o = SetEliteTask(o, id, loan.From);
                if (o.EliteTask.GetValueOrDefault(id) != loan.From) o = SetEliteTask(o, id, null);
            }
            else o = o with { EliteLoans = o.EliteLoans.Without(id) };
        }
        return o;
    }

    /// <summary>Wraps an operation so that, when it goes ahead, talent lent to its kind of work goes back.</summary>
    static GameState ReturnsLoans(string task, GameState state, Func<GameState, GameState> fn)
    {
        var o = fn(state);
        return ReferenceEquals(o, state) ? state : ReturnLoans(o, task);
    }

    // ---------- Levels ----------

    public static double LevelFromXp(double xp) => Math.Floor((1 + Math.Sqrt(1 + Math.Max(0, xp) / 12.5)) / 2);

    public static double XpForLevel(double level) => 50 * level * (level - 1);

    public static double TaskLevel(GameState state, string task) => LevelFromXp(state.Xp.Get(task));

    public static double MlLevel(GameState state) => TaskLevel(state, "ml");

    public static double AlignLevel(GameState state) => TaskLevel(state, "alignment");

    public sealed record Perks(double Data, double Training, double IncidentShield, double Valuation, double Recruit);

    public static Perks LevelPerks(GameState state) =>
        new(AlgoProduct(state, "dataMult"), 1, AlgoProduct(state, "approvalShield"), AlgoProduct(state, "valuationMult"), 1);

    public static string? LevelPerkText(GameState state, string task)
    {
        var p = LevelPerks(state);
        static string Pct(double x) => $"{Js.Str(Js.Round((x - 1) * 100))}%";
        return task switch
        {
            "research" => "Researchers earn points in whichever skill you put them on (the Research operation).",
            "ml" => $"Models ×{Js.ToFixed(1 + 0.08 * (MlLevel(state) - 1), 2)} smarter. Running ahead of alignment raises misalignment risk.",
            "alignment" => "Higher expected alignment and lower misalignment risk.",
            "data" => $"+{Pct(p.Data * DataTeamMult(state))} data from each data operation.",
            "training" => $"Training runs go {Pct(p.Training)} faster.",
            "pr" => $"Incidents cost {Js.Str(Js.Round((1 - p.IncidentShield) * 100))}% less approval.",
            "fundraising" => $"Investor offers +{Pct(p.Valuation)}.",
            "recruiting" => $"+{Pct(p.Recruit)} chance a week of finding talent.",
            "security" => $"Blocks {Js.Str(Js.Round(SecurityDefense(state) * 100))}% of sabotage attempts at today's effort.",
            "law" => $"+{Js.Str(Js.Round(LawDefense(state)))} defense at trial, and government cases grow {Js.Str(Js.Round((1 - LawShield(state)) * 100))}% slower.",
            "recon" => $"Your spies are {Js.Str(Js.Round(Math.Min(0.15, Effort(state).Get("recon") * 0.01) * 100))}% likelier to get in and out unseen.",
            "product" => "Earns Market points: features, serving, pricing and deals.",
            "policy" => "Earns Trust and Policy points and raises your standing with the government.",
            _ => null,
        };
    }

    public static double MisalignRisk(GameState state, List<string>? algorithms = null)
    {
        double gap = MlLevel(state) - AlignLevel(state);
        double b = gap <= 0 ? 0.02 : Math.Min(0.9, 0.02 + 0.12 * gap);
        return Math.Min(0.95, b * AlgorithmRiskMult(state) * ChosenProduct(algorithms ?? [], "riskMult"));
    }

    public static double BaseAlignment(GameState state) => Js.Round(Math.Max(5, Math.Min(60, 40 + 8 * (AlignLevel(state) - MlLevel(state)))));

    static double HiddenAlignment(double facade, double roll) => Math.Min(facade, 5 + Js.Round(roll * 1000) % 20);

    // ---------- AI employees ----------

    const double AI_USERS_EACH = 500_000;
    public static readonly string[] AI_TASKS = ["ml", "alignment", "data", "training", "security"];

    public static double AiSkill(Model m) => 3 * Math.Pow(ToIq(m.Score) / 100, 2);

    public static readonly string[] AI_FIELDS = ["ml", "alignment", "data", "security", "marketing", "buildings", "frontier", "trust", "market", "covert", "commons", "science"];

    public static readonly Dictionary<string, double> AI_APTITUDE = new()
    {
        ["ml"] = 1, ["alignment"] = 0.6, ["data"] = 1.2, ["security"] = 0.9, ["marketing"] = 0.9, ["buildings"] = 0.3,
        ["frontier"] = 1, ["trust"] = 0.6, ["market"] = 1, ["covert"] = 0.5, ["commons"] = 0.8, ["science"] = 1.2,
    };

    public static readonly Dictionary<string, string> FIELD_TASK = new()
    {
        ["ml"] = "ml", ["alignment"] = "alignment", ["data"] = "data", ["security"] = "security", ["marketing"] = "pr", ["trust"] = "policy", ["market"] = "product", ["covert"] = "recon",
    };

    public static readonly Dictionary<string, Dictionary<string, double>> FIELD_SOURCES = new()
    {
        ["ml"] = new() { ["ml"] = 1 },
        ["alignment"] = new() { ["alignment"] = 1 },
        ["data"] = new() { ["data"] = 1 },
        ["security"] = new() { ["security"] = 1 },
        ["marketing"] = new() { ["pr"] = 1, ["fundraising"] = 0.6, ["law"] = 0.4, ["product"] = 0.2 },
        ["buildings"] = new() { ["training"] = 0.4, ["data"] = 0.2, ["security"] = 0.3 },
        ["frontier"] = new() { ["ml"] = 0.4, ["training"] = 0.6 },
        ["trust"] = new() { ["policy"] = 1, ["law"] = 0.6, ["alignment"] = 0.5 },
        ["market"] = new() { ["product"] = 1, ["fundraising"] = 0.5, ["pr"] = 0.3 },
        ["covert"] = new() { ["recon"] = 1, ["security"] = 0.2, ["recruiting"] = 0.2 },
        ["commons"] = new() { ["ml"] = 0.2, ["alignment"] = 0.2 },
        ["science"] = new(),
    };

    public static readonly string[] STARTING_FIELDS = ["ml", "data", "buildings", "frontier", "trust", "market", "covert", "commons"];

    static bool HasWorker(GameState state, string task) =>
        state.Staff.Any(p => p.Task == task) || state.Elites.Any(id => state.EliteTask.GetValueOrDefault(id) == task);

    public sealed record FieldUnlock(string Text, Func<GameState, bool> Open);

    static bool FrontierLab(string type) => C.Strs("FRONTIER_LABS").Contains(type);

    public static readonly Dictionary<string, FieldUnlock> FIELD_UNLOCK = new()
    {
        ["alignment"] = new("Hire a researcher to open Alignment.", s => HasWorker(s, "research") || HasWorker(s, "alignment")),
        ["marketing"] = new("Build a Sales and Marketing center, or hire a lawyer or financial manager, to open Business.", s => s.Buildings.Any(b => b.Type == "marketing_pod" && b.DaysLeft == 0) || HasWorker(s, "law") || HasWorker(s, "fundraising")),
        ["security"] = new("Hire a security specialist to open Security.", s => HasWorker(s, "security")),
        ["science"] = new("Build a frontier lab (biology, physics, robotics or a chip foundry) to open Science.", s => s.Buildings.Any(b => FrontierLab(b.Type) && b.DaysLeft == 0)),
    };

    public static double LabScience(GameState state)
    {
        int labs = state.Buildings.Count(b => FrontierLab(b.Type) && b.DaysLeft == 0);
        var best = BestModel(state);
        return labs * LAB_SCIENCE * (best is not null ? Math.Max(1, ToIq(best.Score) / 150) : 1);
    }

    public const double LAB_SCIENCE = 2_000_000;

    public static bool FieldOpen(GameState state, string field) =>
        STARTING_FIELDS.Contains(field) || state.FieldsOpen.Contains(field) || (FIELD_UNLOCK.TryGetValue(field, out var u) && u.Open(state));

    public static bool MarketingCenterOpen(GameState state) => state.Buildings.Any(b => b.Type == "marketing_pod" && b.DaysLeft == 0);
}
