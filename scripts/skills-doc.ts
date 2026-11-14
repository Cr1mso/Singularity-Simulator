// Regenerates the skill tables in docs/skills.md from src/content/algorithms.ts, keeping the hand-written intro.
// Run: npx esbuild scripts/skills-doc.ts --bundle --platform=node --format=esm --outfile=.train/skills-doc.mjs && node .train/skills-doc.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { ALGORITHMS, BRANCHES, FIELD_NAMES, isDoctrine, type Field } from "../src/content/algorithms";
import { DOCTRINE_DEFS, OFF_CHARTER_COST, OFF_CHARTER_TIER } from "../src/content/doctrines";
import { describeAlgorithm } from "../src/engine/game";

const path = "docs/skills.md";
const old = readFileSync(path, "utf8");
const cut = old.indexOf("\n## Machine learning");
const intro = cut >= 0 ? old.slice(0, cut) : old;
const lines: string[] = [intro.trimEnd(), ""];
for (const field of Object.keys(FIELD_NAMES) as Field[]) {
  lines.push(`## ${FIELD_NAMES[field]}`, "");
  if (isDoctrine(field)) {
    const d = DOCTRINE_DEFS[field];
    lines.push(`The ${d.strategy} doctrine. ${d.pitch} Wins: ${d.victory} Outside your charter its skills cost ${OFF_CHARTER_COST}× and stop at tier ${OFF_CHARTER_TIER}.`, "");
  }
  for (const b of BRANCHES.filter((x) => x.field === field)) {
    const skills = ALGORITHMS.filter((a) => a.branch === b.id);
    if (!skills.length) continue;
    lines.push(`**${b.name}**`, "");
    const tiers = isDoctrine(field);
    lines.push(tiers ? "| Skill | Tier | Cost | What it does in the game |" : "| Skill | Cost | What it does in the game |", tiers ? "|---|---|---|---|" : "|---|---|---|");
    for (const a of skills) {
      const cost = a.starting ? "start" : a.cost.toLocaleString("en-US");
      const what = describeAlgorithm(a).replace(/\|/g, "/");
      lines.push(tiers ? `| ${a.name} | ${a.tier ?? 1} | ${cost} | ${what} |` : `| ${a.name} | ${cost} | ${what} |`);
    }
    lines.push("");
  }
}
writeFileSync(path, lines.join("\n"));
console.log(`wrote ${path}`);
