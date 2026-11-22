// Writes the game's content (src/content) as JSON for the C# engine, so content edits on the web
// version reach the desktop version by rerunning this. Functions can't go in JSON; they are ported by
// hand in C# and listed under "skipped" so a new one doesn't go unnoticed.
//
// Run from the repo root: npm run godot:content
import { writeFileSync } from "node:fs";

import * as algorithms from "../../src/content/algorithms";
import * as aspects from "../../src/content/aspects";
import * as botStyles from "../../src/content/botStyles";
import * as brains from "../../src/content/brains";
import * as buildings from "../../src/content/buildings";
import * as capabilities from "../../src/content/capabilities";
import * as chips from "../../src/content/chips";
import * as datasources from "../../src/content/datasources";
import * as difficulty from "../../src/content/difficulty";
import * as doctrines from "../../src/content/doctrines";
import * as elites from "../../src/content/elites";
import * as events from "../../src/content/events";
import * as farms from "../../src/content/farms";
import * as funding from "../../src/content/funding";
import * as governments from "../../src/content/governments";
import * as history from "../../src/content/history";
import * as laws from "../../src/content/laws";
import * as positions from "../../src/content/positions";
import * as quotes from "../../src/content/quotes";
import * as rivals from "../../src/content/rivals";
import * as roles from "../../src/content/roles";
import * as starts from "../../src/content/starts";
import * as tasks from "../../src/content/tasks";
import * as texts from "../../src/content/texts";
import * as twids from "../../src/content/twids";
import * as usMap from "../../src/content/usMap";

const all: Record<string, Record<string, unknown>> = {
  algorithms, aspects, botStyles, brains, buildings, capabilities, chips, datasources, difficulty, doctrines, elites,
  events, farms, funding, governments, history, laws, positions, quotes, rivals, roles, starts, tasks, texts, twids, usMap,
};

const out: Record<string, unknown> = {};
const skipped: string[] = [];
const hasFn = (v: unknown): boolean =>
  typeof v === "function" || (v !== null && typeof v === "object" && Object.values(v as object).some(hasFn));
for (const [mod, exports] of Object.entries(all)) {
  for (const [name, value] of Object.entries(exports)) {
    if (typeof value === "function") { skipped.push(`${mod}.${name}`); continue; }
    if (hasFn(value)) { skipped.push(`${mod}.${name} (holds functions)`); continue; }
    out[name] = value;
  }
}
writeFileSync("godot/Engine/Data/content.json", JSON.stringify({ generatedFrom: "src/content", skipped, content: out }, null, 1));
console.log(`${Object.keys(out).length} exports written, ${skipped.length} functions to port by hand`);
