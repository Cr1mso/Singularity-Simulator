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
- It's dark. Your campus is a walled compound with guard towers and searchlights; inside it there
  is nothing but your lab's buildings. Around it is a grim town: tenements, shacks, ruins,
  junkyards, industry and propaganda billboards, with protesters at the gate when approval is low.
  An eye in the smog opens wider as the best known AI gets smarter, turns red at AGI (150), and
  follows your cursor.
- Each lab builds in its own look (`labStyle` in `city/art.tsx`: an accent colour and a
  headquarters form: monolith, spire, bunker or ziggurat). Rivals' campuses are drawn as their own
  towns when you visit them.
- New campuses go in a US state you pick on the map (`US_STATES` in `rules.ts`), and the state sets
  the setting: desert, rust belt, bayou, frozen north, plains, rain country or a dead downtown,
  each with its own weather and industry (`city/terrain.ts`).
- Buy out homes: the Buy out homes tool outlines the residential blocks next to your wall. Buying
  one out costs money (more each time) and approval (5 for flats, 3 for houses, logged as an
  incident), and the cleared block holds one data center that grows like any other. Buyouts are
  kept in an extra `buyouts` field on the save (`rules.ts`); the engine carries it along.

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
