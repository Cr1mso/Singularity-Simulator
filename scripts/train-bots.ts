// Self-play training for the AI labs. A population of brains plays whole equal-start games against each other;
// the best are kept, mixed and varied, the worst dropped. Easy, medium and hard are the champions from early,
// middle and late in the run, and get written to src/content/brains.ts.
//
// Run: npm run train:bots -- [generations] [population]
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { createWorld, worldTick, type World } from "../src/engine/arena";
import { BOT_TASKS, BRAIN_RANGES, type Brain } from "../src/engine/bot";
import { BRAINS } from "../src/content/brains";
import { bestModel } from "../src/engine/game";
import { toIq } from "../src/content/difficulty";

const GENERATIONS = Number(process.argv[2] ?? 12);
const POP = Number(process.argv[3] ?? 16);
const LABS = 4; // per game
const END = "2029-01-01"; // no game runs past this (later years are slow to simulate)
let seed = 20_171_206;

function rnd(): number {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
}

function clamp(x: number, [lo, hi]: [number, number]): number {
  return Math.max(lo, Math.min(hi, x));
}

function randomBrain(): Brain {
  const b = {} as Record<string, unknown>;
  for (const [k, r] of Object.entries(BRAIN_RANGES)) b[k] = r[0] + rnd() * (r[1] - r[0]);
  b.mix = Object.fromEntries(BOT_TASKS.map((t) => [t, rnd() * (t === "security" ? 0.3 : 1.5)]));
  return b as unknown as Brain;
}

function mutate(p: Brain, rate = 0.25): Brain {
  const b = { ...p, mix: { ...p.mix } } as Record<string, unknown> & Brain;
  for (const [k, r] of Object.entries(BRAIN_RANGES)) if (rnd() < rate) b[k] = clamp((b[k] as number) + (rnd() - 0.5) * 0.4 * (r[1] - r[0]), r);
  for (const t of BOT_TASKS) if (rnd() < rate) b.mix[t] = Math.max(0, b.mix[t] + (rnd() - 0.5) * 0.6);
  return b;
}

function cross(a: Brain, c: Brain): Brain {
  const b = { ...a, mix: { ...a.mix } } as Record<string, unknown> & Brain;
  for (const k of Object.keys(BRAIN_RANGES)) if (rnd() < 0.5) b[k] = (c as unknown as Record<string, number>)[k];
  for (const t of BOT_TASKS) if (rnd() < 0.5) b.mix[t] = c.mix[t];
  return b;
}

/** How well a lab did: winning beats everything, then the smartest model it built, then how long it lasted. */
function fitness(w: World, i: number): number {
  const l = w.labs[i];
  const s = l.state;
  if (w.over?.winner === l.id) return 1e7;
  const best = Math.max(0, ...s.models.map((m) => toIq(m.score)));
  const lasted = (Date.parse(s.gameOver?.date ?? s.date) - Date.parse("2017-06-12")) / 86_400_000;
  return Math.log10(1 + best) * 1000 + lasted / 10 + (s.gameOver ? 0 : 300) + Math.log10(1 + Math.max(0, s.cash)) * 10;
}

/** Play one game between these brains; returns each one's fitness. */
function play(brains: Brain[], gameSeed: number): number[] {
  let w = createWorld({ you: null, bots: brains.map(() => "medium"), seed: gameSeed });
  w = { ...w, labs: w.labs.map((l, i) => ({ ...l, brain: brains[i] })) };
  while (!w.over && w.labs[0].state.date < END) w = worldTick(w);
  return brains.map((_, i) => fitness(w, i));
}

function describe(b: Brain): string {
  return `reserve ${b.reserveMonths.toFixed(0)}mo gpu ${b.gpuShare.toFixed(2)} train ${b.trainDays.toFixed(0)}d margin ${b.releaseMargin.toFixed(2)} ai ${b.aiResearch.toFixed(2)} mkt ${b.marketing.toFixed(2)} think ${b.thinkEvery.toFixed(0)}`;
}

// worker threads play games; the main thread runs the evolution
if (!isMainThread) {
  parentPort!.on("message", (job: { id: number; brains: Brain[]; seed: number }) => parentPort!.postMessage({ id: job.id, scores: play(job.brains, job.seed) }));
} else await main();

/** Play many games at once, one per core. */
function playAll(jobs: { brains: Brain[]; seed: number }[]): Promise<number[][]> {
  const n = Math.max(1, Math.min(cpus().length, jobs.length));
  const workers = Array.from({ length: n }, () => new Worker(new URL(import.meta.url)));
  const results: number[][] = new Array(jobs.length);
  let next = 0;
  let done = 0;
  return new Promise((resolve) => {
    const feed = (w: Worker) => {
      if (next >= jobs.length) return;
      const id = next++;
      w.postMessage({ id, ...jobs[id] });
    };
    for (const w of workers) {
      w.on("message", (m: { id: number; scores: number[] }) => {
        results[m.id] = m.scores;
        if (++done === jobs.length) {
          for (const x of workers) void x.terminate();
          resolve(results);
        } else feed(w);
      });
      feed(w);
    }
  });
}

async function main() {
let pop: Brain[] = [BRAINS.easy, BRAINS.medium, BRAINS.hard];
while (pop.length < POP) pop.push(rnd() < 0.5 ? randomBrain() : mutate(BRAINS[(["easy", "medium", "hard"] as const)[Math.floor(rnd() * 3)]], 0.6));
const champions: { gen: number; brain: Brain; score: number }[] = [];

for (let gen = 0; gen < GENERATIONS; gen++) {
  const t0 = Date.now();
  const total = new Array(pop.length).fill(0);
  const games = new Array(pop.length).fill(0);
  // two rounds of shuffled tables, so every brain meets different rivals
  const tables: number[][] = [];
  for (let round = 0; round < 2; round++) {
    const order = pop.map((_, i) => i).sort(() => rnd() - 0.5);
    for (let t = 0; t + LABS <= order.length; t += LABS) tables.push(order.slice(t, t + LABS));
  }
  const results = await playAll(tables.map((table) => ({ brains: table.map((i) => pop[i]), seed: Math.floor(rnd() * 1e9) })));
  tables.forEach((table, g) => {
    // ranked within the table, so a hard table and an easy one count the same
    const ranked = table.map((i, k) => ({ i, s: results[g][k] })).sort((a, b) => b.s - a.s);
    ranked.forEach((r, k) => {
      total[r.i] += (LABS - k) * 10 + r.s / 1000;
      games[r.i]++;
    });
  });
  const scored = pop.map((b, i) => ({ b, s: total[i] / Math.max(1, games[i]) })).sort((a, b) => b.s - a.s);
  champions.push({ gen, brain: scored[0].b, score: scored[0].s });
  console.log(`gen ${gen}: best ${scored[0].s.toFixed(1)}, median ${scored[Math.floor(scored.length / 2)].s.toFixed(1)} (${((Date.now() - t0) / 1000).toFixed(0)}s) · ${describe(scored[0].b)}`);
  const keep = scored.slice(0, Math.max(4, Math.floor(POP / 3))).map((x) => x.b);
  const next = [...keep];
  while (next.length < POP) {
    const a = keep[Math.floor(rnd() * keep.length)];
    const c = keep[Math.floor(rnd() * keep.length)];
    next.push(mutate(cross(a, c)));
  }
  pop = next;
  writeBrains(champions); // after every generation, so a run that's cut short still leaves its best
}
}

/** Easy, medium and hard: champions from early, middle and late in training, written to src/content/brains.ts. */
function writeBrains(champions: { gen: number; brain: Brain; score: number }[]) {
const pick = (f: number) => champions[Math.min(champions.length - 1, Math.floor(f * (champions.length - 1)))].brain;
const round = (b: Brain): Brain => JSON.parse(JSON.stringify(b, (_k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)));
const out = { easy: round(pick(0)), medium: round(pick(0.5)), hard: round(pick(1)) };
const file = `// The AI players' brains, tuned by self-play (scripts/train-bots.ts writes this file). Easy, medium and hard are
// brains from early, middle and late in that training: later brains have beaten more of the earlier ones.
// Last trained: ${champions.length} generations of ${POP} brains, ${LABS} labs a game.
import type { Brain } from "../engine/bot";

export type BrainLevel = "easy" | "medium" | "hard";

export const BRAIN_LEVELS: BrainLevel[] = ["easy", "medium", "hard"];

export const BRAINS: Record<BrainLevel, Brain> = ${JSON.stringify(out, null, 2)};
`;
writeFileSync(new URL("../src/content/brains.ts", import.meta.url), file);
console.log(`wrote src/content/brains.ts (${champions.length} generations)`);
}
