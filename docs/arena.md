# Vanilla (the equal-start game) and the AI labs

## The mode

New game → Vanilla (the first start). Every lab starts on 12 June 2017 in San Francisco with the same company (`ARENA_START` in
`src/content/starts.ts`): $5M, one full rack of 32 GPUs in the headquarters, no monthly overhead (no other buildings), a small model called Prototype (intelligence 15, 90% aligned, tested, not yet released: `startModel`, `startingModel`) and only the founder, with no employees. Envy's
chips come out on their real schedule. Nothing else from history happens: no scripted rival labs or releases, no dated
twids, no history items except ones that unlock something. Nobody reaches superintelligence on a schedule
(`race.siDate` is pushed out). A lab wins by being the last one left (the others bankrupt, seized, taken by robots,
killed by a virus or destroyed by an escaped AI), by uploading humanity or by grey goo, whichever comes first; if every
lab is out, nobody does. Ascending doesn't win here: a model that reaches 1,000,000 just stops improving.

Science works between labs: `labsLeft`, `labName` and `labScore` in `agi.ts` read the other players from
`GameState.arena.peers` (which carry each lab's smartest model, `top`, and its `robots`). Robot wars, viruses and rogue
AIs that take a lab out record it in `arenaHits`, and `worldTick` puts that lab out. A lab's robots add to its defense.
Other labs can still stop an upload or grey goo.

You either **play** (your lab plus one to five AI labs) or **watch** (two to five AI labs). The AI labs take the names,
colours, founders and cities of OpenIntelligence, Moodol (`infini`), Humane, Farseek and Bastion (`ARENA_LABS`).

## How the labs share a world (`src/engine/arena.ts`)

Each lab is a full `GameState` run on the normal rules. `worldTick` ticks every lab one day, lets each AI lab make its
moves (`botDay`), then `sync` tells every lab about the others through `GameState.arena`:

- `peers`: each other lab's best released model, its pull on users, its users, approval and valuation (`PeerLab`). Their pull
  joins the market (`peerPull` in `marketPull`) and their models count as rival models everywhere one is needed
  (`peerModels`: smartest rival, seed-round bar, Known models).
- `smear`: how much other labs' smear campaigns aimed at this lab multiply its incidents (each smear's
  `campaignFactors` multiplier, worked out on the smearing lab's side against this lab's valuation).
- `aiUsers`: everyone sees the largest count of people using AI.
- `taken`: talent another lab has hired can't be hired; two labs signing the same person on the same day, the first
  listed keeps them.

Shared between arena labs through `strategy.ts` (`LabMsg`, delivered by `deliver` in `worldTick`): scouting, dirt and evidence, insiders, research and data theft, weight theft, poisoned runs, hacks, kompromat, tip-offs, open datasets, stakes and acquisitions; and one Congress for everyone (`congress`). Not shared yet: poaching talent between arena labs.

## Watching

In a game, the strip under the tabs lists every lab, best first (`labScore`), with its AI level, best model and cash. The info button by each name opens that lab's move history: every action it took, newest first, with what it did (the news the action made; small changes like moving people between tasks aren't listed).
Click a lab (or its dot on the map) to see the game from its side: campus, skills, operations, money, phone. Another
lab's view is read-only. Your own popups and the game over window only come from your lab; AI labs get no popups.
The world autosaves under its own key (`loadArena`, `saveArena` in `src/ui/save.ts`).

## The AI (`src/engine/bot.ts`)

Not a language model. A bot is a fixed plan with tunable knobs, a `Brain`:

| Knob | What it sets |
|---|---|
| `reserveMonths` | months of net burn kept in the bank before spending |
| `gpuShare` | share of spare money that goes on GPUs and room for them |
| `mix` | who to hire: weights per job (research, training, data, alignment, PR, fundraising, security) |
| `trainDays` | how long a pretraining run may take; it trains the biggest model that fits |
| `dataBuy` | how much data to keep on hand per run |
| `releaseMargin` | how much better than its best released model a new one must be to release |
| `postTrain` | how much post-training a model gets |
| `focus`, `aiResearch` | where skill points go, and how much compute its own AI spends on research |
| `marketing` | how much it spends on campaigns |
| `safety` | how far past its alignment limit it lets a model go before re-aligning |
| `thinkEvery` | how often it decides (days); a slower bot reacts late |

On its thinking days the bot, in order:

1. names its company, and cuts back when money runs low (it keeps twice its reserve before the Series A);
2. deals with a federal agent: looks into them, bribes them if they'd take it, and past 70 scrutiny takes risky models offline until the case closes;
3. takes funding offers, and learns skills (fundraising events and alignment post-training first, then the cheapest);
4. handles models: serves the best release (at most two thirds of its compute once it's big, so training has room),
   gives a risky model alignment post-training before anything else (how much risk it accepts is its `safety`),
   post-trains and releases a better one, puts its own AI on research, and starts the next pretraining run;
5. gets data, buys GPUs and room for them (racks, data centers, land, then new campuses), hires and signs talent;
6. builds a Marketing Center, holds fundraising events whenever investors will come, and runs campaigns (image, and a smear against the leading lab when it's behind; all stop when cash falls under its reserve);
7. after AGI, the leapfrog: up to two AGIs improve themselves, and whichever nears the edge of its alignment is
   aligned again by the other (or by its researchers). One nobody can align any more stops improving.
8. after AGI, science (`science` in `bot.ts`): its AI works on Company expansion until it has the frontier labs, then on Science; it builds
   robotics and biology labs first, robot factories, and goes to war when its robots can probably win (bolder brains
   sooner); a Covert lab first makes a virus, its vaccine, vaccinates its people and then infects the
   strongest lab; anyone rich enough starts the upload, and bolder brains release grey goo.

## Play styles (`src/content/botStyles.ts`): the five strategies

Each AI lab in a game is dealt one of the five strategies (with five labs, one each; `styleBrain` in `bot.ts`, kept in
its `brain.style`), and every knob is then nudged up to 15% either way. A style names a charter, sets some knobs
outright, multiplies the hiring mix, weights research toward its doctrine (an upgrade's cost is divided by the
field's weight), and plays its doctrine's moves (`strategyMoves`; see `docs/strategies.md`):

| Style | Charter | Plays like |
|---|---|---|
| Race | Frontier + Market | GPUs and long runs (`gpuShare` 0.65, `trainDays` 150), releases big steps; scouts the other labs |
| Product | Market + Trust and Policy | short runs, releases every gain, quantizes; prices at ×0.8, price wars, distribution deals, stakes and acquisitions, the open weights ban against Open labs |
| Safety | Trust and Policy + Commons | `safety` 1, safety post-training, tests and certifies every model, briefs the government, proposes and lobbies for laws |
| Shadow | Covert + Frontier | scouts, insiders, dirt, steals research and data, poisons, hacks and steals from the leader, kompromat |
| Open | Commons + Market | releases open weights once Foundation and Hosting pay, releases datasets, publishes papers |

Every bot also passes on evidence worth 15 or more, lobbies against bills that hurt its doctrine, and briefs the
government for a licence once Model licensing is law. The strip's tooltip and each lab's move history name its style.
Self-play training (`setup.brains`) plays plain brains with no style.

## Training (`scripts/train-bots.ts`)

`npm run train:bots -- [generations] [population]` evolves brains by self-play. Each generation, every brain plays two
whole games at tables of four (worker threads, one game per core). It is ranked within each table: winning beats
everything, then the smartest model built, then how long it lasted and its cash. The top third survive; the rest are
replaced by mixes of them with random changes. Easy, medium and hard are the best brains from early, middle and late
in the run, written to `src/content/brains.ts` after every generation. Check them in test games afterwards and swap
levels if a later brain is too careful to win (the current file notes one such swap). In a game, easy looks at its lab at most once a
week and medium every three days (`THINK_EVERY` in `arena.ts`): training found that looking daily is best, so slower bots
are weaker.
