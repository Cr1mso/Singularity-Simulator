# Singularity Simulator

A real-time-with-pause strategy game (like Hearts of Iron 4): you run an AI lab from 2017 and try to build an aligned superintelligence. The full design is in `docs/game-design-and-dev-plan.md`, so read it only when a task needs it.

## GitHub

Don't check GitHub for updates before working. When the work is done:

1. `npx tsc --noEmit` and `npm run build` must pass.
2. Commit with a clear message and `git push origin main`.

## Commands

- `npm install`, then `npm run dev` to play locally.
- `npm run build:artifact` builds one self-contained HTML file (`dist-artifact/artifact.html`). Republish it to the existing preview at https://claude.ai/artifact/ALqiB26TGT7u8eS6aU3tuQ rather than making a new link.

## Layout

- `src/engine/`: game rules and state. Pure TypeScript, no UI code. Every action returns a new state.
- `src/content/`: game data (starts, buildings, elite staff, rivals, quotes). Most content changes only touch these files.
- `src/ui/`: React screens and components. `styles.css` holds all styling.
- Staff: employees have one role per job and work in campus buildings. Executives (called elites in code) are rare: objectives, poaching and very lucky recruiting; each has five 0–10 stats and takes stock from the pool (`GameState.owners` is the cap table; IPO in Investors). Talent gets pricier as AI use grows (`staffCostMult`, `starCostMult` in the engine; use `roleHireCost`, `roleSalary`, `signingBonus`, `eliteSalary` for any displayed price). Ivan works only at Bastion (founded 2024) and can only be poached, rarely (`ivanChance`).
- Screens: World map, Campus, Skills (`ResearchView.tsx`; the Data skill also has ways to buy data, from `src/content/datasources.ts`) and Operations. Operations holds AI models, Investors (`FundingView.tsx`: a compact section whose Find investment button opens a window), public relations, events and spies. The bottom bar shows only cash, revenue and the share of people using AI.
- "$10,000 and a Dream" (`bootstrap` in `starts.ts`) starts in December 2017 from nothing: an apartment, no company, no GPUs, no data. Until New Year (`campusCardUntil`) you can steal a GPU rack and datasets from the university (`stealGpus`, `takeUniData`), which starts an investigation that presses charges once scrutiny is high enough (`investigationDay`). Buying instead goes broke, by design. The company is named when investors make an offer (`incorporate`), and the seed round needs a model smarter than the best public one. Letters can be `printed` (letterhead) or `handwritten` (parchment).
- History: `src/content/history.ts` holds real AI news up to `REAL_END` (2026), with fictional names, plus real AI usage. `src/content/rivals.ts` holds each lab's real model releases; after `REAL_END` the engine extrapolates so one of OpenIntelligence, Moodol or Humane reaches superintelligence in 2027 (the date depends on difficulty). You win by ascending first; you lose if that lab's AI ascends.
- `src/ui/components/OfficeScene.tsx`: the animated office on the home screen (canvas).

## Rules

- Keep rules in the engine and display in the UI.
- All company and people names are fictional (for example Moodol, not Google).
- The home screen is light; everything in-game is dark.
- Games autosave to local storage (`src/ui/save.ts`). If you change the shape of `GameState`, bump `SAVE_VERSION` in `src/engine/game.ts`. Old saves are upgraded by `upgradeSave` (missing fields come from a fresh game), so a run in progress survives updates; if a change needs more than that, add it to `upgradeSave` rather than dropping saves.
