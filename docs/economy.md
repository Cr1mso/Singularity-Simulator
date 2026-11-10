# How reputation and money work

This is what the engine actually does today (`src/engine/game.ts`), with the numbers. "Per day" means per game day. Effort is the sum of the levels of everyone on a job (an employee at level 2 adds 2), plus talent and your own AI.

## Hype (0 to 100)

Hype is how much people are talking about you. It starts at 10 in most starts.

### What hype does

| Effect | Formula | At hype 0 | At 50 | At 100 |
|---|---|---|---|---|
| Users for every released model (the "brand" multiplier) | `0.5 + hype/100` | ×0.5 | ×1.0 | ×1.5 |
| Company valuation (what fundraising events sell 3% at) | `0.5 + hype/100` | ×0.5 | ×1.0 | ×1.5 |
| Chance a fundraising event lands a check | `+hype/300` to a 15% base | +0 | +17 points | +33 points |
| Chance of finding talent while recruiting (weekly) | `0.9 + hype/100 + (approval−50)/50`, at least 0.2 | ×0.9 | ×1.4 | ×1.9 |
| Chance a poaching offer lands | `+hype/400` to a 20% base | +0 | +12.5 points | +25 points |
| Chance a recruiting event finds talent | `+hype/400` to a 20% base | +0 | +12.5 points | +25 points |

The brand multiplier is the big one: it multiplies demand for every model you serve, so going from hype 10 to hype 60 brings in 50% more users across the board.

### How hype moves

Gains:

- **Releasing a model.** If it's worse than the best rival model, +2 to +6 (more the closer it is). If it's better, `6 + 30 × (lead − 1)`, capped at 30, where lead is your model's intelligence divided by the best rival's. A model 20% smarter than anything out there gives +12; 80% smarter gives the full +30. Marketing upgrades with `hypeMult` multiply this.
- **People on public relations:** +0.04 a day per point of PR effort (× `hypeMult`).
- **Hype campaign:** `0.5 × power × push` a day for 30 days, where power is rolled at 0.5 to 1.5 and push is `1 + min(1, PR effort × 0.05)` plus Brand storytelling. A typical campaign adds about +15 to +30 over its month, and costs 0.05 × power approval a day.
- **Ad campaign:** +0.1 × power a day (about +3 over the month).
- **Serving users:** `√(millions of users served) × 0.01` a day. 100 million users give +0.1 a day.
- Fundraising event that lands: +2. Big superintelligence feats: +5 to +20.

Losses:

- **Fading:** 0.8% of your hype disappears every day (`HYPE_FADE`). That's a half-life of about 86 days, so hype from a release is mostly gone after six months unless you keep feeding it.
- Incidents: a quarter of the approval they cost. Smear traced to you: −3. Rival smears or AI attacks: −4 to −8.

## Approval (0 to 100, 50 is average)

Approval is whether the public likes you.

### What approval does

| Effect | Formula | At 30 | At 50 | At 70 |
|---|---|---|---|---|
| How often the government checks on you (`approvalCheckMult`) | `1 + (50 − approval)/80`, between 0.3 and 2 | ×1.25 | ×1.0 | ×0.75 |
| Scrutiny creeping up by itself | `+(40 − approval)/200` a day, only below 40 | +0.05/day (+1.5/month) | 0 | 0 |
| Valuation and what investors pay (`approvalFactor`) | `0.5 + approval/100` | ×0.8 | ×1.0 | ×1.2 |
| Recruiting talent (weekly chance) | `+(approval − 50)/50` in the appeal formula above | −0.4 | 0 | +0.4 |
| Poaching and recruiting events | `+(approval − 50)/200` | −10 points | 0 | +10 points |
| Fundraising events | `+(approval − 50)/250` | −8 points | 0 | +8 points |
| Rivals poaching your talent (monthly, per person) | `1.5% × mood × (1.1 − loyalty/10)`, mood = `1 + (50 − approval)/25`, between 0.3 and 2.6 | ×1.8 | ×1.0 | ×0.3 (floor) |

Below 20 approval, fundraising events are refused outright.

Approval does **not** change how many users your models get. Hype does that.

### How approval moves

- It drifts back to its resting level every day: 0.7% of the gap closes each day. Resting is 50 plus whatever Image upgrades in Marketing add (`restingApproval`).
- **Helpful models:** every day, `+0.004 × Σ √(millions served) × alignment/100` over your released models. On the 15th of each month there's also a chance of a "your model helped someone" story for +2.
- **Image campaign:** `+0.4 × power × push` a day for 30 days, so about +12 over the month for a typical one, up to about +35 for a lucky one with a big PR team. It also lowers scrutiny.
- **Incidents:** a released model misbehaves with a daily chance of `1 − exp(−√(millions served) × (1 − alignment/100)² × 0.09)` (×3 if it's secretly misaligned). Each costs 0.5 to several points of approval (doubled for a misaligned model), and the worse ones also count as harm (see scrutiny).
- Hype campaigns −0.05 × power a day. Getting caught smearing a rival −8, caught spying −6, losing a lawsuit −3, a leak about tipping off the government −5. Some talent raise it when they join.

## Government scrutiny (0 to 100)

Scrutiny is how closely the government is watching you.

### What scrutiny does

- **A federal agent may open a case.** On the 1st of each month, chance `(scrutiny − 20)/100 × approvalCheckMult`, capped at 50%. Under 20 scrutiny it's zero. At 50 scrutiny and average approval that's 30% a month; at 80 scrutiny and approval 30 it's 50% (the cap).
- **How far along the case starts:** `20 + scrutiny/2` percent, at most 80. Opening at 60 scrutiny means the case is already at 50%.
- **How fast the case grows:** `scrutiny/50` a day (softened by lawyers), minus 2 a day on any day without new harm. So without new harm a case always shrinks, slowly if scrutiny is high: at scrutiny 80 it drops 0.4 a day, at 20 it drops 1.6 a day. After 14 days under 25% the agent leaves (and scrutiny drops 5). At 100% the government seizes the lab and you lose.
- Going public needs scrutiny under 50 (Investors are switched off for now, so this doesn't matter yet).

### How scrutiny moves

- **Releasing a model:** +2 each time.
- **Harm** (bad incidents, being caught at sabotage, and similar): with no case open, half the harm goes to scrutiny; with a case open, all of it goes to the case instead. Lawyers and Law upgrades shrink harm.
- **Low approval:** below 40, +`(40 − approval)/200` a day.
- **Fading:** −2 on the 1st of each month.
- **Image campaign:** −0.15 × push a day while it runs (about −5 to −9 over the month).
- An agent closing a case: −5. Superintelligence manipulation: −25.

## How releasing models makes money

Money comes almost entirely from users of the models you release and serve. Each day:

**Profit = users served × revenue per user − power for the serving GPUs**

### 1. Demand: how many people want to use your model

```
demand = people using AI × your share × brand × (0.5 if it's a base model)
```

- **People using AI** (`aiUsers`, the bottom bar) follows real-world usage over time. Every release also grows it a little: `+min(20%, intelligence/500)` once.
- **Your share** is your model's pull divided by the pull of every released model on the market (yours and every rival's):
  - Pull = `raw capability³ × size × features`.
  - Raw capability grows much faster than the intelligence number you see (intelligence ∝ raw^0.375), so pull grows with about the **8th power of intelligence**. A model 10% smarter than a rival's pulls about 2.1× as many users; 25% smarter, about 6×. Most users go to the best model.
  - Size: Small ×0.6, Medium ×0.8, Large ×1, Huge ×1.15, Giant ×1.3.
  - Features learned before post-training multiply pull: Chat interface ×1.5, Agentic AI ×1.5, Computer use ×1.3, Long-term memory ×1.3, Long context ×1.2, Vision ×1.2, Tool use ×1.15, Voice ×1.1, Developer API ×1.05.
  - Rivals' pull grows as the race goes on (up to ×2.5) as their products get features. Your smear campaigns shrink a rival's pull (down to ×0.3), and a sabotaged rival is at ×0.6 for a while.
  - Your own models compete with each other: releasing a second model splits your share between them.
- **Brand** = `(0.5 + hype/100) × demand upgrades × ad campaign`. An ad campaign on that model adds `0.3 × power × push`, so ×1.15 to about ×1.9 for its month.
- **Base models** (not post-trained) get half the demand: they haven't learned to be helpful.

### 2. Users served: limited by your GPUs

```
served = min(demand, serving GPUs × users per GPU)
```

Users per GPU (a 2017-sized unit of compute) by model size: Small 100,000, Medium 20,000, Large 4,000, Huge 800, Giant 120. Serving upgrades (`serveMult`) multiply this, and a quantized model serves twice as many. The Deploy window shows how many GPUs it takes to meet all demand; GPUs beyond that earn nothing.

### 3. Revenue per user

```
$0.03 a day × revenue features × how many people pay
```

- Revenue features: Developer API ×1.2, Tool use ×1.2, Computer use ×1.4, Agentic AI ×1.5.
- How many people pay: until 30 November 2022 only 20% of users pay (×0.2). It rises evenly to ×1 by 30 November 2023, when paying for AI caught on.

### 4. Power

Each serving GPU costs $15 a day in power, divided by how much more powerful today's chips are than a 2017 GPU, so it gets cheaper per user over time. Your own power plant cuts it by 60%.

### A worked example

It's 2024 (everyone pays). 300 million people use AI. Your Large chat model is the second best on the market and gets 20% of total pull. Hype is 40.

- Demand = 300M × 0.20 × (0.5 + 0.4) = 54 million users a day.
- To serve them all: 54M ÷ 4,000 = 13,500 GPUs. Say you only set aside 5,000: you serve 20 million.
- Revenue = 20M × $0.03 × 1.2 (Developer API) = $720,000 a day, about $21.6M a month, minus power.
- Raising hype from 40 to 80 would lift demand to 78M, but you'd earn nothing more until you add GPUs. Releasing a model 10% smarter than the best rival's would roughly double or triple your share, and give a big hype bump as well.

### What else earns money

- **Fundraising events** (Marketing): sell 3% of the company at its valuation. Valuation is the bigger of `$2.5M × (intelligence/6)^1.6` for your best released model and 12 years of today's revenue, at least $2M, times hype `(0.5 + hype/100)`, approval `(0.5 + approval/100)` and Finance upgrades. Chance it works: 15% + 1 point per fundraising effort + hype/300 + (approval − 50)/250, between 5% and 80%.
- Interest on cash, once Finance upgrades with a yield are learned (paid monthly).
- A superintelligence's science work (patents).
- Funding rounds, the angel check and the IPO are switched off for now (`FUNDING_ROUNDS_ON`, `INVESTORS_ON`).
