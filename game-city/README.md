# Singularity Simulator: city edition

The same game as the one in `../src`, with a city-builder look. Nothing in the original is changed:
this version imports its engine, content and most windows from `../src` and only replaces the game
screen, so every rule and balance change made there shows up here too.

## What's different

- Your campus is a town seen from above. Pick a building from the build bar at the bottom, then click
  an empty plot to put it there. Click the plot with the For sale sign to buy more land.
- There are no World map, Campus or Operations tabs. Every operation lives in a building; click the
  building to open its window:
  - Headquarters: talent, investors (or founding the company), the books, and the campus card.
  - Research Lab: AI models (train, post-train, deploy).
  - Data Lab: getting data and scraping.
  - Data centers: compute and power.
  - Marketing Center: approval, campaigns and events.
  - Recruiting Office: leads and spies.
  - Law Office: a federal case or the university investigation.
  - Alignment Center: the AGI phase.
  Until you've built one of these, its work runs out of headquarters.
- Badges float over buildings when something is going on there: a training run, leads waiting,
  a federal case, construction.
- Top right: Skills, the world map (visit rivals and places, and buy land for a new campus at the
  yellow pin), and the menu. Your campuses are the chips at the top left.
- Each city has its own climate: snow in Toronto, desert in Austin, water along the edge in
  coastal cities, and so on.

## Running it

From the repository root, run `npm install` once. Then, from this folder:

- `npm run dev` to play locally.
- `npm run build` for a web build in `dist/`.
- `npm run build:artifact` for one self-contained HTML file in `dist-artifact/artifact.html`. Republish it to the existing preview at https://claude.ai/artifact/YXbW7eodM2Pr8xibEHTJo2.

## Layout

- `src/CityScreen.tsx`: the game screen (clock, saving and popups are the same as the original's).
- `src/city/`: the town renderer (`CityView.tsx`), building art (`art.tsx`) and the procedural
  neighbourhoods and climates (`terrain.ts`).
- `src/ops.tsx`: which building each operation lives in.
- `src/BuildingPanel.tsx`: the window that opens on a building.
- `src/panels/`: copies of the original's campus and operations panels, exported so buildings can
  show them. If those change in `../src/ui/screens`, copy the change here too.
