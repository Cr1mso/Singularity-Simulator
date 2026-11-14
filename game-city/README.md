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
- Top right: Skills, the world map (visit rivals and places, and buy land for a new campus at any
  yellow pin), and the menu. Your campuses are the chips at the top left.
- The town is bright and lived in, after the real place it stands for (`city/terrain.ts`, drawn
  by `city/parts.tsx`): painted ladies and fog in San Francisco, ranch houses and pools in the
  valley, brownstones in Boston, craftsman houses and rain in the Northwest, adobe and cactus in the
  desert, cabins in the snow, farms on the plains, and so on, with Main Streets, parks, schools,
  churches and ball fields. Your land is the opposite: grey concrete behind chain link, a camera on
  a pole, a dead potted tree, a sign counting the days since your last incident. Plots you haven't
  bought are still somebody's street, and the welcome sign's population only goes down.
- Every lab has its own home town, and no two labs share a state (`labHomes` in `rules.ts`; yours
  comes first, rivals move to their next choice). Rivals' campuses are drawn as their own towns
  when you visit them, and each lab builds in its own look (`labStyle` in `city/art.tsx`).
- New campuses go in a US state you pick on the map (`US_STATES` in `rules.ts`); states other labs
  live in can't be bought.
- Buy out the neighbours: the tool outlines every block next to your land (homes, apartments, Main
  Street, the park, the school, the church, the ball field, farms). Each costs more than the last,
  and approval by what it was (`LOT_INFO`, 2 for a farm up to 7 for the school, logged as an
  incident). The cleared block becomes part of your campus and holds one data center that grows like
  any other. Buyouts are kept in an extra `buyouts` field on the save; the engine carries it along.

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
