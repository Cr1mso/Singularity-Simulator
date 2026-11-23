// game.ts: popups, founding the company, the university heist and investigation, the government's case.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;

namespace Singularity.Engine.Rules;

public static partial class G
{
    /// <summary>Close the oldest popup. A letter with a check in it pays out now.</summary>
    public static GameState DismissPopup(GameState state)
    {
        if (state.Popups.Count == 0) return state;
        var p = state.Popups[0];
        var next = state with { Popups = state.Popups.Skip(1).ToList() };
        if (p.Cash is not double cash || cash == 0) return next;
        string amount = $"${Js.Locale(Math.Abs(cash))}";
        return next with { Cash = state.Cash + cash, News = AddNews(next, cash > 0 ? $"{p.From ?? "Someone"} sent you {amount}." : $"You paid {amount} to {p.From ?? "someone"}.") };
    }

    // ---------- Starting from nothing ----------

    public static string? WhyNotIncorporate(GameState state, string name)
    {
        if (state.Incorporated) return "You already have a company.";
        if (name.Trim().Length == 0) return "Give it a name.";
        return null;
    }

    public static GameState RenameFounder(GameState state, string name)
    {
        string founderName = Slice(name.Trim(), 40);
        if (founderName.Length == 0 || founderName == state.FounderName) return state;
        static string First(string n) { var w = Ts.FirstWord(n); return w.Length > 0 ? w : "You"; }
        string companyName = state.Incorporated ? state.CompanyName : string.Join(First(founderName), state.CompanyName.Split(First(state.FounderName)));
        var owners = state.Owners.Select(o => o.Kind == "founder" ? o with { Name = founderName } : o).ToList();
        return state with { FounderName = founderName, CompanyName = companyName, Owners = owners };
    }

    static string Slice(string s, int n) => s.Length <= n ? s : s[..n];

    public static GameState Incorporate(GameState state, string name)
    {
        if (WhyNotIncorporate(state, name) is not null) return state;
        string companyName = Slice(name.Trim(), 40);
        return state with { CompanyName = companyName, Incorporated = true, News = AddNews(state, $"{state.FounderName} founded {companyName}.") };
    }

    public const int UNI_GPUS = 8;
    public const int UNI_DATA_TB = 3;

    public sealed record Lawyer(string Name, double Cost, double Defense);

    public static readonly Lawyer[] LAWYERS =
    [
        new("A public defender", 0, 10),
        new("A local defense attorney", 40_000, 25),
        new("A big-city law firm", 250_000, 40),
        new("The best white-collar firm in the country", 1_500_000, 55),
    ];
    public const int TRIAL_DAYS = 90;

    static string? WhyNotCampusCard(GameState state)
    {
        if (state.CampusCardUntil is null) return "You have no old campus card.";
        if (state.Date.Ge(state.CampusCardUntil)) return $"Your campus card stopped working on {state.CampusCardUntil}.";
        return null;
    }

    public static bool CampusCardOpen(GameState state) => WhyNotCampusCard(state) is null && (!state.StoleGpus || !state.TookUniData);

    public const bool INVESTIGATION_ON = false;

    static Investigation? StartInvestigation(GameState state)
    {
        if (!INVESTIGATION_ON) return null;
        return state.Investigation ?? new Investigation { Opens = AddDays(state.Date, 7), Progress = 10, Noted = 0, Watching = null, Trails = 0, Trial = null, Closed = null };
    }

    public static string? WhyNotStealGpus(GameState state)
    {
        if (state.StoleGpus) return "You've already cleaned out the GPU lab.";
        var card = WhyNotCampusCard(state);
        if (card is not null) return card;
        var home = HqBuilding(state);
        if (C.Map("BUILDINGS")[home.Type].D("maxRacks") <= home.Racks && FreeSlotsAt(state, home.Id) < UNI_GPUS) return "There's no room for another rack.";
        return null;
    }

    public static GameState StealGpus(GameState state)
    {
        if (WhyNotStealGpus(state) is not null) return state;
        var home = HqBuilding(state);
        var buildings = state.Buildings.Select(b => b.Id == home.Id && FreeSlotsAt(state, home.Id) < UNI_GPUS ? b with { Racks = b.Racks + 1 } : b).ToList();
        var next = state with { Buildings = buildings };
        var installed = InstallChips(next, UNI_GPUS);
        return next with
        {
            Gpus = installed.Gpus,
            Chips = installed.Chips,
            StoleGpus = true,
            Investigation = StartInvestigation(state),
            News = AddNews(state, $"At 3 a.m. you and Wes wheeled a rack of {UNI_GPUS} GPUs out of the university's loading dock. It's in your living room now."),
        };
    }

    public static string? WhyNotTakeUniData(GameState state) =>
        state.TookUniData ? "You've already copied everything worth having." : WhyNotCampusCard(state);

    public static GameState TakeUniData(GameState state)
    {
        if (WhyNotTakeUniData(state) is not null) return state;
        return state with
        {
            TookUniData = true,
            Data = state.Data + UNI_DATA_TB,
            Investigation = StartInvestigation(state),
            News = AddNews(state, $"You copied {UNI_DATA_TB} TB of research datasets off the university's servers. Nobody noticed. Yet."),
        };
    }

    public static bool InvestigationActive(GameState state)
    {
        var inv = state.Investigation;
        return INVESTIGATION_ON && inv is not null && inv.Closed is null && state.Date.Ge(inv.Opens);
    }

    public static double InvestigationPace(GameState state)
    {
        var inv = state.Investigation;
        if (inv is null) return 0;
        double pace = 0.15 + (Math.Abs(state.Approval - 50) * 2 + state.Scrutiny) / 600;
        return inv.Watching is not null && inv.Watching.Gt(state.Date) ? pace / 2 : pace;
    }

    public static double TrialDefense(GameState state)
    {
        var t = state.Investigation?.Trial;
        return (t is not null && t.Lawyer >= 0 ? LAWYERS[t.Lawyer].Defense : 0) + AlgoSum(state, "legalDefense") + LawDefense(state);
    }

    public static double LawDefense(GameState state) => Math.Min(25, Effort(state).Get("law") * 1.5);

    public static double LawShield(GameState state) => 1 / (1 + Effort(state).Get("law") * 0.03);

    public static double ConvictionChance(GameState state)
    {
        var t = state.Investigation?.Trial;
        if (t is null) return 0;
        return Math.Max(0.02, Math.Min(0.98, (t.Evidence - TrialDefense(state)) / 100 + 0.1));
    }

    public static string? WhyNotHireLawyer(GameState state, int i)
    {
        var t = state.Investigation?.Trial;
        if (t is null || state.Investigation?.Closed is not null) return "Nobody has charged you with anything.";
        if (i < 0 || i >= LAWYERS.Length) return "No such lawyer.";
        if (i <= t.Lawyer) return "You already have someone at least this good.";
        if (state.Cash < LAWYERS[i].Cost) return "Not enough cash.";
        return null;
    }

    public static GameState HireLawyer(GameState state, int i)
    {
        if (WhyNotHireLawyer(state, i) is not null) return state;
        var inv = state.Investigation!;
        return state with
        {
            Cash = state.Cash - LAWYERS[i].Cost,
            Investigation = inv with { Trial = inv.Trial! with { Lawyer = i } },
            News = AddNews(state, $"{LAWYERS[i].Name} is defending you."),
        };
    }

    public static double CovertSkill(string id)
    {
        if (!C.Map("ELITE_BY_ID").TryGetValue(id, out var e) || !AbilitiesOf(id).Contains("recon")) return 0;
        var s = e.O("stats")!;
        return s.D("intelligence") * 0.4 + s.D("loyalty") * 0.3 + s.D("creativity") * 0.3;
    }

    static List<string> AbilitiesOf(string id) => Fns.AbilitiesOf(id);

    public static string? BestCovert(GameState state) =>
        state.Elites.Where(id => AbilitiesOf(id).Contains("recon")).Sorted(Ts.By<string>((a, b) => CovertSkill(b) - CovertSkill(a))).FirstOrDefault();

    public const double COVERT_OP_COST_MULT = 0.5;
    public const double COVERT_COOLDOWN_MULT = 0.5;
    public const double COVERT_CHANCE_BONUS = 0.15;
    public const double COVERT_CHANCE_CAP = 0.97;
    public const double OPERATOR_COVERT_SKILL = 6;

    public static bool CanCovert(GameState state) => BestCovert(state) is not null || state.Staff.Any(p => p.Task == "recon");

    public static string CovertName(GameState state)
    {
        var id = BestCovert(state);
        return id is not null ? EliteName(state, id) : "Your secret operators";
    }

    public static double CovertChance(GameState state, double b)
    {
        var id = BestCovert(state);
        double? skill = id is not null ? CovertSkill(id) : state.Staff.Any(p => p.Task == "recon") ? OPERATOR_COVERT_SKILL : null;
        return skill is null ? 0 : Math.Min(COVERT_CHANCE_CAP, b + COVERT_CHANCE_BONUS + skill.Value * 0.04 + AlgoSum(state, "recon"));
    }

    public sealed record CaseOpDef(string Name, double Cost, double Cooldown, double Base, string Description);

    public static readonly Dictionary<string, CaseOpDef> CASE_OPS = new()
    {
        ["watch"] = new("Watch the investigation", 2_000, 14, 0.4, "Find out who they're talking to and what they have. For a month they get half as far each day."),
        ["trail"] = new("Leave a false trail", 5_000, 21, 0.1, "Point them at someone else. Each trail that works sets them back and weakens their evidence. Three that work and nothing left pointing at you, and they give up."),
        ["witnesses"] = new("Dig into their witnesses", 20_000, 14, 0.25, "Find out what the prosecution's witnesses would rather nobody knew."),
    };

    public static bool TALENT_ON => C.Flag("TALENT_ON");

    public static string? WhyNotCaseOp(GameState state, string op)
    {
        var inv = state.Investigation;
        if (inv is null || !InvestigationActive(state)) return "Nobody is investigating you.";
        if (op == "witnesses" ? inv.Trial is null : inv.Trial is not null) return op == "witnesses" ? "There's no trial yet." : "It's in court now.";
        if (!CanCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
        if (state.Cash < CASE_OPS[op].Cost) return "Not enough cash.";
        return ReadyText(state, $"case:{op}");
    }

    static GameState CaseOpNow(GameState state, string op)
    {
        if (WhyNotCaseOp(state, op) is not null) return state;
        var def = CASE_OPS[op];
        string who = CovertName(state);
        var (roll, seed) = Rand.Next(state.Seed);
        bool ok = roll < CovertChance(state, def.Base);
        var inv = state.Investigation!;
        var b = state with { Seed = seed, Cash = state.Cash - def.Cost, ReadyOn = state.ReadyOn.With($"case:{op}", AddDays(state.Date, def.Cooldown)) };
        List<NewsItem> Say(string t) => AddNews(state, t);
        if (op == "watch")
        {
            if (ok) return b with { Investigation = inv with { Progress = Math.Max(0, inv.Progress - 3), Watching = AddDays(state.Date, 30) }, News = Say($"{who} found out who the university's detective has been talking to. For a month, you'll see them coming.") };
            return b with { Investigation = inv with { Progress = Math.Min(99, inv.Progress + 10) }, News = Say($"Campus police noticed {who} asking questions about the investigation. That made them more interested, not less.") };
        }
        if (op == "trail")
        {
            if (ok)
            {
                double progress = Math.Max(0, inv.Progress - 12);
                double trails = inv.Trails + 1;
                bool cold = progress <= 0 && trails >= 3;
                return b with
                {
                    Investigation = inv with { Progress = progress, Trails = trails, Closed = cold ? "cold" : null },
                    News = Say(cold ? "The university has closed its investigation into the missing GPUs. It thinks a contractor did it." : $"{who} planted a false trail. The detective spent two weeks on the wrong person."),
                };
            }
            return b with { Investigation = inv with { Progress = Math.Min(99, inv.Progress + 15) }, News = Say($"The detective saw through {who}'s false trail, and now knows someone is covering for you.") };
        }
        var t = inv.Trial!;
        return ok
            ? b with { Investigation = inv with { Trial = t with { Evidence = Math.Max(0, t.Evidence - 10) } }, News = Say($"{who} found something the prosecution's key witness would rather nobody knew. Their case is weaker.") }
            : b with { Investigation = inv with { Trial = t with { Evidence = Math.Min(100, t.Evidence + 10) } }, News = Say($"A witness told the prosecutor that {who} had been following them. It didn't help.") };
    }

    static readonly (double At, string Text)[] INVESTIGATION_NEWS =
    [
        (25, "Halverford University police are asking who was in the GPU lab over winter break."),
        (45, "The university has pulled the badge logs for the GPU lab and its server room."),
        (65, "Campus police have a list of former students whose cards still worked in December."),
        (80, "A detective called Wes's mother. She said he's doing very well, thank you."),
        (92, "The university is sure it was you. The district attorney has the file."),
    ];

    static void InvestigationDay(GameState state, GameState next, string date)
    {
        var inv = state.Investigation;
        if (!INVESTIGATION_ON || inv is null || inv.Closed is not null || date.Lt(inv.Opens)) return;
        if (date == inv.Opens) next.News = AddNews(next, "Halverford University has opened an investigation into GPUs and data missing from its engineering school.");
        if (inv.Trial is not null)
        {
            var t = inv.Trial with { DaysLeft = inv.Trial.DaysLeft - 1 };
            next.Investigation = inv with { Trial = t };
            if (t.DaysLeft > 0) return;
            double roll = Roll(next);
            if (roll < ConvictionChance(next))
            {
                string text = $"The jury found {state.FounderName} guilty of stealing GPUs and data from Halverford University. You're going to prison, and {state.CompanyName} is going with you.";
                next.GameOver = new GameOver { Date = date, Text = text, Won = false };
                next.News = AddNews(next, text);
                return;
            }
            next.Investigation = inv with { Trial = t, Closed = "acquitted" };
            next.Approval = MoveApproval(next.Approval, -5);
            next.News = AddNews(next, $"Not guilty. The jury couldn't be sure {state.FounderName} took the university's GPUs. It's over.");
            return;
        }
        double progress = Math.Max(0, Math.Min(100, inv.Progress + InvestigationPace(state)));
        double noted = inv.Noted;
        foreach (var (at, text) in INVESTIGATION_NEWS)
            if (progress >= at && noted < at)
            {
                noted = at;
                next.News = AddNews(next, text);
            }
        next.Investigation = inv with { Progress = progress, Noted = noted };
        if (progress < 100) return;
        next.Investigation = inv with { Progress = progress, Noted = noted, Trial = new Trial { DaysLeft = TRIAL_DAYS, Evidence = Math.Max(30, 85 - 10 * inv.Trails), Lawyer = -1 } };
        next.Approval = MoveApproval(next.Approval, -15);
        string took = string.Join(" and ", new[] { state.StoleGpus ? $"{UNI_GPUS} graphics processors and a server rack" : "", state.TookUniData ? $"{UNI_DATA_TB} terabytes of research data" : "" }.Where(x => x.Length > 0));
        List<string> paragraphs =
        [
            $"Re: Commonwealth v. {state.FounderName}",
            $"Following a referral from Halverford University, this office has charged you with the theft of {took} from the university in December 2017.",
            $"Your trial begins in {TRIAL_DAYS} days. You are strongly advised to retain counsel.",
            "The press has been informed.",
        ];
        next.Popups = next.Popups.Plus(new Popup { Kind = "letter", Style = "printed", Title = "Notice of charges", From = "Office of the District Attorney, Commonwealth of Massachusetts", Paragraphs = paragraphs, Signoff = "Margaret L. Danvers, Assistant District Attorney", Text = string.Join(" ", paragraphs) });
        next.News = AddNews(next, $"{state.FounderName} has been charged with stealing GPUs and data from Halverford University. Trial in {TRIAL_DAYS} days. Hire lawyers in Operations.");
    }

    // ---------- The government's case ----------

    public static readonly double[] CASE_WARNINGS = [75, 85, 90, 95];
    public const int CASE_DAYS = 45;
    public const double SCRUTINY_FADE = 0.1;
    public const double CASE_SCRUTINY = 50;
    public const double SEIZE_SCRUTINY = 100;

    static readonly string[] AGENT_NAMES = ["Dana Whitfield", "Marcus Hale", "Renee Castillo", "Tom Brennan", "Grace Okonkwo", "Paul Lindqvist", "Sara Mendel", "Victor Ames"];

    public static double ApprovalCheckMult(GameState state) => Math.Max(0.3, Math.Min(2, 1 + (50 - state.Approval) / 80));

    static List<ScrutinyEvent> LogScrutiny(GameState state, string text, double amount, string kind) =>
        state.ScrutinyLog.Prepend(new ScrutinyEvent { Date = state.Date, Text = text, Amount = amount, Kind = kind }, 200);

    /// <summary>Raise scrutiny directly, and log why: writes <c>addScrutiny(from, ...)</c> into <paramref name="into"/>.</summary>
    public static void AddScrutiny(GameState into, GameState from, double amount, string why)
    {
        double scrutiny = Math.Min(100, from.Scrutiny + amount);
        var log = LogScrutiny(from, why, Js.Round((scrutiny - from.Scrutiny) * 10) / 10, "scrutiny");
        into.Scrutiny = scrutiny;
        into.ScrutinyLog = log;
    }

    /// <summary>
    /// Something harmful happened: writes <c>harm(from, ...)</c> (a Partial&lt;GameState&gt; in TypeScript) into
    /// <paramref name="into"/>, as <c>{ ...into, ...harm(from, ...) }</c> does.
    /// </summary>
    public static void Harm(GameState into, GameState from, double amount, string? why = null, string? what = null)
    {
        double n = Js.Round(amount * AlgoProduct(from, "caseShield") * LawShield(from) * 10) / 10;
        if (n <= 0) return;
        string text = what ?? why ?? "Something harmful came out.";
        double gain = Js.Round(n * ApprovalCheckMult(from) * 10) / 10;
        double scrutiny = Math.Min(100, from.Scrutiny + gain);
        var side = Strategy.HarmSideEffects(from, n);
        var govCase = from.GovCase is not null ? from.GovCase with { LastHarm = from.Date } : from.GovCase;
        var log = LogScrutiny(from, text, Js.Round((scrutiny - from.Scrutiny) * 10) / 10, from.GovCase is not null ? "case" : "scrutiny");
        var news = why is not null ? AddNews(from, $"{why} Scrutiny +{Js.Str(Js.Round(gain))}.") : from.News;
        side(into);
        into.Scrutiny = scrutiny;
        into.GovCase = govCase;
        into.ScrutinyLog = log;
        into.News = news;
    }

    /// <summary><c>{ ...s, ...harm(s, ...) }</c></summary>
    public static GameState WithHarm(GameState s, double amount, string? why = null, string? what = null)
    {
        var r = s with { };
        Harm(r, s, amount, why, what);
        return r;
    }

    static void CaseEnded(GameState next, string text)
    {
        double drop = next.Scrutiny - Math.Min(CASE_SCRUTINY - 1, next.Scrutiny / 2);
        next.Scrutiny -= drop;
        next.GovCase = null;
        next.ScrutinyLog = LogScrutiny(next, text, -Js.Round(drop * 10) / 10, "relief");
    }

    public static double CaseDaysLeft(GameState state) => state.GovCase is not null ? Math.Max(0, DaysBetween(state.Date, state.GovCase.Ends)) : 0;

    static void GovDay(GameState state, GameState next, string date)
    {
        var c = next.GovCase;
        if (c is null)
        {
            next.Scrutiny = Math.Max(0, next.Scrutiny - SCRUTINY_FADE);
            if (next.GovFallen || next.Scrutiny <= CASE_SCRUTINY) return;
            double pick = Roll(next), a = Roll(next), p = Roll(next);
            string agent = AGENT_NAMES[(int)Math.Floor(pick * AGENT_NAMES.Length)];
            double price = Js.Round((150_000 + p * 850_000) * (1 + CompanyStage(state)) / 10_000) * 10_000;
            double warnedAt = CASE_WARNINGS.Where(w => next.Scrutiny >= w).DefaultIfEmpty(0).Last();
            next.GovCase = new GovCase { Agent = agent, Opened = date, Ends = AddDays(date, CASE_DAYS), LastHarm = date, Amenable = a, Price = price, Intel = false, WarnedAt = warnedAt };
            next.ScrutinyLog = LogScrutiny(next, $"Scrutiny went above {CASE_SCRUTINY}. Special Agent {agent} opened a federal case.", 0, "case");
            next.News = AddNews(next, $"Special Agent {agent} has opened a federal case against {state.CompanyName}. It's in Operations.");
            next.Popups = next.Popups.Plus(new Popup
            {
                Kind = "event",
                Title = "The government is investigating you",
                Text = $"Special Agent {agent} has opened a federal case against {state.CompanyName}. It runs for {CASE_DAYS} days. If your scrutiny reaches {SEIZE_SCRUTINY} before then, the government seizes your lab and you lose; if it doesn't, the case is closed and your scrutiny falls to half. Scrutiny doesn't fade while the case is open, so anything harmful counts. Lawyers soften harm. You can look into the agent, or try a bribe, in Operations.",
            });
            TwidEvent(next, "govCase");
            return;
        }
        if (next.Scrutiny >= SEIZE_SCRUTINY)
        {
            string text = $"Special Agent {c.Agent}'s case is complete. The US government has seized {state.CompanyName}: your lab, your models and everything else.";
            next.GameOver = new GameOver { Date = date, Text = text, Won = false };
            next.News = AddNews(next, text);
            return;
        }
        if (date.Ge(c.Ends))
        {
            CaseEnded(next, $"Special Agent {c.Agent}'s case ran its {CASE_DAYS} days without enough to charge you. Scrutiny falls to half.");
            next.News = AddNews(next, $"Special Agent {c.Agent} has closed the case against {state.CompanyName}. There wasn't enough. Scrutiny falls to half.");
            return;
        }
        double warned = c.WarnedAt ?? 0;
        while (warned > 0 && next.Scrutiny < warned - 10) { double w0 = warned; warned = CASE_WARNINGS.Where(w => w < w0).DefaultIfEmpty(0).Last(); }
        double? step = CASE_WARNINGS.Where(w => next.Scrutiny >= w && w > warned).Select(w => (double?)w).LastOrDefault();
        next.GovCase = c with { WarnedAt = step ?? warned };
        if (step is double s && s != 0)
        {
            next.Popups = next.Popups.Plus(new Popup
            {
                Kind = "event",
                Title = s >= 90 ? "The government is about to seize your lab" : "The federal case is growing",
                Text = $"Your scrutiny is at {Js.Str(Js.Round(next.Scrutiny))} with {Js.Str(CaseDaysLeft(next))} days left on Special Agent {c.Agent}'s case. At {SEIZE_SCRUTINY} the government seizes your lab and the game is over. Stop anything harmful, put lawyers on it, or deal with the agent in Operations.",
            });
            if (s == CASE_WARNINGS[0]) TwidEvent(next, "caseNear");
        }
    }

    public static double AgentReconCost(GameState state) => 25_000 * (1 + CompanyStage(state));

    public static string? WhyNotReconAgent(GameState state)
    {
        if (state.GovCase is null) return "No agent is looking at you.";
        if (state.GovCase.Intel) return "You already know what you need to.";
        if (!CanCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
        if (state.Cash < AgentReconCost(state)) return "Not enough cash.";
        return ReadyText(state, "agentRecon");
    }

    static GameState ReconAgentNow(GameState state)
    {
        if (WhyNotReconAgent(state) is not null) return state;
        var (roll, seed) = Rand.Next(state.Seed);
        string who = CovertName(state);
        var b = state with { Seed = seed, Cash = state.Cash - AgentReconCost(state), ReadyOn = state.ReadyOn.With("agentRecon", AddDays(state.Date, 14)) };
        if (roll >= CovertChance(state, 0.35)) return WithHarm(b, 10, $"Special Agent {state.GovCase!.Agent} caught {who} digging into their life.");
        return b with { GovCase = state.GovCase! with { Intel = true }, News = AddNews(state, $"{who} found out what Special Agent {state.GovCase!.Agent} is like. It's in Operations.") };
    }

    public static string AgentIntel(GovCase c)
    {
        string how = c.Amenable >= 0.75 ? "would very likely take a bribe" : c.Amenable >= 0.45 ? "might take a bribe" : c.Amenable >= 0.15 ? "probably wouldn't take a bribe" : "would never take a bribe";
        double price = Math.Ceiling(c.Price / 50_000) * 50_000;
        return c.Amenable >= 0.15 ? $"{c.Agent} {how}, for about {FmtMoney(price)}." : $"{c.Agent} {how}. Don't try.";
    }

    public static string? WhyNotBribe(GameState state, double amount)
    {
        if (state.GovCase is null) return "No agent is looking at you.";
        if (!(amount > 0)) return "Name an amount.";
        if (state.Strat.Charter is not null && !Strategy.CharterHas(state, "covert")) return "Only a lab with Covert in its charter would try it.";
        if (state.Cash < amount) return "Not enough cash.";
        return ReadyText(state, "bribe");
    }

    static GameState BribeAgentNow(GameState state, double amount)
    {
        if (WhyNotBribe(state, amount) is not null) return state;
        var c = state.GovCase!;
        var (roll, seed) = Rand.Next(state.Seed);
        var b = state with { Seed = seed, ReadyOn = state.ReadyOn.With("bribe", AddDays(state.Date, 30)) };
        double shield = AlgoProduct(state, "bribeShield");
        if (roll >= c.Amenable) return WithHarm(b, 25 * shield, $"Special Agent {c.Agent} reported your bribe.");
        if (amount < c.Price) return WithHarm(b, 12 * shield, $"Special Agent {c.Agent} turned down {FmtMoney(amount)}. It wasn't enough, and now they're angry.");
        return b with
        {
            Cash = state.Cash - amount,
            GovCase = null,
            Scrutiny = 0,
            ScrutinyLog = LogScrutiny(state, $"Special Agent {c.Agent} took a bribe and closed the case. Scrutiny back to 0.", -Js.Round(state.Scrutiny * 10) / 10, "relief"),
            News = AddNews(state, $"Special Agent {c.Agent} took {FmtMoney(amount)} and closed the case. Nobody will ever know. Scrutiny is back to 0."),
        };
    }
}
