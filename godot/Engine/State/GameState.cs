// The game state, field for field the GameState of src/engine/game.ts (and the types it holds from
// agi.ts and strategy.ts), so it serialises to the same JSON as the web version's saves.
//
// Conventions for the port:
// - TypeScript string unions stay strings (constants in Ids.cs), so JSON and comparisons match.
// - number is double, except ids, counters and indices, which are int (the round-trip test fails if
//   one of those ever holds a fraction).
// - Every type is a record with settable properties: `s with { Cash = 1 }` is `{ ...s, cash: 1 }`,
//   and `next.Buildings = ...` is `next.buildings = ...`. Lists are replaced, never changed in place,
//   when the state they belong to may be shared (the TypeScript engine never mutates a state it was given).
// - Records compare by reference, like JavaScript objects (`a === b`, indexOf, includes), not by value.
// - [Opt] marks fields that are optional (`name?:`) in TypeScript.

namespace Singularity.Engine.State;

public sealed record GameState
{
    public bool Equals(GameState? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string StartId { get; set; } = "";
    public bool Bootstrap { get; set; }
    public bool Incorporated { get; set; }
    public bool TookUniData { get; set; }
    public bool StoleGpus { get; set; }
    public string? CampusCardUntil { get; set; }
    public List<CampusSite> Campuses { get; set; } = [];
    public Dictionary<string, RivalIntel> RivalIntel { get; set; } = [];
    public Dictionary<string, string> RivalHit { get; set; } = [];
    public Investigation? Investigation { get; set; }
    public GovCase? GovCase { get; set; }
    public string? GovQuietUntil { get; set; }
    public double ChipDesign { get; set; }
    public int Immortality { get; set; }
    public string FounderName { get; set; } = "";
    public string CompanyName { get; set; } = "";
    public string Date { get; set; } = "";
    public int Seed { get; set; }
    public double Cash { get; set; }
    public double Overhead { get; set; }
    public double Gpus { get; set; }
    public double Approval { get; set; }
    public double Scrutiny { get; set; }
    public double AiUsers { get; set; }
    public double RevenueToday { get; set; }
    public double Data { get; set; }
    public Dictionary<string, double> Xp { get; set; } = [];
    public Dictionary<string, double> Points { get; set; } = [];
    public double Land { get; set; }
    public List<Building> Buildings { get; set; } = [];
    public int NextBuildingId { get; set; }
    public List<Employee> Staff { get; set; } = [];
    public int NextPersonId { get; set; }
    public List<string> Elites { get; set; } = [];
    public Dictionary<string, string?> Positions { get; set; } = [];
    public Dictionary<string, string?> EliteTask { get; set; } = [];
    public List<ScrutinyEvent> ScrutinyLog { get; set; } = [];
    public List<PublicEvent> PublicLog { get; set; } = [];
    public Dictionary<string, EliteLoan> EliteLoans { get; set; } = [];
    public Dictionary<string, Dictionary<string, double>> EliteXp { get; set; } = [];
    public List<Candidate> Candidates { get; set; } = [];
    public List<string> Algorithms { get; set; } = [];
    public List<Model> Models { get; set; } = [];
    public int? DeployedModelId { get; set; }
    public double ResearchGpus { get; set; }
    public Dictionary<string, double> AiSplit { get; set; } = [];
    public Dictionary<string, double> ResearchSplit { get; set; } = [];
    public double DataGatherers { get; set; }
    public Dictionary<int, double> GpuHome { get; set; } = [];
    public string AiTask { get; set; } = "";
    public Dictionary<string, string> RivalDates { get; set; } = [];
    public List<string> EventsFired { get; set; } = [];
    public Rental? Rental { get; set; }
    public Dictionary<string, double> PaidTo { get; set; } = [];
    public TrainingRun? Training { get; set; }
    public int FundingStage { get; set; }
    public Raise? Raising { get; set; }
    public List<Owner> Owners { get; set; } = [];
    public Ipo? Ipo { get; set; }
    public bool IsPublic { get; set; }
    public List<Farm> Farms { get; set; } = [];
    public List<ChipBatch> Chips { get; set; } = [];
    public double ChipsLeft { get; set; }
    public double ChipShock { get; set; }
    public List<Popup> Popups { get; set; } = [];
    public List<Twid> Twids { get; set; } = [];
    public List<string> TwidsUsed { get; set; } = [];
    public int NextTwidId { get; set; }
    public List<PhoneText> Texts { get; set; } = [];
    public double TwidRate { get; set; }
    public int ExStage { get; set; }
    public string? ExNext { get; set; }
    public string GrampaAfter { get; set; } = "";
    public List<RaisedRecord> Raised { get; set; } = [];
    public List<NewsItem> News { get; set; } = [];
    public List<NewsItem> Moves { get; set; } = [];
    public Hq Hq { get; set; } = new();
    public List<string> ObjectivesDone { get; set; } = [];
    public Race Race { get; set; } = new();
    public GameOver? GameOver { get; set; }
    public Dictionary<string, string> PoachReady { get; set; } = [];
    public List<Agent> Agents { get; set; } = [];
    public List<Mole> Moles { get; set; } = [];
    public Scrape? Scrape { get; set; }
    public List<Campaign> Campaigns { get; set; } = [];
    public List<RivalCampaign> RivalCampaigns { get; set; } = [];
    public ArenaInfo? Arena { get; set; }
    public Dictionary<string, RivalRep> RivalRep { get; set; } = [];
    public Dictionary<string, string> RivalGrudge { get; set; } = [];
    public Dictionary<string, string> ReadyOn { get; set; } = [];
    public int? BankruptDays { get; set; }
    public List<string> FieldsOpen { get; set; } = [];
    public List<string> BranchesOpen { get; set; } = [];
    // after AGI (agi.ts)
    public List<RsiSlot> Rsi { get; set; } = [];
    public List<AlignJob> Aligning { get; set; } = [];
    public List<Rogue> Rogues { get; set; } = [];
    public List<string> TakenLabs { get; set; } = [];
    public double Robots { get; set; }
    public double RobotFactories { get; set; }
    public War? War { get; set; }
    public bool GovFallen { get; set; }
    public BioState Bio { get; set; } = new();
    public Goo? Goo { get; set; }
    public MatrixRun? Matrix { get; set; }
    [Opt] public List<ArenaHit>? ArenaHits { get; set; }
    public StratState Strat { get; set; } = new();
}

public sealed record Building
{
    public bool Equals(Building? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Type { get; set; } = "";
    public int Plot { get; set; }
    public int Campus { get; set; }
    public double DaysLeft { get; set; }
    public double Racks { get; set; }
    public int Tier { get; set; }
    public double UpgradeDays { get; set; }
    [Opt] public double? Paid { get; set; }
}

public sealed record CampusSite
{
    public bool Equals(CampusSite? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Size { get; set; } = "";
    public string City { get; set; } = "";
    [Opt] public string? State { get; set; }
    [Opt] public int? Owned { get; set; }
}

/// <summary>A person your recruiters found: kind "elite" (EliteId, Free) or "employee" (Aspect, Level).</summary>
public sealed record Candidate
{
    public bool Equals(Candidate? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Kind { get; set; } = "";
    public int Id { get; set; }
    [Opt] public string? EliteId { get; set; }
    [Opt] public bool? Free { get; set; }
    [Opt] public string? Aspect { get; set; }
    [Opt] public int? Level { get; set; }
    public string Expires { get; set; } = "";
}

public sealed record Employee
{
    public bool Equals(Employee? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Aspect { get; set; } = "";
    public int Level { get; set; }
    public string? Task { get; set; }
    public double Days { get; set; }
    public int Building { get; set; }
}

public sealed record NewsItem
{
    public bool Equals(NewsItem? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    public string Text { get; set; } = "";
}

public sealed record Model
{
    public bool Equals(Model? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Name { get; set; } = "";
    public double Score { get; set; }
    public double Incidents { get; set; }
    public double Alignment { get; set; }
    public string TrainedOn { get; set; } = "";
    public bool Released { get; set; }
    public bool Misaligned { get; set; }
    public List<string> Features { get; set; } = [];
    public string Size { get; set; } = "";
    public double Serving { get; set; }
    public string Stage { get; set; } = "";
    public double Facade { get; set; }
    public double Risk { get; set; }
    public double Roll { get; set; }
    public double? Tested { get; set; }
    public bool Flagged { get; set; }
    public List<string> Post { get; set; } = [];
    public double Rounds { get; set; }
    public bool Quantized { get; set; }
    public double Users { get; set; }
    [Opt] public double? AlignedAt { get; set; }
    [Opt] public bool? Open { get; set; }
    [Opt] public bool? Certified { get; set; }
    [Opt] public double? Price { get; set; }
    [Opt] public bool? AutoServe { get; set; }
}

/// <summary>
/// Some fields of a Model (TypeScript: Partial&lt;Model&gt;), as a post-training protocol's outcome. Kept as JSON,
/// because a field set to null (tested: null) must still override when it's applied, as a spread does.
/// </summary>
[System.Text.Json.Serialization.JsonConverter(typeof(ModelPatchConverter))]
public sealed class ModelPatch
{
    public System.Text.Json.Nodes.JsonObject Fields { get; init; } = [];

    public double? Num(string key) => Fields[key] is System.Text.Json.Nodes.JsonValue v && v.TryGetValue(out double d) ? d : null;

    /// <summary><c>{ ...m, ...patch }</c></summary>
    public Model ApplyTo(Model m)
    {
        var o = System.Text.Json.JsonSerializer.SerializeToNode(m, StateJson.Options)!.AsObject();
        foreach (var (k, v) in Fields) o[k] = v?.DeepClone();
        return System.Text.Json.JsonSerializer.Deserialize<Model>(o, StateJson.Options)!;
    }
}

public sealed class ModelPatchConverter : System.Text.Json.Serialization.JsonConverter<ModelPatch>
{
    public override ModelPatch Read(ref System.Text.Json.Utf8JsonReader reader, Type typeToConvert, System.Text.Json.JsonSerializerOptions options) =>
        new() { Fields = System.Text.Json.Nodes.JsonNode.Parse(ref reader)!.AsObject() };

    public override void Write(System.Text.Json.Utf8JsonWriter writer, ModelPatch value, System.Text.Json.JsonSerializerOptions options) =>
        value.Fields.WriteTo(writer);
}

public sealed record TrainingPlan
{
    public bool Equals(TrainingPlan? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Size { get; set; } = "";
    public double Gpus { get; set; }
    public double Data { get; set; }
    public double Passes { get; set; }
    public List<string> Algorithms { get; set; } = [];
}

public sealed record TrainingRun
{
    public bool Equals(TrainingRun? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Name { get; set; } = "";
    public TrainingPlan Plan { get; set; } = new();
    public double Days { get; set; }
    public double DaysLeft { get; set; }
    public double BaseScore { get; set; }
    public double Alignment { get; set; }
    public double Risk { get; set; }
    public List<string> Features { get; set; } = [];
    public double TeamEffort { get; set; }
    public string Kind { get; set; } = "";
    [Opt] public int? ModelId { get; set; }
    [Opt] public string? Protocol { get; set; }
    [Opt] public ModelPatch? Outcome { get; set; }
}

public sealed record Farm
{
    public bool Equals(Farm? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Kind { get; set; } = "";
    public int? Site { get; set; }
    public int? Campus { get; set; }
    public int? Plot { get; set; }
    public double DaysLeft { get; set; }
    public FarmUpgrade? Upgrade { get; set; }
    [Opt] public double? Paid { get; set; }
}

public sealed record FarmUpgrade
{
    public bool Equals(FarmUpgrade? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Kind { get; set; } = "";
    public double DaysLeft { get; set; }
}

public sealed record ChipBatch
{
    public bool Equals(ChipBatch? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Gen { get; set; }
    public double Count { get; set; }
    [Opt] public double? Boost { get; set; }
    [Opt] public double? Paid { get; set; }
}

public sealed record Popup
{
    public bool Equals(Popup? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Title { get; set; } = "";
    public string Text { get; set; } = "";
    public string Kind { get; set; } = "";
    [Opt] public string? Paper { get; set; }
    [Opt] public string? Deck { get; set; }
    [Opt] public string? From { get; set; }
    [Opt] public List<string>? Paragraphs { get; set; }
    [Opt] public string? Signoff { get; set; }
    [Opt] public double? Cash { get; set; }
    [Opt] public string? Style { get; set; }
}

public sealed record Investigation
{
    public bool Equals(Investigation? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Opens { get; set; } = "";
    public double Progress { get; set; }
    public double Noted { get; set; }
    public string? Watching { get; set; }
    public double Trails { get; set; }
    public Trial? Trial { get; set; }
    public string? Closed { get; set; }
}

public sealed record Trial
{
    public bool Equals(Trial? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double DaysLeft { get; set; }
    public double Evidence { get; set; }
    public int Lawyer { get; set; }
}

public sealed record GovCase
{
    public bool Equals(GovCase? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Agent { get; set; } = "";
    public string Opened { get; set; } = "";
    public string Ends { get; set; } = "";
    public string LastHarm { get; set; } = "";
    public double Amenable { get; set; }
    public double Price { get; set; }
    public bool Intel { get; set; }
    [Opt] public double? WarnedAt { get; set; }
    [Opt] public double? Progress { get; set; }
    [Opt] public double? LowDays { get; set; }
    [Opt] public bool? Warned { get; set; }
}

public sealed record ScrutinyEvent
{
    public bool Equals(ScrutinyEvent? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    public string Text { get; set; } = "";
    public double Amount { get; set; }
    public string Kind { get; set; } = "";
}

public sealed record PublicEvent
{
    public bool Equals(PublicEvent? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    public string Model { get; set; } = "";
    public string Text { get; set; } = "";
    public double Approval { get; set; }
    public string Kind { get; set; } = "";
}

public sealed record Scrape
{
    public bool Equals(Scrape? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Lead { get; set; } = "";
    public double Staff { get; set; }
    public string Since { get; set; } = "";
}

public sealed record Agent
{
    public bool Equals(Agent? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Rival { get; set; } = "";
    public string Since { get; set; } = "";
}

public sealed record Mole
{
    public bool Equals(Mole? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Rival { get; set; } = "";
    public string Since { get; set; } = "";
}

public sealed record Campaign
{
    public bool Equals(Campaign? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Kind { get; set; } = "";
    public string Lead { get; set; } = "";
    public double Staff { get; set; }
    public double Budget { get; set; }
    public string Since { get; set; } = "";
    [Opt] public string? Target { get; set; }
    [Opt] public bool? Exposed { get; set; }
}

public sealed record PeerBest
{
    public bool Equals(PeerBest? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Name { get; set; } = "";
    public double Score { get; set; }
}

public sealed record PeerLab
{
    public bool Equals(PeerLab? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Color { get; set; } = "";
    public PeerBest? Best { get; set; }
    public double Pull { get; set; }
    public double Users { get; set; }
    public double Approval { get; set; }
    public double Valuation { get; set; }
    public bool Out { get; set; }
    [Opt] public double? Top { get; set; }
    [Opt] public double? Robots { get; set; }
    [Opt] public Charter? Charter { get; set; }
    [Opt] public bool? Shown { get; set; }
    [Opt] public Dictionary<string, double>? Pulls { get; set; }
    [Opt] public double? OpenBest { get; set; }
    [Opt] public bool? CommonsFloor { get; set; }
    [Opt] public double? OpenUsers { get; set; }
    [Opt] public double? Standing { get; set; }
    [Opt] public double? Scrutiny { get; set; }
    [Opt] public double? Security { get; set; }
    [Opt] public double? Points { get; set; }
    [Opt] public double? Data { get; set; }
    [Opt] public double? Cash { get; set; }
    [Opt] public bool? Training { get; set; }
    [Opt] public bool? Honeypot { get; set; }
}

public sealed record ArenaInfo
{
    public bool Equals(ArenaInfo? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Self { get; set; } = "";
    public List<PeerLab> Peers { get; set; } = [];
    public List<string> Taken { get; set; } = [];
    [Opt] public double? Smear { get; set; }
}

public sealed record RivalCampaign
{
    public bool Equals(RivalCampaign? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Rival { get; set; } = "";
    public string Kind { get; set; } = "";
    public double DaysLeft { get; set; }
    public double Power { get; set; }
}

public sealed record RivalRep
{
    public bool Equals(RivalRep? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double Approval { get; set; }
}

public sealed record Owner
{
    public bool Equals(Owner? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Kind { get; set; } = "";
    public double Share { get; set; }
}

public sealed record Raise
{
    public bool Equals(Raise? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Round { get; set; }
    public double Amount { get; set; }
    public double Valuation { get; set; }
    public double DaysLeft { get; set; }
}

public sealed record RivalIntel
{
    public bool Equals(RivalIntel? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    [Opt] public string? Lab { get; set; }
    [Opt] public string? Datacenter { get; set; }
    [Opt] public List<TalentIntel>? Talent { get; set; }
    [Opt] public double? InternalIq { get; set; }
    [Opt] public bool? Evidence { get; set; }
    [Opt] public bool? Tipped { get; set; }
}

public sealed record TalentIntel
{
    public bool Equals(TalentIntel? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Id { get; set; } = "";
    public bool Poachable { get; set; }
    public double Price { get; set; }
}

public sealed record Twid
{
    public bool Equals(Twid? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string Author { get; set; } = "";
    public string Text { get; set; } = "";
    public string Date { get; set; } = "";
    public double Likes { get; set; }
    public double Retwids { get; set; }
}

public sealed record PhoneText
{
    public bool Equals(PhoneText? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Id { get; set; }
    public string From { get; set; } = "";
    public string Text { get; set; } = "";
    public string Date { get; set; } = "";
}

public sealed record EliteLoan
{
    public bool Equals(EliteLoan? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string? From { get; set; }
    public string To { get; set; } = "";
}

public sealed record Rental
{
    public bool Equals(Rental? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string RivalId { get; set; } = "";
    public double Copies { get; set; }
}

public sealed record Ipo
{
    public bool Equals(Ipo? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double DaysLeft { get; set; }
    public double Amount { get; set; }
    public double Valuation { get; set; }
}

public sealed record RaisedRecord
{
    public bool Equals(RaisedRecord? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int Round { get; set; }
    public double Amount { get; set; }
    public double Valuation { get; set; }
    public string Date { get; set; } = "";
}

public sealed record Hq
{
    public bool Equals(Hq? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string City { get; set; } = "";
    public double Lon { get; set; }
    public double Lat { get; set; }
}

public sealed record Race
{
    public bool Equals(Race? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Difficulty { get; set; } = "";
    public string SiDate { get; set; } = "";
    public string Lead { get; set; } = "";
    public int Milestones { get; set; }
}

public sealed record GameOver
{
    public bool Equals(GameOver? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    public string Text { get; set; } = "";
    public bool Won { get; set; }
}

public sealed record Goo
{
    public bool Equals(Goo? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double DaysLeft { get; set; }
}

public sealed record MatrixRun
{
    public bool Equals(MatrixRun? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double Days { get; set; }
    public double DaysLeft { get; set; }
}

public sealed record ArenaHit
{
    public bool Equals(ArenaHit? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Lab { get; set; } = "";
    public string Text { get; set; } = "";
}

// ---------- after AGI (agi.ts) ----------

public sealed record RsiSlot
{
    public bool Equals(RsiSlot? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int ModelId { get; set; }
    public double Gpus { get; set; }
}

public sealed record AlignJob
{
    public bool Equals(AlignJob? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public int TargetId { get; set; }
    public int? OverseerId { get; set; }
    public double Days { get; set; }
    public double DaysLeft { get; set; }
}

public sealed record Rogue
{
    public bool Equals(Rogue? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public double Score { get; set; }
    public string From { get; set; } = "";
    public bool Good { get; set; }
    public double Caught { get; set; }
    public string Since { get; set; } = "";
    public bool Hunting { get; set; }
}

public sealed record War
{
    public bool Equals(War? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Target { get; set; } = "";
    public double Days { get; set; }
    public double DaysLeft { get; set; }
    public List<string> Helpers { get; set; } = [];
}

public sealed record BioState
{
    public bool Equals(BioState? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double? Virus { get; set; }
    public bool Vaccine { get; set; }
    public bool Vaccinated { get; set; }
    public BioProject? Project { get; set; }
    public List<Outbreak> Outbreaks { get; set; } = [];
    [Opt] public List<string>? Immune { get; set; }
}

public sealed record BioProject
{
    public bool Equals(BioProject? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Kind { get; set; } = "";
    public double Days { get; set; }
    public double DaysLeft { get; set; }
}

public sealed record Outbreak
{
    public bool Equals(Outbreak? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Lab { get; set; } = "";
    public double Days { get; set; }
    public double DaysLeft { get; set; }
}

// ---------- strategy (strategy.ts) ----------

public sealed record Charter
{
    public bool Equals(Charter? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Main { get; set; } = "";
    public string? Ally { get; set; }
}

public sealed record CharterChange
{
    public bool Equals(CharterChange? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public Charter To { get; set; } = new();
    public string Done { get; set; } = "";
}

public sealed record Bill
{
    public bool Equals(Bill? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Law { get; set; } = "";
    public string By { get; set; } = "";
    public string ByName { get; set; } = "";
    public double Support { get; set; }
    public double Opposition { get; set; }
    public string Ends { get; set; } = "";
}

public sealed record Evidence
{
    public bool Equals(Evidence? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Against { get; set; } = "";
    public string Holder { get; set; } = "";
    public string Text { get; set; } = "";
    public double Weight { get; set; }
    public string Date { get; set; } = "";
}

public sealed record LabMsg
{
    public bool Equals(LabMsg? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string To { get; set; } = "";
    public string From { get; set; } = "";
    public string FromName { get; set; } = "";
    public string Kind { get; set; } = "";
    public double Amount { get; set; }
    public string Text { get; set; } = "";
}

public sealed record BillPush
{
    public bool Equals(BillPush? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double S { get; set; }
    public double O { get; set; }
}

public sealed record VictoryClocks
{
    public bool Equals(VictoryClocks? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double Commons { get; set; }
    public double Puppet { get; set; }
}

public sealed record StratState
{
    public bool Equals(StratState? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public Charter? Charter { get; set; }
    public CharterChange? CharterChange { get; set; }
    public bool Nudged { get; set; }
    public double Standing { get; set; }
    public Dictionary<string, double> RivalStanding { get; set; } = [];
    public List<Bill> Bills { get; set; } = [];
    public List<string> Laws { get; set; } = [];
    public Dictionary<string, string> LawDates { get; set; } = [];
    public string? TreatyBy { get; set; }
    public Dictionary<string, BillPush> BillPush { get; set; } = [];
    public string? WindowUntil { get; set; }
    public List<Evidence> Evidence { get; set; } = [];
    public List<Evidence> Exposure { get; set; } = [];
    public Dictionary<string, double> Stakes { get; set; } = [];
    public Dictionary<string, string> Kompromat { get; set; } = [];
    public Dictionary<string, string> Insiders { get; set; } = [];
    public List<string> Known { get; set; } = [];
    public string? PriceWarUntil { get; set; }
    public string? DealUntil { get; set; }
    public string? RushUntil { get; set; }
    public bool RspBroken { get; set; }
    public bool Poisoned { get; set; }
    public VictoryClocks Victory { get; set; } = new();
    public List<LabMsg> Outbox { get; set; } = [];
    public string? LastBrief { get; set; }
}
