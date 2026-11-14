# After AGI

Everything here is in `src/engine/agi.ts` (rules) and `src/ui/screens/AgiSection.tsx` (Operations, AGI section). The section shows once you own a model at intelligence 150, or an AI has escaped anywhere.

## Recursive self-improvement

- Any of your models at 150 or more can be put into self-improvement, each with its own compute (`GameState.rsi`). It can still serve users and do research.
- Each day its raw capability grows by `RSI_RATE × computeMult × boost`:
  - `RSI_RATE = ln(ascension / AGI) / 900`: 150 to 1,000,000 in about two and a half years at full speed. Intelligence doubles about every 72 days.
  - `computeMult = min(2, √(compute / 250 EFLOPS))` (`RSI_REF_GPUS` = 2,000,000 compute units, about 26,000 of 2027's GPUs).
  - `boost`: ×1.5 with the Recursive self-improvement skill, +25% per chip design skill, ×1.3 with Quantum computing.
- A model that reaches 1,000,000 ascends: you lose if it's secretly misaligned. If it's aligned, you win only under the international treaty with Provable corrigibility (`ASCENSION_NEEDS_TREATY`, the Safety ascension); otherwise it stops at 1,000,000 and you win another way.
- The leading rival reaches AGI on its difficulty's date (Medium: May to August 2027) and ascends `ascendDays` later (Easy 1,100, Medium 900, Hard 640, Extreme 450).

## Alignment holds only so far

- A model's alignment holds up to `SAFE_REACH` (1.5) times the intelligence it was last aligned at (`Model.alignedAt`; a model never aligned again counts as aligned at its intelligence or 150, whichever is lower).
- Danger `d = (iq / alignedIq − 1) / 0.5`: 0 just after aligning, 1 at the edge.
- In self-improvement, each day:
  - It quietly turns misaligned with chance `0.004 × max(0, d − 0.5)²`.
  - It escapes with chance `0.002 × d³ × (4 if misaligned) × (1.5 − alignment/100)`, at most 50%. The screen shows the risk without hidden misalignment.

## Aligning a model again

- Your alignment researchers can align models up to 180. An AGI can align models up to twice its own intelligence (`OVERSEER_REACH`). Either can push up to half again past that (`REACH_HARD_CAP`).
- It takes `12 × (target / overseer)^1.5` days (overseer 150 for researchers), divided by `1 + min(2, alignment effort × 0.02)`. It takes the target out of self-improvement.
- It quietly fails with chance `0.02 + 0.3 × max(0, r − 0.8) + 0.4 × max(0, r − 1)` (+0.2 if the overseer has outgrown its own alignment), where r is target / reach. A secretly misaligned overseer always passes it on. A failed model looks aligned.
- The leapfrog: two AGIs, one improving while the other aligns it, swapping as each nears 1.5×. In a simulation with 4M compute each, that reaches 1,000,000 in about two years.

## Escaped AIs (`GameState.rogues`)

- Your escaped model is gone from your lab. It costs you 25 scrutiny and 15 approval.
- A hostile one strikes your lab first. It wipes you out with chance `min(0.5, 0.05 + 0.12 × log2(iq / 150)) × (1 − 0.6 × security defense)`. Otherwise it takes 15% of your cash and 30% of your data.
- The leading lab's AI escapes with 3% chance a month after its AGI (30% of those mean well).
- Rogues grow at 5% of `RSI_RATE` while under 1,500 (afraid of self-improvement), then at full rate. A hostile rogue at 20,000, after 45 days loose, turns the world into GPUs: everyone loses.
- Hunting: `caught` climbs `3 × (your best / rogue)² × (1 + security bonus)` a day if you hunt (at most 25), plus `0.6 × (best rival / rogue)²` from the other labs (at most 10). At 100 it's shut down; catching it yourself gives +10 approval and hype.
- Twice a month each rogue moves against you or a lab:
  - Hostile ones steal 8% of your cash and 15% of your data (security can block).
  - Hostile ones delay labs, and destroy a lab three times dumber than them 30% of the time.
  - Ones that mean well leak your plans (+10 scrutiny, a fifth of self-improvement compute tied up) or delete rival experiments.

## What your AGI will do

Manipulation, infiltration and sabotage, only if your best AGI looks less than 70% aligned: an aligned one won't do them.

## Robots

- Robot factories cost $2B and make 1,000 robots a day.
- With 1,000,000 robots you can attack the government (60 days, defense 800,000 + 300,000 per lab that joins its side; each day a lab has a 1% chance to join and add 20 days). Winning ends federal cases for good. Losing costs 70% of your robots and a lot of harm.
- Labs take 30 days. Their defense is 150,000, +500,000 while the government stands, +300,000 if they have an AGI. Win chance is robots / (robots + defense).
- The leading lab's robots attack you with 2% chance a month, a year after its AGI. The attack is 200,000 per year since then, against your robots + 1,000,000 × security defense.

## Biology

- Design a virus (45 days, $500M; strength 0.6 to 1.4). Develop its vaccine (30 days, $200M). Vaccinate your people (14 days, $50M).
- Sent to a lab, it gives them `14 + 76 × (1 − (strength − 0.6) / 0.8)` days. They survive with chance 25%.
- It escapes into the world with chance `0.25 × strength`. Then every lab gets an outbreak, approval −30, and half the time it's traced to you. If you're not vaccinated, you lose your lab.

## Grey goo

Self-replicating assemblers (Physics) let you release them. Each day, each lab stops them with chance `(2% with an AGI, else 0.5%) × clamp(2 × their iq / yours, 0.1, 1)`. After 7 days unstopped, you win.

## Upload humanity (the Matrix)

Full-dive virtual reality (Biology, after Mind uploading) lets you upload everyone, for $100B over 30 days (half for a lab whose main doctrine is Commons). Each day, each lab stops it with chance `(1.2% with an AGI, else 0.3%) × clamp(2 × their iq / yours, 0.1, 1)`. If one does, approval falls 40 and it counts as big harm. After 30 days, you win.

## Three victories

- **Robots** (easiest to reach, least powerful): take every rival lab with your robot army, after taking Washington if you like. Robot army is a 2031 Science skill.
- **Biology**: upload humanity into full-dive VR. Full-dive VR is a 2035 skill, and the upload has a month in which labs can stop it.
- **Physics** (hardest to reach, most powerful): grey goo. Self-replicating assemblers are a 2041 skill, and the labs get only a week, at the lowest odds.

Ascending (a model reaching 1,000,000 while aligned) still wins too.

## Losing your lab, and winning

- With Mind uploading, losing your lab to a rogue, a virus or robots isn't the end. You keep your models and half your cash, and lose your campus, GPUs and staff.
- Taking out every rival lab (robots, virus, rogues) wins.

## Strategy limits

- Grey goo needs Frontier in your charter; designing a virus needs Covert (`VIRUS_ON` turns viruses off). AGI manipulation, infiltration and sabotage show for a Covert lab even when its AGI looks aligned. See `docs/strategies.md` for each strategy's own victory.
