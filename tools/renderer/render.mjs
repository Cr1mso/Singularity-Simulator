// Renders every model in models/ to out/buildings/<id>_<facing>.png and writes out/manifest.json in the pack's
// manifest format (plot, anchor, origin, sort per facing), plus preview sheets in out/preview/.
//
//   node render.mjs                 all models
//   node render.mjs sg_city_hall    one model (by id or file name)
import { mkdirSync, readdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderModel, FACINGS } from "./src/raster.mjs";
import { encodePng } from "./src/png.mjs";
import { sheet } from "./src/sheet.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out"), bdir = join(out, "buildings"), pdir = join(out, "preview");
mkdirSync(bdir, { recursive: true });
mkdirSync(pdir, { recursive: true });
const only = process.argv.slice(2);
const files = readdirSync(join(here, "models")).filter((f) => f.endsWith(".mjs")).sort();
const manifestPath = join(out, "manifest.json");
const manifest = existsSync(manifestPath) && only.length ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
for (const file of files) {
  const model = (await import(pathToFileURL(join(here, "models", file)).href)).default;
  if (only.length && !only.includes(model.id) && !only.includes(file.replace(/\.mjs$/, ""))) continue;
  const t0 = Date.now();
  const { images, entry } = renderModel(model);
  for (const f of FACINGS) writeFileSync(join(bdir, `${model.id}_${f}.png`), encodePng(images[f]));
  manifest[model.id] = { ...entry, title: model.title };
  writeFileSync(join(pdir, `${model.id}.png`), encodePng(sheet(FACINGS.map((f) => images[f]), { scale: 1, gap: 8 })));
  console.log(`${model.id}: ${entry.w}x${entry.h}, plot ${entry.plot.s.join("x")}, ${Date.now() - t0} ms`);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
console.log(`Wrote ${Object.keys(manifest).length} buildings to ${out}`);
