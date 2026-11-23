// game.ts: setting up a new game, and loading saves.
using System.Text.Json;
using System.Text.Json.Nodes;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public static partial class G
{
    /// <summary>A new game from a start (an entry of STARTS, or ARENA_START).</summary>
    public static GameState CreateGame(Obj start, string founderName, string companyName, string difficulty = "easy", int? seedIn = null)
    {
        int seed = seedIn ?? (int)(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() % 2147483647);
        var d = C.Map("DIFFICULTY_BY_ID")[difficulty];
        double dateRoll = Rand.Draw(ref seed);
        string siDate = AddDays(d.S("from"), Math.Floor(dateRoll * YearsBetween(d.S("from"), d.S("to")) * 365.25));
        double leadRoll = Rand.Draw(ref seed);
        var bigThree = C.Strs("BIG_THREE");
        string lead = bigThree[(int)Math.Floor(leadRoll * bigThree.Count)];
        var startBuildings = start.Strs("buildings");
        double gpusIn = start.D("gpus");
        double RACK_SLOTS = C.Num("RACK_SLOTS");
        double hqRacks = Math.Min(C.Map("BUILDINGS")[startBuildings[0]].D("maxRacks"), gpusIn > 0 ? Math.Max(1, Math.Ceiling(gpusIn / RACK_SLOTS)) : 0);
        var buildings = startBuildings.Select((type, i) => new Building { Id = i + 1, Type = type, Plot = i, Campus = 0, DaysLeft = 0, Racks = i == 0 ? hqRacks : 0, Tier = 1, UpgradeDays = 0 }).ToList();
        var staff = new List<Employee>();
        var team = start.O("team");
        var graded = C.Strs("GRADED_TASKS");
        foreach (var t in C.List("TASKS").Select(x => x.Id))
        {
            var counts = team?.Nums(t) ?? [];
            for (int i = 0; i < counts.Count; i++)
            {
                int level = graded.Contains(t) ? i + 1 : RoleFor(t).I("level");
                string task = t is "ml" or "alignment" ? "research" : t;
                for (int k = 0; k < counts[i]; k++)
                    staff.Add(new Employee { Id = staff.Count + 1, Aspect = RoleFor(task, level).S("aspect"), Level = level, Task = task, Days = 0, Building = 0 });
            }
        }
        var homes = new GameState { Buildings = buildings, Farms = [], Staff = staff, Land = 1, NextBuildingId = buildings.Count + 1, Campuses = [] };
        if (gpusIn - hqRacks * RACK_SLOTS > 0) homes.Farms = StartFarms(gpusIn - hqRacks * RACK_SLOTS, TakePlot(homes));
        SettleStaff(homes);
        const double land = 1;
        var elites = start.Strs("elites");
        var eliteXp = new Dictionary<string, Dictionary<string, double>>();
        foreach (var id in elites) eliteXp[id] = InitialXp(id);
        var positions = new Dictionary<string, string?>();
        var eliteTask = new Dictionary<string, string?>();
        foreach (var id in elites)
        {
            positions[id] = start.O("positions")?.Sn(id);
            eliteTask[id] = start.O("work")?.Sn(id) ?? BestTaskFor(id);
        }
        string startDate = start.S("startDate");
        string? placeholder = start.Sn("placeholderCompany");
        string firstName = Ts.FirstWord(founderName);
        int gen = ChipGenAt(startDate);
        var letters = start.Objs("letters");
        return new GameState
        {
            StartId = start.Id,
            Bootstrap = start.B("bootstrap"),
            Incorporated = string.IsNullOrEmpty(placeholder),
            TookUniData = false,
            StoleGpus = false,
            CampusCardUntil = start.Sn("campusCardUntil"),
            Campuses = homes.Campuses,
            RivalIntel = [],
            RivalHit = [],
            Investigation = null,
            GovCase = null,
            GovQuietUntil = null,
            ChipDesign = 0,
            Immortality = 0,
            FounderName = founderName,
            CompanyName = !string.IsNullOrEmpty(placeholder) ? placeholder.Replace("{founder}", firstName.Length > 0 ? firstName : "You") : companyName,
            Date = startDate,
            Seed = seed,
            Cash = start.D("cash"),
            Overhead = start.D("overhead"),
            Gpus = gpusIn * C.List("CHIP_GENS")[gen].D("power"),
            Approval = start.N("approval") ?? 50,
            Scrutiny = start.D("scrutiny"),
            AiUsers = AiUsersOn(startDate),
            RevenueToday = 0,
            Data = start.N("data") ?? 5,
            Xp = MapTasks(_ => 0.0),
            Points = EmptyFieldPoints(),
            Land = land,
            Buildings = homes.Buildings,
            NextBuildingId = homes.NextBuildingId,
            Staff = homes.Staff,
            NextPersonId = homes.Staff.Count + 1,
            Elites = TALENT_ON ? [.. elites] : [],
            Positions = positions,
            EliteTask = eliteTask,
            EliteLoans = [],
            PublicLog = [],
            ScrutinyLog = [],
            EliteXp = eliteXp,
            Candidates = [],
            Algorithms = StartingAlgorithms(start),
            Models = start.Has("startModel") ? [StartingModel(start)] : [],
            DeployedModelId = null,
            ResearchGpus = 0,
            AiSplit = EmptySplit(),
            ResearchSplit = EmptySplit().With("ml", SumTeam(team?.Nums("ml"))).With("alignment", SumTeam(team?.Nums("alignment"))),
            DataGatherers = 0,
            GpuHome = [],
            AiTask = "ml",
            RivalDates = [],
            EventsFired = [],
            Rental = null,
            PaidTo = [],
            Training = null,
            FundingStage = start.I("fundingStage", 0),
            Raising = null,
            Owners = StartingOwners(start, founderName),
            Ipo = null,
            IsPublic = false,
            Farms = homes.Farms,
            Chips = [new ChipBatch { Gen = gen, Count = gpusIn }],
            ChipsLeft = MarketShare(gen),
            ChipShock = 1,
            Twids = [],
            TwidsUsed = [],
            NextTwidId = 1,
            Texts = [],
            TwidRate = 1,
            ExStage = 0,
            ExNext = null,
            GrampaAfter = startDate,
            Popups = letters.Select(l =>
            {
                string Fill(string t) => t.Replace("{founder}", firstName.Length > 0 ? firstName : "you").Replace("{company}", companyName);
                var paragraphs = l.Strs("text").Select(Fill).ToList();
                return new Popup { Kind = "letter", Title = l.S("title"), From = l.Sn("from"), Paragraphs = paragraphs, Signoff = l.Sn("signoff"), Cash = l.N("cash"), Style = l.Sn("style"), Text = string.Join(" ", paragraphs) };
            }).ToList(),
            Raised = [],
            News = [],
            Moves = [],
            Hq = start.O("hq")!.Json.Deserialize<Hq>(StateJson.Options)!,
            ObjectivesDone = [],
            Race = new Race { Difficulty = difficulty, SiDate = siDate, Milestones = 0, Lead = lead },
            GameOver = null,
            Rsi = [],
            Aligning = [],
            Rogues = [],
            TakenLabs = [],
            Robots = 0,
            RobotFactories = 0,
            War = null,
            GovFallen = false,
            Bio = Agi.EmptyBio(),
            Goo = null,
            Matrix = null,
            PoachReady = [],
            Agents = [],
            Moles = [],
            Scrape = null,
            Campaigns = [],
            RivalCampaigns = [],
            Arena = null,
            RivalRep = [],
            RivalGrudge = [],
            ReadyOn = [],
            BankruptDays = null,
            FieldsOpen = [],
            Strat = Strategy.FreshStrat(),
            BranchesOpen = [],
        };
    }

    const double FOUNDING_TEAM_STAKE = 0.08;

    /// <summary>
    /// Read a save, from this version or the web version: anything it doesn't have comes from a fresh game with
    /// the same start, founder and company (upgradeSave). Saves from before version 62 must be opened in the web
    /// version once first, which brings them up to date; the old migrations aren't ported. Null if it can't be played.
    /// </summary>
    public static GameState? UpgradeSave(Obj start, string json)
    {
        try
        {
            var saved = JsonNode.Parse(json)!.AsObject();
            string? date = saved["date"]?.GetValue<string>(), founder = saved["founderName"]?.GetValue<string>(), company = saved["companyName"]?.GetValue<string>();
            if (string.IsNullOrEmpty(date) || string.IsNullOrEmpty(founder) || string.IsNullOrEmpty(company)) return null;
            var fresh = CreateGame(start, founder, company, saved["race"]?["difficulty"]?.GetValue<string>() ?? "medium");
            var merged = JsonNode.Parse(StateJson.Write(fresh))!.AsObject();
            foreach (var (k, v) in saved.ToList())
            {
                var b = merged[k];
                if (b is JsonObject bo && v is JsonObject vo)
                {
                    var m = bo.DeepClone().AsObject();
                    foreach (var (kk, vv) in vo) m[kk] = vv?.DeepClone();
                    merged[k] = m;
                }
                else merged[k] = v?.DeepClone();
            }
            var game = merged.Deserialize<GameState>(StateJson.Options)!;
            Tick(game); // make sure it runs
            return game;
        }
        catch (Exception)
        {
            return null;
        }
    }

    static Model StartingModel(Obj start)
    {
        var sm = start.O("startModel")!;
        double iq = sm.D("iq"), alignment = sm.D("alignment");
        return new Model
        {
            Id = 1, Name = "Prototype", Score = FromIq(iq), Alignment = alignment, Facade = alignment, Risk = 0, Roll = 1, TrainedOn = start.S("startDate"), Released = false, Misaligned = false,
            Size = "s", Serving = 0, Users = 0, Incidents = 0, Features = [], Post = [], Stage = "post", Tested = alignment, Flagged = false, Rounds = 0, Quantized = false,
        };
    }

    static List<Farm> StartFarms(double gpus, (int Campus, int Plot) at)
    {
        if (gpus <= 0) return [];
        var farms = C.List("FARMS");
        var def = farms.FirstOrDefault(f => f.D("racks") * C.Num("RACK_SLOTS") >= gpus) ?? farms[^1];
        return [new Farm { Id = 1, Kind = def.S("kind"), Site = null, Campus = at.Campus, Plot = at.Plot, DaysLeft = 0, Upgrade = null }];
    }

    static (int Campus, int Plot) TakePlot(GameState g)
    {
        bool Taken(int campus, int plot) => g.Buildings.Any(b => b.Campus == campus && b.Plot == plot) || g.Farms.Any(f => f.Campus == campus && f.Plot == plot);
        for (int plot = 0; plot < Math.Min(g.Land, C.Num("MAX_PLOTS")); plot++) if (!Taken(0, plot)) return (0, plot);
        foreach (var c in g.Campuses)
        {
            var size = C.Map("CAMPUS_SIZES")[c.Size];
            int total = size.I("cols") * size.I("rows");
            int owned = c.Owned ?? total;
            for (int plot = 0; plot < owned; plot++) if (!Taken(c.Id, plot)) return (c.Id, plot);
            if (owned < total)
            {
                g.Campuses = g.Campuses.Select(x => x.Id == c.Id ? x with { Owned = owned + 1 } : x).ToList();
                return (c.Id, owned);
            }
        }
        int id = g.Campuses.Aggregate(0, (n, c) => Math.Max(n, c.Id)) + 1;
        g.Campuses = g.Campuses.Plus(NewLot(id, g.Campuses.Count, 1));
        return (id, 0);
    }

    static CampusSite NewLot(int id, int n, int owned)
    {
        var cities = C.Strs("CAMPUS_CITIES");
        string city = n < cities.Count ? cities[n] : $"Campus {id}";
        var parts = city.Split(", ");
        return parts.Length > 1 && parts[1].Length > 0
            ? new CampusSite { Id = id, Size = "lot", City = city, State = parts[1], Owned = owned }
            : new CampusSite { Id = id, Size = "lot", City = city, Owned = owned };
    }

    static List<Owner> StartingOwners(Obj start, string founderName)
    {
        var stakes = start.O("stakes");
        var elites = start.Strs("elites").Where(id => id != "you").Select(id => new Owner
        {
            Id = $"elite:{id}",
            Name = C.Map("ELITE_BY_ID").TryGetValue(id, out var e) ? e.S("name") : id,
            Kind = "elite",
            Share = stakes?.N(id) ?? Math.Max(EliteEquity(id), FOUNDING_TEAM_STAKE),
        }).ToList();
        double pool = C.Num("STARTING_POOL");
        double taken = pool + elites.Aggregate(0.0, (n, o) => n + o.Share);
        return [new Owner { Id = "founder", Name = founderName.Length > 0 ? founderName : "You", Kind = "founder", Share = 1 - taken }, .. elites, new Owner { Id = "pool", Name = "Stock pool for talent", Kind = "pool", Share = pool }];
    }

    static double YearsDays(int fromYear, int toYear) =>
        Js.Round((Dates.EpochMs($"{toYear}-12-31") - Dates.EpochMs($"{fromYear:D4}-01-01")) / 86_400_000);
}
