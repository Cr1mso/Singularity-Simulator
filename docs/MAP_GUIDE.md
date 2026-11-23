# The Bay Area map and city sections

Updated 23 November 2026, when the Singulator map prototype (`Singulator/map-prototype`, plain JavaScript) was merged into the game. Written for people and coding agents. The design questions are in [GAME_AND_STORY.md](GAME_AND_STORY.md).

## What it is

The **Bay Area** tab (between World map and Skills) has two levels:

1. **The Bay Area map**: a paper road map of the ten Bay Area counties in SVG, in the style of the World map. San Francisco and Santa Clara are open; clicking either (or its dark name pill) flies in and opens its city section. The other eight show "Not built yet". Small markers under each open area list your lab and the rival labs there.
2. **City sections**: isometric pixel-art cities on a canvas, built from the purchased American Blocks 1.2 pack (THET1ME) plus our own rendered landmarks.
   - **San Francisco**: 297 buildings, 8 × 8 blocks, 5 districts (Market District, Civic Center, Foundry Quarter, Mission Hill, Embarcadero), the bay and piers.
   - **Santa Clara**: 241 buildings, 7 × 6 blocks, 4 districts (Tech Parks, El Camino Real, Mayfield, Garden Homes).

Every building can be hovered and clicked: a card shows its name, address, type, description, district and access. Lab buildings show the lab in them, with **Open your campus** (flies to it on the World map) or **Visit &lt;rival&gt;** (the rival's page). Nothing in the city runs game rules.

The tab stays mounted once you have opened it (hidden on other tabs, drawing nothing), and the county map stays mounted under an open city, so switching back is instant.

Controls: drag to pan, scroll to zoom around the cursor, click a building; district buttons, **Whole section**, **Fit**, **Find an address**, **Names**, **Variety** (colour variants on or off), **Pause city**; the overview box recentres. Keyboard on the canvas: arrows pan, + and − zoom, Home fits, Escape closes the card and then goes back to the Bay Area. The open city is remembered while you switch tabs.

## Setup: the purchased pack is not in git

The pack's licence forbids giving the files away as a pack, so its PNGs stay out of the repository (`public/vendor/` is in `.gitignore`). Anyone who has the pack runs once:

~~~powershell
npm run setup:assets                      # looks in ..\Singulator\asset-sources\american-blocks-1.2 and the map prototype
npm run setup:assets -- <path to pack>    # or name the extracted pack folder
~~~

That copies the day building sprites, ground modules, props, the cars' run frames, the manifests and LICENSE.txt into `public/vendor/american-blocks/` (about 500 files, 3.5 MB). Without them the city shows "City art is not installed". Our own rendered buildings (`public/city-custom/`) are ours and are in git.

`npm run build:artifact` (the single-file preview) does not include the pack, so city sections are empty there.

## Files

| File | What it does |
| --- | --- |
| `src/ui/city/BayView.tsx` | The tab: the Bay Area map or the open city section, the area card, the tools. |
| `src/ui/city/bayMap.ts` | Draws and runs the Bay Area SVG: areas, hover, select, pan and zoom, fly-in, pills, lab markers. |
| `src/ui/city/CityScene.tsx` | A city section in React: canvas, district buttons, details card (with lab links), overview box, tools. |
| `src/ui/city/CityRenderer.ts` | The canvas: drawing, ground cache, picking, labels, cars and people, input. |
| `src/ui/city/cityGen.ts` | Builds a city section from its description (landmarks first, then every block packed with buildings facing the streets). Seeded, so ids are stable. |
| `src/ui/city/sprites.ts` | Loads pack and custom sprites and manifests, makes colour variants and click masks, depth-sorts. |
| `src/ui/city/variants.ts`, `palette.ts`, `iso.ts` | Colour variants (palette ramp swaps), the pack's day palette, isometric maths and the camera. |
| `src/ui/city/occupants.ts` | Reads the game state: which lab is in which building today. |
| `src/content/city/sanFrancisco.ts`, `santaClara.ts` | The two city descriptions: zone letters, building pools, landmarks, streets, districts. **Edit these to change a city.** |
| `src/content/city/labSites.ts` | Which building is your lab and which is each rival's (provisional). |
| `src/content/city/bayAreas.ts`, `bayData.ts`, `names.ts`, `types.ts` | The ten areas; generated Bay Area geometry (do not edit; rebuilt by `tools/build-bay-map.mjs` in the map project); everyday building names; the description types. |
| `public/vendor/american-blocks/` | The pack (not in git; see Setup). |
| `public/city-custom/` | Our rendered landmarks: `buildings/<id>_<s|e|n|w>.png` and `manifest.json` in the pack's format. |
| `tools/renderer/` | The building renderer (see below). |
| `scripts/setup-assets.mjs` | Copies the pack in. |
| `scripts/qa/smoke.cjs` | Browser check (see Checks). |

## How a city section is built

Unchanged from the prototype. Blocks sit `pitch` tiles apart with 2-tile roads; each block has a sidewalk ring, and buildings fill the inside. `zones` is one letter per block; each letter's style has a district, ground, and a weighted pool of building kinds, plus options (`depthShare`, `gap`, `parking`, `streetTrees`, `yardTrees`, `park`, `plaza`, `order`). Buildings are packed along each side of a block facing that street. **Landmarks** are placed first at exact spots with `L([col,row], x, y, kind, id, name, type, description, {important, facing, access})`. A landmark that does not fit throws an error naming it. A generated building that is completely hidden behind taller ones is dropped when the city opens (landmarks never are).

Common changes:

- *Bigger district*: change letters in `zones`. *More of a building*: change its weight in a pool.
- *An important place*: add an `L(...)` with a new, unique id. Keep ids stable once other code uses them (`labSites.ts` does).
- *A custom landmark*: render it (below), then use its id (for example `sg_city_hall`) as the landmark's kind. Use the same plot size as the pack building it replaces so the layout does not move.
- *Open another area*: write `src/content/city/<area>.ts`, add it to `CITY_SPECS` in `BayView.tsx`, set `status: "open", cityId` in `bayAreas.ts`, and add a pill town in `PILL_TOWN` in `bayMap.ts`.

## Labs in the city

`labSites.ts` puts your lab in Foundry Lab (San Francisco), or the Addison Avenue garage for "$10,000 and a Dream". It puts OpenIntelligence and Humane in San Francisco, and Moodol, Vantage and Bastion in Santa Clara. `occupants.ts` shows a rival's name only once `visibleRivals` includes it on the game date; before that the building keeps its map name. Labels and Bay Area markers follow `occupancyKey` (your names plus the rivals that exist), so they change the day a rival appears or is taken over (they used to wait for the next month; `tests/occupants.test.ts`). The markers update in place without resetting your zoom. The lab buildings use our own sprites. All of this is provisional (GAME_AND_STORY.md, open questions).

## Our own buildings: the renderer

The pack says it was "drawn by a purpose-built renderer" whose code is not included. `tools/renderer` is our own, written from scratch:

- Buildings are models in code (`models/*.mjs`): boxes, gable and hip roofs, extruded polygons (GreenCore's triangles), cylinders, domes, slopes. Windows, doors, roller doors, signs, bands, pilasters, fans and skylights are decals on faces.
- Camera: orthographic 2:1 isometric, 64 × 32 px tiles, 3.55 m a tile, 9 px a metre. Light from the upper left: tops lightest, south faces lit, east faces in shade. Cast shadows come from a shadow map and fall to the right as opaque `night1`, like the pack's.
- Every pixel is a palette colour (materials are palette ramps; textures shift between shades), and alpha is only 0 or 255.
- Output: all four rotations (`s`, `e`, `n`, `w`) in one shared frame, plus manifest entries in the pack's format (`facing, w, h, plot, anchor, origin, sort`), so `cityGen.ts` places them exactly like pack buildings.

~~~powershell
cd tools\renderer
node render.mjs            # all models -> out/buildings, out/manifest.json, out/preview
node check.mjs             # palette, alpha, rotations, manifest maths, footprint, determinism
node compare.mjs           # side by side with pack buildings of the same plot (needs the pack; local only)
node export.mjs ..\..\public\city-custom
~~~

(The working copy is in `Singulator/renderer`; its `export.mjs` writes straight into this repository's `public/city-custom`.) The comparison images contain pack art, so keep them local. Never train a model on the pack.

Current custom buildings: `sg_starter_lab`, `sg_openintel_lab`, `sg_humane_lab`, `sg_vantage_lab`, `sg_bastion_lab` (5 × 5), `sg_city_hall`, `sg_mayfield_hall`, `sg_moodol_campus` (7 × 7), `sg_greencore_hq` (10 × 7).

## Drawing, speed and clicking

The ground is cached in 1024 px chunks made as they come into view, plus one small copy for far zoom. Buildings, trees and props are depth-sorted once when a city opens. Each frame only what is on screen is drawn, and cars and people are slotted into that order, so they pass behind buildings without re-sorting. Clicks test the real sprite pixels (alpha ≥ 40), front to back. In the desktop app at 1920 × 1080: about 59 FPS for San Francisco idle, dragging and zooming (docs/PERFORMANCE.md). The Bay Area map slides as a picture while you drag or zoom and is redrawn sharp when you stop. On narrow screens the camera keeps the selected building below the details card.

## Checks

~~~powershell
npx tsc --noEmit; npm run build
npm run dev -- --port 5178            # in another terminal
node scripts/qa/smoke.cjs             # or: opening | city | narrow | phone
npm test                              # unit tests (tests/), no server needed
~~~

`smoke.cjs` (Playwright; Edge on Windows) starts a new story game, then:

- **opening**: checks the opening plays and screenshots every panel;
- **city**: the Bay Area tab (10 areas, 2 open), both city sections (size, unique ids), **every building clicked with the real mouse**, the lab cards, and colour variants off and on;
- **narrow**: at 700 × 900, selecting buildings keeps them below the details card (regression for a bug where the card covered them);
- **phone**: runs the clock fast so twids and texts arrive, then screenshots the profile, Twiddle and Messages;
- no browser errors (one known, older warning from `CampusScene.tsx` on the World map is ignored).

Screenshots go to `qa-shots/` (ignored by git). `node scripts/qa/shot.cjs dev/people.html out.png` screenshots a dev page (`dev/people.html` is the cast gallery, `dev/scenes.html?opening` the opening scenes).

## Licence

American Blocks 1.2: use in games, including commercial ones; modify, recolour, cut and re-render; do not resell or give away the files as a pack, do not train generative models on them, do not claim the artwork. The city shows "Art: American Blocks by THET1ME". The Bay Area map's land outline is OpenStreetMap (ODbL, credited on the map); the county lines are U.S. Census (public domain). Our renderer and its output are ours.
