using Godot;
using Singularity.Engine.Content;
using Singularity.Engine.Core;
using Singularity.Engine.Rules;
using Singularity.Engine.State;
using Singularity.Game.Screens;
using Singularity.Game.Ui;
using static Singularity.Game.Ui.U;

namespace Singularity.Game.Windows;

/// <summary>Investment: the next round, the cap table and founding the company (InvestorsWindow in FundingView.tsx).</summary>
public partial class InvestorsWindow : LiveWindow
{
    static readonly Dictionary<string, string> KIND = new() { ["founder"] = "founder", ["pool"] = "unissued", ["elite"] = "talent", ["investor"] = "investors", ["public"] = "stock market" };
    string name = "";

    public InvestorsWindow(GameScreen s) : base(s, "Operations", "Investors", 860) { }

    protected override void Render(GameState g)
    {
        var offer = G.CurrentOffer(g);
        var rounds = C.List("ROUNDS");
        var next = g.FundingStage < rounds.Count ? rounds[g.FundingStage] : null;
        var cols = H(14);
        cols.AddChild(Grow(Round(g, offer, next)));
        cols.AddChild(Grow(Owners(g)));
        Content.AddChild(cols);

        var (rc, rb) = Card("Rounds");
        for (int i = 0; i < rounds.Count && i <= g.FundingStage; i++)
        {
            var r = rounds[i];
            var done = g.Raised.FirstOrDefault(x => x.Round == i);
            rb.AddChild(H(12, Width(L(r.S("name"), "Strong"), 120), Grow(L(G.RoundNeed(g, i), "Small")),
                L(done is not null ? $"Raised {Fmt.Money(done.Amount)} on {Fmt.LongDate(done.Date)}" : i == g.FundingStage ? "Next" : $"~{Js.Round(r.D("stake") * 100)}% stake", done is not null ? "Good" : "Small")));
        }
        Content.AddChild(rc);
    }

    Control Round(GameState g, Offer offer, Obj? next)
    {
        var (card, body) = Card(g.Raising is { } r0 ? $"{C.List("ROUNDS")[r0.Round].S("name")} closing" : next?.S("name") ?? "All rounds raised");
        if (g.Raising is { } r)
        {
            body.AddChild(P($"Investors are putting in {Fmt.Money(r.Amount)} at a {Fmt.Money(r.Valuation)} valuation."));
            body.AddChild(Progress(1 - r.DaysLeft / C.List("ROUNDS")[r.Round].D("closeDays")));
            body.AddChild(P($"Due diligence: {Math.Ceiling(r.DaysLeft)} days until the money arrives.", "Muted"));
        }
        else if (offer.Blocked is not null)
        {
            body.AddChild(P(offer.Blocked, "Muted"));
            if (!g.Incorporated) FoundCompany(g, body);
        }
        else
        {
            body.AddChild(P($"Investors offer {Fmt.Money(offer.Amount)} for {Js.Round(offer.Stake * 100)}% of {(g.Incorporated ? g.CompanyName : "your company")}, valuing it at {Fmt.Money(offer.Valuation)}."));
            if (!g.Incorporated) FoundCompany(g, body);
            if (offer.Round >= 0) body.AddChild(P("The offer grows with your best released model's intelligence, approval and your fundraisers' skill. You can wait for a better one.", "Muted"));
            var why = G.WhyNotAcceptOffer(g);
            var b = B(offer.Round >= 0 ? "Sign the term sheet" : "Take the check", () => Act(G.AcceptOffer), why, kind: "Primary");
            b.Name = "accept-offer";
            body.AddChild(H(0, b));
            if (why is not null) body.AddChild(P(why, "Why"));
        }
        return card;
    }

    void FoundCompany(GameState g, VBoxContainer body)
    {
        body.AddChild(P("Nobody signs a deal with two people in a storage unit. Fundraising events, contracts and press need a real company. What is it called?", "Small"));
        var edit = new LineEdit { Name = "new-company-name", Text = name, MaxLength = 40, PlaceholderText = "e.g. Dropout Labs", SizeFlagsHorizontal = SizeFlags.ExpandFill };
        var found = B("Found the company", () => Act(x => G.Incorporate(x, name)), G.WhyNotIncorporate(g, name), kind: "Primary");
        found.Name = "found-company";
        edit.TextChanged += t =>
        {
            name = t;
            var why = G.WhyNotIncorporate(S.Game, name);
            found.Disabled = why is not null;
            found.TooltipText = why ?? "";
        };
        body.AddChild(H(8, edit, found));
    }

    Control Owners(GameState g)
    {
        var (card, body) = Card($"Who owns {(g.Incorporated ? g.CompanyName : "what you're building")}");
        var stake = G.FounderStake(g);
        body.AddChild(H(8, L("You own", "Small"), L(G.PctText(stake), "StatValue"), stake < 0.5 ? L("· less than half", "Why") : Spacer()));
        foreach (var o in g.Owners.OrderByDescending(o => o.Share))
        {
            var bar = Progress(o.Share);
            bar.CustomMinimumSize = new Vector2(120, 10);
            body.AddChild(H(10, Grow(L($"{(o.Id == "founder" ? $"{g.FounderName} (you)" : o.Name)} · {KIND.GetValueOrDefault(o.Kind, o.Kind)}", "Small")), bar, Width(L(G.PctText(o.Share), "Mono", align: HorizontalAlignment.Right), 60)));
        }
        var best = G.BestModel(g, true);
        body.AddChild(P($"Investors get new shares, so everyone's slice shrinks. Total raised: {Fmt.Money(g.Raised.Sum(r => r.Amount))}. Best released intelligence: {(best is not null ? G.IqText(best.Score) : "none")}.", "Muted"));
        var why = G.WhyNotGrowPool(g);
        var grow = B("Grow the stock pool by 5%", () => Act(G.GrowPool), why, kind: "Ghost");
        grow.Name = "grow-pool";
        body.AddChild(H(0, grow));
        return card;
    }
}

/// <summary>Until New Year, your old card still opens the university's GPU lab and server room ($10,000 and a Dream).</summary>
public partial class CampusCardWindow : LiveWindow
{
    public CampusCardWindow(GameScreen s) : base(s, "Operations", "Your old campus card", 640) { }

    protected override void Render(GameState g)
    {
        if (!G.CampusCardOpen(g)) { Content.AddChild(P("It's a piece of plastic now.", "Muted")); return; }
        int days = Math.Max(0, G.DaysBetween(g.Date, g.CampusCardUntil!));
        Content.AddChild(P($"It still opens the GPU lab and the server room for {Fmt.Plural(days, "more day", "more days")}. After New Year it's a piece of plastic. You can't afford GPUs or a server rack, and the university has both."));
        void Op(string id, string label, string? why, Func<GameState, GameState> go, string text)
        {
            var b = B(label, () => Act(go), why, kind: "Primary");
            b.Name = id;
            var row = new PanelContainer { ThemeTypeVariation = "Row" };
            row.AddChild(H(12, b, Grow(P(text, "Small"))));
            Content.AddChild(row);
        }
        Op("steal-gpus", g.StoleGpus ? "GPUs taken" : $"Take a rack of {G.UNI_GPUS} GPUs", G.WhyNotStealGpus(g), G.StealGpus,
            $"A full server rack from the GPU lab, out the loading dock at 3 a.m. Worth about {Fmt.Money(G.UNI_GPUS * 10_000 + 25_000)}.");
        Op("take-uni-data", g.TookUniData ? "Datasets copied" : $"Copy the datasets · +{G.UNI_DATA_TB} TB", G.WhyNotTakeUniData(g), G.TakeUniData,
            "The department's research datasets, onto a stack of hard drives.");
    }
}

/// <summary>Every model you know of: public ones, your own and what your spies have seen (PublicModels.tsx, as a plain list).</summary>
public partial class KnownModelsWindow : LiveWindow
{
    public KnownModelsWindow(GameScreen s) : base(s, "AI models", "Every known model", 760) { }

    protected override void Render(GameState g)
    {
        var grid = Grid(4, 18, 6);
        foreach (var h in new[] { "Model", "Lab", "Intelligence", "Users" }) grid.AddChild(L(h.ToUpperInvariant(), "Eyebrow"));
        foreach (var m in G.KnownModels(g).OrderByDescending(m => m.Score))
        {
            var name = L(m.Name + (m.Status == "yours" ? " (unreleased)" : m.Status == "spied" ? " (seen by spies)" : ""), m.Mine ? "Strong" : null);
            grid.AddChild(Grow(name));
            grid.AddChild(Color(L(m.Owner, "Small"), new Color(m.Color)));
            grid.AddChild(L(G.IqText(m.Score), "Mono"));
            grid.AddChild(L(m.Users > 0 ? ModelText.Users(m.Users) : "", "Mono"));
        }
        Content.AddChild(grid);
        Content.AddChild(P("Intelligence 100 is the average person; 150 is AGI.", "Muted"));
    }
}
