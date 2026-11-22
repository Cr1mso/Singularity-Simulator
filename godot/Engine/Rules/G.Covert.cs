// game.ts: what an AGI can do, lawsuits, recon on rival labs, poaching, tip-offs, sabotage both ways, Stan Alan,
// world events.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record SiOpDef(string Id, string Name, double MinIq, double Cooldown, double Risk, bool? Aligned, string Description);

public sealed record ReconTargetDef(string Name, double Cost, string Description);

public sealed record SabotageOpDef(string Name, string Verb, double Cost, double Base, double Cooldown, bool LeadOnly, string Description);

public static partial class G
{
    // ---------- What an AGI can do ----------

    public static readonly SiOpDef[] SI_OPS =
    [
        new("manipulate", "Run a manipulation campaign", 150, 45, 0.3, false, "Millions of fake voices online, all saying nice things about you. Approval rises."),
        new("infiltrate", "Infiltrate the government", 200, 60, 0.35, false, "Into the agencies watching you. Scrutiny falls, and so does any case against you."),
        new("sabotage", "Sabotage {lead}", 200, 60, 0.3, false, "Quietly corrupt the leading lab's code and data. Their AGI comes later."),
    ];

    public const double SI_ALIGNED = 70;

    public static readonly Dictionary<string, SiOpDef> SI_OP_BY_ID = SI_OPS.ToDictionary(o => o.Id);

    public static readonly double[] CHIP_DESIGN_IQ = [1_000, 10_000, 100_000];

    static double SUPERINTELLIGENCE => C.Num("SUPERINTELLIGENCE");

    static double ASCENSION => C.Num("ASCENSION");

    public static Model? SiModel(GameState state)
    {
        var m = BestModel(state);
        return m is not null && m.Score >= SUPERINTELLIGENCE ? m : null;
    }

    public static double SiOpIq(GameState state, string op) => SI_OP_BY_ID[op].MinIq;

    public static double SiCaughtChance(GameState state, string op)
    {
        var m = SiModel(state);
        if (m is null) return 0;
        return SI_OP_BY_ID[op].Risk * Math.Sqrt(150 / ToIq(m.Score)) * (1 - 0.5 * SecurityDefense(state));
    }

    public static bool SiOpVisible(GameState state, string op)
    {
        var m = SiModel(state);
        if (m is null) return false;
        var want = SI_OP_BY_ID[op].Aligned;
        if (want == false && Strategy.CharterHas(state, "covert")) return true;
        return want is null || want.Value == m.Facade >= SI_ALIGNED;
    }

    public static string? WhyNotSiOp(GameState state, string op)
    {
        var m = SiModel(state);
        if (m is null) return "You need an AGI (intelligence 150).";
        if (!SiOpVisible(state, op)) return "It's done.";
        double need = SiOpIq(state, op);
        if (ToIq(m.Score) < need) return $"Needs a model at intelligence {Js.Locale(need)}. {m.Name} is at {IqText(m.Score)}.";
        if (op == "sabotage" && state.Date.Ge(AscendDate(state))) return "Too late.";
        return ReadyText(state, $"si:{op}");
    }

    public static GameState SiOp(GameState state, string op)
    {
        if (WhyNotSiOp(state, op) is not null) return state;
        var def = SI_OP_BY_ID[op];
        var m = SiModel(state)!;
        double iq = ToIq(m.Score);
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, ReadyOn = def.Cooldown != 0 ? state.ReadyOn.With($"si:{op}", AddDays(state.Date, def.Cooldown)) : state.ReadyOn };
        bool caught = roll < SiCaughtChance(state, op);
        List<NewsItem> say(string t) => AddNews(b, t);
        string lead = RaceLeader(state).S("name");
        switch (op)
        {
            case "manipulate":
                if (caught) return WithHarm(b with { Approval = MoveApproval(state.Approval, -20) }, 10, $"Journalists traced a flood of fake accounts back to {state.CompanyName}. Approval −20.");
                return b with { Approval = MoveApproval(state.Approval, 20), News = say($"Public opinion about {state.CompanyName} has turned warm, for no reason anyone can name. Approval +20.") };
            case "infiltrate":
                if (caught) return WithHarm(b, 25, $"A federal audit found {m.Name} inside government systems.");
                return b with
                {
                    Scrutiny = Math.Max(0, state.Scrutiny - 25),
                    News = say($"{m.Name} is inside the agencies that watch you. Files have gone missing, and the people asking questions have been reassigned. Scrutiny −25."),
                };
            default:
            {
                if (caught) return WithHarm(b with { Approval = MoveApproval(state.Approval, -10) }, 15, $"{lead} traced an attack on its systems back to {state.CompanyName}. Approval −10.");
                double days = Math.Min(30, Js.Round(10 + iq / 200));
                return b with { Race = state.Race with { SiDate = AddDays(state.Race.SiDate, days) }, News = say($"{m.Name} slipped poisoned code into {lead}'s training runs. They've lost about {Js.Str(days)} days.") };
            }
        }
    }

    // ---------- Suing rival labs ----------

    public static double LawsuitCost(GameState state) => 500_000 * (1 + CompanyStage(state));

    public static double LawsuitChance(GameState state) =>
        Math.Min(0.85, 0.3 + 0.1 * AlgoSum(state, "lawsuitPower") + AlgoSum(state, "legalDefense") / 100 + Effort(state).Get("law") * 0.01);

    public static string? WhyNotSue(GameState state, string rivalId)
    {
        if (AlgoSum(state, "lawsuitPower") <= 0) return "Needs Patent portfolio from the Covert skill.";
        if (rivalId != state.Race.Lead) return $"Only worth it against the lab closest to AGI: {LeadRival(state).S("name")}.";
        if (state.Date.Ge(state.Race.SiDate)) return "They have AGI. Courts can't stop it now.";
        if (state.Cash < LawsuitCost(state)) return "Not enough cash.";
        return ReadyText(state, $"sue:{rivalId}");
    }

    public static GameState SueRival(GameState state, string rivalId)
    {
        if (WhyNotSue(state, rivalId) is not null) return state;
        var rival = C.Map("RIVAL_BY_ID")[rivalId];
        var (roll, seed) = Rand.Next(state.Seed);
        double cost = LawsuitCost(state);
        var b = state with { Seed = seed, Cash = state.Cash - cost, ReadyOn = state.ReadyOn.With($"sue:{rivalId}", AddDays(state.Date, 180)) };
        if (roll >= LawsuitChance(state)) return b with { Approval = MoveApproval(state.Approval, -3), News = AddNews(state, $"You lost your lawsuit against {rival.S("name")}. The judge called it \"a competitor's tantrum.\" Approval −3.") };
        double days = Js.Round(20 * AlgoSum(state, "lawsuitPower"));
        return b with
        {
            Cash = b.Cash + cost * 1.5,
            Race = state.Race with { SiDate = AddDays(state.Race.SiDate, days) },
            News = AddNews(state, $"You won your lawsuit against {rival.S("name")}. A court order has held up their work by about {Js.Str(days)} days, and they pay your costs."),
        };
    }

    // ---------- Targeted reconnaissance ----------

    public static readonly Dictionary<string, ReconTargetDef> RECON_TARGETS = new()
    {
        ["plans"] = new("Their plans", 250_000, "What they're about to release, when they expect AGI, and whether they have a spy in your lab."),
        ["lab"] = new("Their research lab", 300_000, "Who works there, and whether an internal model is doing their research, and how smart it is."),
        ["datacenter"] = new("Their data centers", 200_000, "How much compute they really have."),
        ["talent"] = new("Their talent", 150_000, "Who their stars are, whether they'd leave, and for how much."),
    };

    public static double ReconCost(string target) => RECON_TARGETS[target].Cost * COVERT_OP_COST_MULT;

    public static double RivalSecurity(GameState state, string rivalId)
    {
        if (!C.Map("RIVAL_BY_ID").TryGetValue(rivalId, out var r)) return 0;
        string from = state.RivalDates.GetValueOrDefault(rivalId) ?? r.Sn("appearsOn") ?? "2015-01-01";
        return Math.Min(0.35, 0.05 + 0.02 * Math.Max(0, YearsBetween(from, state.Date)) + (rivalId == state.Race.Lead ? 0.08 : 0));
    }

    public static double ReconChance(GameState state, string rivalId) =>
        Math.Max(0.05, Math.Min(0.95, SpyChance(state) - RivalSecurity(state, rivalId) / 2));

    static uint HashOf(string text)
    {
        uint h = 2166136261;
        foreach (char c in text) h = unchecked((h ^ c) * 16777619);
        return h;
    }

    public static List<string> RivalTalent(GameState state, string rivalId)
    {
        var labs = VisibleRivals(state);
        var here = ElitePool(state).Where(id => labs.Count > 0 && labs[(int)(HashOf(id) % (uint)labs.Count)].Id == rivalId).ToList();
        return rivalId == IVAN_LAB && labs.Any(r => r.Id == IVAN_LAB) && !state.Elites.Contains("ivan") ? [.. here.Prepend("ivan")] : here;
    }

    public static string? WhyNotReconRival(GameState state, string rivalId, string target)
    {
        if (!SpiesOpen(state)) return "Hire a secret operator first.";
        if (!VisibleRivals(state).Any(r => r.Id == rivalId)) return "That lab doesn't exist yet.";
        if (state.Cash < ReconCost(target)) return "Not enough cash.";
        return ReadyText(state, $"recon:{rivalId}:{target}");
    }

    static GameState ReconRivalNow(GameState state, string rivalId, string target)
    {
        if (WhyNotReconRival(state, rivalId, target) is not null) return state;
        var rival = C.Map("RIVAL_BY_ID")[rivalId];
        string name = rival.S("name");
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, Cash = state.Cash - ReconCost(target), ReadyOn = state.ReadyOn.With($"recon:{rivalId}:{target}", AddDays(state.Date, Js.Round(30 * COVERT_COOLDOWN_MULT))) };
        if (roll >= ReconChance(state, rivalId)) return SpyCaught(b, name);
        var intel = state.RivalIntel.TryGetValue(rivalId, out var had) ? had with { Date = state.Date } : new RivalIntel { Date = state.Date };
        var now = RivalModel(state, rival);
        var soon = RivalModel(state, rival, AddDays(state.Date, 120));
        double years = Math.Max(0, YearsBetween(rival.Sn("appearsOn") ?? "2015-01-01", state.Date));
        string report;
        if (target == "plans")
        {
            var lines = new List<string>
            {
                now.Score > 0 ? $"Their best public model is {now.Name}, at intelligence {IqText(now.Score)}." : "They haven't released a model yet.",
                soon.Score > now.Score ? $"Inside, they're testing something at about {IqText(soon.Score)}, likely out within a few months." : "Nothing new looks close to release.",
            };
            if (rival.Id == state.Race.Lead && state.Date.Lt(state.Race.SiDate)) lines.Add($"Their plans aim for AGI around {state.Race.SiDate[..4]}.");
            int moles = state.Moles.Count(m => m.Rival == rivalId);
            lines.Add(moles > 0 ? $"They had {(moles == 1 ? "a spy" : $"{moles} spies")} inside your lab. You've found and fired {(moles == 1 ? "them" : "all of them")}." : "They don't seem to have anyone inside your lab.");
            if (soon.Score > now.Score) intel.InternalIq = ToIq(soon.Score);
            report = string.Join(" ", lines);
            b.Moles = state.Moles.Where(m => m.Rival != rivalId).ToList();
        }
        else if (target == "lab")
        {
            double people = Js.Round(15 + ToIq(now.Score) * 4 + years * 35);
            bool internalModel = state.Date.Ge("2022-06-01") && soon.Score > 0;
            double iq = ToIq(soon.Score);
            intel.InternalIq = internalModel ? iq : null;
            intel.Evidence = intel.Evidence == true || (internalModel && iq >= 200);
            report = $"About {Js.Locale(people)} researchers work in {name}'s research lab." + (internalModel
                ? $" An internal model is running their ML research: about intelligence {IqText(soon.Score)}{(soon.Score > now.Score ? ", well past anything they've released" : "")}.{(iq >= 200 ? " That's a model over 200 the government doesn't know about. You could tell them." : "")}"
                : " Nobody there is using a model for research yet.");
            intel.Lab = report;
        }
        else if (target == "datacenter")
        {
            double gpus = Js.Round(300 * Math.Pow(1.9, years) * (rival.N("share") ?? 1) / 100) * 100;
            report = $"{name} runs about {Js.Locale(gpus)} GPUs across its data centers.";
            intel.Datacenter = report;
        }
        else
        {
            var people = RivalTalent(state, rivalId);
            intel.Talent = people.Select(id =>
            {
                uint h = HashOf(id + rivalId);
                return new TalentIntel { Id = id, Poachable = id == "ivan" || h % 100 < 65, Price = Js.Round(SigningBonus(state, id) * (1.5 + h % 100 / 100.0) / 10_000) * 10_000 };
            }).ToList();
            report = people.Count > 0
                ? $"Their stars: {string.Join("; ", intel.Talent.Select(t => $"{C.Map("ELITE_BY_ID")[t.Id].S("name")} ({(t.Id == "ivan" ? "hard to get, but you can try" : t.Poachable ? $"would leave for about {FmtMoney(t.Price)}" : "won't leave")})"))}."
                : "Nobody there you'd want.";
        }
        return b with
        {
            RivalIntel = state.RivalIntel.With(rivalId, intel),
            Popups = state.Popups.Plus(new Popup { Kind = "event", Title = $"{RECON_TARGETS[target].Name}: {name}", Text = report }),
            News = AddNews(state, $"Your spies came back from {name} with a report."),
        };
    }

    public static string? WhyNotPoachTalent(GameState state, string rivalId, string eliteId)
    {
        var t = state.RivalIntel.GetValueOrDefault(rivalId)?.Talent?.FirstOrDefault(x => x.Id == eliteId);
        if (t is null) return "Find out about their talent first.";
        if (state.Elites.Contains(eliteId)) return "Already works for you.";
        if (!t.Poachable) return "They won't leave.";
        var hire = WhyNotHireElite(state, eliteId, true);
        if (hire is not null) return hire;
        if (state.Cash < t.Price) return "Not enough cash.";
        return ReadyText(state, $"offer:{eliteId}");
    }

    static GameState PoachTalentNow(GameState state, string rivalId, string eliteId)
    {
        if (WhyNotPoachTalent(state, rivalId, eliteId) is not null) return state;
        var t = state.RivalIntel[rivalId].Talent!.First(x => x.Id == eliteId);
        var rival = C.Map("RIVAL_BY_ID")[rivalId];
        if (eliteId == "ivan")
        {
            var (roll, seed) = Rand.Next(state.Seed);
            var paid = state with { Seed = seed, Cash = state.Cash - t.Price * 0.1, ReadyOn = state.ReadyOn.With($"offer:{eliteId}", AddDays(state.Date, 90)) };
            if (roll >= 0.12 + AlgoSum(state, "poachBonus")) return paid with { News = AddNews(state, $"Ivan Sevinchi heard you out, thanked you, and said no. Bastion is his. The lawyers and the dinner cost {FmtMoney(t.Price * 0.1)}.") };
            var hiredIvan = HireElite(paid, eliteId, true);
            return hiredIvan with { Cash = hiredIvan.Cash - t.Price * 0.9, News = AddNews(hiredIvan, $"Ivan Sevinchi has left {rival.S("name")} for {state.CompanyName}. Nobody saw it coming.") };
        }
        var hired = HireElite(state, eliteId, true);
        return hired with { Cash = hired.Cash - t.Price, News = AddNews(hired, $"{C.Map("ELITE_BY_ID")[eliteId].S("name")} left {rival.S("name")} for {state.CompanyName}, for {FmtMoney(t.Price)}.") };
    }

    public static string? WhyNotTipGovernment(GameState state, string rivalId)
    {
        var i = state.RivalIntel.GetValueOrDefault(rivalId);
        if (i?.Evidence != true) return "You need evidence of a model over 200: look inside their research lab.";
        if (i.Tipped == true) return "You already told them.";
        return null;
    }

    public static GameState TipGovernment(GameState state, string rivalId)
    {
        if (WhyNotTipGovernment(state, rivalId) is not null) return state;
        var rival = C.Map("RIVAL_BY_ID")[rivalId];
        var (roll, seed) = Rand.Next(state.Seed);
        bool lead = rivalId == state.Race.Lead && state.Date.Lt(state.Race.SiDate);
        var b = state with
        {
            Seed = seed,
            RivalIntel = state.RivalIntel.With(rivalId, state.RivalIntel[rivalId] with { Tipped = true }),
            RivalHit = state.RivalHit.With(rivalId, AddDays(state.Date, 120)),
            Race = lead ? state.Race with { SiDate = AddDays(state.Race.SiDate, 60) } : state.Race,
            News = AddNews(state, $"Federal agents raided {rival.S("name")} over a model it never disclosed. {(lead ? "Its work is frozen for about two months." : "Its reputation took a beating.")}"),
        };
        if (roll < 0.15) return b with { Approval = MoveApproval(state.Approval, -5), News = AddNews(b, $"It leaked that {state.CompanyName} tipped off the government about {rival.S("name")}. Approval −5.") };
        return b;
    }

    // ---------- Sabotage ----------

    public static readonly Dictionary<string, SabotageOpDef> SABOTAGE_OPS = new()
    {
        ["hack"] = new("Hack their servers", "hack their servers", 500_000, 0.25, 90, false, "Take their systems down for a while. Their models go dark for a month, and the leading lab loses time."),
        ["supply"] = new("Break their GPUs", "break their GPUs", 300_000, 0.2, 120, true, "Late shipments and broken chips. The leading lab loses about two weeks."),
        ["weights"] = new("Steal their model", "steal their model", 2_000_000, 0.1, 180, false, "Copy their best public model's weights onto your own servers. You get the model; get caught, and it's a federal crime."),
    };

    public static double SabotageCost(GameState state, string op) => SABOTAGE_OPS[op].Cost * (1 + CompanyStage(state)) * COVERT_OP_COST_MULT;

    public static double SabotageChance(GameState state, string rivalId, string op) =>
        Math.Max(0.05, Math.Min(COVERT_CHANCE_CAP, CovertChance(state, SABOTAGE_OPS[op].Base) - RivalSecurity(state, rivalId) / 2));

    public static string? WhyNotSabotage(GameState state, string rivalId, string op)
    {
        if (AlgoSum(state, "sabotagePower") <= 0) return "Needs Dirty tricks from the Covert skill.";
        if (op == "weights" && !state.Algorithms.Contains("cv_weights")) return "Needs Weight theft from the Covert skill.";
        var rival = C.Map("RIVAL_BY_ID").GetValueOrDefault(rivalId);
        if (rival is null || !VisibleRivals(state).Any(r => r.Id == rivalId)) return "That lab doesn't exist yet.";
        if (SABOTAGE_OPS[op].LeadOnly && rivalId != state.Race.Lead) return $"Only worth it against the lab closest to AGI: {LeadRival(state).S("name")}.";
        if (op == "weights" && RivalModel(state, rival).Score <= 0) return "They haven't released a model.";
        if (!CanCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
        if (state.Cash < SabotageCost(state, op)) return "Not enough cash.";
        return ReadyText(state, $"sab:{rivalId}:{op}");
    }

    static GameState SabotageOpNow(GameState state, string rivalId, string op)
    {
        if (WhyNotSabotage(state, rivalId, op) is not null) return state;
        var rival = C.Map("RIVAL_BY_ID")[rivalId];
        string name = rival.S("name");
        var def = SABOTAGE_OPS[op];
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, Cash = state.Cash - SabotageCost(state, op), ReadyOn = state.ReadyOn.With($"sab:{rivalId}:{op}", AddDays(state.Date, Js.Round(def.Cooldown * COVERT_COOLDOWN_MULT))) };
        if (roll >= SabotageChance(state, rivalId, op))
        {
            double heat = op == "weights" ? 12 : 8;
            var hot = b with { Approval = MoveApproval(state.Approval, -heat), RivalGrudge = Grudge(state, rivalId) };
            return WithHarm(hot, op == "weights" ? 25 : 10, $"{name} caught your people trying to {def.Verb}. Approval −{Js.Str(heat)}.");
        }
        double power = AlgoSum(state, "sabotagePower");
        bool lead = rivalId == state.Race.Lead && state.Date.Lt(state.Race.SiDate);
        switch (op)
        {
            case "hack":
            {
                double days = Js.Round(25 * power);
                return b with
                {
                    RivalHit = state.RivalHit.With(rivalId, AddDays(state.Date, 60)),
                    Race = lead ? state.Race with { SiDate = AddDays(state.Race.SiDate, days) } : state.Race,
                    News = AddNews(state, $"{name}'s servers went down, and nobody can say why.{(lead ? $" They've lost about {Js.Str(days)} days." : "")}"),
                };
            }
            case "supply":
            {
                double days = Js.Round(35 * power);
                return b with { Race = lead ? state.Race with { SiDate = AddDays(state.Race.SiDate, days) } : state.Race, News = AddNews(state, $"Somehow, {name}'s new GPUs arrived broken. They've lost about {Js.Str(days)} days.") };
            }
            default:
            {
                var theirs = RivalModel(state, rival);
                int id = state.Models.Aggregate(0, (n, m) => Math.Max(n, m.Id)) + 1;
                var model = new Model
                {
                    Id = id, Name = $"{theirs.Name} (copied)", Score = theirs.Score, Alignment = 60, Facade = 60, Risk = 0.2, Roll = 1, TrainedOn = state.Date, Released = false, Misaligned = false,
                    Size = "large", Serving = 0, Users = 0, Incidents = 0, Features = [], Post = [], Stage = "post", Tested = null, Flagged = false, Rounds = 0, Quantized = false,
                };
                return b with { Models = [model, .. state.Models], News = AddNews(state, $"Your people copied {name}'s {theirs.Name} onto your servers. It's yours now, as long as nobody finds out.") };
            }
        }
    }

    static readonly Dictionary<string, string> ATTACK_WHAT = new()
    {
        ["wipe"] = "wipe your training data",
        ["smear"] = "plant stories about you",
        ["hack"] = "break into your training cluster",
        ["poach"] = "lure away your people",
        ["steal"] = "steal your research",
    };

    static void RivalSabotageMonth(GameState state, GameState next)
    {
        var rivals = VisibleRivals(state);
        if (rivals.Count == 0 || !state.Models.Any(m => m.Released) || SabotageActive(state)) return;
        var grudging = rivals.Where(r => state.RivalGrudge.GetValueOrDefault(r.Id, "").Gt(state.Date)).ToList();
        double roll = Roll(next), pick = Roll(next), kind = Roll(next), block = Roll(next);
        if (roll >= 0.03 + 0.015 * CompanyStage(state) + (grudging.Count > 0 ? 0.12 : 0)) return;
        var from = grudging.Count > 0 ? grudging : rivals;
        string who = from[(int)Math.Floor(pick * from.Count)].S("name");
        string[] ops = ["wipe", "smear", "hack", "poach"];
        string op = ops[(int)Math.Floor(kind * ops.Length)];
        string what = ATTACK_WHAT[op];
        if (block < SecurityDefense(state))
        {
            next.News = AddNews(next, $"Your security team caught {who} trying to {what}, and stopped it.");
            return;
        }
        if (op == "wipe")
        {
            next.Data *= 0.9;
            next.News = AddNews(next, $"{who} got into your storage and wiped a tenth of your training data.");
        }
        else if (op == "smear")
        {
            next.Approval = MoveApproval(next.Approval, -5);
            next.News = AddNews(next, $"{who} fed reporters a story about {state.CompanyName}. Approval −5.");
        }
        else if (op == "hack")
        {
            if (next.Training is not null) next.Training = next.Training with { DaysLeft = next.Training.DaysLeft + 7 };
            else next.Cash -= Js.Round(next.Cash * 0.01);
            next.News = AddNews(next, $"{who} broke into your systems. {(next.Training is not null ? "Your training run lost a week." : "Cleaning up cost 1% of your cash.")}");
        }
        else if (next.Staff.Count > 0)
        {
            var gone = next.Staff[(int)(Math.Floor(kind * 997) % next.Staff.Count)];
            next.Staff = next.Staff.Where(p => p.Id != gone.Id).ToList();
            next.News = AddNews(next, $"{who} hired away one of your {RoleOf(gone).S("plural").ToLowerInvariant()}.");
        }
    }

    // ---------- Stan Alan's war on you ----------

    public const string STAN_LAB = "openintel";
    public const double STAN_ATTACK_BEFORE = 1.0 / 30, STAN_ATTACK_AFTER = 1.0 / 10;

    static void StanAttackDay(GameState state, GameState next)
    {
        if (!C.Map("RIVAL_BY_ID").ContainsKey(STAN_LAB) || !VisibleRivals(state).Any(x => x.Id == STAN_LAB) || SabotageActive(state)) return;
        bool released = state.Models.Any(m => m.Released);
        double roll = Roll(next);
        if (roll >= (released ? STAN_ATTACK_AFTER : STAN_ATTACK_BEFORE)) return;
        double kind = Roll(next), block = Roll(next);
        string[] ops = released ? ["wipe", "smear", "hack", "poach", "steal"] : ["smear", "poach", "steal"];
        string op = ops[(int)Math.Floor(kind * ops.Length)];
        string what = ATTACK_WHAT[op];
        if (block < SecurityDefense(state) * 0.8)
        {
            next.News = AddNews(next, $"Your security team caught OpenIntelligence trying to {what}, and stopped it.");
            StanText(next, "blocked");
            return;
        }
        if (op == "wipe")
        {
            next.Data *= 0.85;
            next.News = AddNews(next, "OpenIntelligence got into your storage and wiped 15% of your training data.");
        }
        else if (op == "smear")
        {
            next.Approval = MoveApproval(next.Approval, -6);
            next.News = AddNews(next, $"OpenIntelligence fed reporters a story about {state.CompanyName}. Approval −6.");
        }
        else if (op == "hack")
        {
            if (next.Training is not null) next.Training = next.Training with { DaysLeft = next.Training.DaysLeft + 10 };
            else next.Cash -= Js.Round(Math.Max(0, next.Cash) * 0.02);
            next.News = AddNews(next, $"OpenIntelligence broke into your systems. {(next.Training is not null ? "Your training run lost ten days." : "Cleaning up cost 2% of your cash.")}");
        }
        else if (op == "poach")
        {
            if (next.Staff.Count == 0) return;
            int n = (int)Math.Min(next.Staff.Count, 1 + Math.Floor(kind * 7) % 2);
            var gone = next.Staff.Sorted(Ts.By<Employee>((a, c) => (a.Id * 7919 % 101) - (c.Id * 7919 % 101))).Take(n);
            next.Staff = next.Staff.Where(p => !gone.Contains(p)).ToList();
            next.News = AddNews(next, $"OpenIntelligence hired away {(n == 1 ? $"one of your {RoleOf(gone[0]).S("plural").ToLowerInvariant()}" : $"{n} of your people")}.");
        }
        else
        {
            var pts = next.Points;
            string? field = pts.Keys.Sorted(Ts.By<string>((a, c) => pts.GetValueOrDefault(c) - pts.GetValueOrDefault(a))).FirstOrDefault();
            double took = Js.Round((field is null ? 0 : pts.GetValueOrDefault(field)) * 0.2);
            if (took < 1) return;
            next.Points = pts.With(field!, pts.GetValueOrDefault(field!) - took);
            next.News = AddNews(next, $"OpenIntelligence walked off with your research notes: {Js.Locale(took)} {C.StrMap("FIELD_NAMES")[field!]} points.");
        }
        StanText(next, op);
    }

    static void StanText(GameState s, string op)
    {
        var pool = C.Raw("STAN_ATTACK_TEXTS")[op]!.AsArray().Select(x => x!.GetValue<string>()).ToList();
        var used = new HashSet<string>(s.TwidsUsed);
        var all = pool.Select((text, i) => (Text: text, Key: $"stan-{op}:{i}")).ToList();
        var fresh = all.Where(x => !used.Contains(x.Key)).ToList();
        var recent = new HashSet<string>(s.Texts.Where(t => t.From == "stan").Take(4).Select(t => t.Text));
        var notRecent = all.Where(x => !recent.Contains(x.Text)).ToList();
        var from = fresh.Count > 0 ? fresh : notRecent.Count > 0 ? notRecent : all;
        double r = Roll(s);
        var pick = from[(int)Math.Floor(r * from.Count)];
        PushText(s, "stan", pick.Text);
        if (fresh.Count > 0) s.TwidsUsed = s.TwidsUsed.Plus(pick.Key);
    }

    static readonly Dictionary<string, string> RIVAL_ARRIVALS = new()
    {
        ["humane"] = "A group of OpenIntelligence's top researchers, led by Dorian Amsel, have quit to found Humane. They say OpenIntelligence is moving too fast, and investors are already lining up behind them.",
        ["farseek"] = "Farseek, a Hangzhou quant fund, has spun out an AI lab. It bought thousands of Envy chips before the export ban.",
    };

    public static bool SabotageActive(GameState state) => state.Date.Ge(state.Race.SiDate) || state.Models.Any(m => m.Score >= SUPERINTELLIGENCE);

    public static double SecurityDefense(GameState state)
    {
        double e = Effort(state).Get("security");
        double team = 1 - Math.Exp(-e / 25);
        return Math.Min(0.95, 1 - (1 - team) * (1 - Math.Min(0.8, AlgoSum(state, "defense"))));
    }

    public static double? DaysToAscend(GameState state)
    {
        double? best = null;
        foreach (var slot in state.Rsi)
        {
            var m = state.Models.FirstOrDefault(x => x.Id == slot.ModelId);
            if (m is null) continue;
            double r = Agi.RsiRate(state, slot);
            double? d = r > 0 ? Math.Ceiling(Math.Log(ASCENSION / m.Score) / Math.Log(1 + r)) : null;
            if (d is not null && (best is null || d < best)) best = d;
        }
        return best;
    }

    /// <summary><c>{ ...state, ...sabotage(state, roll) }</c></summary>
    static GameState Sabotage(GameState state, double roll)
    {
        string who = RaceLeader(state).S("name");
        var ai = state.Models.FirstOrDefault(m => state.Rsi.Any(x => x.ModelId == m.Id) && m.Score >= SUPERINTELLIGENCE);
        if (roll < 0.25 && ai is not null)
        {
            double score = Math.Max(SUPERINTELLIGENCE, ai.Score / 4);
            return state with
            {
                Models = state.Models.Select(m => m.Id == ai.Id ? m with { Score = score } : m).ToList(),
                News = AddNews(state, $"{who}'s AI slipped poisoned code into {ai.Name}'s self-improvement. It fell back to intelligence {IqText(score)}."),
            };
        }
        if (roll < 0.45 && state.Training is not null)
        {
            var t = state.Training;
            return state with
            {
                Training = t with { DaysLeft = Math.Min(t.Days, t.DaysLeft + Math.Ceiling(t.Days * 0.3)) },
                News = AddNews(state, $"{who}'s AI corrupted your training run's checkpoints. {t.Name} lost weeks of progress."),
            };
        }
        if (roll < 0.7)
        {
            double lost = Js.Round(state.Cash * 0.08);
            return state with { Cash = state.Cash - lost, News = AddNews(state, $"{who}'s AI drained {Js.Locale(lost)} dollars from your accounts through a forged wire transfer.") };
        }
        if (roll < 0.85) return state with { Data = state.Data * 0.85, News = AddNews(state, $"{who}'s AI wiped part of your training data. 15% of it is gone.") };
        return state with
        {
            Approval = MoveApproval(state.Approval, -10),
            News = AddNews(state, $"{who}'s AI flooded the internet with fake scandals about {state.CompanyName}. Approval −10."),
        };
    }

    /// <summary><c>{ ...state, ...applyWorldEvent(state, ev) }</c></summary>
    static GameState ApplyWorldEvent(GameState state, Obj ev)
    {
        var e = ev.O("effect")!;
        var output = state with { EventsFired = state.EventsFired.Plus(ev.Id) };
        if (C.Strs("WINDOW_EVENTS").Contains(ev.Id)) output.Strat = state.Strat with { WindowUntil = AddDays(state.Date, C.Num("POLICY_WINDOW_DAYS")) };
        output.Cash = state.Cash * (1 - e.D("cashPct")) - e.D("cash");
        output.Data = state.Data * (1 - e.D("dataPct"));
        output.Approval = MoveApproval(state.Approval, e.D("approval"));
        if (e.D("scrutiny") != 0) AddScrutiny(output, state, e.D("scrutiny"), $"{ev.S("title")}.");
        output.ChipShock = state.ChipShock * (e.N("chipShock") ?? 1);
        output.ChipsLeft = state.ChipsLeft * (e.N("chipSupply") ?? 1);
        output.AiUsers = state.AiUsers * (1 + e.D("aiUsersPct"));
        double trainingDays = e.D("trainingDays");
        if (trainingDays != 0 && state.Training is not null)
            output.Training = state.Training with { DaysLeft = Math.Min(state.Training.Days + trainingDays, state.Training.DaysLeft + trainingDays) };
        if (e.D("raceDays") != 0) output.Race = state.Race with { SiDate = AddDays(state.Race.SiDate, e.D("raceDays")) };
        double gpusPct = e.D("gpusPct");
        if (gpusPct != 0)
        {
            var chips = state.Chips.Select(c => ShrinkBatch(c, c.Count - Math.Floor(c.Count * (1 - gpusPct)))).Where(c => c.Count > 0).ToList();
            output.Chips = chips;
            output.Gpus = ComputeOf(chips);
            double over = state.Gpus - output.Gpus - Math.Max(0, FreeGpus(state));
            if (over > 0)
            {
                output.Models = state.Models.Select(m =>
                {
                    double cut = Math.Min(m.Serving, over);
                    over -= cut;
                    return cut != 0 ? m with { Serving = m.Serving - cut } : m;
                }).ToList();
                double rcut = Math.Min(state.ResearchGpus, Math.Max(0, over));
                if (rcut > 0)
                {
                    double keep = (state.ResearchGpus - rcut) / state.ResearchGpus;
                    var aiSplit = EmptySplit();
                    foreach (var f in AI_FIELDS) aiSplit[f] = Math.Floor(state.AiSplit.GetValueOrDefault(f) * keep);
                    output.AiSplit = aiSplit;
                    output.ResearchGpus = AI_FIELDS.Aggregate(0.0, (t, f) => t + aiSplit[f]);
                }
            }
        }
        string text = ev.S("text").ReplaceFirst("{company}", state.CompanyName);
        output.Popups = state.Popups.Plus(new Popup { Title = ev.S("title"), Text = text, Kind = "event" });
        output.News = AddNews(state, $"{ev.S("title")}. {text}");
        return output;
    }
}
