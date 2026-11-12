# Level Playing Field (equal-start mode) and the AI labs

## The mode

Main menu → Level Playing Field. Every lab starts on 12 June 2017 in San Francisco with the same company (`ARENA_START` in
`src/content/starts.ts`): $5M, 16 GPUs, a research lab and a small data center, four employees and a founder. Envy's
chips come out on their real schedule. Nothing else from history happens: no scripted rival labs or releases, no dated
twids, no history items except ones that unlock something. Nobody reaches superintelligence on a schedule
(`race.siDate` is pushed out); the first lab whose AI ascends wins, and if every lab is out, nobody does.

You either **play** (your lab plus one to five AI labs) or **watch** (two to five AI labs). The AI labs take the names,
colours, founders and cities of OpenIntelligence, Moodol (`infini`), Humane, Farseek and Bastion (`ARENA_LABS`).

## How the labs share a world (`src/engine/arena.ts`)

Each lab is a full `GameState` run on the normal rules. `worldTick` ticks every lab one day, lets each AI lab make its
moves (`botDay`), then `sync` tells every lab about the others through `GameState.arena`:

- `peers`: each other lab's best released model, its pull on users, its users, hype and approval (`PeerLab`). Their pull
  joins the market (`peerPull` in `marketPull`) and their models count as rival models everywhere one is needed
  (`peerModels`: smartest rival, release hype, seed-round bar, Known models).
- `aiUsers`: everyone sees the largest count of people using AI.
- `taken`: talent another lab has hired can't be hired; two labs signing the same person on the same day, the first
  listed keeps them.

Not shared yet: spying, sabotage, poaching and smears between arena labs.

## Watching

In a game, the strip under the tabs lists every lab, best first (`labScore`), with its AI level, best model and cash.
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

On its thinking days the bot, in order: names its company, cuts back when money runs low, raises money, learns the
cheapest skill, handles models (serve the best release, post-train, release when better, put its AI on research,
start the next run), gets data, buys GPUs and room, hires, signs talent, runs campaigns, and after AGI keeps its
models aligned and self-improving.

## Training (`scripts/train-bots.ts`)

`npm run train:bots -- [generations] [population]` evolves brains by self-play. Each generation, every brain plays two
whole games at tables of four (worker threads, one game per core). It is ranked within each table: winning beats
everything, then the smartest model built, then how long it lasted and its cash. The top third survive; the rest are
replaced by mixes of them with random changes. Easy, medium and hard are the best brains from early, middle and late
in the run, written to `src/content/brains.ts`.
