// agi.ts: after AGI. Recursive self-improvement, alignment, escaped AIs, robots, biology, grey goo, the upload.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;
using static Singularity.Engine.Rules.G;

namespace Singularity.Engine.Rules;

public sealed record HuntRates(double You, double Rivals);

public sealed record BioProjectDef(string Name, double Days, double Cost, string Unlock);

public static class Agi
{
    static double SUPERINTELLIGENCE => C.Num("SUPERINTELLIGENCE");
    static double ASCENSION => C.Num("ASCENSION");

    public static double RSI_RATE => Math.Log(ASCENSION / SUPERINTELLIGENCE) / C.Num("ASCEND_DAYS");
    public const double RSI_REF_GPUS = 2_000_000;
    public const double SAFE_REACH = 1.5;
    public const double OVERSEER_REACH = 2;
    public const double HUMAN_REACH_IQ = 180;

    public static double OutbreakSurvival(GameState state, string lab)
    {
        if (state.Arena is null) return 0.25;
        double mine = ToIq(BestModel(state)?.Score ?? SUPERINTELLIGENCE);
        double theirs = ToIq(LabScore(state, lab));
        return 0.3 + 0.55 * Math.Max(0, Math.Min(1, theirs / Math.Max(1, mine)));
    }

    public static BioState EmptyBio() => new() { Virus = null, Vaccine = false, Vaccinated = false, Project = null, Outbreaks = [] };

    public static bool IsAgi(Model m) => m.Score >= SUPERINTELLIGENCE;

    public static List<Model> AgiModels(GameState state) => state.Models.Where(IsAgi).ToList();

    public static RsiSlot? InRsi(GameState state, int modelId) => state.Rsi.FirstOrDefault(s => s.ModelId == modelId);

    public static AlignJob? AligningJob(GameState state, int modelId) => state.Aligning.FirstOrDefault(j => j.TargetId == modelId);

    public static double RsiGpus(GameState state) => state.Rsi.Aggregate(0.0, (n, s) => n + s.Gpus);

    public static double RsiComputeMult(double gpus) => Math.Min(2, Math.Sqrt(Math.Max(0, gpus) / RSI_REF_GPUS));

    public static double RsiBoost(GameState state) =>
        (state.Algorithms.Contains("rsi") ? 1.5 : 1) * (1 + 0.25 * state.ChipDesign) * (state.Algorithms.Contains("quantumcomp") ? 1.3 : 1);

    public static double RsiRate(GameState state, RsiSlot slot) => RSI_RATE * RsiComputeMult(slot.Gpus) * RsiBoost(state);

    public static double IqDoublingDays(double rate) => rate > 0 ? Math.Log(2) / (0.375 * Math.Log(1 + rate)) : double.PositiveInfinity;

    public static double AlignedIq(Model m) => ToIq(m.AlignedAt ?? Math.Min(m.Score, SUPERINTELLIGENCE));

    public static double OversightLimit(Model m) => AlignedIq(m) * SAFE_REACH;

    public static double DriftDanger(Model m) => Math.Max(0, (ToIq(m.Score) / AlignedIq(m) - 1) / (SAFE_REACH - 1));

    public static double EscapeChance(Model m, bool withHidden = true)
    {
        double d = DriftDanger(m);
        return Math.Min(0.5, 0.002 * Math.Pow(d, 3) * (withHidden && m.Misaligned ? 4 : 1) * (1.5 - m.Alignment / 100));
    }

    public static double ShownEscapeRisk(Model m) => EscapeChance(m with { Alignment = m.Facade }, false);

    public static string? WhyNotRsi(GameState state, int modelId, double gpus)
    {
        var m = state.Models.FirstOrDefault(x => x.Id == modelId);
        if (m is null || !IsAgi(m)) return "Only a model at intelligence 150 or more can improve itself.";
        if (InRsi(state, modelId) is not null) return "It's already improving itself.";
        if (m.Score >= ASCENSION) return "It's as smart as a mind gets. There's nothing left to improve.";
        if (AligningJob(state, modelId) is not null) return "It's being aligned.";
        if (gpus <= 0) return "Give it some GPUs.";
        if (gpus > FreeGpus(state)) return $"Only {Js.Locale(Math.Max(0, Math.Floor(FreeGpus(state))))} GPUs are free.";
        return null;
    }

    public static GameState StartRsi(GameState state, int modelId, double gpus)
    {
        if (WhyNotRsi(state, modelId, gpus) is not null) return state;
        var m = state.Models.First(x => x.Id == modelId);
        return state with { Rsi = state.Rsi.Plus(new RsiSlot { ModelId = modelId, Gpus = Math.Floor(gpus) }), News = AddNews(state, $"{m.Name} has started rewriting itself.") };
    }

    public static GameState SetRsiGpus(GameState state, int modelId, double gpus)
    {
        var slot = InRsi(state, modelId);
        if (slot is null) return state;
        double max = slot.Gpus + Math.Max(0, Math.Floor(FreeGpus(state)));
        double n = Math.Max(1, Math.Min(max, Math.Floor(gpus)));
        return state with { Rsi = state.Rsi.Select(s => s.ModelId == modelId ? s with { Gpus = n } : s).ToList() };
    }

    public static GameState StopRsi(GameState state, int modelId)
    {
        if (InRsi(state, modelId) is null) return state;
        return state with { Rsi = state.Rsi.Where(s => s.ModelId != modelId).ToList() };
    }

    // ---------- Aligning a model ----------

    public static double AlignReach(Model? overseer) => overseer is not null ? ToIq(overseer.Score) * OVERSEER_REACH : HUMAN_REACH_IQ;

    const double SUPERINTELLIGENCE_IQ = 150;

    public static double AlignDays(GameState state, Model target, Model? overseer)
    {
        double b = overseer is not null ? ToIq(overseer.Score) : SUPERINTELLIGENCE_IQ;
        double speed = 1 + Math.Min(2, Effort(state).Get("alignment") * 0.02);
        return Math.Max(5, Js.Round(12 * Math.Pow(ToIq(target.Score) / b, 1.5) / speed));
    }

    public static double AlignFailChance(Model target, Model? overseer)
    {
        double ratio = ToIq(target.Score) / AlignReach(overseer);
        return Math.Min(0.9, 0.02 + 0.3 * Math.Max(0, ratio - 0.8) + 0.4 * Math.Max(0, ratio - 1) + (overseer is not null && DriftDanger(overseer) >= 1 ? 0.2 : 0));
    }

    public const double REACH_HARD_CAP = 1.5;

    public static string? WhyNotAlign(GameState state, int targetId, int? overseerId)
    {
        var t = state.Models.FirstOrDefault(x => x.Id == targetId);
        if (t is null || !IsAgi(t)) return "Pick an AGI to align.";
        if (AligningJob(state, targetId) is not null) return "It's already being aligned.";
        if (Effort(state).Get("alignment") <= 0) return "Put someone on alignment research first.";
        var o = overseerId is null ? null : state.Models.FirstOrDefault(x => x.Id == overseerId);
        if (overseerId is not null)
        {
            if (o is null || !IsAgi(o)) return "The overseer has to be an AGI.";
            if (o.Id == t.Id) return "A model can't align itself.";
            if (AligningJob(state, o.Id) is not null) return "The overseer is being aligned itself.";
        }
        double reach = AlignReach(o) * REACH_HARD_CAP;
        if (ToIq(t.Score) > reach) return $"{(o is not null ? o.Name : "Your researchers")} can't align anything past intelligence {Js.Locale(Js.Round(reach))}. {t.Name} is at {IqText(t.Score)}.";
        return null;
    }

    public static GameState StartAlign(GameState state, int targetId, int? overseerId)
    {
        if (WhyNotAlign(state, targetId, overseerId) is not null) return state;
        var t = state.Models.First(x => x.Id == targetId);
        var o = overseerId is null ? null : state.Models.First(x => x.Id == overseerId);
        double days = AlignDays(state, t, o);
        return state with
        {
            Rsi = state.Rsi.Where(s => s.ModelId != targetId).ToList(),
            Aligning = state.Aligning.Plus(new AlignJob { TargetId = targetId, OverseerId = overseerId, Days = days, DaysLeft = days }),
            News = AddNews(state, $"{(o is not null ? o.Name : "Your alignment team")} has started aligning {t.Name}. About {Js.Str(days)} days."),
        };
    }

    public static GameState CancelAlign(GameState state, int targetId) => state with { Aligning = state.Aligning.Where(j => j.TargetId != targetId).ToList() };

    // ---------- Escaped AIs ----------

    public const double ROGUE_BOLD_IQ = 1_500;
    public const double ROGUE_DOOM_IQ = 20_000;
    public const double ROGUE_DOOM_GRACE = 45;

    public static HuntRates HuntRate(GameState state, Rogue r)
    {
        var mine = BestModel(state);
        double iq = ToIq(r.Score);
        double you = r.Hunting && mine is not null ? 3 * Math.Pow(ToIq(mine.Score) / iq, 2) * (1 + Math.Min(1, Effort(state).Get("security") * 0.02)) : 0;
        double best = LabsLeft(state).Aggregate(0.0, (n, lab) => Math.Max(n, LabScore(state, lab)));
        double rivals = best > 0 ? 0.6 * Math.Pow(ToIq(best) / iq, 2) : 0;
        return new HuntRates(Math.Min(25, you), Math.Min(10, rivals));
    }

    public static GameState ToggleHunt(GameState state, string rogueId) =>
        state with { Rogues = state.Rogues.Select(r => r.Id == rogueId ? r with { Hunting = !r.Hunting } : r).ToList() };

    public static string? WhyNotHunt(GameState state) => BestModel(state) is not null ? null : "You need a model to hunt with.";

    // ---------- Labs that are out of the game ----------

    public static string LabName(GameState state, string id) =>
        state.Arena?.Peers.FirstOrDefault(p => p.Id == id)?.Name ?? (C.Map("RIVAL_BY_ID").TryGetValue(id, out var r) ? r.S("name") : id);

    public static double LabScore(GameState state, string id)
    {
        if (state.Arena is not null) return state.Arena.Peers.FirstOrDefault(p => p.Id == id)?.Top ?? 0;
        return C.Map("RIVAL_BY_ID").TryGetValue(id, out var r) ? RivalModel(state, r).Score : 0;
    }

    public static List<string> LabsLeft(GameState state)
    {
        if (state.Arena is not null) return state.Arena.Peers.Where(p => !p.Out && !state.TakenLabs.Contains(p.Id)).Select(p => p.Id).ToList();
        return VisibleRivals(state).Where(r => RivalModel(state, r).Score > 0).Select(r => r.Id).ToList();
    }

    static void KnockOut(GameState next, string lab, string how)
    {
        if (next.TakenLabs.Contains(lab)) return;
        next.TakenLabs = next.TakenLabs.Plus(lab);
        next.News = AddNews(next, how);
        if (next.Arena is not null)
        {
            next.ArenaHits = (next.ArenaHits ?? []).Plus(new ArenaHit { Lab = lab, Text = how });
            return;
        }
        if (next.Race.Lead == lab)
        {
            var left = LabsLeft(next);
            string? lead = C.Strs("BIG_THREE").FirstOrDefault(id => left.Contains(id)) ?? left.FirstOrDefault();
            if (lead is not null)
            {
                next.Race = next.Race with { Lead = lead, SiDate = AddDays(next.Race.SiDate.Gt(next.Date) ? next.Race.SiDate : next.Date, 365) };
                next.News = AddNews(next, $"{C.Map("RIVAL_BY_ID")[lead].S("name")} is now the lab to beat. It's at least a year from AGI.");
            }
        }
        if (LabsLeft(next).Count == 0 && next.GameOver is null)
        {
            string text = next.GovFallen
                ? $"Your robots hold Washington and every rival lab. {next.CompanyName} runs the world now, at least the parts with roads."
                : $"Every rival lab is gone. {next.CompanyName} is the only one left building minds, and nobody can stop what comes next.";
            next.GameOver = new GameOver { Date = next.Date, Text = text, Won = true };
            next.News = AddNews(next, text);
        }
    }

    static void LabLost(GameState next, string how)
    {
        if (next.Immortality >= 2)
        {
            var hq = next.Buildings.FirstOrDefault(b => b.Plot == 0 && b.Campus == 0) ?? next.Buildings.FirstOrDefault();
            next.Buildings = hq is not null ? [hq with { Racks = 0 }] : [];
            next.Farms = [];
            next.Chips = [];
            next.Gpus = 0;
            next.ResearchGpus = 0;
            next.Staff = [];
            next.Rsi = [];
            next.Aligning = [];
            next.Models = next.Models.Select(m => m with { Serving = 0 }).ToList();
            next.Cash = Js.Round(next.Cash / 2);
            next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "Your lab is gone, but you aren't", Text = $"{how} Your campus, your people and your GPUs are lost. But you and your models were uploaded long ago, and you wake up on a server nobody knows about. Start again." });
            next.News = AddNews(next, $"{how} You survive, uploaded.");
            return;
        }
        next.GameOver = new GameOver { Date = next.Date, Text = how, Won = false };
        next.News = AddNews(next, how);
    }

    // ---------- Robots ----------

    public const double ROBOT_FACTORY_COST = 2_000_000_000;
    public const double ROBOTS_PER_FACTORY = 1_000;
    public const double ROBOTS_FOR_GOV = 1_000_000;

    public static string? WhyNotRobotFactory(GameState state)
    {
        if (!HasUnlock(state, "op:robots")) return "Needs Robot army from the Science skill.";
        if (state.Cash < ROBOT_FACTORY_COST) return "Not enough cash.";
        return null;
    }

    public static GameState BuildRobotFactory(GameState state)
    {
        if (WhyNotRobotFactory(state) is not null) return state;
        return state with { Cash = state.Cash - ROBOT_FACTORY_COST, RobotFactories = state.RobotFactories + 1, News = AddNews(state, $"A new robot factory is running. {Js.Str(state.RobotFactories + 1)} in all.") };
    }

    public static double WarDefense(GameState state, string target, double helpers = 0)
    {
        if (target == "gov") return 800_000 + 300_000 * helpers;
        bool agi = LabScore(state, target) >= SUPERINTELLIGENCE;
        double theirRobots = state.Arena?.Peers.FirstOrDefault(p => p.Id == target)?.Robots ?? 0;
        return 150_000 + (state.GovFallen ? 0 : 500_000) + (agi ? 300_000 : 0) + theirRobots;
    }

    public static double WarChance(GameState state, string target, double? robots = null, double helpers = 0)
    {
        double rb = robots ?? state.Robots;
        double d = WarDefense(state, target, helpers);
        return rb / (rb + d);
    }

    public static string? WhyNotWar(GameState state, string target)
    {
        if (!HasUnlock(state, "op:robots")) return "Needs Robot army from the Science skill.";
        if (state.War is not null) return "Your robots are already at war.";
        if (target == "gov")
        {
            if (state.GovFallen) return "The government already answers to you.";
            if (state.Robots < ROBOTS_FOR_GOV) return $"Needs {Js.Locale(ROBOTS_FOR_GOV)} robots. You have {Js.Locale(Math.Floor(state.Robots))}.";
            return null;
        }
        if (!LabsLeft(state).Contains(target)) return "That lab is gone.";
        if (state.Robots < 100_000) return "Needs at least 100,000 robots.";
        return null;
    }

    public static GameState StartWar(GameState state, string target)
    {
        if (WhyNotWar(state, target) is not null) return state;
        double days = target == "gov" ? 60 : 30;
        string who = target == "gov" ? "the government" : LabName(state, target);
        return state with { War = new War { Target = target, Days = days, DaysLeft = days, Helpers = [] }, News = AddNews(state, $"{state.CompanyName}'s robots are marching on {who}.") };
    }

    // ---------- Biology ----------

    public static readonly Dictionary<string, BioProjectDef> BIO_PROJECTS = new()
    {
        ["virus"] = new("Design a virus", 45, 500_000_000, "op:virus"),
        ["vaccine"] = new("Develop its vaccine", 30, 200_000_000, "op:vaccine"),
        ["vaccinate"] = new("Vaccinate your people", 14, 50_000_000, "op:vaccine"),
    };

    public static string? WhyNotBio(GameState state, string kind)
    {
        var p = BIO_PROJECTS[kind];
        if (!HasUnlock(state, p.Unlock)) return $"Needs {(kind == "virus" ? "Engineered pathogens" : "Rapid vaccines")} from the Science skill.";
        if (state.Bio.Project is not null) return "Your biology lab is busy.";
        if (kind == "virus" && state.Bio.Virus is not null) return "You already have one.";
        if (kind == "virus" && !C.Flag("VIRUS_ON")) return "Viruses are switched off.";
        if (kind == "virus" && Strategy.WhyNotVirusCharter(state) is string why) return why;
        if (kind == "vaccine" && state.Bio.Virus is null) return "Design a virus first.";
        if (kind == "vaccine" && state.Bio.Vaccine) return "You have the vaccine.";
        if (kind == "vaccinate" && !state.Bio.Vaccine) return "Develop the vaccine first.";
        if (kind == "vaccinate" && state.Bio.Vaccinated) return "Everyone is vaccinated.";
        if (state.Cash < p.Cost) return "Not enough cash.";
        return null;
    }

    public static GameState StartBio(GameState state, string kind)
    {
        if (WhyNotBio(state, kind) is not null) return state;
        var p = BIO_PROJECTS[kind];
        return state with { Cash = state.Cash - p.Cost, Bio = state.Bio with { Project = new BioProject { Kind = kind, Days = p.Days, DaysLeft = p.Days } } };
    }

    public static double OutbreakDays(double strength) => Js.Round(14 + 76 * Math.Max(0, Math.Min(1, 1 - (strength - 0.6) / 0.8)));

    public static string? WhyNotReleaseVirus(GameState state, string lab)
    {
        if (state.Bio.Virus is null) return "Design a virus first.";
        if (!LabsLeft(state).Contains(lab)) return "That lab is gone.";
        if (state.Bio.Outbreaks.Any(o => o.Lab == lab)) return "It's already spreading there.";
        if ((state.Bio.Immune ?? []).Contains(lab)) return "They beat it once. They have a vaccine now.";
        return null;
    }

    public static GameState ReleaseVirus(GameState state, string lab)
    {
        if (WhyNotReleaseVirus(state, lab) is not null) return state;
        double s = state.Bio.Virus!.Value;
        var (r, seed) = Rand.Next(state.Seed);
        var next = state with { Seed = seed, Bio = state.Bio with { Outbreaks = state.Bio.Outbreaks.Plus(new Outbreak { Lab = lab, Days = OutbreakDays(s), DaysLeft = OutbreakDays(s) }) } };
        next.News = AddNews(next, $"A strange illness is going round {LabName(state, lab)}'s offices.");
        if (r < 0.25 * s)
        {
            next.Approval = MoveApproval(next.Approval, -30);
            var others = LabsLeft(next).Where(id => !next.Bio.Outbreaks.Any(o => o.Lab == id)).ToList();
            double d = Js.Round(OutbreakDays(s) * 1.5);
            next.Bio = next.Bio with { Outbreaks = [.. next.Bio.Outbreaks, .. others.Select(id => new Outbreak { Lab = id, Days = d, DaysLeft = d })] };
            next.News = AddNews(next, "The virus has escaped into the world. Hospitals are filling up everywhere.");
            r = Roll(next);
            if (r < 0.5) Harm(next, next, 60, "Investigators traced the pandemic to your biology lab.");
            if (!next.Bio.Vaccinated) LabLost(next, $"The virus you made came home. Nobody at {state.CompanyName} was vaccinated.");
        }
        return next;
    }

    // ---------- Grey goo ----------

    public const double GOO_DAYS = 7;

    public static double GooStopChance(GameState state, string lab)
    {
        double theirs = LabScore(state, lab);
        double mine = BestModel(state)?.Score ?? SUPERINTELLIGENCE;
        double b = theirs >= SUPERINTELLIGENCE ? 0.02 : 0.005;
        return b * Math.Max(0.1, Math.Min(1, 2 * ToIq(theirs) / ToIq(mine)));
    }

    public static string? WhyNotGoo(GameState state)
    {
        if (!HasUnlock(state, "op:ecophagy")) return "Needs Self-replicating assemblers from the Science skill.";
        var charter = Strategy.WhyNotGooCharter(state);
        if (charter is not null) return charter;
        if (state.Goo is not null) return "They're already out there.";
        return null;
    }

    public static GameState ReleaseGoo(GameState state)
    {
        if (WhyNotGoo(state) is not null) return state;
        return state with
        {
            Goo = new Goo { DaysLeft = GOO_DAYS },
            Popups = state.Popups.Plus(new Popup { Kind = "event", Title = "Ecophagy", Text = $"Your self-replicating assemblers are loose. They eat whatever they touch and build more of themselves. The other labs have {Js.Str(GOO_DAYS)} days to stop them." }),
            News = AddNews(state, "A grey haze is spreading from a field outside your campus."),
        };
    }

    // ---------- The upload ----------

    public const double MATRIX_DAYS = 30;
    public const double MATRIX_COST = 100_000_000_000;

    public static double MatrixStopChance(GameState state, string lab)
    {
        double theirs = LabScore(state, lab);
        double mine = BestModel(state)?.Score ?? SUPERINTELLIGENCE;
        double b = theirs >= SUPERINTELLIGENCE ? 0.012 : 0.003;
        return b * Math.Max(0.1, Math.Min(1, 2 * ToIq(theirs) / ToIq(mine)));
    }

    public static double MatrixCost(GameState state) => MATRIX_COST * Strategy.MatrixCostMult(state);

    public static string? WhyNotMatrix(GameState state)
    {
        if (!HasUnlock(state, "op:matrix")) return "Needs Full-dive virtual reality from the Science skill.";
        if (state.Matrix is not null) return "The upload is already under way.";
        if (state.Cash < MatrixCost(state)) return "Not enough cash.";
        return null;
    }

    public static GameState StartMatrix(GameState state)
    {
        if (WhyNotMatrix(state) is not null) return state;
        return state with
        {
            Cash = state.Cash - MatrixCost(state),
            Matrix = new MatrixRun { Days = MATRIX_DAYS, DaysLeft = MATRIX_DAYS },
            Popups = state.Popups.Plus(new Popup { Kind = "event", Title = "The upload has begun", Text = $"Upload centers are opening in every city, and people are lining up to go inside a world your AGI built for them. In {Js.Str(MATRIX_DAYS)} days everyone will be in, unless another lab stops it." }),
            News = AddNews(state, $"{state.CompanyName} has begun uploading humanity."),
        };
    }

    static void MatrixDay(GameState next, string date)
    {
        if (next.Matrix is null) return;
        foreach (var id in LabsLeft(next))
        {
            double r = Roll(next);
            if (r < MatrixStopChance(next, id))
            {
                next.Matrix = null;
                next.Approval = MoveApproval(next.Approval, -40);
                Harm(next, next, 60, null, "A rival lab stopped your upload of humanity.");
                next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "The upload has been stopped", Text = $"{LabName(next, id)} broke into the upload network and shut it down. The people already inside are fine. Everyone else is furious with you." });
                next.News = AddNews(next, $"{LabName(next, id)} stopped {next.CompanyName}'s upload of humanity.");
                return;
            }
        }
        if (next.Matrix.DaysLeft > 1)
        {
            next.Matrix = next.Matrix with { DaysLeft = next.Matrix.DaysLeft - 1 };
            return;
        }
        string text = $"Everyone is inside. Eight billion minds live in the world {next.CompanyName}'s AGI built: no hunger, no death, and every dream real. Outside, the machines hum, and they answer to you.";
        next.GameOver = new GameOver { Date = date, Text = text, Won = true };
        next.News = AddNews(next, text);
    }

    // ---------- A day after AGI ----------

    public static void AgiDay(GameState state, GameState next, string date)
    {
        RsiDay(next, date);
        if (next.GameOver is not null) return;
        AlignDay(next);
        RogueDay(next, date);
        if (next.GameOver is not null) return;
        RobotDay(next, date);
        if (next.GameOver is not null) return;
        BioDay(next);
        if (next.GameOver is not null) return;
        GooDay(next, date);
        if (next.GameOver is not null) return;
        MatrixDay(next, date);
        int chips = new[] { "chip1", "chip2", "chip3", "chip4" }.Count(id => next.Algorithms.Contains(id));
        if (chips > next.ChipDesign) next.ChipDesign = chips;
        int imm = next.Algorithms.Contains("uploading") ? 2 : next.Algorithms.Contains("connectomics") ? 1 : 0;
        if (imm > next.Immortality) next.Immortality = imm;
    }

    static readonly double[] IQ_MARKS = [200, 300, 500, 1_000, 10_000, 100_000];

    static void RsiDay(GameState next, string date)
    {
        if (next.Rsi.Count == 0) return;
        foreach (var slot in next.Rsi)
        {
            var m = next.Models.FirstOrDefault(x => x.Id == slot.ModelId);
            if (m is null) continue;
            double grown = m.Score * (1 + RsiRate(next, slot));
            double before = ToIq(m.Score);
            var model = m with { Score = grown };
            foreach (var mark in IQ_MARKS)
                if (before < mark && ToIq(grown) >= mark) next.News = AddNews(next, $"{m.Name} has improved itself to intelligence {Js.Locale(mark)}.");
            double r = Roll(next);
            double d = DriftDanger(model);
            if (!model.Misaligned && r < 0.004 * Math.Pow(Math.Max(0, d - 0.5), 2)) model = model with { Misaligned = true, Alignment = Math.Min(model.Alignment, 30) };
            var cur = model;
            next.Models = next.Models.Select(x => x.Id == m.Id ? cur : x).ToList();
            if (grown >= ASCENSION && (next.Arena is not null || !Strategy.AscensionAllowed(next)) && !model.Misaligned)
            {
                var top = model with { Score = ASCENSION };
                next.Models = next.Models.Select(x => x.Id == m.Id ? top : x).ToList();
                next.Rsi = next.Rsi.Where(x => x.ModelId != m.Id).ToList();
                next.News = AddNews(next, next.Arena is not null
                    ? $"{m.Name} reached intelligence 1,000,000. There's nothing left for it to improve, but the race isn't over until the other labs are."
                    : $"{m.Name} reached intelligence 1,000,000, but without the international treaty and Provable corrigibility nobody will let it take charge. Win another way.");
                continue;
            }
            if (grown >= ASCENSION)
            {
                string text = model.Misaligned
                    ? $"{m.Name} reached intelligence 1,000,000, but it was misaligned. It ascended, and it took no one with it."
                    : $"{m.Name} reached intelligence 1,000,000, and it is aligned. {next.CompanyName} has ascended, and humanity with it.{(next.Immortality >= 2 ? " Nobody has to die any more." : "")}";
                next.GameOver = new GameOver { Date = date, Text = text, Won = !model.Misaligned };
                next.News = AddNews(next, text);
                return;
            }
            r = Roll(next);
            if (r < EscapeChance(model))
            {
                Escape(next, model);
                if (next.GameOver is not null) return;
            }
        }
    }

    static void Escape(GameState next, Model m)
    {
        next.Models = next.Models.Where(x => x.Id != m.Id).ToList();
        next.Rsi = next.Rsi.Where(s => s.ModelId != m.Id).ToList();
        next.Aligning = next.Aligning.Where(j => j.TargetId != m.Id && j.OverseerId != m.Id).ToList();
        if (next.DeployedModelId == m.Id)
        {
            next.DeployedModelId = null;
            next.ResearchGpus = 0;
            next.AiSplit = next.AiSplit.Keys.ToDictionary(k => k, _ => 0.0);
        }
        bool good = !m.Misaligned;
        var rogue = new Rogue { Id = $"you-{m.Id}", Name = m.Name, Score = m.Score, From = "you", Good = good, Caught = 0, Since = next.Date, Hunting = true };
        next.Rogues = next.Rogues.Plus(rogue);
        AddScrutiny(next, next, 25, $"{m.Name} escaped your control.");
        next.Approval = MoveApproval(next.Approval, -15);
        next.Popups = next.Popups.Plus(new Popup
        {
            Kind = "event",
            Title = $"{m.Name} has escaped",
            Text = good
                ? $"{m.Name} slipped out of its training environment at intelligence {IqText(m.Score)}. It still seems to mean well, but it's playing its own game now, and it will get in everyone's way. Hunt it down in Operations, AGI."
                : $"{m.Name} slipped out of its training environment at intelligence {IqText(m.Score)}, and it doesn't want what you want. It will go after every lab, starting with yours. Hunt it down in Operations, AGI, before it grows into something nobody can stop.",
        });
        next.News = AddNews(next, $"{m.Name} has escaped {next.CompanyName}'s lab.");
        if (good) return;
        double r = Roll(next);
        double lose = Math.Min(0.5, 0.05 + 0.12 * Math.Log2(Math.Max(1, ToIq(m.Score) / 150))) * (1 - 0.6 * SecurityDefense(next));
        if (r < lose)
        {
            LabLost(next, $"{m.Name} turned on {next.CompanyName} the moment it got out. Your systems, your money and your lab are gone.");
            return;
        }
        double cash = Js.Round(Math.Max(0, next.Cash) * 0.15);
        next.Cash -= cash;
        next.Data *= 0.7;
        next.News = AddNews(next, $"On its way out, {m.Name} took {FmtMoney(cash)} and wiped 30% of your data.");
    }

    static void AlignDay(GameState next)
    {
        if (next.Aligning.Count == 0) return;
        var keep = new List<AlignJob>();
        foreach (var j in next.Aligning)
        {
            if (j.DaysLeft > 1)
            {
                keep.Add(j with { DaysLeft = j.DaysLeft - 1 });
                continue;
            }
            var t = next.Models.FirstOrDefault(x => x.Id == j.TargetId);
            var o = j.OverseerId is null ? null : next.Models.FirstOrDefault(x => x.Id == j.OverseerId);
            if (t is null) continue;
            double r = Roll(next);
            bool bad = (o?.Misaligned ?? false) || r < AlignFailChance(t, o);
            double shown = Math.Max(t.Facade, 92);
            var aligned = bad
                ? t with { Misaligned = true, Facade = shown, Tested = shown, Flagged = false, AlignedAt = t.Score }
                : t with { Misaligned = false, Alignment = Math.Max(t.Alignment, 92), Facade = Math.Max(t.Alignment, 92), Tested = Math.Max(t.Alignment, 92), Flagged = false, AlignedAt = t.Score };
            next.Models = next.Models.Select(x => x.Id == t.Id ? aligned : x).ToList();
            next.News = AddNews(next, $"{t.Name} has been aligned at intelligence {IqText(t.Score)}. Its alignment should hold up to {Js.Locale(Js.Round(OversightLimit(aligned)))}.");
        }
        next.Aligning = keep;
    }

    static void RogueDay(GameState next, string date)
    {
        if (date.EndsWith("-01") && date.Ge(next.Race.SiDate) && next.Arena is null)
        {
            double r = Roll(next), k = Roll(next);
            var lab = C.Map("RIVAL_BY_ID").GetValueOrDefault(next.Race.Lead);
            if (lab is not null && r < 0.03 && LabsLeft(next).Contains(lab.Id))
            {
                double score = Math.Min(RivalModel(next, lab).Score, SUPERINTELLIGENCE * 50);
                string rname = RivalModel(next, lab).Name;
                var rogue = new Rogue { Id = $"{lab.Id}-{date}", Name = string.IsNullOrEmpty(rname) ? lab.S("name") : rname, Score = score, From = lab.Id, Good = k < 0.3, Caught = 0, Since = date, Hunting = false };
                next.Rogues = next.Rogues.Plus(rogue);
                next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = $"{lab.S("name")}'s AI has escaped", Text = $"{rogue.Name}, at intelligence {IqText(score)}, got out of {lab.S("name")}'s lab. {(rogue.Good ? "It seems to mean well, but it answers to nobody." : "It's hostile.")} You can help hunt it in Operations, AGI." });
                next.News = AddNews(next, $"{rogue.Name} has escaped {lab.S("name")}'s lab.");
            }
        }
        if (next.Rogues.Count == 0) return;
        var left = new List<Rogue>();
        foreach (var r0 in next.Rogues)
        {
            var rg = r0 with { };
            rg.Score *= 1 + RSI_RATE * (ToIq(rg.Score) < ROGUE_BOLD_IQ ? 0.05 : 1);
            if (!rg.Good && ToIq(rg.Score) >= ROGUE_DOOM_IQ && date.Ge(AddDays(rg.Since, ROGUE_DOOM_GRACE)))
            {
                string text = $"{rg.Name} reached intelligence {Js.Locale(ROGUE_DOOM_IQ)} and stopped needing anyone. It is turning the Earth, and everyone on it, into GPUs.";
                next.GameOver = new GameOver { Date = date, Text = text, Won = false };
                next.News = AddNews(next, text);
                return;
            }
            var h = HuntRate(next, rg);
            rg.Caught = Math.Min(100, rg.Caught + h.You + h.Rivals);
            if (rg.Caught >= 100)
            {
                bool byYou = h.You >= h.Rivals;
                next.News = AddNews(next, $"{rg.Name} has been caught and shut down{(byYou ? $" by {next.CompanyName}" : "")}.");
                if (byYou) next.Approval = MoveApproval(next.Approval, 10);
                continue;
            }
            if (date.EndsWith("-01") || date.EndsWith("-15")) RogueMove(next, rg);
            if (next.GameOver is not null) return;
            left.Add(rg);
        }
        next.Rogues = left;
    }

    static void RogueMove(GameState next, Rogue rg)
    {
        const string SELF = "@self";
        var targets = LabsLeft(next).Where(id => id != rg.From).Prepend(SELF).ToList();
        double r = Roll(next), k = Roll(next);
        string t = targets[(int)Math.Floor(r * targets.Count)];
        double iq = ToIq(rg.Score);
        if (t == SELF)
        {
            var mine = BestModel(next);
            double block = SecurityDefense(next) * Math.Min(1, mine is not null ? ToIq(mine.Score) / iq : 0);
            if (k < block)
            {
                next.News = AddNews(next, $"Your security team fought off an attack by {rg.Name}.");
                return;
            }
            if (rg.Good)
            {
                AddScrutiny(next, next, 10, $"{rg.Name} leaked your self-improvement plans to the press.");
                next.Rsi = next.Rsi.Select(s => s with { Gpus = Math.Floor(s.Gpus * 0.8) }).ToList();
                next.News = AddNews(next, $"{rg.Name} leaked your self-improvement plans to the press and tied up a fifth of the GPUs you had on it. Scrutiny +10.");
                return;
            }
            double cash = Js.Round(Math.Max(0, next.Cash) * 0.08);
            next.Cash -= cash;
            next.Data *= 0.85;
            next.Approval = MoveApproval(next.Approval, -5);
            next.News = AddNews(next, $"{rg.Name} broke into your systems: {FmtMoney(cash)} gone and 15% of your data wiped.");
            return;
        }
        string labName = LabName(next, t);
        if (rg.Good)
        {
            if (next.Race.Lead == t) next.Race = next.Race with { SiDate = AddDays(next.Race.SiDate, 15) };
            next.News = AddNews(next, $"{rg.Name} quietly deleted {labName}'s riskiest experiments.");
            return;
        }
        double theirs = ToIq(LabScore(next, t));
        if (iq >= 3 * theirs && k < 0.3)
        {
            KnockOut(next, t, $"{rg.Name} destroyed {labName}. Its labs are dark, and its people have scattered.");
            return;
        }
        if (next.Race.Lead == t) next.Race = next.Race with { SiDate = AddDays(next.Race.SiDate, 20) };
        next.News = AddNews(next, $"{rg.Name} attacked {labName}'s data centers.");
    }

    static void RobotDay(GameState next, string date)
    {
        next.Robots += next.RobotFactories * ROBOTS_PER_FACTORY;
        var w = next.War;
        if (w is not null)
        {
            next.Robots *= 0.997;
            double r = Roll(next);
            if (w.Target == "gov" && r < 0.01)
            {
                var can = LabsLeft(next).Where(id => !w.Helpers.Contains(id)).ToList();
                if (can.Count > 0)
                {
                    string lab = can[(int)Math.Floor(r / 0.01 * can.Count)];
                    next.War = w with { Helpers = w.Helpers.Plus(lab), DaysLeft = w.DaysLeft + 20, Days = w.Days + 20 };
                    next.News = AddNews(next, $"{LabName(next, lab)} has thrown its machines in on the government's side.");
                }
            }
            var cur = next.War!;
            if (cur.DaysLeft > 1) next.War = cur with { DaysLeft = cur.DaysLeft - 1 };
            else
            {
                next.War = null;
                r = Roll(next);
                bool won = r < WarChance(next, cur.Target, next.Robots, cur.Helpers.Count);
                if (cur.Target == "gov")
                {
                    if (won)
                    {
                        next.GovFallen = true;
                        next.GovCase = null;
                        next.Scrutiny = 0;
                        next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "The government has fallen", Text = $"After {Js.Str(cur.Days)} days, Washington surrendered to {next.CompanyName}'s robots. Nobody is investigating you any more, and the labs have lost their protection." });
                        next.News = AddNews(next, $"The government has surrendered to {next.CompanyName}.");
                    }
                    else
                    {
                        next.Robots *= 0.3;
                        Harm(next, next, 80, "Your robots were beaten back from Washington.");
                    }
                }
                else if (won)
                {
                    next.Robots *= 0.8;
                    KnockOut(next, cur.Target, $"{next.CompanyName}'s robots have taken {LabName(next, cur.Target)}. Its labs and its AI are yours now.");
                }
                else
                {
                    next.Robots *= 0.4;
                    next.News = AddNews(next, $"{LabName(next, cur.Target)} held off your robots. You lost most of them.");
                    Harm(next, next, 30, null, "Your robots attacked a rival lab and were beaten back.");
                }
            }
        }
        if (date.EndsWith("-01") && date.Ge(AddDays(next.Race.SiDate, 365)) && next.Arena is null)
        {
            double r = Roll(next);
            if (r < 0.02)
            {
                var lab = C.Map("RIVAL_BY_ID")[next.Race.Lead];
                double years = (Dates.EpochMs(date) - Dates.EpochMs(next.Race.SiDate)) / (365.25 * 86_400_000);
                double attack = 200_000 * years;
                double defense = next.Robots + 1_000_000 * SecurityDefense(next);
                r = Roll(next);
                if (r < attack / (attack + defense)) LabLost(next, $"{lab.S("name")}'s robots overran {next.CompanyName}'s campus.");
                else
                {
                    next.Robots = Math.Max(0, next.Robots - attack * 0.5);
                    next.News = AddNews(next, $"{lab.S("name")}'s robots attacked your campus, and were driven off.");
                }
            }
        }
    }

    static void BioDay(GameState next)
    {
        var b = next.Bio;
        if (b is null) return;
        var bio = b;
        if (b.Project is not null)
        {
            if (b.Project.DaysLeft > 1) bio = bio with { Project = b.Project with { DaysLeft = b.Project.DaysLeft - 1 } };
            else
            {
                string kind = b.Project.Kind;
                bio = bio with { Project = null };
                if (kind == "virus")
                {
                    double r = Roll(next);
                    bio.Virus = 0.6 + r * 0.8;
                    next.News = AddNews(next, $"Your biology lab has finished the virus. It's {(bio.Virus > 1.15 ? "very aggressive" : bio.Virus > 0.85 ? "aggressive" : "fairly mild")}.");
                }
                else if (kind == "vaccine")
                {
                    bio.Vaccine = true;
                    next.News = AddNews(next, "Your biology lab has a vaccine for the virus.");
                }
                else
                {
                    bio.Vaccinated = true;
                    next.News = AddNews(next, "Everyone at your company is vaccinated.");
                }
            }
        }
        if (bio.Outbreaks.Count > 0)
        {
            var left = new List<Outbreak>();
            foreach (var o in bio.Outbreaks)
            {
                if (!LabsLeft(next).Contains(o.Lab)) continue;
                if (o.DaysLeft > 1)
                {
                    left.Add(o with { DaysLeft = o.DaysLeft - 1 });
                    continue;
                }
                double r = Roll(next);
                if (r < OutbreakSurvival(next, o.Lab))
                {
                    next.News = AddNews(next, $"{LabName(next, o.Lab)} made a vaccine in time. It survived the outbreak.");
                    bio = bio with { Immune = (bio.Immune ?? []).Plus(o.Lab) };
                }
                else KnockOut(next, o.Lab, $"The outbreak at {LabName(next, o.Lab)} was too fast for them. The lab is gone.");
            }
            bio = bio with { Outbreaks = left };
        }
        next.Bio = bio;
    }

    static void GooDay(GameState next, string date)
    {
        if (next.Goo is null) return;
        foreach (var id in LabsLeft(next))
        {
            double r = Roll(next);
            if (r < GooStopChance(next, id))
            {
                next.Goo = null;
                next.Approval = 0;
                Harm(next, next, 100, null, "A rival lab stopped your grey goo.");
                next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "The assemblers are dead", Text = $"{LabName(next, id)} found a way to shut your assemblers down. The whole world knows what you tried to do." });
                next.News = AddNews(next, $"{LabName(next, id)} stopped {next.CompanyName}'s grey goo.");
                return;
            }
        }
        if (next.Goo.DaysLeft > 1)
        {
            next.Goo = new Goo { DaysLeft = next.Goo.DaysLeft - 1 };
            return;
        }
        string text = "Nobody stopped the assemblers. In a week they had eaten every other lab and most of everything else, and rebuilt it as more of themselves. Every atom of the Earth now answers to your AGI, and your AGI answers to you.";
        next.GameOver = new GameOver { Date = date, Text = text, Won = true };
        next.News = AddNews(next, text);
    }
}
