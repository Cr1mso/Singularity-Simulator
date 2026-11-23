// Copies the purchased American Blocks 1.2 pack (by THET1ME) into public/vendor/american-blocks so the Bay Area
// city sections can load it. The pack is NOT in git: its licence forbids giving the files away as a pack, so each
// person who has bought it runs this once.
//
//   npm run setup:assets                      looks in the usual places (below)
//   npm run setup:assets -- <path to pack>    the extracted pack folder (american-blocks-1.2), or a runtime copy
//   AMERICAN_BLOCKS_DIR=<path> npm run setup:assets
//
// Only what the game draws is copied: day building sprites, ground modules, props, the cars' run frames,
// the manifests and the licence.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "vendor", "american-blocks");
const candidates = [
  process.argv[2],
  process.env.AMERICAN_BLOCKS_DIR,
  join(root, "..", "Singulator", "asset-sources", "american-blocks-1.2"),
  join(root, "..", "Singulator", "map-prototype", "assets", "vendor", "american-blocks"),
].filter(Boolean);
const src = candidates.find((p) => existsSync(join(p, "manifest", "buildings.json")) && existsSync(join(p, "buildings", "sprites", "day")));
if (!src) {
  console.error("Could not find the American Blocks pack. Looked in:\n  " + candidates.join("\n  ") + "\nPass the extracted pack folder: npm run setup:assets -- <path>");
  process.exit(1);
}
const CARS = ["bus", "coupe", "pickup", "sedan", "taxi", "truck", "van"];
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const copy = (rel) => { if (existsSync(join(src, rel))) cpSync(join(src, rel), join(out, rel), { recursive: true }); else console.warn("missing in pack: " + rel); };
for (const rel of ["manifest", "buildings/sprites/day", "ground/modules/day", "props/day", "LICENSE.txt"]) copy(rel);
for (const car of CARS) copy(`vehicles/day/${car}/run`);
let files = 0;
const count = (p) => { for (const f of readdirSync(p)) { const q = join(p, f); if (statSync(q).isDirectory()) count(q); else files++; } };
count(out);
console.log(`Copied ${files} files from ${src}\n  to ${out}\n(public/vendor/ is in .gitignore; never commit it.)`);
