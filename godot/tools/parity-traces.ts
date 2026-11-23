// Records reference games from the TypeScript engine, for the C# engine's parity tests to replay.
// Every scenario is seeded, so the same scenario always plays out the same way. A trace is the full
// state at day 0 and then every CHECK_EVERY days; the C# tests play the same scenario and compare.
//
// Run from the repo root: npm run godot:traces
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { addDays, createGame, daysBetween, moveApproval, rand, tick, type GameState } from "../../src/engine/game";
import { createWorld, worldTick, type World } from "../../src/engine/arena";
import { botDay } from "../../src/engine/bot";
import { jumpToAgi } from "../../src/engine/debug";
import { BRAINS } from "../../src/content/brains";
import { STARTS } from "../../src/content/starts";

const OUT = "godot/parity/traces";
const CHECK_EVERY = 30;

interface Trace { scenario: string; kind: "story" | "vanilla"; frames: { day: number; state: unknown }[] }

function save(t: Trace): void {
  const json = JSON.stringify(t);
  writeFileSync(`${OUT}/${t.scenario}.json.gz`, gzipSync(json));
  console.log(`${t.scenario}: ${t.frames.length} frames, ${(json.length / 1e6).toFixed(1)} MB`);
}

/** A story game with the medium bot playing your lab. */
function story(id: string, start: number, seed: number, days: number, prep?: (g: GameState) => GameState): Trace {
  let g = createGame(STARTS[start], "Ada Founder", "Testlab", "medium", seed);
  if (prep) g = prep(g);
  const frames = [{ day: 0, state: g as unknown }];
  for (let d = 1; d <= days && !g.gameOver; d++) {
    g = tick(botDay(g, BRAINS.medium));
    if (d % CHECK_EVERY === 0 || g.gameOver) frames.push({ day: d, state: g });
  }
  return { scenario: id, kind: "story", frames };
}

/** A Vanilla world of bots only. */
function vanilla(id: string, seed: number, days: number): Trace {
  let w: World = createWorld({ seed, bots: ["easy", "medium", "hard"] });
  const frames = [{ day: 0, state: w as unknown }];
  for (let d = 1; d <= days; d++) {
    w = worldTick(w);
    if (d % CHECK_EVERY === 0) frames.push({ day: d, state: w });
  }
  return { scenario: id, kind: "vanilla", frames };
}

mkdirSync(OUT, { recursive: true });

// The building blocks every rule leans on: random numbers, dates and JavaScript's number handling.
{
  const seeds = [0, 1, -1, 42, 2147483646, -2147483648, 1_000_000_007];
  const randSeq = seeds.map((s) => { const out: [number, number][] = []; let x = s; for (let i = 0; i < 50; i++) { const r = rand(x); out.push(r); x = r[1]; } return { seed: s, out }; });
  const dates = ["2017-12-06", "2019-02-28", "2020-02-28", "2027-12-31", "2100-03-01"].flatMap((d) => [-400, -1, 1, 59, 365, 1461].map((n) => ({ d, n, r: addDays(d, n), between: daysBetween(d, addDays(d, n)) })));
  const approval = [0, 12, 29.5, 50, 63.2, 71, 99].flatMap((a) => [-30, -2.5, -0.3, 0, 0.7, 4, 25].map((dl) => ({ a, dl, r: moveApproval(a, dl) })));
  const nums = [0, 0.5, 1.5, 2.5, -0.5, -1.5, -2.5, 0.49999999999999994, 1.005, 0.125, 1234567.891, 1e21 / 1e6, 7.45, -3.14159];
  const round = nums.map((x) => ({ x, r: Math.round(x) }));
  const fixed = nums.flatMap((x) => [0, 1, 2, 3].map((d) => ({ x, d, r: x.toFixed(d) })));
  const locale = nums.map((x) => ({ x, r: x.toLocaleString("en-US") }));
  writeFileSync("godot/parity/primitives.json", JSON.stringify({ randSeq, dates, approval, round, fixed, locale }, null, 1));
}
const scenarios: (() => Trace)[] = [
  ...STARTS.map((s, i) => () => story(`story-${s.id}`, i, 1000 + i, 720)),
  () => story("agi", 0, 4242, 240, jumpToAgi),
  () => vanilla("vanilla-a", 777, 720),
  () => vanilla("vanilla-b", 31337, 720),
];
for (const run of scenarios) save(run());
