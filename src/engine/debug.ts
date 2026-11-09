// Cheats for testing. Open the debug menu in game with the ` key (left of 1), or Cmd+Shift+D on a Mac
// (Ctrl+Shift+D elsewhere). Every action returns a new state, like the rest of the engine.
import { ALGORITHMS } from "../content/algorithms";
import { CHIP_GENS, chipGenAt } from "../content/chips";
import { FARMS } from "../content/farms";
import { RACK_SLOTS } from "../content/buildings";
import { buyGpus, chipPrice, elitePool, freeSlots, hireElite, tick, type GameState } from "./game";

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
    g = { ...g, farms: [...g.farms, { id: g.farms.length + 1, kind: def.kind, site: g.farms.length % 12, daysLeft: 0 }] };
  }
  g = { ...g, cash: g.cash + chipPrice(g) * count, chipsLeft: g.chipsLeft + count };
  g = buyGpus(g, count);
  return note(g, `+${count.toLocaleString("en-US")} ${CHIP_GENS[chipGenAt(g.date)].name} GPUs.`);
}

/** Every building and data center under construction opens now. */
export function finishConstruction(state: GameState): GameState {
  return note(
    { ...state, buildings: state.buildings.map((b) => ({ ...b, daysLeft: 0 })), farms: state.farms.map((f) => ({ ...f, daysLeft: 0 })) },
    "construction finished.",
  );
}

/** The current training run finishes on the next day (as long as someone is on model training). */
export function finishTraining(state: GameState): GameState {
  if (!state.training) return state;
  return note({ ...state, training: { ...state.training, daysLeft: 0.01 } }, "training run finishes tomorrow.");
}

export function maxReputation(state: GameState): GameState {
  return note({ ...state, hype: 100, publicTrust: 100, scrutiny: 0 }, "hype and trust maxed, scrutiny cleared.");
}

/** Hire a random executive who is available now, for free. */
export function giveElite(state: GameState): GameState {
  const pool = elitePool(state);
  if (pool.length === 0) return state;
  const id = pool[Math.floor(Math.random() * pool.length)];
  return note(hireElite(state, id, true), "hired an executive for free.");
}

/** Jump ahead some days. Pop-ups from the skipped time are dropped. */
export function skipDays(state: GameState, days: number): GameState {
  let g = state;
  for (let i = 0; i < days && !g.gameOver; i++) g = { ...tick(g), popups: [] };
  return note(g, `skipped ${days} days.`);
}
