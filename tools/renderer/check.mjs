// Checks the renderer's output against the American Blocks rules:
//  - every opaque pixel is a palette colour, and alpha is only 0 or 255;
//  - the four rotations exist and share one frame (the manifest's w x h);
//  - the manifest entry has the pack's fields (facing, w, h, plot, anchor, origin, sort) for s, e, n, w;
//  - plots swap for e/w, origins cover the plot round the anchor cell, sort = anchor + the plot's front corner;
//  - nothing is drawn sideways outside the plot's diamond or below its front corner;
//  - each model still renders the same bytes when rendered again (deterministic).
// Also compares frame sizes with pack buildings of the same plot when the pack is present (optional).
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { decodePng, encodePng } from "./src/png.mjs";
import { PALETTE_KEYS } from "./src/palette.mjs";
import { renderModel, FACINGS } from "./src/raster.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
const PACK = process.env.AMERICAN_BLOCKS_DIR || join(here, "..", "asset-sources", "american-blocks-1.2");
const pack = existsSync(join(PACK, "manifest", "buildings.json")) ? JSON.parse(readFileSync(join(PACK, "manifest", "buildings.json"), "utf8")) : null;
let problems = 0;
const fail = (id, msg) => { problems++; console.error(`FAIL ${id}: ${msg}`); };
const models = new Map();
for (const f of readdirSync(join(here, "models")).filter((f) => f.endsWith(".mjs"))) { const m = (await import(pathToFileURL(join(here, "models", f)).href)).default; models.set(m.id, m); }

for (const [id, e] of Object.entries(manifest)) {
  for (const k of ["facing", "w", "h", "plot", "anchor", "origin", "sort"]) if (!(k in e)) fail(id, "manifest is missing " + k);
  const [W, D] = e.plot.s;
  for (const f of FACINGS) {
    const file = join(out, "buildings", `${id}_${f}.png`);
    if (!existsSync(file)) { fail(id, "missing " + file); continue; }
    const im = decodePng(readFileSync(file));
    if (im.width !== e.w || im.height !== e.h) fail(id, `${f}: ${im.width}x${im.height}, manifest says ${e.w}x${e.h}`);
    const want = f === "s" || f === "n" ? [W, D] : [D, W];
    if (e.plot[f][0] !== want[0] || e.plot[f][1] !== want[1]) fail(id, `${f}: plot ${e.plot[f]} should be ${want}`);
    const [ax, ay] = e.anchor[f], [ou, ov] = e.origin[f], [pw, pd] = e.plot[f];
    if (ou > 0 || ov > 0 || ou + pw - 1 < 0 || ov + pd - 1 < 0) fail(id, `${f}: origin ${e.origin[f]} does not cover the anchor cell`);
    const fu = ou + pw - 0.5, fv = ov + pd - 0.5, sort = [ax + (fu - fv) * 32, ay + (fu + fv) * 16];
    if (Math.abs(sort[0] - e.sort[f][0]) > 0.01 || Math.abs(sort[1] - e.sort[f][1]) > 0.01) fail(id, `${f}: sort ${e.sort[f]} should be ${sort}`);
    // the plot diamond's horizontal extent and front corner
    const left = ax + (ou - 0.5 - (ov + pd - 0.5)) * 32, right = ax + (ou + pw - 0.5 - (ov - 0.5)) * 32;
    let opaque = 0, offPalette = 0, partial = 0, outside = 0, below = 0;
    for (let y = 0; y < im.height; y++)
      for (let x = 0; x < im.width; x++) {
        const i = (y * im.width + x) * 4, a = im.data[i + 3];
        if (a !== 0 && a !== 255) partial++;
        if (!a) continue;
        opaque++;
        if (!PALETTE_KEYS.has((im.data[i] << 16) | (im.data[i + 1] << 8) | im.data[i + 2])) offPalette++;
        if (x < left - 1 || x > right + 1) outside++;
        if (y > sort[1] + 1) below++;
      }
    if (!opaque) fail(id, `${f}: empty image`);
    if (offPalette) fail(id, `${f}: ${offPalette} pixels are not palette colours`);
    if (partial) fail(id, `${f}: ${partial} pixels are half transparent`);
    if (outside) fail(id, `${f}: ${outside} pixels lie sideways outside the plot`);
    if (below) fail(id, `${f}: ${below} pixels lie below the plot's front corner`);
  }
  // deterministic: render again and compare the south view byte for byte
  const m = models.get(id);
  if (!m) fail(id, "no model file renders this id");
  else {
    const again = encodePng(renderModel(m).images.s), before = readFileSync(join(out, "buildings", `${id}_s.png`));
    if (!again.equals(before)) fail(id, "a fresh render differs from the file on disk (run node render.mjs)");
  }
  if (pack) {
    const same = Object.entries(pack).filter(([, p]) => p.plot.s[0] === W && p.plot.s[1] === D);
    const note = same.length ? same.map(([k, p]) => `${k} ${p.w}x${p.h}`).join(", ") : "no pack building has this plot";
    console.log(`ok ${id.padEnd(18)} ${e.w}x${e.h} plot ${W}x${D}  | pack, same plot: ${note}`);
  } else console.log(`ok ${id.padEnd(18)} ${e.w}x${e.h} plot ${W}x${D}`);
}
if (problems) { console.error(`${problems} problem(s)`); process.exit(1); }
console.log(`PASS: ${Object.keys(manifest).length} buildings, 4 rotations each, palette-only, binary alpha, pack manifest format.`);
