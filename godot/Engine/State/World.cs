// Vanilla (arena.ts, bot.ts): a world of labs, each with its own GameState.
namespace Singularity.Engine.State;

public sealed record World
{
    public bool Equals(World? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public List<ArenaLab> Labs { get; set; } = [];
    public WorldOver? Over { get; set; }
}

public sealed record WorldOver
{
    public bool Equals(WorldOver? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Date { get; set; } = "";
    public string? Winner { get; set; }
    public string Text { get; set; } = "";
}

public sealed record ArenaLab
{
    public bool Equals(ArenaLab? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Color { get; set; } = "";
    /// <summary>"human" or a bot level ("easy", "medium", "hard").</summary>
    public string Seat { get; set; } = "";
    public Brain? Brain { get; set; }
    public GameState State { get; set; } = new();
}

public sealed record Brain
{
    public bool Equals(Brain? other) => ReferenceEquals(this, other);
    public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);

    public double ReserveMonths { get; set; }
    public double GpuShare { get; set; }
    public Dictionary<string, double> Mix { get; set; } = [];
    public double TrainDays { get; set; }
    public double DataBuy { get; set; }
    public double ReleaseMargin { get; set; }
    public double PostTrain { get; set; }
    public double Focus { get; set; }
    public double AiResearch { get; set; }
    public double Marketing { get; set; }
    public double Safety { get; set; }
    public double ThinkEvery { get; set; }
    [Opt] public string? Style { get; set; }
}
