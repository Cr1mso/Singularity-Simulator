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
- Staff: employees have one specialty and a rarity (common, uncommon, rare) and are assigned to tasks in Work. Elites are rare: objectives, poaching and very lucky recruiting, and each takes stock from the pool (`GameState.owners` is the cap table; IPO in Investors). You win with an aligned model of intelligence 100,000; you lose if Infini gets there first.
- `src/ui/components/OfficeScene.tsx`: the animated office on the home screen (canvas).

## Rules

- Keep rules in the engine and display in the UI.
- All company and people names are fictional (for example Infini, not Google).
- The home screen is light; everything in-game is dark.
- Games autosave to local storage (`src/ui/save.ts`). If you change the shape of `GameState`, bump `SAVE_VERSION` in `src/engine/game.ts`. Old saves are upgraded by `upgradeSave` (missing fields come from a fresh game), so a run in progress survives updates; if a change needs more than that, add it to `upgradeSave` rather than dropping saves.
