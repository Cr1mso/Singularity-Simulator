# How reputation and money work

This is what the engine actually does today (`src/engine/game.ts`), with the numbers. "Per day" means per game day. Effort is the sum of the levels of everyone on a job (an employee at level 2 adds 2), plus talent and your own AI.

## Approval (0 to 100, 50 is average)

Approval is whether the public likes you.

### What approval does

| Effect | Formula | At 30 | At 50 | At 70 |
|---|---|---|---|---|
| Pull of every released model (`approvalTaste`) | `2^((approval − 50)/25)` (`APPROVAL_DOUBLING`): ×1 at 50% | ×0.57 | ×1.0 | ×1.74 |
| How often the government checks on you (`approvalCheckMult`) | `1 + (50 − approval)/80`, between 0.3 and 2 | ×1.25 | ×1.0 | ×0.75 |
| Scrutiny creeping up by itself | `+(40 − approval)/200` a day, only below 40 | +0.05/day (+1.5/month) | 0 | 0 |
| Valuation and what investors pay (`approvalFactor`) | `0.5 + approval/100` | ×0.8 | ×1.0 | ×1.2 |
| Recruiting talent (weekly chance) | appeal `1 + (approval − 50)/50`, at least 0.2 | ×0.6 | ×1.0 | ×1.4 |
| Poaching and recruiting events | `+(approval − 50)/200` to a 25% base | −10 points | 0 | +10 points |
| Fundraising events | `+(approval − 50)/250` to a 25% base, ×4 | −32 points | 0 | +32 points |
| Rivals poaching your talent (monthly, per person) | `1.5% × mood × (1.1 − loyalty/10)`, mood = `1 + (50 − approval)/25`, between 0.3 and 2.6 | ×1.8 | ×1.0 | ×0.3 (floor) |

Below 20 approval, fundraising events are refused outright.

### How approval moves

- **Soft limits at 30 and 70** (`moveApproval`): a change back towards 50 applies in full, but a change away from 50 is multiplied by `1 / (1 + (|approval − 50| / 15)⁴)`. That's ×0.83 at 40 or 60, ×0.5 at 35 or 65, ×0.24 at 30 or 70 and ×0.06 at 20 or 80. Big hits are applied a point at a time, so a −10 at 35% only takes you to about 31%. Every number below is before this.
- It drifts back to its resting level every day: 0.7% of the gap closes each day. Resting is 50 plus whatever Image upgrades in Marketing add (`restingApproval`).
- **Good deeds:** each released model does something good in public with a daily chance of `1 − exp(−√(millions served) × alignment/100 × 0.04 × image campaign)` (`helpfulChance`; the image campaign's multiplier is 1 without one). Small ones are +0.5 or +1; smarter models can do bigger ones (+2 from intelligence 20, +3 from 35, +4 from 60, +5 from 100). Only +2 and up make the news.
- **Image campaign:** makes good deeds more frequent (above), so it raises approval only through them.
- **Incidents:** a released model misbehaves with a daily chance of `1 − exp(−√(millions served) × (1 − alignment/100)² × 0.0165 × smears)` (×3 if it's secretly misaligned; smears is what smear campaigns against you multiply it by, 1 without any). Each costs 0.25 to 5 points of approval (half the table in `INCIDENTS`, `INCIDENT_DAMAGE`; doubled for a misaligned model), and the worse ones also count as harm (see scrutiny). Only incidents that cost 1.5 or more, or cause harm, make the news.
- Every incident and good deed is kept (`GameState.publicLog`, the last 300) and listed by the info button next to Approval.
- Getting caught smearing another lab −8, caught spying −6, losing a lawsuit −3, a leak about tipping off the government −5. Some talent raise it when they join.

## Government scrutiny (0 to 100)

Scrutiny is how closely the government is watching you. Only real harm raises it, so it stays at zero early in the game unless you do something bad. Everything that moves it is kept (`GameState.scrutinyLog`) and listed by the info button next to Scrutiny.

### What scrutiny does

- **Above 50, a federal agent opens a case** (`CASE_SCRUTINY`), with a notice. It runs 45 days (`CASE_DAYS`, `GovCase.ends`).
- **During the case** scrutiny doesn't fade, and harm still adds to it. If it reaches 100 (`SEIZE_SCRUTINY`) before the case closes, the government seizes the lab and you lose. You're warned as it passes 75, 85, 90 and 95 (`CASE_WARNINGS`).
- **The case closes** when its 45 days run out, and scrutiny falls to half (never above 49), so repeat offenders build up. A bribe the agent takes closes it at once and puts scrutiny back to 0; once you have a charter, only a Covert lab will try one. A bribe the agent refuses adds 12 to 25 harm.
- Going public needs scrutiny under 50 (going public is switched off for now, so this doesn't matter yet).

### How scrutiny moves

- **Harm:** incidents that do real damage (working malware 2, a financial scam 3, chemical weapon help 7.5, a model copying itself out 10, all halved by `INCIDENT_DAMAGE`; doubled for a misaligned model), being caught spying (8), sabotaging or smearing, a foreign spy found in your ranks (20), and AGI-era disasters. Embarrassing incidents (offensive answers, invented court cases, bad medical advice) cost approval only. Harm goes to scrutiny times `approvalCheckMult` (×1 at 50% approval, ×1.25 at 30%, ×0.75 at 70%), case or no case. Lawyers and Law upgrades shrink harm.
- **Fading:** −0.1 a day (`SCRUTINY_FADE`), about −3 a month, except during a case.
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

AI users split into five markets, each with its own pull (`segPull` in `strategy.ts`) and its own size (`segmentShares`). Your share of all AI users is the sum over the markets of `market size × your pull ÷ (everyone's pull × 1.1)`. The ×1.1 is the long tail (`MARKET_TAIL`): small labs, open models and people who never switch, so no one model takes more than about 90% of a market.

```
consumer   = capped(IQ)^2 × features × taste × price factor × (1.3 if open)
developer  = IQ^2 × (×0.3 without an API or open weights) × (×2 if open) × √taste × price factor
enterprise = capped(IQ)^2 × features × trust × certificate × price factor
             trust = (0.3 + tested alignment/100)^2 × 0.85^incidents (up to 5); certificate ×1, Enterprise sales ×0.4, neither ×0.15
government = capped(IQ) × (standing/50)^2 × price factor   (certified, Government contracts, standing 40+, and a law on the books)
frontier   = IQ^2.5 × features × taste × price factor
capped(IQ) = IQ up to what the market needs, then need × (IQ/need)^0.5 (`PAST_NEED_EXPONENT`; it was 0.25)
need: consumer 25 + 10 a year from 2018, enterprise 30 + 12 a year, government 30 + 10 a year; developer and frontier never cap
price factor = price^−elasticity: consumer and developer 1.5, enterprise 0.7, frontier 0.5, government 0.3
market sizes: consumer 60% → 35%, developer 15%, enterprise 20% → 30%, frontier 5% → 20% (2019 to 2027), government up to 10% once a law passes
```

Balance (November 2026): approval doubles pull every 25 points instead of 14 (above) or 17 (below); past a market's need, intelligence counts to the 0.5 power instead of 0.25; the long tail was added; and scripted rivals' products grow to ×1.75 over the race instead of ×2.5 (`RIVAL_FEATURE_GROWTH`). With eight rival labs in 2024, matching the best of them gets about 12%, twice as smart about 32%; approval 30 to 70 is worth about ×2 in share.

- Intelligence is the number you see (the average person is 100), so frontier pull grows with the **2.5th power of intelligence** (consumer, developer and enterprise with the square). In the frontier market a model 10% smarter than a rival's pulls about 1.27× as many users; 25% smarter, about 1.75×; twice as smart, about 5.7×. Features, approval and GPUs matter as much as a small lead.
- **Features** = size × product features × 0.5 for a base model. Size: Small ×0.6, Medium ×0.8, Large ×1, Huge ×1.15, Giant ×1.3. Product features: Chat interface ×1.5, Agentic AI ×1.5, Computer use ×1.3, Long-term memory ×1.3, Long context ×1.2, Vision ×1.2, Tool use ×1.15, Voice ×1.1, Developer API ×1.05.
- **Taste** (yours) = `approvalTaste × demand upgrades`.
- Rivals' features grow as the race goes on (up to ×1.75). Your smears drag it down by `max(0.4, 1 + rep approval / 60)` (rep approval down to −40, back 2% a day). A sabotaged rival is at ×0.6 for a while.

## Data scraping

Data scraping runs by itself every day, at no cost beyond salaries, and needs no talent (`autoScrapeFactors`; it isn't in Operations any more). TB a day = `0.15 × 1.5^(years since 2018) × engineers × Data skills`, where engineers = `1 + 0.1 per data engineer`, up to ×3. With 10 engineers that's about 9 TB a month in 2018 and 68 TB a month in 2023.

## Training a model

- **work** = size × data × passes. Size is 1 for Small, 10 for Medium, 100 for Large, 1,000 for Huge and 10,000 for Giant; data is in TB; each pass after the first counts half. Size and data each have a soft cap (10 and 5 TB before Architecture and Data scaling upgrades): past it they count only to the power 0.25.
- **raw score** = `8 × work^0.405 × algorithm bonuses × (1 + 0.08 × (ML level − 1)) × team bonus` (team bonus `1 + 0.03 × training effort`, up to ×1.5), then ±20% luck.
- **intelligence** = `150 × (raw / 100,000)^0.375`, so intelligence grows with about work^0.15: twice the data under the cap gives about +11%.
- **compute** = `size × dataWork × passes × 40 GPU-days × (1 + 3% per extra algorithm) ÷ efficiency upgrades`, where `dataWork` is the data itself up to 1 TB and `data^(2/3)` past it (`DATA_TIME_EXPONENT`): 8× the data takes 4× as long. **Days** = compute ÷ GPUs (newer chips count as more).

## Campaigns

Image and smear campaigns run until you stop them, one of each kind at a time. Each is led by a talent who can do marketing (one campaign each; the founder can too), with PR agents (people on public relations, each on one campaign at a time) and a monthly budget paid a day at a time (it shows in monthly costs). A campaign stops by itself when you can't pay a day of it, its lead leaves, or a smear's target is gone. You can change a running campaign's PR agents and budget.

- **Power** = talent × PR agents × skills × money (`campaignFactors`, shown on each card):
  - talent = `0.5 + lead's marketing skill / 10` (0.5 to 1.5);
  - PR agents = `1 + 0.1 × agents`, up to ×3;
  - skills = `1 + Brand storytelling (+ Opposition research and Astroturfing for smears)`;
  - money = `√(budget / reference)`, up to ×2, where the reference is 0.2% of a valuation a month (`CAMPAIGN_BUDGET_SHARE`, at least $5K): your own for image campaigns, the target's for a smear (another lab's in an equal-start game; a rival lab's is `max($1B, $12.5M × (intelligence/6)^1.6 × (1 + 2 × race progress))`, since they are big established companies). Budgets on offer are ¼, ½, 1, 2 and 4 times the reference.
- **Multiplier** = `1 + strength × power`, strength 2 for image and 2.5 for smears (`CAMPAIGN_STRENGTH`; smears were 0.25, now 10× as strong). A talent with skill 5, 10 agents and the reference budget gives power 2: image ×5 good deeds, smear ×6 incidents. The most power can reach is about 11, more with the tripled Covert smear skills (×23 image, ×28.5 smear).
- **Image:** multiplies your good deeds. **Smear:** multiplies another lab's incidents. In an equal-start game that's the other lab's real incident chance (`ArenaInfo.smear`, set in `sync`). Against a rival lab in a normal game, each extra incident (a daily chance of `(multiplier − 1) / 20`) lowers its reputation by 2 plus the incident's approval hit, and costs the leading lab half that many days.
- **Getting caught smearing:** a chance a month of `max(2%, 15% − 0.4% × PR effort − Cutout agencies and Astroturfing)`, rolled daily. Then your approval falls 8 and a rival lab holds a grudge for six months, but the campaign keeps running (and can't be traced again, `Campaign.exposed`).
- **OpenIntelligence** (Ram Shiftman's lab, `STAN_LAB`) comes after you far more than any other lab (`stanAttackDay`): a daily chance of 1/30 before your first release and 1/10 after (`STAN_ATTACK_DAY`) to wipe 15% of your data, plant a story (approval −6), hack you (a training run loses 10 days, or 2% of cash), hire away one or two people, or steal 20% of your biggest pile of skill points. Your security stops it at 80% of its usual rate. Once you've released a model it starts a smear campaign on you 60% of months. Ram texts you after every attempt, caught or not.
- **Rival labs** with a released model may start a smear against you on the 1st of each month, for 60 days: 5% (60% while they hold a grudge), once you've released a model. Their power is `(0.6 to 1.4) × (1 + 1.2 × race progress)`, ×1.3 for the leading lab. Their smears multiply your incidents by `1 + 0.25 × power` (`RIVAL_SMEAR_STRENGTH`: scripted rivals keep the old strength).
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
revenue per user a day = (each market's price × its share of the model's users) × revenue features   (market prices are built from the tier below; see docs/strategies.md)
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

- **Fundraising events** (Marketing): sell 3% of the company at its valuation. Valuation is the bigger of `$2.5M × (intelligence/6)^1.6` for your best released model and 12 years of today's revenue, at least $2M, times approval `(0.5 + approval/100)` and Finance upgrades. Chance it works: 4 × (25% + 1 point per fundraising effort + (approval − 50)/250), between 20% and 95%.
- Interest on cash, once Finance upgrades with a yield are learned (paid a little every day, the yearly rate ÷ 365).
- Every running cost (salaries, upkeep, overhead, research compute, rentals, campaign budgets) is paid a day at a time: a thirtieth of the monthly amount daily (`dailyCosts`), not in a lump on the 1st.
- An AGI's science work (patents).
- **Funding rounds** (Investors in Operations): just two for now. Someone has to be on fundraising to sign.
  - **Seed round** sells 15%. It needs a released model with intelligence 6, or, while nothing out there is that smart, one smarter than every public model. It pays about $600K.
  - **Series A** sells 20%. It needs intelligence 16 and pays about $8M.
  - Each amount is for a model right at the requirement and 50% approval. It scales with your model's intelligence over the requirement (up to ×2), with approval `(0.5 + approval/100)`, with your fundraisers' pitch (up to ×1.3) and with Finance upgrades. The money arrives after due diligence (30 and 45 days).
- The IPO is switched off for now (`IPO_ON`).
