# Navigation performance

Measured 23 November 2026 in the **packaged desktop build** (Electron 33 / Chromium 130), fullscreen on this
machine: 12th Gen Intel Core i5-1235U, Intel Iris Xe, 7.7 GB RAM (about 1 GB free during the runs), display
1536 × 864 CSS pixels at 125% = **1920 × 1080 physical**. Every run starts a new "Silicon Startup" story game on
12 June 2017 and plays the same scripted scenes (`scripts/qa/perf.cjs`; raw results in
`Game development\Reports\perf\*.json` and `*.log`).

**Before** = the build at commit d1df27b (kept as `Builds\Singulator-baseline-d1df27b`); **after** = this branch.
The two were measured back to back under the same conditions (`baseline-rerun.log`, `after.log`). Runs on this
machine vary (an earlier baseline run measured the campus drag at 10 FPS, another at 38), so compare columns
from the same session.

| Scene (3–4 s each) | Before: FPS / frames > 50 ms / worst frame | After: FPS / frames > 50 ms / worst frame |
| --- | --- | --- |
| World Map, campus close-up, drag | **8.9** / 178 / 383 ms | **59.8** / 0 / 33 ms |
| World Map, campus close-up, wheel zoom | 21.3 / 58 / 283 ms | 33.2 / 29 / 216 ms |
| World Map, campus, running at speed 5 | 56.6 / 1 / 67 ms | 57.2 / 0 / 50 ms |
| World Map, campus, drag while running x3 | 33.3 / 55 / 233 ms | **58.4** / 2 / 133 ms |
| World Map, globe, drag | 49.4 / 14 / 217 ms | **59.6** / 0 / 17 ms |
| World Map, globe, wheel zoom | 21.3 / 47 / 283 ms | 39.5 / 19 / 183 ms |
| World Map, running at speed 1 / 3 / 5 | 58.4 / 59.2 / 58.6 | 59.1 / 58.9 / 59.6 |
| World Map, drag while running x3 | 44.5 / 23 / 183 ms | **59.8** / 0 / 17 ms |
| Bay Area map, drag | 29.3 / 34 / 316 ms | **58.6** / 2 / 67 ms |
| Bay Area map, wheel zoom | 50.3 / 7 / 200 ms | **59.3** / 0 / 33 ms |
| San Francisco, idle / drag / zoom / close drag / drag running | 59.4 / 59.5 / 57.3 / 59.8 / 59.1 | 57.8 / 59.7 / 58.8 / 59.3 / 59.1 |
| Switching to the Bay Area tab (median / worst) | 350 ms / 492 ms | **16 ms / 31 ms** |
| Switching to World Map / Skills / Operations (median) | 78 / 42 / 39 ms | 71 / 26 / 28 ms |
| JS heap after GC, before → after 48 tab switches and 6 city re-entries | 40.9 → 41.3 MB | 40.4 → 42.2 MB |
| Animation-frame loops left running on the Skills tab | 0 | 0 |

## What was wrong, and what changed (each measured)

1. **Redrawing the World Map during a drag re-rasterised its huge layers.** The map slides two composited SVG
   layers about three screens wide (about 4,200 × 3,250 device pixels at the campus close-up). It also re-rendered
   them at the new view every 300 ms during a drag, and each redraw made the GPU rasterise the whole layer again: a
   trace of a 3-second drag showed about 27 s of GPU raster work, at 10 FPS. Now it redraws during a drag only when
   the picture has slid near the edge of its margin or been stretched past 2×, and otherwise once when you stop
   (`GlobeMap.tsx`, `needed`). Trace after: almost no raster, 59.7 FPS (`Reports\perf\trace-summary-drag-before.txt` and `trace-summary-drag-after.txt`; note the "before" trace was taken after the hover fix, before the redraw fix).
2. **Hover effects under a moving map.** Buildings and states have hover styles (a filter, a fill). As the map slid
   under the cursor the hovered element kept changing, repainting the layer. While the map moves, nothing on it is
   hit-tested (`.paper-map.is-moving`); clicks still work, because "moving" starts only with real movement.
3. **People and trucks animating during a drag** forced repaints too: they stand still while you drag or zoom
   (`still` on `CampusScene`) and walk on 180 ms after you stop.
4. **The whole map re-rendered every game day.** `mapSites` rebuilt every site object each day, so the map and every
   campus drawing on it re-rendered while the game ran. Sites now keep their identity while their data is unchanged,
   and the map's callbacks are stable (`stableSites.ts`; `KeptMap`'s memo compares props).
5. **The Bay Area map rewrote its SVG transform on every mouse move.** It now slides as a composited picture while
   dragged or zoomed and is redrawn sharp when you stop (`slide`, `commitSoon` in `bayMap.ts`).
6. **The Bay Area tab rebuilt its SVG map on every visit** (350 ms). It stays mounted once opened, hidden on other
   tabs, and the city canvas draws nothing while hidden (`KeptBay`, `CityRenderer.setHidden`).
7. **`--ik`** (which keeps name pills the same size at any zoom) was set on the map's wrapper, which made the
   browser restyle every campus element on each zoom step. It is set on just the pills and names now.

Checked and found fine: the simulation itself (running at speed 5 costs little: 57–60 FPS before and after);
the San Francisco canvas (already about 59 FPS; ground cached, statics sorted once); animation loops after leaving
a screen (none left; an apparent leak in the first baseline was a bug in the measuring script, fixed); memory over
repeated tab switches and city re-entries (flat within a couple of MB).

## Trade-offs (deliberate)

- While you drag or zoom the World Map, people and trucks on the campuses pause, and nothing on the map reacts to
  hovering. Both come back 180 ms after you stop.
- During a very long drag the map may show its unpainted edge for a moment before it redraws (it redraws once the
  picture has slid 70% of its margin, at most every 250 ms).
- Bay Area map: while dragging or zooming, the picture is scaled as an image (slightly soft) and redrawn sharp when
  you stop.

## Remaining limitation

**Wheel-zooming the World Map** is better (campus 21 → 33 FPS, globe 21 → 40 FPS) but not smooth. A trace shows
Chromium re-rasterises the layers at each new zoom scale on its own, not because of anything the game redraws: two
further experiments (letting the picture stretch to 3× before redrawing, freezing the pill sizes during a zoom)
changed nothing and were reverted. A real fix means drawing the map differently while zooming, for example taking
a bitmap snapshot of the layers when a zoom starts and scaling that, or moving the campuses to a canvas renderer
like the city's. That is a larger change, left as a next step.

## Measure it yourself

```
npm run package:win
node scripts/qa/perf.cjs <label> [path to Singulator.exe]    # ~10 minutes; ..\Reports\perf\<label>.json and .log
TRACE_MODE=drag node scripts/qa/trace.cjs                     # or wheel: what the GPU and main thread spend time on
```

`profile.cjs` and `raf-leaks.cjs` profile an unminified build in Edge (functions by self time; which code keeps
animation frames alive). Close other heavy programs first: this machine has little free memory and results vary.
