# Superintelligence Simulator

A real-time-with-pause strategy game (like Hearts of Iron 4): you run an AI lab from 2017 and try to build an aligned superintelligence. The full design is in `docs/game-design-and-dev-plan.md`, so read it only when a task needs it.

## Syncing with GitHub (required, every session)

Two people work on this repo, so before touching any code:

1. `git fetch origin main`
2. If `git rev-parse HEAD` differs from `git rev-parse origin/main`, run `git pull --rebase origin main` and work from that. Don't review the incoming changes beyond what your task needs.

When the work is done:

1. `npx tsc --noEmit` and `npm run build` must pass.
2. Commit with a clear message and `git push origin main`.

## Commands

- `npm install`, then `npm run dev` to play locally.
- `npm run build:artifact` builds one self-contained HTML file (`dist-artifact/artifact.html`). Republish it to the existing preview at https://claude.ai/artifact/ALqiB26TGT7u8eS6aU3tuQ rather than making a new link.

## Layout

- `src/engine/`: game rules and state. Pure TypeScript, no UI code. Every action returns a new state.
- `src/content/`: game data (starts, buildings, elite staff, rivals, quotes). Most content changes only touch these files.
- `src/ui/`: React screens and components. `styles.css` holds all styling.
- `src/ui/components/OfficeScene.tsx`: the animated office on the home screen (canvas).

## Rules

- Keep rules in the engine and display in the UI.
- All company and people names are fictional (for example Moodol, not Google).
- The home screen is light; everything in-game is dark.
- Games autosave to local storage (`src/ui/save.ts`). If you change the shape of `GameState`, bump `SAVE_VERSION` in `src/engine/game.ts` so old saves are ignored instead of breaking the game.
