# Singulator building renderer

Our own renderer for new city buildings that match the American Blocks 1.2 pack (THET1ME). The pack was "drawn by a
purpose-built renderer" whose code is not included; this one was written from scratch for Singulator. Its output is ours.

- **Models** (`models/*.mjs`): buildings made of simple 3D parts in metres (`src/geometry.mjs`): boxes, gable and hip
  roofs, extruded polygons, cylinders, domes, slopes. Windows, doors, roller doors, signs, bands, pilasters, roof fans
  and skylights are decals painted on faces (`src/decals.mjs`).
- **Camera**: orthographic 2:1 isometric, 64 x 32 px tiles, 3.55 m per tile, 9 px per metre
  (`x = (u - v) * 32`, `y = (u + v) * 16 - z * 9`). Depth buffer, back faces culled.
- **Light**: from the upper left. Faces get a light level from their normal (tops 3, south faces 2, east faces 1); cast
  shadows come from a shadow map and drop a level on surfaces, or draw opaque `night1` on the ground, like the pack.
- **Palette**: every pixel is a colour of the pack's day palette (`src/palette.mjs`). Materials are palette shade ramps
  with pixel textures (brick running bond, stone blocks, siding, roof seams, glass mullions...) in `src/materials.mjs`.
  Edges: dark silhouette and occlusion lines, light roof rims, dark wall corners. Alpha is only 0 or 255.
- **Output**: all four rotations (s, e, n, w) in one shared frame, symmetric about the anchor, and manifest entries in
  the pack's format (`facing, w, h, plot, anchor, origin, sort`; the anchor cell is (floor(W/2), floor(D/2)) of the
  plot and rotations turn about its centre, as in the pack's manifest).

~~~
node render.mjs [id ...]   # out/buildings/<id>_<facing>.png, out/manifest.json, out/preview/<id>.png
node check.mjs             # validates everything (see the top of check.mjs)
node compare.mjs           # out/compare/: ours next to pack buildings of the same plot, on pack sidewalk tiles
node export.mjs [target]   # copies sprites + manifest into the game's public/city-custom
node zoom.mjs <png> <out> [scale] [x y w h]   # enlarged crop for close inspection
~~~

No packages needed (Node 20+; PNGs are read and written with `node:zlib`).

**Licence rules for the pack** (see its LICENSE.txt): you may study its sprites, manifests and palette, and recolour or
cut them; never train any model on them, never redistribute the pack as a pack, never claim the art. `compare.mjs`
reads pack sprites to build local comparison images: keep `out/compare` local, do not commit or publish it.

To add a building: copy a model in `models/`, give it a unique `id` (prefix `sg_`), a plot `[W, D]` in tiles (in its
south-facing pose), and a `build()` returning faces. Render, check, compare, export, then use the id as a landmark
kind in a city description in the game (`src/content/city/*.ts`). Keep the plot of the pack building it replaces so
the city layout does not move.
