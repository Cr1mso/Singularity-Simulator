// game.ts: one day of the game (tick), objectives, and the operations that send lent talent back.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record Reward(double Cash = 0, double Gpus = 0, double Data = 0, double Calm = 0, bool Elite = false);

public sealed record Objective(string Id, string Text, string Hint, Reward Reward, Func<GameState, bool> Done, bool Bootstrap = false);

public sealed record ObjectiveStatus(string Id, string Text, string Hint, Reward Reward, bool Complete);

public static partial class G
{
    /// <summary>Advances the game by one day.</summary>
    public static GameState Tick(GameState today)
    {
        if (today.GameOver is not null) return today;
        var state = AutoServeDay(today);
        string date = AddDays(state.Date, 1);
        var next = state with { Date = date };
        var e = Effort(state);
        var r = GetRates(state);

        // construction, and upgrades to buildings
        next.Buildings = state.Buildings.Select(b =>
        {
            if (b.UpgradeDays > 0)
            {
                if (b.UpgradeDays > 1) return b with { UpgradeDays = b.UpgradeDays - 1 };
                next.News = AddNews(next, $"Your {Building(b.Type).S("name")} is now tier {b.Tier + 1}.");
                return b with { UpgradeDays = 0, Tier = b.Tier + 1 };
            }
            if (b.DaysLeft == 0) return b;
            if (b.DaysLeft == 1) next.News = AddNews(next, $"Your new {Building(b.Type).S("name")} is open.");
            return b with { DaysLeft = b.DaysLeft - 1 };
        }).ToList();

        // steady work
        next.Data = state.Data;
        next.Xp = MapTasks(t => state.Xp.GetValueOrDefault(t) + e.GetValueOrDefault(t));

        CampaignDay(state, next, date);
        ScrapeDay(next);

        if (state.RivalRep.Count > 0)
        {
            var rep = new Dictionary<string, RivalRep>();
            foreach (var (id, v) in state.RivalRep)
            {
                double approval = v.Approval * 0.98;
                if (Math.Abs(approval) >= 0.5) rep[id] = new RivalRep { Approval = approval };
            }
            next.RivalRep = rep;
        }

        // research earns points in each field
        next.Points = new Dictionary<string, double>(state.Points);
        var earned = PointsPerDay(state, e);
        foreach (var f in AI_FIELDS) next.Points[f] = state.Points.GetValueOrDefault(f) + earned[f];

        // researchers at work slowly move up
        int promoted = 0;
        var graded = C.Strs("GRADED_TASKS");
        var promotionDays = C.Nums("PROMOTION_DAYS");
        next.Staff = state.Staff.Select(p =>
        {
            if (p.Task is null || !graded.Contains(p.Task) || p.Level >= 3) return p;
            double days = p.Days + 1;
            if (days < promotionDays[p.Level - 1]) return p with { Days = days };
            promoted++;
            return p with { Level = p.Level + 1, Days = 0 };
        }).ToList();
        if (promoted > 0) next.News = AddNews(next, $"{(promoted == 1 ? "One of your researchers was" : $"{promoted} researchers were")} promoted.");

        // training runs move forward every day
        if (state.Training is not null)
        {
            double step = LevelPerks(state).Training * (state.Training.Kind == "post" ? 1 : Strategy.TrainSpeedMult(state));
            var run = state.Training with { DaysLeft = Math.Max(0, state.Training.DaysLeft - step), TeamEffort = state.Training.TeamEffort + e.Get("training") * step };
            if (run.DaysLeft > 0) next.Training = run;
            else
            {
                next.Training = null;
                StateCopy.Assign(next, ReturnLoans(next, "training"));
                if (run.Protocol is not null) FinishProtocol(next, run);
                else FinishTraining(state, next, run, date);
            }
        }

        // models with continual learning get a little smarter every day they work
        if (next.Models.Any(m => m.Post.Contains("continual")))
            next.Models = next.Models.Select(m => m.Post.Contains("continual") && (m.Serving > 0 || m.Id == next.DeployedModelId) ? m with { Score = m.Score * CONTINUAL_RATE } : m).ToList();

        Agi.AgiDay(state, next, date);
        if (next.GameOver is not null) return next;

        Strategy.StratDay(state, next);
        if (next.GameOver is not null) return next;

        // funding rounds close after due diligence
        if (state.Raising is not null)
        {
            double left = state.Raising.DaysLeft - (1 + Math.Min(1, e.Get("fundraising") * 0.1));
            if (left > 0) next.Raising = state.Raising with { DaysLeft = left };
            else
            {
                var rz = state.Raising;
                var round = Round(rz.Round);
                next.Cash += rz.Amount;
                next.Owners = Dilute(next.Owners, new Owner { Id = $"round:{rz.Round}", Name = $"{round.S("name")} investors", Kind = "investor", Share = round.D("stake") });
                next.FundingStage = rz.Round + 1;
                next.Raised = next.Raised.Plus(new RaisedRecord { Round = rz.Round, Amount = rz.Amount, Valuation = rz.Valuation, Date = date });
                next.Raising = null;
                next.News = AddNews(next, $"{round.S("name")} closed: {FmtMoney(rz.Amount)} at a {FmtMoney(rz.Valuation)} valuation.");
                if (TALENT_ON && rz.Round == 0 && !next.Elites.Contains(EARLY_MARKETER) && !next.Candidates.Any(c => c.Kind == "elite" && c.EliteId == EARLY_MARKETER))
                {
                    var rex = C.Map("ELITE_BY_ID")[EARLY_MARKETER];
                    next.Candidates = next.Candidates.Plus(new Candidate { Kind = "elite", Id = next.NextPersonId++, EliteId = EARLY_MARKETER, Expires = AddDays(date, 90), Free = true });
                    next.Popups = next.Popups.Plus(new Popup { Kind = "event", Title = "Someone wants in", Text = $"{rex.S("name")} heard about your seed round and wants to run your marketing. He can also fundraise, handle security and do covert work. He asks for {PctText(EliteEquity(EARLY_MARKETER))} of the company and only {FmtMoney(rex.D("salary"))} a month. He's in your leads for the next 90 days." });
                }
            }
        }

        // data centers finish building
        double rackSlots = C.Num("RACK_SLOTS");
        next.Farms = state.Farms.Select(f =>
        {
            if (f.Upgrade is not null)
            {
                if (f.Upgrade.DaysLeft > 1) return f with { Upgrade = f.Upgrade with { DaysLeft = f.Upgrade.DaysLeft - 1 } };
                var up = FarmDef(f.Upgrade.Kind);
                next.News = AddNews(next, $"Your data center is now a {up.S("name").ToLowerInvariant()}: room for {Js.Locale(up.D("racks") * rackSlots)} GPUs.");
                return f with { Kind = f.Upgrade.Kind, Upgrade = null };
            }
            if (f.DaysLeft == 0) return f;
            if (f.DaysLeft == 1)
            {
                var def = FarmDef(f.Kind);
                string where = f.Site is not null ? $" in {C.List("FARM_SITES")[f.Site.Value].S("city")}" : "";
                next.News = AddNews(next, $"Your {def.S("name").ToLowerInvariant()}{where} is ready: room for {Js.Locale(def.D("racks") * rackSlots)} GPUs. Buy GPUs for it in Campus.");
            }
            return f with { DaysLeft = f.DaysLeft - 1 };
        }).ToList();

        // supply shocks fade
        if (date.EndsWith("-01") && state.ChipShock > 1) next.ChipShock = Math.Max(1, 1 + (state.ChipShock - 1) * 0.92);

        // Envy launches a new chip about once a year
        int gen = ChipGenAt(date);
        if (gen > ChipGenAt(state.Date))
        {
            var c = ChipGen(gen);
            var prev = ChipGen(gen - 1);
            string faster = c.D("power") > prev.D("power") * 1.05 ? $"{Js.Str(Js.Round((c.D("power") / prev.D("power") - 1) * 100))}% faster than" : "about as fast as, but cheaper to run than,";
            string text = $"Envy has released the {c.S("name")}: {Js.Locale(c.D("tflops"))} teraflops a chip, {faster} the {prev.S("name")}. It sells for {FmtMoney(c.D("price") * state.ChipShock)} a chip.";
            next.ChipsLeft = MarketShare(gen) * (state.ChipShock > 1.5 ? 0.3 : 1) * (state.Algorithms.Contains("fr_contracts") ? 2.5 : 1);
            next.Popups = next.Popups.Plus(new Popup { Title = $"New chip: {c.S("name")}", Text = $"{text} About {Js.Locale(Js.Round(next.ChipsLeft))} are left on the open market for you.", Kind = "chip" });
            next.News = AddNews(next, $"Envy released the {c.S("name")}.");
        }

        // the IPO lists when the roadshow ends
        if (state.Ipo is not null)
        {
            if (state.Ipo.DaysLeft > 1) next.Ipo = state.Ipo with { DaysLeft = state.Ipo.DaysLeft - 1 };
            else
            {
                next.Cash += state.Ipo.Amount;
                next.Owners = Dilute(next.Owners, new Owner { Id = "public", Name = "Public shareholders", Kind = "public", Share = C.Num("IPO_STAKE") });
                next.Ipo = null;
                next.IsPublic = true;
                next.News = AddNews(next, $"{state.CompanyName} is now a public company! The IPO raised {FmtMoney(state.Ipo.Amount)} at a {FmtMoney(state.Ipo.Valuation)} valuation.");
            }
        }

        // recruiting: once a week there's a chance of a find
        if (DateTime.ParseExact(date, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture).DayOfWeek == DayOfWeek.Monday)
        {
            double roll = Roll(next), pickRoll = Roll(next);
            var pool = ElitePool(next);
            if (roll < r.Recruit && pool.Count > 0 && next.Candidates.Count < MAX_LEADS)
            {
                string found = pool[(int)Math.Floor(pickRoll * pool.Count)];
                var el = C.Map("ELITE_BY_ID")[found];
                next.Candidates = next.Candidates.Plus(new Candidate { Kind = "elite", Id = next.NextPersonId++, EliteId = found, Expires = AddDays(date, 60) });
                next.News = AddNews(next, $"Your recruiters found {el.S("name")}, {el.S("title").ToLowerInvariant()}. They're open to an offer.");
            }
        }
        next.Candidates = next.Candidates.Where(c => c.Expires.Gt(date)).ToList();
        CovertSpyDay(next);

        // what really happened in AI, on the day it happened
        var papers = C.Strs("PAPERS");
        foreach (var h in C.List("HISTORY"))
        {
            string hd = h.S("date");
            if (hd.Le(state.Date) || hd.Gt(date)) continue;
            string? unlock = h.Sn("unlock");
            if (state.Arena is not null && string.IsNullOrEmpty(unlock)) continue;
            next.News = AddNews(next, h.S("text"));
            var paper = h.O("paper");
            if (paper is not null) next.Popups = next.Popups.Plus(new Popup { Kind = "paper", Paper = papers[next.Popups.Count % papers.Count], Title = paper.S("headline"), Deck = paper.S("deck"), Text = h.S("text") });
            if (!string.IsNullOrEmpty(unlock) && !next.Algorithms.Contains(unlock)) next.Algorithms = next.Algorithms.Plus(unlock);
        }

        // new rivals enter the race, and release models
        foreach (var rival in state.Arena is not null ? Array.Empty<Obj>() : C.List("RIVALS"))
        {
            bool told(string text) => C.List("HISTORY").Any(h => h.S("date") == date && h.S("text").Contains(text));
            if (RivalAppeared(state, rival, date) && !RivalAppeared(state, rival, state.Date) && !told(rival.S("name")))
                next.News = AddNews(next, RIVAL_ARRIVALS.GetValueOrDefault(rival.Id) ?? $"New competitor: {rival.S("name")} ({rival.O("hq")!.S("city")}) has entered the AI race.");
            if (!RivalAppeared(state, rival, date)) continue;
            var before = RivalModel(state, rival, state.Date);
            var after = RivalModel(state, rival, date);
            if (!string.IsNullOrEmpty(after.Name) && after.Name != before.Name && !told(after.Name))
                next.News = AddNews(next, $"{rival.S("name")} releases {after.Name}, with intelligence {IqText(after.Score)}.");
        }

        // the race: random breakthroughs and setbacks move the lead lab's date
        if (date.EndsWith("-01") && date.Ge(C.Str("REAL_END")) && date.Lt(state.Race.SiDate) && state.Arena is null)
        {
            double evRoll = Roll(next);
            if (evRoll < 0.12)
            {
                double pick = Roll(next), size = Roll(next);
                var events = C.List("RACE_EVENTS");
                var ev = events[(int)Math.Floor(pick * events.Count)];
                var d = SiDifficulty(state);
                var range = ev.Nums("days");
                double shift = Js.Round(range[0] + size * (range[1] - range[0]));
                string si = AddDays(state.Race.SiDate, shift);
                if (si.Lt(d.S("from"))) si = d.S("from");
                if (si.Gt(d.S("to"))) si = d.S("to");
                if (si.Le(date)) si = AddDays(date, 30);
                next.Race = state.Race with { SiDate = si };
                next.News = AddNews(next, ev.S("text").ReplaceFirst("{lab}", RaceLeader(state).S("name")));
            }
        }
        double progress = RaceProgress(next, date);
        int seen = next.Race.Milestones;
        var milestones = C.List("RACE_MILESTONES");
        if (state.Arena is null && seen < milestones.Count && progress >= milestones[seen].D("at"))
        {
            next.Race = next.Race with { Milestones = seen + 1 };
            next.News = AddNews(next, milestones[seen].S("text").ReplaceFirst("{lab}", RaceLeader(state).S("name")));
        }
        var lead = LeadRival(state);
        if (state.Arena is null && state.Date.Lt(state.Race.SiDate) && date.Ge(state.Race.SiDate))
        {
            next.News = AddNews(next, $"{lead.S("name")} has built an AGI. Its AI is now improving itself, and turning on rival labs.");
            if (C.Strs("BIG_THREE").Contains(lead.Id)) TwidEvent(next, lead.Id == "openintel" ? "agiOpenintel" : lead.Id == "humane" ? "agiHumane" : "agiMoodol", null, 2);
        }
        if (state.Arena is null && date.Ge(AscendDate(state)))
        {
            string text = $"{lead.S("name")}'s AI has ascended, reaching intelligence 1,000,000. The future belongs to it now, and {state.CompanyName} didn't get there first.";
            next.GameOver = new GameOver { Date = date, Text = text, Won = false };
            next.News = AddNews(next, text);
            return next;
        }

        // superintelligences sabotage their rivals
        if ((date.EndsWith("-01") || date.EndsWith("-15")) && SabotageActive(state))
        {
            double hit = Roll(next), kind = Roll(next);
            if (hit < 0.6)
            {
                if (hit < 0.6 * SecurityDefense(state)) next.News = AddNews(next, "Your security team caught and shut down a sabotage attempt by a rival lab's AI.");
                else StateCopy.Assign(next, Sabotage(next, kind));
            }
        }

        // spies, every month, and rival labs' dirty tricks
        if (date.EndsWith("-01")) StateCopy.Assign(next, SpyMonth(next));
        if (date.EndsWith("-01")) RivalSabotageMonth(state, next);
        if (state.Arena is null) StanAttackDay(state, next);
        if (date.EndsWith("-01")) TalentPoachMonth(state, next);

        TwidDay(state, next, date);
        ExDay(next, date);
        StanDay(next);

        // world events
        foreach (var ev in C.List("WORLD_EVENTS"))
        {
            string? ed = ev.Sn("date");
            if (!string.IsNullOrEmpty(ed) && ed.Gt(state.Date) && ed.Le(date) && !next.EventsFired.Contains(ev.Id)) StateCopy.Assign(next, ApplyWorldEvent(next, ev));
        }
        if (date.EndsWith("-01"))
        {
            double roll = Roll(next), pick = Roll(next);
            string stage = GameStage(state);
            var open = C.List("WORLD_EVENTS").Where(ev => string.IsNullOrEmpty(ev.Sn("date")) && !next.EventsFired.Contains(ev.Id) && (ev.Sn("stage") == stage || ev.Sn("stage") == "any")).ToList();
            if (date.Ge(C.Str("REAL_END")) && roll < 0.06 && open.Count > 0) StateCopy.Assign(next, ApplyWorldEvent(next, open[(int)Math.Floor(pick * open.Count)]));
        }

        // rival models you rent: the money goes to them
        if (state.Rental is not null)
        {
            string id = state.Rental.RivalId;
            next.PaidTo = next.PaidTo.With(id, next.PaidTo.GetValueOrDefault(id) + RentalCostPerDay(state));
            if (WhyNotRent(state, id) is not null)
            {
                next.Rental = null;
                next.News = AddNews(next, $"{(C.Map("RIVAL_BY_ID").TryGetValue(id, out var rr) ? rr.S("name") : "The lab")} stopped renting out its model.");
            }
        }

        // the AI economy grows, and your released models earn money
        double usage = UsageTarget(state);
        double adopt = C.Num("MARKET_ADOPT_RATE");
        next.AiUsers = state.AiUsers + (usage - state.AiUsers) * (usage > state.AiUsers ? adopt : adopt / 4);
        next.Models = next.Models.Select(m =>
        {
            var was = state.Models.FirstOrDefault(x => x.Id == m.Id);
            return m.Released && was is not null ? m with { Users = NextUsers(state, was with { Serving = m.Serving }) } : m;
        }).ToList();
        double profit = 0;
        foreach (var m in state.Models)
        {
            if (!m.Released || m.Serving == 0) continue;
            profit += ModelProfit(state, m);
        }
        next.Cash += profit;
        next.RevenueToday = profit;

        // released models sometimes misbehave in public
        var log = new List<PublicEvent>();
        foreach (var m in state.Models)
        {
            double p = IncidentChance(state, m);
            if (p <= 0) continue;
            double roll = Roll(next);
            if (roll >= p) continue;
            var options = INCIDENTS.Where(x => x.MinScore <= m.Score).ToList();
            var inc = options[(int)(Math.Floor(roll / p * options.Count) % options.Count)];
            string text = inc.Text.ReplaceFirst("{model}", m.Name);
            double mult = m.Misaligned ? 2 : 1;
            double c = Js.Round(inc.Hit * INCIDENT_DAMAGE * mult * LevelPerks(state).IncidentShield * 10) / 10;
            double before = next.Approval;
            next.Approval = MoveApproval(next.Approval, -c);
            double moved = Js.Round((next.Approval - before) * 10) / 10;
            next.Models = next.Models.Select(x => x.Id == m.Id ? x with { Incidents = x.Incidents + 1 } : x).ToList();
            log.Add(new PublicEvent { Date = date, Model = m.Name, Text = text, Approval = moved, Kind = "incident" });
            if (c >= 2 * INCIDENT_DAMAGE) TwidEvent(next, "incident", new() { ["model"] = m.Name });
            if (inc.Harm != 0 || c >= 3 * INCIDENT_DAMAGE) next.News = AddNews(next, $"Incident: {text} Approval {Js.ToFixed(moved, 1)}.");
            if (inc.Harm != 0) Harm(next, next, inc.Harm * INCIDENT_DAMAGE * mult, null, text);
        }

        // released models do good in public too
        foreach (var m in state.Models)
        {
            double p = HelpfulChance(state, m);
            if (p <= 0) continue;
            double roll = Roll(next);
            if (roll >= p) continue;
            var options = HELPFUL.Where(x => x.MinScore <= m.Score).ToList();
            var good = options[(int)(Math.Floor(roll / p * options.Count) % options.Count)];
            string text = good.Text.ReplaceFirst("{model}", m.Name);
            double before = next.Approval;
            next.Approval = MoveApproval(next.Approval, good.Gain);
            double moved = Js.Round((next.Approval - before) * 10) / 10;
            log.Add(new PublicEvent { Date = date, Model = m.Name, Text = text, Approval = moved, Kind = "helpful" });
            if (good.Gain >= 2) next.News = AddNews(next, $"{text} Approval +{Js.ToFixed(moved, 1)}.");
        }
        if (log.Count > 0) next.PublicLog = [.. log, .. next.PublicLog.Take(Math.Max(0, 300 - log.Count))];

        // and the public slowly forgets, both ways
        next.Approval = ClampPct(next.Approval + (RestingApproval(state) - next.Approval) * 0.007);

        // a foreign spy in your ranks
        if (date.EndsWith("-01") && TotalStaff(state) >= 20)
        {
            double roll = Roll(next);
            if (roll < 0.012 * (1 - SecurityDefense(state)))
                Harm(next, next, 20, "It came out that one of your engineers was in a relationship with a Chinese intelligence officer.");
        }

        // objectives pay out once
        foreach (var o in ObjectivesFor(next))
        {
            if (next.ObjectivesDone.Contains(o.Id) || !ObjectiveOpen(next, o.Id) || !o.Done(next)) continue;
            next.ObjectivesDone = next.ObjectivesDone.Plus(o.Id);
            var rw = o.Reward;
            next.Cash += rw.Cash;
            if (rw.Gpus != 0)
            {
                double fit = Math.Min(rw.Gpus, FreeSlots(next));
                var installed = InstallChips(next, fit);
                next.Chips = installed.Chips;
                next.Gpus = installed.Gpus;
                next.Cash += (rw.Gpus - fit) * ChipPrice(next);
            }
            next.Data += rw.Data;
            next.Approval = MoveApproval(next.Approval, rw.Calm);
            if (rw.Elite)
            {
                var pool = ElitePool(next);
                double pick = Roll(next);
                if (pool.Count > 0) next.Candidates = next.Candidates.Plus(new Candidate { Kind = "elite", Id = next.NextPersonId++, EliteId = pool[(int)Math.Floor(pick * pool.Count)], Expires = AddDays(date, 90), Free = true });
            }
            string reward = RewardText(rw);
            next.News = AddNews(next, $"Objective complete: {o.Text}.{(reward.Length > 0 ? $" Reward: {reward}." : "")}");
        }

        InvestigationDay(state, next, date);
        if (next.GameOver is not null) return next;

        GovDay(state, next, date);
        if (next.GameOver is not null) return next;

        // cash in the bank earns interest
        if (next.Cash > 0) next.Cash += next.Cash * AlgoSum(state, "cashYield") / 365;

        // bills are paid a day at a time
        next.Cash -= DailyCosts(next);

        // below zero, the bankruptcy clock runs
        if (next.Cash < 0)
        {
            if (next.BankruptDays is null)
            {
                next.BankruptDays = BANKRUPT_DAYS;
                next.News = AddNews(next, $"{state.CompanyName} is below zero. Stay below for {BANKRUPT_DAYS} days in a row and you go bankrupt.");
            }
            next.BankruptDays -= 1;
            if (next.BankruptDays == BANKRUPT_WARN)
                next.Popups = next.Popups.Plus(new Popup
                {
                    Kind = "event",
                    Title = "Out of money",
                    Text = $"{state.CompanyName} has been below zero for {BANKRUPT_DAYS - BANKRUPT_WARN} days. {BANKRUPT_WARN} more and you go bankrupt: raise money, release a model, sell buildings or GPUs, or let people go. Getting back above zero resets the clock.",
                });
            if (next.BankruptDays <= 0)
            {
                string text = $"{state.CompanyName} ran out of money and went bankrupt. The lights are off, the GPUs are sold, and the race goes on without you.";
                next.GameOver = new GameOver { Date = date, Text = text, Won = false };
                next.News = AddNews(next, text);
            }
        }
        else if (next.BankruptDays is not null)
        {
            next.News = AddNews(next, "Back above zero. The bankruptcy clock is reset.");
            next.BankruptDays = null;
        }

        // sealed skill branches open when their gate is met, and stay open
        foreach (var b in C.List("BRANCHES"))
        {
            var gate = b.O("gate");
            if (gate is not null && !next.BranchesOpen.Contains(b.Id) && GateMet(next, gate))
            {
                next.BranchesOpen = next.BranchesOpen.Plus(b.Id);
                if (FieldOpen(next, b.S("field"))) next.News = AddNews(next, $"New branch in {C.StrMap("FIELD_NAMES")[b.S("field")]}: {b.S("name")}. Find it in Skills.");
            }
        }

        // skills open as you hire and build what they need
        foreach (var (f, u) in FIELD_UNLOCK)
            if (!next.FieldsOpen.Contains(f) && u.Open(next))
            {
                next.FieldsOpen = next.FieldsOpen.Plus(f);
                next.News = AddNews(next, $"New skill: {C.StrMap("FIELD_NAMES")[f]}. Find it in Skills.");
            }

        return next;
    }

    /// <summary>A training run (not a protocol) has finished: the new or post-trained model.</summary>
    static void FinishTraining(GameState state, GameState next, TrainingRun run, string date)
    {
        double roll = Roll(next), luck = Roll(next);
        var old = run.Kind == "post" ? next.Models.FirstOrDefault(m => m.Id == run.ModelId) : null;
        Model model;
        if (old is not null)
        {
            bool misaligned = old.Roll < run.Risk;
            model = old with
            {
                Score = run.BaseScore * (0.95 + 0.1 * luck),
                Stage = "post",
                Facade = run.Alignment,
                Alignment = misaligned ? HiddenAlignment(run.Alignment, old.Roll) : run.Alignment,
                Misaligned = misaligned,
                Risk = run.Risk,
                Features = old.Features.Concat(run.Features).Distinct().ToList(),
                Post = [.. old.Post, .. run.Plan.Algorithms],
                Tested = null,
                Flagged = false,
            };
            var m0 = model;
            next.Models = next.Models.Select(m => m.Id == old.Id ? m0 : m).ToList();
        }
        else
        {
            bool misaligned = roll < run.Risk;
            model = new Model
            {
                Id = next.Models.Aggregate(0, (n, m) => Math.Max(n, m.Id)) + 1,
                Name = run.Name,
                Score = run.BaseScore * TeamBonus(run.TeamEffort / run.Days) * (1 - SCORE_SPREAD + 2 * SCORE_SPREAD * luck) * Strategy.TrainedScoreMult(state, run.Days),
                Alignment = misaligned ? HiddenAlignment(run.Alignment, roll) : run.Alignment,
                Facade = run.Alignment,
                Risk = run.Risk,
                Roll = roll,
                TrainedOn = date,
                Released = false,
                Misaligned = misaligned,
                Size = run.Plan.Size,
                Serving = 0,
                Incidents = 0,
                Features = run.Features,
                Post = [],
                Stage = "base",
                Tested = null,
                Flagged = false,
                Rounds = 0,
                Quantized = false,
                Users = 0,
            };
            next.Models = [model, .. next.Models];
            if (next.Strat.Poisoned)
            {
                int mid = model.Id;
                if (!model.Misaligned && roll < 0.5) next.Models = next.Models.Select(m => m.Id == mid ? m with { Misaligned = true, Alignment = HiddenAlignment(m.Alignment, 0) } : m).ToList();
                next.Strat = next.Strat with { Poisoned = false };
            }
        }
        string what = old is not null
            ? $"Post-training finished: {model.Name} now has intelligence {IqText(model.Score)}."
            : $"Training finished: {model.Name} is a base model with intelligence {IqText(model.Score)}. Post-train it before you release it.";
        next.News = AddNews(next, model.Score >= SUPERINTELLIGENCE ? $"{model.Name} is an AGI, at intelligence {IqText(model.Score)}. Operations now has an AGI section: recursive self-improvement, alignment and more." : what);
    }

    // ---------- Objectives ----------

    public static string RewardText(Reward r)
    {
        var parts = new List<string>();
        if (r.Cash != 0) parts.Add(FmtMoney(r.Cash));
        if (r.Gpus != 0) parts.Add($"{Js.Str(r.Gpus)} GPUs");
        if (r.Data != 0) parts.Add($"{Js.Str(r.Data)} TB of data");
        if (r.Calm != 0) parts.Add($"+{Js.Str(r.Calm)} approval");
        if (r.Elite && TALENT_ON) parts.Add("a talent hire, no signing bonus");
        return string.Join(", ", parts);
    }

    static List<Objective>? objectives;

    static List<Objective> OBJECTIVES => objectives ??= BuildObjectives();

    static List<Objective> BuildObjectives()
    {
        var rounds = C.List("ROUNDS");
        bool algoField(string id, string field) => C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) && a.Sn("field") == field;
        return
        [
            new("rig", "Get some GPUs", "You can't afford a server rack. Your campus card opens the university's GPU lab until New Year: Operations, Your old campus card.", new(), s => ChipCount(s) > 0, true),
            new("data", "Get training data", "Copy the university's datasets before your card stops working (Operations), or put researchers on data collection (Get data).", new(), s => s.Data >= 1 || s.Models.Count > 0, true),
            new("train", "Train your first model", "Set up a training run from AI models in Operations.", new(Data: 10), s => s.Models.Count > 0),
            new("release", "Release a model", "Release it from AI models in Operations. Investors only look at released models.", new(Calm: 3), s => s.Models.Any(m => m.Released)),
            FUNDING_ROUNDS_ON
                ? new("seed", "Raise a seed round", TALENT_ON ? "Sign a term sheet under Investors in Operations. You need someone on fundraising." : "Sign a term sheet under Investors in Operations.", new(Gpus: 16, Elite: true), s => s.FundingStage >= 1)
                : new("seed", "Raise money from investors", "Learn Fundraising events in Marketing and host one.", new(Gpus: 16, Elite: true), s => s.Raised.Count > 0),
            new("team10", "Grow your team to 10 people", "Recruiting finds people; hire them in Campus. You may need more desks.", new(Cash: 100_000), s => TotalStaff(s) >= 10),
            new("building", "Put up a new building", "Buy land and build on your campus.", new(Cash: 150_000), s => s.Buildings.Any(b => !IsHq(b.Type) && b.DaysLeft == 0)),
            new("discovery", "Research an upgrade", "Your people earn skill points. Spend them on upgrades in the Skills tab.", new(Cash: 200_000), s => s.Algorithms.Any(id => !(C.Map("ALGORITHM_BY_ID").TryGetValue(id, out var a) && a.B("starting")))),
            new("elite", "Hire talent", "Some objectives reward talent, recruiting very rarely finds one, and you can poach from rival labs.", new(Calm: 5), s => s.Elites.Any(id => !new[] { "ivan", "daniel", "noor", "you", "wes" }.Contains(id)) || s.Elites.Count > 2),
            new("revenue", "Earn $50K a month from your models", "Serve released models with enough GPUs to meet demand.", new(Gpus: 32), s => s.RevenueToday * 30 >= 50_000),
            FUNDING_ROUNDS_ON
                ? new("seriesA", "Raise a Series A", $"Investors want a released model with intelligence {Js.Str(rounds[1].D("minIq"))} or more.", new(Gpus: 64, Elite: true), s => s.FundingStage >= 2)
                : new("seriesA", "Earn $250K a month from your models", "Better models, more GPUs serving them and approval all bring users.", new(Gpus: 64, Elite: true), s => s.RevenueToday * 30 >= 250_000),
            new("align5", "Research 3 alignment upgrades", "Put people on alignment research and spend the points in Research.", new(Calm: 5), s => s.Algorithms.Count(id => algoField(id, "alignment")) >= 3),
            new("intel100", "Train a model with intelligence 20", "Bigger models, more data and discoveries all help.", new(Cash: 1_000_000, Elite: true), s => s.Models.Any(m => m.Score >= FromIq(20))),
            new("deploy", "Use a model in your own research", "Models start to really help researchers at around 100 to 150 intelligence.", new(Data: 50), s => s.DeployedModelId is not null),
            FUNDING_ROUNDS_ON
                ? new("seriesB", "Raise a Series B", $"Investors want a released model with intelligence {Js.Str(rounds.Count > 2 ? rounds[2].D("minIq") : 0)} or more.", new(Gpus: 256), s => s.FundingStage >= 3)
                : new("seriesB", "Raise $10M from investors", "Fundraising events sell 3% of the company at what your models and approval say it's worth.", new(Gpus: 256), s => TotalRaised(s) >= 10_000_000),
            new("ipo", "Go public", "IPO from Investors in Operations once you've ticked every box there.", new(Calm: 5), s => s.IsPublic),
            new("intel500", "Train a model as smart as an average person", "Intelligence 100. You'll need serious compute and some rare discoveries.", new(Cash: 10_000_000, Elite: true), s => s.Models.Any(m => m.Score >= FromIq(100))),
            new("si", "Build an AGI", "Train a model with intelligence 150. Then put it into recursive self-improvement, in Operations.", new(Cash: 100_000_000), s => s.Models.Any(m => m.Score >= SUPERINTELLIGENCE)),
            new("win", "Ascend", "Get an aligned AGI to improve itself to intelligence 1,000,000, before a rival lab's AI does.", new(), s => s.Models.Any(m => m.Score >= ASCENSION && !m.Misaligned)),
        ];
    }

    public static List<ObjectiveStatus> Objectives(GameState state) =>
        ObjectivesFor(state).Select(o => new ObjectiveStatus(o.Id, o.Text, o.Hint, o.Reward, state.ObjectivesDone.Contains(o.Id) || (ObjectiveOpen(state, o.Id) && o.Done(state)))).ToList();

    static List<Objective> ObjectivesFor(GameState state) =>
        OBJECTIVES.Where(o => (!o.Bootstrap || state.Bootstrap) && (TALENT_ON || o.Id != "elite") && ((INVESTORS_ON && IPO_ON) || o.Id != "ipo") && (!FUNDING_ROUNDS_ON || o.Id != "seriesB" || C.List("ROUNDS").Count > 2)).ToList();

    static bool ObjectiveOpen(GameState state, string id)
    {
        if (!state.Bootstrap || state.FundingStage >= 1 || state.Raised.Count > 0) return true;
        var list = ObjectivesFor(state);
        return list.FindIndex(o => o.Id == id) <= list.FindIndex(o => o.Id == "seed");
    }

    public static ObjectiveStatus? CurrentObjective(GameState state) => Objectives(state).FirstOrDefault(o => !o.Complete);

    // ---------- Operations that send lent talent back when they go ahead ----------

    public static GameState CaseOp(GameState s, string op) => ReturnsLoans("recon", s, x => CaseOpNow(x, op));
    public static GameState ReconAgent(GameState s) => ReturnsLoans("recon", s, ReconAgentNow);
    public static GameState BribeAgent(GameState s, double amount) => ReturnsLoans("recon", s, x => BribeAgentNow(x, amount));
    public static GameState TestAlignment(GameState s, int modelId) => ReturnsLoans("alignment", s, x => TestAlignmentNow(x, modelId));
    public static GameState HostRecruitEvent(GameState s) => ReturnsLoans("recruiting", s, HostRecruitEventNow);
    public static GameState HostFundEvent(GameState s) => ReturnsLoans("fundraising", s, HostFundEventNow);
    public static GameState PlantAgent(GameState s, string rivalId) => ReturnsLoans("recon", s, x => PlantAgentNow(x, rivalId));
    public static GameState AcceptOffer(GameState s) => ReturnsLoans("fundraising", s, AcceptOfferNow);
    public static GameState ReconRival(GameState s, string rivalId, string target) => ReturnsLoans("recon", s, x => ReconRivalNow(x, rivalId, target));
    public static GameState PoachTalent(GameState s, string rivalId, string eliteId) => ReturnsLoans("recruiting", s, x => PoachTalentNow(x, rivalId, eliteId));
    public static GameState SabotageOp(GameState s, string rivalId, string op) => ReturnsLoans("recon", s, x => SabotageOpNow(x, rivalId, op));
}
