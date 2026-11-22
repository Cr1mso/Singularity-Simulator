// game.ts: Twiddle (twids) and texts on the phone.
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.State;
using static Singularity.Engine.Content.Fns;

namespace Singularity.Engine.Rules;

public static partial class G
{
    const int MAX_TWIDS = 60;

    static bool? NBool(Obj o, string key) => o.Json[key] is System.Text.Json.Nodes.JsonValue v && v.TryGetValue(out bool b) ? b : null;

    static string FillTwid(GameState state, string text, Dictionary<string, string>? vars = null)
    {
        vars ??= [];
        string leader = C.Map("RIVAL_BY_ID").TryGetValue(state.Race.Lead, out var r) ? r.S("name") : "OpenIntelligence";
        return text
            .Replace("{company}", state.Incorporated ? state.CompanyName : $"{state.FounderName}'s startup")
            .Replace("{founder}", state.FounderName)
            .Replace("{model}", vars.GetValueOrDefault("model") ?? "")
            .Replace("{lab}", vars.GetValueOrDefault("lab") ?? "")
            .Replace("{leader}", leader);
    }

    static void PushTwid(GameState s, string author, string text, string? key = null)
    {
        if (s.TwidRate <= 0 && author != "carolyne") return;
        double r = Roll(s), r2 = Roll(s);
        double fame = C.Map("TWID_AUTHOR_BY_ID").TryGetValue(author, out var a) ? a.D("fame", 1000) : 1000;
        double likes = Js.Round(fame * (0.3 + r * 1.4));
        var twid = new Twid { Id = s.NextTwidId, Author = author, Text = text, Date = s.Date, Likes = likes, Retwids = Js.Round(likes * (0.05 + r2 * 0.2)) };
        s.Twids = s.Twids.Prepend(twid, MAX_TWIDS);
        s.NextTwidId = twid.Id + 1;
        if (key is not null) s.TwidsUsed = s.TwidsUsed.Plus(key);
    }

    /// <summary>Someone reacts to something that happened: <paramref name="count"/> different accounts. Changes <paramref name="s"/> in place.</summary>
    public static void TwidEvent(GameState s, string ev, Dictionary<string, string>? vars = null, int count = 1)
    {
        if (s.TwidRate <= 0) return;
        var all = C.List("EVENT_TWIDS");
        var pool = all.Select((t, i) => (T: t, Key: $"ev:{ev}:{i}")).Where(x => x.T.S("event") == ev && TwidFits(s, x.T.S("author"), x.T)).ToList();
        var fresh = pool.Where(x => !s.TwidsUsed.Contains(x.Key)).ToList();
        var from = fresh.Count >= count ? fresh : pool;
        var authors = new HashSet<string>();
        for (int n = 0; n < count && from.Count > 0; n++)
        {
            var left = from.Where(x => !authors.Contains(x.T.S("author"))).ToList();
            if (left.Count == 0) break;
            double r = Roll(s);
            var pick = left[(int)Math.Floor(r * left.Count)];
            authors.Add(pick.T.S("author"));
            PushTwid(s, pick.T.S("author"), FillTwid(s, pick.T.S("text"), vars), fresh.Contains(pick) ? pick.Key : null);
        }
    }

    static bool TwidFits(GameState s, string author, Obj t)
    {
        string? from = t.Sn("from"), to = t.Sn("to");
        if ((!string.IsNullOrEmpty(from) && s.Date.Lt(from)) || (!string.IsNullOrEmpty(to) && s.Date.Gt(to)) || !AuthorActive(author, s.Date)) return false;
        var office = NBool(t, "office");
        if (office is not null && (PresidentOn(s.Date) == author) != office.Value) return false;
        var agi = NBool(t, "agi");
        if (agi is not null && s.Date.Ge(s.Race.SiDate) != agi.Value) return false;
        return true;
    }

    static void TwidDay(GameState state, GameState next, string date)
    {
        double rate = next.TwidRate;
        if (rate <= 0) return;
        bool ivanYours = state.Elites.Contains("ivan");
        var used = new HashSet<string>(next.TwidsUsed);
        bool postedReal = false;
        foreach (var t in state.Arena is not null ? Array.Empty<Obj>() : C.List("DATED_TWIDS"))
        {
            string td = t.S("date");
            if (td.Le(state.Date) || td.Gt(date) || used.Contains(t.Id) || (t.B("skipIfIvanYours") && ivanYours) || !AuthorActive(t.S("author"), td)) continue;
            double keep = Roll(next);
            if (keep >= rate)
            {
                next.TwidsUsed = next.TwidsUsed.Plus(t.Id);
                continue;
            }
            PushTwid(next, t.S("author"), FillTwid(next, t.S("text")), t.Id);
            postedReal = true;
        }
        string[] big = ["openintel", "infini", "humane", "vantage"];
        foreach (var r in VisibleRivals(state))
        {
            if (!big.Contains(r.Id)) continue;
            string before = RivalModel(state, r).Name;
            var now = RivalModel(next, r);
            if (string.IsNullOrEmpty(now.Name) || now.Name == before || now.Score <= 0) continue;
            double roll = Roll(next);
            var vars = new Dictionary<string, string> { ["model"] = now.Name, ["lab"] = r.S("name") };
            if (r.Id == "openintel" && !postedReal && roll < 0.6 * rate) TwidEvent(next, "oiRelease", vars);
            else if (r.Id != "openintel" && roll < 0.3 * rate) TwidEvent(next, "rivalRelease", vars);
        }
        double chatter = Roll(next);
        if (postedReal || chatter >= C.Num("TWID_CHANCE_PER_DAY") * rate) return;
        var open = C.List("AMBIENT_TWIDS").Where(t => !used.Contains(t.Id) && TwidFits(next, t.S("author"), t) && (!t.B("needsCompany") || state.Incorporated) && !(t.S("author") == "ivan" && ivanYours)).ToList();
        if (open.Count == 0) return;
        bool agi = date.Ge(next.Race.SiDate);
        double weight(string a) => AmbientWeight(a, date, agi);
        var authors = open.Select(t => t.S("author")).Distinct().ToList();
        double total = authors.Aggregate(0.0, (n, a) => n + weight(a));
        double pick = Roll(next);
        double x = pick * total;
        string author = authors.FirstOrDefault(a => (x -= weight(a)) < 0) ?? authors[^1];
        var theirs = open.Where(t => t.S("author") == author).ToList();
        pick = Roll(next);
        var tw = theirs[(int)Math.Floor(pick * theirs.Count)];
        PushTwid(next, tw.S("author"), FillTwid(next, tw.S("text")), tw.Id);
    }

    static void PushText(GameState s, string from, string text)
    {
        var t = new PhoneText { Id = s.NextTwidId, From = from, Text = text, Date = s.Date };
        s.Texts = s.Texts.Prepend(t, MAX_TWIDS);
        s.NextTwidId = t.Id + 1;
    }

    static void GrampaText(GameState s, string model, bool lead)
    {
        if (s.Date.Lt(s.GrampaAfter)) return;
        double r = Roll(s);
        if (!lead && r > 0.5) return;
        var used = new HashSet<string>(s.TwidsUsed);
        var all = C.List("GRAMPA_TEXTS").Select((t, i) => (T: t, Key: $"grampa:{i}")).ToList();
        var pool = all.Where(x => (lead || !x.T.B("lead")) && !used.Contains(x.Key)).ToList();
        var fresh = pool.Count > 0 ? pool : all.Where(x => lead || !x.T.B("lead")).ToList();
        r = Roll(s);
        var pick = fresh[(int)Math.Floor(r * fresh.Count)];
        PushText(s, "grampa", FillTwid(s, pick.T.S("text"), new() { ["model"] = model }));
        s.TwidsUsed = s.TwidsUsed.Plus(pick.Key);
        s.GrampaAfter = AddDays(s.Date, C.Num("GRAMPA_GAP_DAYS"));
    }

    static void StanDay(GameState s)
    {
        double chance = C.Num("STAN_TEXT_CHANCE");
        double r = Roll(s);
        if (r >= chance) return;
        var used = new HashSet<string>(s.TwidsUsed);
        var pool = C.Strs("STAN_TEXTS").Select((text, i) => (Text: text, Key: $"stan:{i}")).Where(x => !used.Contains(x.Key)).ToList();
        if (pool.Count == 0) return;
        var pick = pool[0].Key == "stan:0" ? pool[0] : pool[(int)Math.Floor(r / chance * pool.Count)];
        PushText(s, "stan", pick.Text);
        s.TwidsUsed = s.TwidsUsed.Plus(pick.Key);
    }

    static void ExDay(GameState s, string date)
    {
        int stage = s.ExStage;
        if (stage == 0 && s.Cash >= C.Num("EX_CASH"))
        {
            PushText(s, "carolyne", C.Str("EX_COFFEE"));
            s.ExStage = 1;
            s.ExNext = AddDays(date, C.Num("EX_ANGRY_DAYS"));
        }
        else if (stage == 1 && !string.IsNullOrEmpty(s.ExNext) && date.Ge(s.ExNext))
        {
            PushText(s, "carolyne", C.Str("EX_ANGRY"));
            s.ExStage = 2;
            s.ExNext = AddDays(date, C.Num("EX_TWID_DAYS"));
        }
        else if (stage == 2 && !string.IsNullOrEmpty(s.ExNext) && date.Ge(s.ExNext))
        {
            PushTwid(s, "carolyne", FillTwid(s, C.Str("EX_TWID")));
            s.ExStage = 3;
            s.ExNext = null;
        }
    }
}
