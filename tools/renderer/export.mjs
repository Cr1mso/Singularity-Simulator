// Copies the rendered buildings (ours, not pack art) into the game: <target>/buildings/*.png and <target>/manifest.json.
//   node export.mjs [target]   default: the game's public/city-custom: ../../public/city-custom when this is the game's
//                              tools/renderer, else ../../Singulator2/public/city-custom (from Singulator/renderer)
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const inGame = join(here, "..", "..", "public", "city-custom");
const target = resolve(process.argv[2] || (existsSync(join(here, "..", "..", "src", "ui", "city")) ? inGame : join(here, "..", "..", "Singulator2", "public", "city-custom")));
rmSync(join(target, "buildings"), { recursive: true, force: true });
mkdirSync(join(target, "buildings"), { recursive: true });
const files = readdirSync(join(here, "out", "buildings")).filter((f) => f.endsWith(".png"));
for (const f of files) cpSync(join(here, "out", "buildings", f), join(target, "buildings", f));
cpSync(join(here, "out", "manifest.json"), join(target, "manifest.json"));
console.log(`Copied ${files.length} sprites and manifest.json to ${target}`);
