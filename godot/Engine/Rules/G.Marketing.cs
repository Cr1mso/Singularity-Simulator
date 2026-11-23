// game.ts: campaigns, smears, events, rivals poaching your talent.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public sealed record CampaignFactors(double Talent, double Team, double Skills, double Money, double Reference, double Power, double Mult);

public sealed record CampaignPlan(string Lead, double Staff, double Budget, int? ModelId = null, string? Target = null);

public sealed record LabRef(string Id, string Name);

public static partial class G
{
    public static double MarketingStaff(GameState state) => state.Staff.Count(p => p.Task == "pr");

    public static double FreeMarketingStaff(GameState state) => Math.Max(0, MarketingStaff(state) - state.Campaigns.Aggregate(0.0, (n, c) => n + c.Staff));

    public static List<string> CampaignLeads(GameState state) =>
        state.Elites.Where(id => AbilitiesOf(id).Contains("pr") && !state.Campaigns.Any(c => c.Lead == id)).ToList();

    public static List<LabRef> SmearTargets(GameState state)
    {
        if (state.Arena is not null) return state.Arena.Peers.Where(p => !p.Out).Select(p => new LabRef(p.Id, p.Name)).ToList();
        return VisibleRivals(state).Select(r => new LabRef(r.Id, r.S("name"))).ToList();
    }

    public static double LabValuation(GameState state, string? id = null)
    {
        if (string.IsNullOrEmpty(id)) return CompanyValuation(state);
        var peer = state.Arena?.Peers.FirstOrDefault(p => p.Id == id);
        if (peer is not null)
            return double.IsFinite(peer.Valuation) && peer.Valuation > 0 ? peer.Valuation : Math.Max(2_000_000, peer.Best is not null ? 2_500_000 * Math.Pow(ToIq(peer.Best.Score) / 6, 1.6) : 0);
        if (!C.Map("RIVAL_BY_ID").TryGetValue(id, out var r)) return CompanyValuation(state);
        var rep = RivalRep(state, id);
        return Math.Max(1_000_000_000, 12_500_000 * Math.Pow(ToIq(RivalModel(state, r).Score) / 6, 1.6) * (1 + 2 * RaceProgress(state))) * Math.Max(0.4, 1 + rep.Approval / 60);
    }

    public static double CampaignReference(GameState state, string kind, string? target = null) =>
        Math.Max(5_000, Js.Round(LabValuation(state, kind == "smear" ? target : null) * CAMPAIGN_BUDGET_SHARE / 1_000) * 1_000);

    public static List<double> CampaignBudgets(GameState state, string kind, string? target = null)
    {
        double rf = CampaignReference(state, kind, target);
        return BUDGET_STEPS.Select(m => Math.Max(1_000, Js.Round(rf * m / 1_000) * 1_000)).ToList();
    }

    public static CampaignFactors GetCampaignFactors(GameState state, string kind, string lead, double staff, double budget, string? target)
    {
        double talent = lead.Length > 0 ? 0.5 + TaskSkill(state, lead, "pr") / 10 : TALENT_ON ? 0 : 1;
        double team = 1 + Math.Min(2, Math.Max(0, staff) * 0.1);
        double skills = 1 + AlgoSum(state, "campaignPower") + (kind == "smear" ? AlgoSum(state, "smearPower") : 0);
        double reference = CampaignReference(state, kind, target);
        double money = Math.Min(MAX_MONEY_FACTOR, Math.Sqrt(Math.Max(0, double.IsNaN(budget) ? 0 : budget) / reference));
        double power = talent * team * skills * money;
        return new CampaignFactors(talent, team, skills, money, reference, power, 1 + CAMPAIGN_STRENGTH[kind] * power);
    }

    public static CampaignFactors GetCampaignFactors(GameState state, string kind, Campaign c) => GetCampaignFactors(state, kind, c.Lead, c.Staff, c.Budget, c.Target);

    static double RunningMult(GameState state, string kind, Func<Campaign, bool>? match = null)
    {
        var c = state.Campaigns.FirstOrDefault(x => x.Kind == kind && (match?.Invoke(x) ?? true));
        return c is not null ? GetCampaignFactors(state, kind, c).Mult : 1;
    }

    public static double ImageMult(GameState state) => RunningMult(state, "image");

    public static double SmearedMult(GameState state)
    {
        double raw = state.Arena is not null ? state.Arena.Smear ?? 1 : state.RivalCampaigns.Where(rc => rc.Kind == "smear").Aggregate(1.0, (n, rc) => n * (1 + RIVAL_SMEAR_STRENGTH * rc.Power));
        return state.Algorithms.Contains("cm_audits") ? 1 + (raw - 1) / 3 : raw;
    }

    public static string? WhyNotCampaign(GameState state, string kind, CampaignPlan plan)
    {
        var why = WhyNotMarketing(state, kind);
        if (why is not null) return why;
        if (state.Campaigns.Any(c => c.Kind == kind)) return $"Your {CAMPAIGNS[kind].Name.ToLowerInvariant()} is already running.";
        if (TALENT_ON && plan.Lead.Length == 0) return CampaignLeads(state).Count > 0 ? "Pick someone to run it." : "Every talent who can do marketing is already running a campaign.";
        if (plan.Lead.Length > 0 && !CampaignLeads(state).Contains(plan.Lead)) return "They can't run this.";
        if (plan.Staff > FreeMarketingStaff(state)) return "Not that many PR agents free.";
        if (kind == "smear" && !SmearTargets(state).Any(t => t.Id == plan.Target)) return "Pick a lab to smear.";
        if (!(plan.Budget > 0)) return "Pick a budget.";
        if (state.Cash < plan.Budget / 30) return "Not enough cash.";
        return null;
    }

    public static string LabName(GameState state, string? id = null) =>
        SmearTargets(state).FirstOrDefault(t => t.Id == id)?.Name
        ?? (id is not null && C.Map("RIVAL_BY_ID").TryGetValue(id, out var r) ? r.S("name") : null)
        ?? "a rival lab";

    public static GameState StartCampaign(GameState state, string kind, CampaignPlan plan)
    {
        if (WhyNotCampaign(state, kind, plan) is not null) return state;
        string text = kind == "image"
            ? $"{state.CompanyName} launched an image campaign: every good thing its models do, told everywhere."
            : $"Unflattering stories about {LabName(state, plan.Target)} have started appearing everywhere. Nobody knows where they come from.";
        var lent = LendElite(state, plan.Lead, "pr");
        var c = new Campaign { Kind = kind, Lead = plan.Lead, Staff = Math.Max(0, Math.Floor(plan.Staff)), Budget = Math.Max(0, Js.Round(plan.Budget)), Since = state.Date, Target = kind == "smear" ? plan.Target : null };
        return lent with { Campaigns = state.Campaigns.Plus(c), News = AddNews(state, text) };
    }

    public static string? WhyNotChangeCampaign(GameState state, string kind, double staff, double budget)
    {
        var c = state.Campaigns.FirstOrDefault(x => x.Kind == kind);
        if (c is null) return "It isn't running.";
        if (!(budget > 0)) return "Pick a budget.";
        if (staff < 0 || staff > c.Staff + FreeMarketingStaff(state)) return "Not that many PR agents free.";
        return null;
    }

    public static GameState ChangeCampaign(GameState state, string kind, double staff, double budget)
    {
        if (WhyNotChangeCampaign(state, kind, staff, budget) is not null) return state;
        return state with { Campaigns = state.Campaigns.Select(c => c.Kind == kind ? c with { Staff = Math.Floor(staff), Budget = Js.Round(budget) } : c).ToList() };
    }

    public static GameState StopCampaign(GameState state, string kind, string? why = null)
    {
        var c = state.Campaigns.FirstOrDefault(x => x.Kind == kind);
        if (c is null) return state;
        var campaigns = state.Campaigns.Where(x => !ReferenceEquals(x, c)).ToList();
        var next = state with { Campaigns = campaigns, News = AddNews(state, why ?? $"Your {CAMPAIGNS[kind].Name.ToLowerInvariant()} has wrapped up.") };
        if (next.EliteLoans.TryGetValue(c.Lead, out var loan) && loan.To == "pr" && !campaigns.Any(x => x.Lead == c.Lead)) next = ReturnElite(next, c.Lead);
        return next;
    }

    public static double SmearCaughtChance(GameState state) => Math.Max(0.02, 0.15 - Effort(state).Get("pr") * 0.004 - AlgoSum(state, "smearStealth"));

    public static Dictionary<string, string> Grudge(GameState state, string rivalId) => state.RivalGrudge.With(rivalId, AddDays(state.Date, 180));

    public static RivalRep RivalRep(GameState state, string rivalId) => new() { Approval = state.RivalRep.GetValueOrDefault(rivalId)?.Approval ?? 0 };

    static double RivalCampaignPower(GameState state, string rivalId, double luck)
    {
        double lead = rivalId == state.Race.Lead ? 1.3 : 1;
        return (0.6 + 0.8 * luck) * lead * (1 + 1.2 * RaceProgress(state));
    }

    static void RivalCampaignMonth(GameState state, GameState next)
    {
        bool youReleased = state.Models.Any(m => m.Released);
        foreach (var r in VisibleRivals(state))
        {
            if (RivalModel(state, r).Score == 0) continue;
            bool grudging = (state.RivalGrudge.GetValueOrDefault(r.Id) ?? "").Gt(state.Date);
            double odds = youReleased ? (grudging || r.Id == STAN_LAB ? 0.6 : 0.05) : 0;
            const string kind = "smear";
            if (next.RivalCampaigns.Any(c => c.Rival == r.Id && c.Kind == kind)) continue;
            double roll = Roll(next);
            if (roll >= odds) continue;
            double luck = Roll(next);
            next.RivalCampaigns = next.RivalCampaigns.Plus(new RivalCampaign { Rival = r.Id, Kind = kind, DaysLeft = RIVAL_CAMPAIGN_DAYS, Power = RivalCampaignPower(state, r.Id, luck) });
            next.News = AddNews(next, $"{r.S("name")} has started a smear campaign against {state.CompanyName}. Every slip your models make will get more attention for a while.");
        }
    }

    const double RIVAL_CAMPAIGN_DAYS = 60;
    const double RIVAL_INCIDENT_DAY = 1.0 / 20;

    static void CampaignDay(GameState state, GameState next, string date)
    {
        if (date.EndsWith("-01") && state.Arena is null) RivalCampaignMonth(state, next);
        next.RivalCampaigns = next.RivalCampaigns.Select(rc => rc with { DaysLeft = rc.DaysLeft - 1 }).Where(rc => rc.DaysLeft > 0).ToList();

        var rep = new Dictionary<string, RivalRep>(next.RivalRep);
        double agents = MarketingStaff(next);
        foreach (var c in next.Campaigns.ToList())
        {
            string name = CAMPAIGNS[c.Kind].Name.ToLowerInvariant();
            void Stop(string why) => StateCopy.Assign(next, StopCampaign(next, c.Kind, why));
            if (c.Lead.Length > 0 && !next.Elites.Contains(c.Lead)) { Stop($"Your {name} stopped: nobody is running it any more."); continue; }
            if (next.Cash < c.Budget / 30) { Stop($"Your {name} stopped: there's no money left for it."); continue; }
            if (c.Kind == "smear" && !SmearTargets(next).Any(t => t.Id == c.Target)) { Stop($"Your smear campaign stopped: {LabName(next, c.Target)} is gone."); continue; }
            next.Cash -= c.Budget / 30;
            double staff = Math.Min(c.Staff, agents);
            agents -= staff;
            if (staff != c.Staff) next.Campaigns = next.Campaigns.Select(x => ReferenceEquals(x, c) ? x with { Staff = staff } : x).ToList();
            if (c.Kind != "smear" || string.IsNullOrEmpty(c.Target)) continue;
            var f = GetCampaignFactors(next, "smear", c.Lead, staff, c.Budget, c.Target);
            if (state.Arena is null && C.Map("RIVAL_BY_ID").TryGetValue(c.Target, out var r))
            {
                double roll1 = Roll(next);
                if (roll1 < RIVAL_INCIDENT_DAY * (f.Mult - 1))
                {
                    double score = RivalModel(state, r).Score;
                    var options = INCIDENTS.Where(x => x.MinScore <= score).ToList();
                    var inc = options[(int)(Math.Floor(roll1 / (RIVAL_INCIDENT_DAY * (f.Mult - 1)) * options.Count) % options.Count)];
                    double v = rep.GetValueOrDefault(c.Target)?.Approval ?? 0;
                    rep[c.Target] = new RivalRep { Approval = Math.Max(-40, v - 2 - inc.Hit) };
                    string lost = "";
                    if (c.Target == state.Race.Lead && date.Lt(state.Race.SiDate))
                    {
                        double days = Math.Max(1, Js.Round(inc.Hit / 2));
                        next.Race = next.Race with { SiDate = AddDays(next.Race.SiDate, days) };
                        lost = $" It cost them about {Js.Str(days)} {(days == 1 ? "day" : "days")}.";
                    }
                    next.News = AddNews(next, $"{inc.Text.ReplaceFirst("{model}", $"{r.S("name")}'s {RivalModel(state, r).Name}")} Your smear campaign made sure everyone heard.{lost}");
                }
            }
            if (c.Exposed == true) continue;
            double roll = Roll(next);
            if (roll < 1 - Math.Pow(1 - SmearCaughtChance(state), 1.0 / 30))
            {
                string who = LabName(next, c.Target);
                next.Approval = MoveApproval(next.Approval, -8);
                if (state.Arena is null) next.RivalGrudge = Grudge(next, c.Target);
                next.Campaigns = next.Campaigns.Select(x => x.Kind == c.Kind ? x with { Exposed = true } : x).ToList();
                next.News = AddNews(next, $"Reporters traced the stories about {who} back to {state.CompanyName}. Approval −8, and {who} is out for revenge. The campaign goes on.");
            }
        }
        next.RivalRep = rep;
    }

    // ---------- Events ----------

    public const double RECRUIT_EVENT_COST = 75_000;

    public static double RecruitEventChance(GameState state) =>
        Math.Max(0.05, Math.Min(0.75, 0.25 + Effort(state).Get("recruiting") * 0.01 + (state.Approval - 50) / 200 + AlgoSum(state, "recruitEventBonus")));

    public static string? WhyNotRecruitEvent(GameState state)
    {
        var why = WhyNotMarketing(state, "recruit");
        if (why is not null) return why;
        if (state.Cash < RECRUIT_EVENT_COST) return "Not enough cash.";
        if (ElitePool(state).Count == 0) return "All the talent you could find is already working for you or on your list.";
        if (state.Candidates.Count >= MAX_LEADS) return "Your lead list is full. Hire or pass on someone first.";
        return ReadyText(state, "recruitEvent");
    }

    static GameState HostRecruitEventNow(GameState state)
    {
        if (WhyNotRecruitEvent(state) is not null) return state;
        int seed = state.Seed;
        double roll = Rand.Draw(ref seed), pick = Rand.Draw(ref seed);
        var o = state with { Seed = seed, Cash = state.Cash - RECRUIT_EVENT_COST, ReadyOn = state.ReadyOn.With("recruitEvent", AddDays(state.Date, 30)) };
        if (roll < RecruitEventChance(state))
        {
            var pool = ElitePool(state);
            string found = pool[(int)Math.Floor(pick * pool.Count)];
            o.Candidates = state.Candidates.Plus(new Candidate { Kind = "elite", Id = state.NextPersonId, EliteId = found, Expires = AddDays(state.Date, 60) });
            o.NextPersonId = state.NextPersonId + 1;
            o.News = AddNews(state, $"Your recruiting event went well: {Elite(found)!.S("name")} wants to talk. See Campus.");
        }
        else o.News = AddNews(state, "Your recruiting event had good food and nobody special. Maybe next time.");
        return o;
    }

    public const double FUND_EVENT_STAKE = 0.03;

    public static double CompanyValuation(GameState state)
    {
        var best = BestModel(state, true);
        double models = best is not null ? 2_500_000 * Math.Pow(ToIq(best.Score) / 6, 1.6) : 0;
        double sales = state.RevenueToday * 365 * 12;
        return Math.Max(Math.Max(2_000_000, models), sales) * ApprovalFactor(state) * LevelPerks(state).Valuation;
    }

    public static double FundEventCost(GameState state) => 25_000 * (1 + CompanyStage(state));

    public static double FundEventChance(GameState state) =>
        Math.Max(0.2, Math.Min(0.95, 4 * (0.25 + Effort(state).Get("fundraising") * 0.01 + (state.Approval - 50) / 250)));

    public sealed record FundDeal(double Amount, double Stake, double Valuation);

    public static FundDeal FundEventDeal(GameState state)
    {
        double valuation = CompanyValuation(state) * AlgoProduct(state, "fundEventMult");
        return new FundDeal(valuation * FUND_EVENT_STAKE, FUND_EVENT_STAKE, valuation);
    }

    public static string? WhyNotFundEvent(GameState state)
    {
        var why = WhyNotMarketing(state, "fund");
        if (why is not null) return why;
        if (!state.Incorporated) return "Found your company first (in Operations). Investors need something to invest in.";
        if (state.IsPublic || state.Ipo is not null) return "You're going public: money comes from the stock market now.";
        if (state.Approval < 20) return $"Investors won't come while approval is this low ({Js.Str(Js.Round(state.Approval))}%).";
        if (state.Cash < FundEventCost(state)) return "Not enough cash.";
        return ReadyText(state, "fundEvent");
    }

    static GameState HostFundEventNow(GameState state)
    {
        if (WhyNotFundEvent(state) is not null) return state;
        var (roll, seed) = Rand.Next(state.Seed);
        var o = state with { Seed = seed, Cash = state.Cash - FundEventCost(state), ReadyOn = state.ReadyOn.With("fundEvent", AddDays(state.Date, 60)) };
        if (roll < FundEventChance(state))
        {
            var deal = FundEventDeal(state);
            o.Cash += deal.Amount;
            o.Owners = Dilute(state.Owners, new Owner { Id = "angels", Name = "Event investors", Kind = "investor", Share = deal.Stake });
            o.Raised = state.Raised.Plus(new RaisedRecord { Round = -1, Amount = deal.Amount, Valuation = deal.Valuation, Date = state.Date });
            o.News = AddNews(state, $"Investors at your fundraising event put in {FmtMoney(deal.Amount)} for {PctText(deal.Stake)} of {state.CompanyName}.");
        }
        else o.News = AddNews(state, "Your fundraising event went late, but nobody wrote a check.");
        return o;
    }

    public static double TotalRaised(GameState state) => state.Raised.Aggregate(0.0, (n, r) => n + r.Amount);

    public static double TalentPoachChance(GameState state, string eliteId)
    {
        var e = Elite(eliteId);
        if (e is null || eliteId == "you" || (C.List("STARTS").FirstOrDefault(s => s.Id == state.StartId)?.Strs("elites").Contains(eliteId) ?? false)) return 0;
        double mood = Math.Max(0.3, Math.Min(2.6, 1 + (50 - state.Approval) / 25));
        return 0.015 * mood * Math.Max(0.05, 1.1 - e.O("stats")!.D("loyalty") / 10);
    }

    static void TalentPoachMonth(GameState state, GameState next)
    {
        var rivals = VisibleRivals(state);
        if (rivals.Count == 0) return;
        foreach (var id in state.Elites)
        {
            double roll = Roll(next), pick = Roll(next);
            if (roll >= TalentPoachChance(state, id)) continue;
            string who = rivals[(int)Math.Floor(pick * rivals.Count)].S("name");
            next.Elites = next.Elites.Where(x => x != id).ToList();
            next.EliteTask = next.EliteTask.With(id, null);
            next.Positions = next.Positions.With(id, null);
            next.News = AddNews(next, $"{Elite(id)!.S("name")} left for {who}.{(state.Approval < 45 ? " People don't like working somewhere the public dislikes." : "")}");
            return;
        }
    }

    public const double RECON_COST = 250_000;
    public const double AGENT_COST = 500_000;
}
