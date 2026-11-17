// Cheats for testing. Open the debug menu in game with the ` key (left of 1), or Cmd+Shift+D on a Mac
// (Ctrl+Shift+D elsewhere). Every action returns a new state, like the rest of the engine.
import { ALGORITHMS } from "../content/algorithms";
import { CHIP_GENS, chipGenAt } from "../content/chips";
import { FARMS } from "../content/farms";
import { BUILDINGS, CAMPUS_SIZES, MAX_PLOTS, RACK_SLOTS, type BuildingType } from "../content/buildings";
import { ROLES } from "../content/roles";
import { fromIq } from "../content/difficulty";
import { buyGpus, chipPrice, elitePool, freeSlots, hireElite, hireMany, maxHire, tick, type GameState } from "./game";

function note(state: GameState, text: string): GameState {
  return { ...state, news: [{ date: state.date, text: `Debug: ${text}` }, ...state.news].slice(0, Math.max(30, state.news.length)) };
}

export function giveCash(state: GameState, amount: number): GameState {
  return note({ ...state, cash: state.cash + amount }, `+$${amount.toLocaleString("en-US")}.`);
}

/** Research points in every field. */
export function givePoints(state: GameState, amount: number): GameState {
  const points = { ...state.points };
  for (const k of Object.keys(points) as (keyof typeof points)[]) points[k] += amount;
  return note({ ...state, points }, `+${amount.toLocaleString("en-US")} points in every field.`);
}

/** Every research upgrade up to a year (or all of them). */
export function unlockResearch(state: GameState, upToYear = Infinity): GameState {
  const add = ALGORITHMS.filter((a) => a.year <= upToYear && !state.algorithms.includes(a.id)).map((a) => a.id);
  return note({ ...state, algorithms: [...state.algorithms, ...add] }, `unlocked ${add.length} upgrades.`);
}

export function giveData(state: GameState, tb: number): GameState {
  return note({ ...state, data: state.data + tb }, `+${tb.toLocaleString("en-US")} TB of data.`);
}

/** Free GPUs of today's generation, with a data center built instantly if they don't fit. */
export function giveGpus(state: GameState, count: number): GameState {
  let g = state;
  while (freeSlots(g) < count) {
    const short = count - freeSlots(g);
    const def = FARMS.find((f) => f.racks * RACK_SLOTS >= short) ?? FARMS[FARMS.length - 1];
    g = { ...g, farms: [...g.farms, { id: g.farms.length + 1, kind: def.kind, site: g.farms.length % 12, campus: null, plot: null, daysLeft: 0, upgrade: null }] };
  }
  g = { ...g, cash: g.cash + chipPrice(g) * count, chipsLeft: g.chipsLeft + count };
  g = buyGpus(g, count);
  return note(g, `+${count.toLocaleString("en-US")} ${CHIP_GENS[chipGenAt(g.date)].name} GPUs.`);
}

/** Every building and data center under construction opens now. */
export function finishConstruction(state: GameState): GameState {
  return note(
    {
      ...state,
      buildings: state.buildings.map((b) => ({ ...b, daysLeft: 0, tier: b.upgradeDays > 0 ? b.tier + 1 : b.tier, upgradeDays: 0 })),
      farms: state.farms.map((f) => ({ ...f, daysLeft: 0, kind: f.upgrade ? f.upgrade.kind : f.kind, upgrade: null })),
    },
    "construction finished.",
  );
}

/** The current training run finishes on the next day (as long as someone is on model training). */
export function finishTraining(state: GameState): GameState {
  if (!state.training) return state;
  return note({ ...state, training: { ...state.training, daysLeft: 0.01 } }, "training run finishes tomorrow.");
}

/** Straight to approval, past the soft limits at 30 and 70. */
export function giveApproval(state: GameState, points: number): GameState {
  const approval = Math.max(0, Math.min(100, state.approval + points));
  return note({ ...state, approval }, `approval ${points > 0 ? "+" : "−"}${Math.abs(points)}, now ${Math.round(approval)}%.`);
}

export function maxReputation(state: GameState): GameState {
  return note({ ...state, approval: 90, scrutiny: 0, govCase: null }, "approval 90%, scrutiny cleared.");
}

/** Hire a random executive who is available now, for free. */
export function giveElite(state: GameState): GameState {
  const pool = elitePool(state);
  if (pool.length === 0) return state;
  const id = pool[Math.floor(Math.random() * pool.length)];
  return note(hireElite(state, id, true), "hired talent for free.");
}

/** Jump ahead some days. Pop-ups from the skipped time are dropped. */
export function skipDays(state: GameState, days: number): GameState {
  let g = state;
  for (let i = 0; i < days && !g.gameOver; i++) g = { ...tick(g), popups: [] };
  return note(g, `skipped ${days} days.`);
}

/** A finished superintelligence of your own, at the given intelligence. */
export function giveSuperintelligence(state: GameState, iq = 2_000): GameState {
  const id = state.models.reduce((n, m) => Math.max(n, m.id), 0) + 1;
  const model = {
    id, name: `Debug Mind ${id}`, score: fromIq(iq), alignment: 95, facade: 95, risk: 0, roll: 1, trainedOn: state.date, released: false, misaligned: false,
    size: "large", serving: 0, users: 0, incidents: 0, features: [], post: [], stage: "post", tested: 95, flagged: false, rounds: 0, quantized: false,
  } as unknown as GameState["models"][number];
  return note({ ...state, models: [model, ...state.models] }, `a superintelligence at intelligence ${iq.toLocaleString("en-US")}.`);
}

/** Jump to June 2027, the start of the AGI phase: a full campus, a lot of GPUs and money, the skills a frontier lab
 * would have by then, two AGIs of your own (one released), and the leading rival lab just past AGI too. */
export function jumpToAgi(state: GameState): GameState {
  const date = state.date < "2027-06-01" ? "2027-06-01" : state.date;
  let g: GameState = {
    ...state,
    date,
    incorporated: true,
    cash: state.cash + 60_000_000_000,
    approval: Math.max(state.approval, 60),
    scrutiny: Math.min(state.scrutiny, 20),
    govCase: null,
    race: { ...state.race, siDate: date > "2027-05-15" ? addDaysIso(date, -15) : "2027-05-15", milestones: 5 },
    land: Math.max(state.land, MAX_PLOTS),
    popups: [],
  };
  g = unlockResearch(g, 2026);
  const points = { ...g.points };
  for (const k of Object.keys(points) as (keyof typeof points)[]) points[k] += k === "science" ? 0 : 3_000_000;
  g.points = points;
  // a real headquarters and a full campus, every building at tier III
  const buildings = g.buildings.map((b) => (b.plot === 0 && b.campus === 0 ? { ...b, type: "hq" as BuildingType, tier: 3, daysLeft: 0 } : { ...b, daysLeft: 0, tier: b.type === "power_plant" ? b.tier : 3 }));
  // the main campus has room for little past HQ, so a free campus in Nevada comes too; plots stay empty there for the frontier labs
  if (!g.campuses.length) g = { ...g, campuses: [{ id: 1, size: "large", city: "Reno, Nevada", state: "Nevada" }] };
  const spots: [number, number][] = [
    ...Array.from({ length: MAX_PLOTS }, (_, plot) => [0, plot] as [number, number]),
    ...g.campuses.flatMap((c) => Array.from({ length: CAMPUS_SIZES[c.size].cols * CAMPUS_SIZES[c.size].rows }, (_, plot) => [c.id, plot] as [number, number])),
  ];
  const want: BuildingType[] = ["ml_lab", "law_office", "recruiting_office", "marketing_pod", "power_plant"];
  let id = g.nextBuildingId;
  for (let k = 0, i = 0; k < spots.length && i < want.length; k++) {
    const [campus, plot] = spots[k];
    if (buildings.some((b) => (b.campus ?? 0) === campus && b.plot === plot) || g.farms.some((f) => f.campus === campus && f.plot === plot)) continue;
    buildings.push({ id: id++, type: want[i++], plot, campus, daysLeft: 0, racks: 0, tier: want[i - 1] === "power_plant" ? 1 : 3, upgradeDays: 0 });
  }
  g = { ...g, buildings, nextBuildingId: id };
  // fill every desk and post
  for (const b of g.buildings) {
    const def = BUILDINGS[b.type];
    const tasks = def.roles === "any" ? [] : def.roles;
    for (const t of [...tasks, "security" as const]) {
      const role = ROLES.filter((r) => r.task === t).sort((a, c) => c.level - a.level)[0];
      if (role) g = hireMany(g, b.id, role.id, maxHire(g, b.id, role.id));
    }
  }
  for (let i = 0; i < 4; i++) g = giveElite(g);
  g = giveGpus(g, 120_000);
  g = giveData(g, 20_000);
  g = giveSuperintelligence(g, 152);
  g = giveSuperintelligence(g, 158);
  // the first one is on the market
  const [a, b] = g.models;
  g = {
    ...g,
    models: g.models.map((m) =>
      m.id === b.id ? { ...m, name: "Debug Mind A", released: true, serving: 30_000, features: ["chat", "api", "agents", "tools"] } : m.id === a.id ? { ...m, name: "Debug Mind B" } : m,
    ),
  };
  return note(g, "jumped to the AGI phase: June 2027, a full campus, 120,000 GPUs, $60B and two AGIs.");
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
