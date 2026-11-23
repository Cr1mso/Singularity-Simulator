// Side-by-side comparisons: each of our buildings next to pack buildings of the same plot size, standing on the
// pack's own sidewalk tiles, placed with the manifests exactly as the city does it. Writes out/compare/*.png.
// Reads the purchased pack from ../asset-sources/american-blocks-1.2 (or AMERICAN_BLOCKS_DIR). These images contain
// pack art: keep them as local previews, do not commit or publish them.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./src/png.mjs";
import { sheet } from "./src/sheet.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const PACK = process.env.AMERICAN_BLOCKS_DIR || join(here, "..", "asset-sources", "american-blocks-1.2");
if (!existsSync(join(PACK, "manifest", "buildings.json"))) { console.error("Pack not found at " + PACK); process.exit(1); }
const packManifest = JSON.parse(readFileSync(join(PACK, "manifest", "buildings.json"), "utf8"));
const ours = JSON.parse(readFileSync(join(here, "out", "manifest.json"), "utf8"));
const outDir = join(here, "out", "compare");
mkdirSync(outDir, { recursive: true });
const tile = decodePng(readFileSync(join(PACK, "ground", "modules", "day", "walk.png")));
const PAIRS = {
  sg_starter_lab: ["warehouse", "brownstone"], sg_openintel_lab: ["warehouse", "artdeco"], sg_humane_lab: ["warehouse", "terraces"],
  sg_vantage_lab: ["warehouse", "clinic"], sg_bastion_lab: ["warehouse", "police"], sg_city_hall: ["university"], sg_mayfield_hall: ["university", "church"],
  sg_moodol_campus: ["university", "school"], sg_greencore_hq: ["hospital"],
};

// A small street: each building on its own plot of sidewalk, one tile apart, along u. facing s.
function scene(list, facing = "s") {
  const gapU = 1, cells = [];
  let u = 0;
  const placed = list.map(({ m, img }) => {
    const [pw, pd] = m.plot[facing], o = m.origin[facing];
    const at = { lotU: u, lotV: 0 };
    for (let a = 0; a < pw; a++) for (let b = 0; b < pd; b++) cells.push([u + a, b]);
    u += pw + gapU;
    return { img, anchor: m.anchor[facing], u: at.lotU - o[0], v: at.lotV - o[1] };
  });
  const proj = (uu, vv) => [(uu - vv) * 32, (uu + vv) * 16];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const items = [
    ...cells.map(([a, b]) => { const [x, y] = proj(a, b); return { img: tile, x: x - 32, y: y - 16 }; }),
    ...placed.map((p) => { const [x, y] = proj(p.u, p.v); return { img: p.img, x: Math.round(x - p.anchor[0]), y: Math.round(y - p.anchor[1]) }; }),
  ];
  for (const it of items) { minX = Math.min(minX, it.x); minY = Math.min(minY, it.y); maxX = Math.max(maxX, it.x + it.img.width); maxY = Math.max(maxY, it.y + it.img.height); }
  const W = maxX - minX + 20, H = maxY - minY + 20, data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { data[i * 4] = 166; data[i * 4 + 1] = 188; data[i * 4 + 2] = 175; data[i * 4 + 3] = 255; }
  for (const it of items) {
    const ox = it.x - minX + 10, oy = it.y - minY + 10;
    for (let y = 0; y < it.img.height; y++) for (let x = 0; x < it.img.width; x++) {
      const s = (y * it.img.width + x) * 4;
      if (it.img.data[s + 3] < 128) continue;
      const o = ((oy + y) * W + ox + x) * 4;
      data[o] = it.img.data[s]; data[o + 1] = it.img.data[s + 1]; data[o + 2] = it.img.data[s + 2];
    }
  }
  return { width: W, height: H, data };
}

const all = [];
for (const [id, kinds] of Object.entries(PAIRS)) {
  if (!ours[id]) continue;
  const list = [
    ...kinds.map((k) => ({ m: packManifest[k], img: decodePng(readFileSync(join(PACK, "buildings", "sprites", "day", `${k}_s.png`))), label: "PACK " + k })),
    { m: ours[id], img: decodePng(readFileSync(join(here, "out", "buildings", `${id}_s.png`))), label: "OURS " + id },
  ];
  const img = scene(list);
  writeFileSync(join(outDir, `${id}.png`), encodePng(img));
  all.push(img);
  console.log("wrote compare/" + id + ".png  (" + list.map((l) => l.label).join(" | ") + ")");
}
// rotations of all of ours in one sheet
const rot = Object.keys(ours).map((id) => sheet(["s", "e", "n", "w"].map((f) => decodePng(readFileSync(join(here, "out", "buildings", `${id}_${f}.png`)))), { gap: 6 }));
writeFileSync(join(outDir, "_all-rotations.png"), encodePng(sheet(rot.slice(0, 5), { gap: 4 })));
writeFileSync(join(outDir, "_all-rotations-2.png"), encodePng(sheet(rot.slice(5), { gap: 4 })));
