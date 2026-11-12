# How reputation and money work

This is what the engine actually does today (`src/engine/game.ts`), with the numbers. "Per day" means per game day. Effort is the sum of the levels of everyone on a job (an employee at level 2 adds 2), plus talent and your own AI.

## Hype (0 to 100)

Hype is how much people are talking about you. It starts at 10 in most starts.

### What hype does

| Effect | Formula | At hype 0 | At 50 | At 100 |
|---|---|---|---|---|
| Pull of every released model (`hypeTaste`) | `2^((hype − 30)/25)`: ×1 at 30, doubling every 25 | ×0.44 | ×1.74 | ×6.96 |
| Company valuation (what fundraising events sell 3% at) | `0.5 + hype/100` | ×0.5 | ×1.0 | ×1.5 |
| Chance a fundraising event lands a check | `+hype/300` to a 15% base | +0 | +17 points | +33 points |
| Chance of finding talent while recruiting (weekly) | `0.9 + hype/100 + (approval−50)/50`, at least 0.2 | ×0.9 | ×1.4 | ×1.9 |
| Chance a poaching offer lands | `+hype/400` to a 20% base | +0 | +12.5 points | +25 points |
| Chance a recruiting event finds talent | `+hype/400` to a 20% base | +0 | +12.5 points | +25 points |

Pull is the big one: it multiplies the pull of every model you serve, so going from hype 10 to hype 60 makes your models 4 times as attractive against rivals. That's worth as much as about 74% more intelligence.

### How hype moves

Gains:

- **Releasing a model.** If it's worse than the best rival model, +2 to +6 (more the closer it is). If it's better, `6 + 30 × (lead − 1)`, capped at 30, where lead is your model's intelligence divided by the best rival's. A model 20% smarter than anything out there gives +12; 80% smarter gives the full +30. Marketing upgrades with `hypeMult` multiply this.
- **People on public relations:** +0.04 a day per point of PR effort (× `hypeMult`).
- **Hype campaign:** `+2.5 × share` a day for 30 days (see Campaigns below), so about +40 over the month with two thirds of the voice. It costs 0.03 × share approval a day.
- **Ad campaign:** +0.3 × share a day.
- **Serving users:** `√(millions of users served) × 0.01` a day. 100 million users give +0.1 a day.
- Fundraising event that lands: +2. Big AGI feats: +5 to +20.

Losses:

- **Fading:** 0.8% of your hype disappears every day (`HYPE_FADE`). That's a half-life of about 86 days, so hype from a release is mostly gone after six months unless you keep feeding it.
- Incidents: a quarter of the approval they cost. Smear traced to you: −3. Rival smears or AI attacks: −4 to −8.

## Approval (0 to 100, 50 is average)

Approval is whether the public likes you.

### What approval does

| Effect | Formula | At 30 | At 50 | At 70 |
|---|---|---|---|---|
| Pull of every released model (`approvalTaste`) | `2^((approval − 50)/20)`: ×1 at 50%, doubling every 20 points | ×0.5 | ×1.0 | ×2.0 |
| How often the government checks on you (`approvalCheckMult`) | `1 + (50 − approval)/80`, between 0.3 and 2 | ×1.25 | ×1.0 | ×0.75 |
| Scrutiny creeping up by itself | `+(40 − approval)/200` a day, only below 40 | +0.05/day (+1.5/month) | 0 | 0 |
| Valuation and what investors pay (`approvalFactor`) | `0.5 + approval/100` | ×0.8 | ×1.0 | ×1.2 |
| Recruiting talent (weekly chance) | `+(approval − 50)/50` in the appeal formula above | −0.4 | 0 | +0.4 |
| Poaching and recruiting events | `+(approval − 50)/200` | −10 points | 0 | +10 points |
| Fundraising events | `+(approval − 50)/250` | −8 points | 0 | +8 points |
| Rivals poaching your talent (monthly, per person) | `1.5% × mood × (1.1 − loyalty/10)`, mood = `1 + (50 − approval)/25`, between 0.3 and 2.6 | ×1.8 | ×1.0 | ×0.3 (floor) |

Below 20 approval, fundraising events are refused outright.

### How approval moves

- **Soft limits at 30 and 70** (`moveApproval`): a change back towards 50 applies in full, but a change away from 50 is multiplied by `1 / (1 + (|approval − 50| / 15)⁴)`. That's ×0.83 at 40 or 60, ×0.5 at 35 or 65, ×0.24 at 30 or 70 and ×0.06 at 20 or 80. Big hits are applied a point at a time, so a −10 at 35% only takes you to about 31%. Every number below is before this.
- It drifts back to its resting level every day: 0.7% of the gap closes each day. Resting is 50 plus whatever Image upgrades in Marketing add (`restingApproval`).
- **Good deeds:** each released model does something good in public with a daily chance of `1 − exp(−√(millions served) × alignment/100 × 0.04)` (`helpfulChance`). Small ones are +0.5 or +1; smarter models can do bigger ones (+2 from intelligence 20, +3 from 35, +4 from 60, +5 from 100). Only +2 and up make the news.
- **Image campaign:** `+1 × share` a day for 30 days, so about +20 over the month with two thirds of the voice (less past 70). It also lowers scrutiny.
- **Rival smears against you:** −0.5 × their share a day of approval and −1.5 × their share of hype. Your image campaign's voice counts against theirs.
- **Incidents:** a released model misbehaves with a daily chance of `1 − exp(−√(millions served) × (1 − alignment/100)² × 0.0165)` (×3 if it's secretly misaligned). Each costs 0.25 to 5 points of approval (half the table in `INCIDENTS`, `INCIDENT_DAMAGE`; doubled for a misaligned model), and the worse ones also count as harm (see scrutiny). Only incidents that cost 1.5 or more, or cause harm, make the news.
- Every incident and good deed is kept (`GameState.publicLog`, the last 300) and listed by the info button next to Approval.
- Hype campaigns −0.03 × share a day. Getting caught smearing a rival −8, caught spying −6, losing a lawsuit −3, a leak about tipping off the government −5. Some talent raise it when they join.

## Government scrutiny (0 to 100)

Scrutiny is how closely the government is watching you. Only real harm raises it, so it stays at zero early in the game unless you do something bad. Everything that moves it is kept (`GameState.scrutinyLog`) and listed by the info button next to Scrutiny.

### What scrutiny does

- **At 100, a federal agent opens a case** (`CASE_SCRUTINY`). The case starts at 50% (`CASE_START`), with a notice, and you're warned again at 75%, 85%, 90% and 95% (`CASE_WARNINGS`).
- **How the case moves:** harm adds to it (softened by lawyers and Law upgrades), and it drops 1 a day on any day without new harm (`CASE_DROP`). After 14 days under 25% the agent finds nothing and leaves. At 100% the government seizes the lab and you lose.
- **Ending a case** without charges, or with a bribe the agent takes, halves scrutiny.
- Going public needs scrutiny under 50 (going public is switched off for now, so this doesn't matter yet).

### How scrutiny moves

- **Harm:** incidents that do real damage (working malware 2, a financial scam 3, chemical weapon help 7.5, a model copying itself out 10, all halved by `INCIDENT_DAMAGE`; doubled for a misaligned model), being caught spying (8), sabotaging or smearing, a foreign spy found in your ranks (20), and AGI-era disasters. Embarrassing incidents (offensive answers, invented court cases, bad medical advice) cost approval only. With no case open, harm goes to scrutiny times `approvalCheckMult` (×1 at 50% approval, ×1.25 at 30%, ×0.75 at 70%); with a case open, it goes to the case instead. Lawyers and Law upgrades shrink harm.
- **Fading:** −0.1 a day (`SCRUTINY_FADE`), about −3 a month.
- **Image campaign:** −0.2 × share a day while it runs.
- AGI briefings −15, AGI infiltration −25; an AGI escaping +25.

## How releasing models makes money

Money comes almost entirely from users of the models you release and serve. Each day:

**Profit = users served × revenue per user − power for the serving GPUs**

### 1. People using AI: a step for each capability

`aiUsers` (the bottom bar) heads for a target set by the best model anyone has released, yours or a rival's. Each capability in `src/content/capabilities.ts` carries a number of users; the target is the number for the highest capability the best released model has (capped at 97% of the world). It gets there gradually: each day it closes 1/90 of the gap (`MARKET_ADOPT_RATE`), a quarter of that if it is above.

| Best released intelligence | Capability | People using AI |
|---|---|---|
| under 3 | none | 1M |
| 3 / 6 / 12 | Finishes sentences / Short passages / Answers questions | 1.5M / 3M / 4M |
| 20 | Learns from examples (OI-3) | 8M |
| 35 | Holds a conversation (OIChat) | 150M |
| 50 | Passes professional exams (OI-4) | 350M |
| 65 | Solves hard problems | 700M |
| 80 / 90 / 100 | Works on its own / Office work / Human level | 1.1B / 1.7B / 2.6B |
| 120 / 150 | Makes discoveries / AGI | 3.8B / 5.2B |
| 1,000 / 10,000 / 100,000 | beyond | 6.5B / 7.2B / 7.6B |

Rivals release on their real dates until 2026, so without you this follows real usage. Release a better model early and the whole market grows early.

### 2. Market share: pull

```
pull = intelligence^K × features × taste      (K = 2.5)
share = your model's pull ÷ the pull of every released model (yours and every rival's)
```

- Intelligence is the number you see (the average person is 100), so pull grows with the **2.5th power of intelligence**. A model 10% smarter than a rival's pulls about 1.27× as many users; 25% smarter, about 1.75×; twice as smart, about 5.7×. Features, hype and GPUs matter as much as a small lead.
- **Features** = size × product features × 0.5 for a base model. Size: Small ×0.6, Medium ×0.8, Large ×1, Huge ×1.15, Giant ×1.3. Product features: Chat interface ×1.5, Agentic AI ×1.5, Computer use ×1.3, Long-term memory ×1.3, Long context ×1.2, Vision ×1.2, Tool use ×1.15, Voice ×1.1, Developer API ×1.05.
- **Taste** (yours) = `hypeTaste × approvalTaste × demand upgrades × ad campaign`. An ad campaign on that model multiplies it by `1 + 3 × share` (up to ×4), and while it runs, people sign up for that model twice as fast.
- Rivals' pull grows as the race goes on (up to ×2.5). Campaigns move it by `1 + (rep hype + rep approval / 2) / 100`: their own hype and image campaigns lift it (rep hype up to +40, approval up to +20), your smears drag it down (to ×0.3 at worst); their ad campaign adds `1 + 2 × share`. A sabotaged rival is at ×0.6 for a while.

## Campaigns

Hype, image, ad and smear campaigns each run 30 days, one of each kind at a time. Each is led by a talent who can do marketing (one campaign each), with marketing employees (people on public relations, each on one campaign at a time) and a budget paid up front.

- **Voice** = budget × quality × luck. Quality = `(0.5 + lead's marketing skill / 10) × (1 + min(2, 0.1 × employees)) × (1 + Brand storytelling)`; luck is rolled at 0.6 to 1.4.
- **Share of the voice** = `voice / (voice + market noise + rival voices)`. Market noise is `$60K × 1.6^(years since 2017)`: about $100K in 2018, $1M in 2023, $4M in 2026. Rival voices are their campaigns of the same kind (hype also competes with their ad campaigns); a smear competes with its target's image campaign. Budgets on offer are ½, 1, 2, 4 and 8 times the market noise.
- **Rival labs** with a released model start campaigns on the 1st of each month: hype 35%, image 20%, ad 30%, and a smear against you 5% (60% while they hold a grudge), once you've released a model. Their budget is `market noise × (0.6 + 1.5 × race progress)`, ×1.6 for the leading lab, × 0.5 to 1.5.
- **Smear campaigns** take `1.5 × share` hype and `0.8 × share` approval off the target a day (stronger with Opposition research and Astroturfing), and cost the leading lab about `0.12 × share` days a day, settled when it ends. Each day there's a small chance it's traced to you (about 5% to 30% over the month); then it ends, your approval falls 8, and they hold a grudge for six months.
- An early marketing lead, Rex Calloway, turns up in your leads when your seed round closes: marketing, fundraising, security and covert work, 10% of the company, $30K a month.
- Your own models compete with each other.

The users a model is heading for = people using AI × its share.

### 3. Users trickle in, and leave slowly

Each released model has its own users (`Model.users`), starting at 0 on release.

```
goal = min(people using AI × share, serving GPUs × users per GPU)
below the goal: users += (goal − users) × 1/30        (ADOPT_RATE)
above the goal: users −= (users − goal) × 1/10 × (1 − retention)   (CHURN_RATE)
```

- So a new release reaches about two thirds of its goal in a month, and 95% in three.
- **Retention** (0.2 to 0.95) = 0.6, +0.05 per product feature, +0.05 if post-trained, +0.02 per extra round of post-training, −0.05 per public incident. At 0.6, users above the goal halve in about 17 days; at 0.9, in about 10 weeks.
- Users per GPU (a 2017-sized unit of compute) by model size: Small 100,000, Medium 20,000, Large 4,000, Huge 800, Giant 120. Serving upgrades (`serveMult`) multiply this, and a quantized model serves twice as many.
- Users served (what earns money) = `min(users, serving GPUs × users per GPU)`.

### 4. Price: set by capability

```
revenue per user a day = price tier × revenue features
```

| Tier | Intelligence | Per user a day |
|---|---|---|
| Low capabilities | any | $0.008 |
| Mid capabilities | 20+ (OI-3 level) | $0.012 |
| High capabilities | 50+ (OI-4 level) | $0.03 |
| Extreme capabilities | 100+ (human level) | $0.08 |

Revenue features: Developer API ×1.2, Tool use ×1.2, Computer use ×1.4, Agentic AI ×1.5.

### 5. Power

Each serving GPU costs $15 a day in power, divided by how much more powerful today's chips are than a 2017 GPU, so it gets cheaper per user over time. Your own power plant cuts it by 60%.

### A worked example

It's 2024 and the best released model is at 52, so 350 million people use AI. Your Large chat model, intelligence 60, gets 18% of all pull.

- Goal = 350M × 0.18 ≈ 63 million users, if you serve it on 63M ÷ 4,000 ≈ 15,700 GPUs.
- Users climb: about 24M after two weeks, 47M after six, 57M after twelve.
- It's in the High tier: 57M × $0.03 ≈ $1.7M a day, minus power.
- Cut the GPUs to a quarter and the goal drops to about 16M. With retention 0.6, users above that fall by half every couple of weeks; you only earn on the ones your GPUs can serve.

### What else earns money

- **Fundraising events** (Marketing): sell 3% of the company at its valuation. Valuation is the bigger of `$2.5M × (intelligence/6)^1.6` for your best released model and 12 years of today's revenue, at least $2M, times hype `(0.5 + hype/100)`, approval `(0.5 + approval/100)` and Finance upgrades. Chance it works: 4 × (15% + 1 point per fundraising effort + hype/300 + (approval − 50)/250), between 20% and 95%.
- Interest on cash, once Finance upgrades with a yield are learned (paid monthly).
- An AGI's science work (patents).
- **Funding rounds** (Investors in Operations): just two for now. Someone has to be on fundraising to sign.
  - **Seed round** sells 15%. It needs a released model with intelligence 6, or, while nothing out there is that smart, one smarter than every public model. It pays about $600K.
  - **Series A** sells 20%. It needs intelligence 16 and pays about $8M.
  - Each amount is for a model right at the requirement, 50 hype and 50% approval. It scales with your model's intelligence over the requirement (up to ×2), with hype `(0.5 + hype/100)`, with approval `(0.5 + approval/100)`, with your fundraisers' pitch (up to ×1.3) and with Finance upgrades. The money arrives after due diligence (30 and 45 days).
- The IPO is switched off for now (`IPO_ON`).
