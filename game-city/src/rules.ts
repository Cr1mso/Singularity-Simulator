// Rules only the city edition has. Pure functions on GameState, like the engine in ../../src/engine;
// the extra state they keep (`buyouts`) is an extra field on the save, which the engine carries along.
import { CAMPUS_SIZES, RACK_SLOTS, type CampusSize } from "../../src/content/buildings";
import { FARM_BY_KIND } from "../../src/content/farms";
import { addNews, algoProduct, buyCampus, farmCost, hasUnlock, hqBuilding, moveApproval, whyNotBuyCampus, type GameState, type PublicEvent } from "../../src/engine/game";

/* ---------------- where campuses can go ---------------- */

/** What a place looks like. Every one of them is grim in its own way. */
export type Setting = "sprawl" | "rustbelt" | "wasteland" | "frozen" | "bayou" | "plains" | "rainforest";

export interface UsState {
  state: string;
  city: string;
  lon: number;
  lat: number;
  setting: Setting;
  pitch: string; // one line on why a lab would go there
}

/** States you can open a campus in, each with the town you'd build in. */
export const US_STATES: UsState[] = [
  { state: "Texas", city: "Abilene", lon: -99.73, lat: 32.45, setting: "wasteland", pitch: "Cheap land, cheap gas, no questions." },
  { state: "Nevada", city: "Tonopah", lon: -117.23, lat: 38.07, setting: "wasteland", pitch: "Nobody for a hundred miles to complain." },
  { state: "Arizona", city: "Casa Grande", lon: -111.76, lat: 32.88, setting: "wasteland", pitch: "The aquifer won't last, but the tax break will." },
  { state: "Ohio", city: "Youngstown", lon: -80.65, lat: 41.1, setting: "rustbelt", pitch: "Old mills, old grid, people who need the work." },
  { state: "Michigan", city: "Flint", lon: -83.69, lat: 43.01, setting: "rustbelt", pitch: "A city that knows how to be forgotten." },
  { state: "Pennsylvania", city: "Johnstown", lon: -78.92, lat: 40.33, setting: "rustbelt", pitch: "Coal plants that never closed." },
  { state: "Louisiana", city: "Lake Charles", lon: -93.22, lat: 30.23, setting: "bayou", pitch: "Petrochemical alley has room for one more." },
  { state: "Mississippi", city: "Greenville", lon: -91.06, lat: 33.41, setting: "bayou", pitch: "The river floods. The servers float." },
  { state: "Alaska", city: "Fairbanks", lon: -147.72, lat: 64.84, setting: "frozen", pitch: "Free cooling, six months of night." },
  { state: "Montana", city: "Butte", lon: -112.53, lat: 46.0, setting: "frozen", pitch: "A mining pit full of poison and opportunity." },
  { state: "Kansas", city: "Dodge City", lon: -100.02, lat: 37.75, setting: "plains", pitch: "Flat, empty and on the fiber line." },
  { state: "Nebraska", city: "Lexington", lon: -99.74, lat: 40.78, setting: "plains", pitch: "Corn country, until it isn't." },
  { state: "Oregon", city: "The Dalles", lon: -121.18, lat: 45.6, setting: "rainforest", pitch: "Hydropower and endless rain." },
  { state: "Washington", city: "Quincy", lon: -119.85, lat: 47.23, setting: "rainforest", pitch: "Every lab ends up here eventually." },
  { state: "New York", city: "Buffalo", lon: -78.88, lat: 42.89, setting: "sprawl", pitch: "A dead downtown you can buy by the block." },
  { state: "Georgia", city: "Atlanta", lon: -84.39, lat: 33.75, setting: "sprawl", pitch: "The data center capital of the South." },
];

const STATE_BY_NAME = new Map(US_STATES.map((s) => [s.state, s]));

/** The setting of any place name: "City, State" from the table, or a guess for older names. */
export function settingOf(place: string): Setting {
  const tail = place.split(",").pop()?.trim() ?? "";
  const hit = STATE_BY_NAME.get(tail);
  if (hit) return hit.setting;
  if (/texas|nevada|arizona|utah|new mexico|austin|salt lake|phoenix|dubai/i.test(place)) return "wasteland";
  if (/toronto|zurich|denver|colorado|alaska|montana|moscow|oslo|helsinki|stockholm/i.test(place)) return "frozen";
  if (/pittsburgh|ohio|michigan|detroit|cleveland|youngstown|raleigh|pennsylvania|berlin/i.test(place)) return "rustbelt";
  if (/seattle|oregon|washington|portland|london/i.test(place)) return "rainforest";
  if (/louisiana|mississippi|florida|bangalore|mumbai|jakarta|hangzhou|shenzhen/i.test(place)) return "bayou";
  if (/kansas|nebraska|iowa|dakota/i.test(place)) return "plains";
  return "sprawl";
}

/** States you have no campus in yet. */
export function openStates(g: GameState): UsState[] {
  const taken = new Set(g.campuses.map((c) => c.city.split(",").pop()?.trim()));
  return US_STATES.filter((s) => !taken.has(s.state));
}

export function whyNotBuyCampusIn(g: GameState, size: CampusSize, state: string): string | null {
  if (!STATE_BY_NAME.has(state)) return "Nowhere to build there.";
  if (g.campuses.some((c) => c.city.endsWith(`, ${state}`))) return `You already have a campus in ${state}.`;
  return whyNotBuyCampus(g, size);
}

/** Buy land for a campus in a state of your choosing. */
export function buyCampusIn(g: GameState, size: CampusSize, state: string): GameState {
  if (whyNotBuyCampusIn(g, size, state)) return g;
  const s = STATE_BY_NAME.get(state)!;
  const next = buyCampus(g, size);
  const city = `${s.city}, ${s.state}`;
  const id = next.campuses[next.campuses.length - 1].id;
  return {
    ...next,
    campuses: next.campuses.map((c) => (c.id === id ? { ...c, city } : c)),
    news: addNews(g, `${g.companyName} bought a ${CAMPUS_SIZES[size].name.toLowerCase()} outside ${city} for a new campus. Locals weren't asked.`),
  };
}

/* ---------------- buying out neighbourhoods ---------------- */

/** A block of town you bought out, by its place around a campus, and the data center on it, if any. */
export interface Buyout {
  campus: number;
  bx: number;
  by: number;
  farm: number | null; // a data center standing there (a farm with no campus plot)
  date: string;
}

type WithBuyouts = GameState & { buyouts?: Buyout[] };

export function buyoutsOf(g: GameState): Buyout[] {
  return (g as WithBuyouts).buyouts ?? [];
}

/** What it costs to buy out the next block: each one costs more, as word gets around. */
export function buyoutCost(g: GameState): number {
  return Math.round(1_200_000 * 1.5 ** buyoutsOf(g).length);
}

/** Approval lost for throwing people out of their homes: more for a block of flats. */
export function buyoutApproval(dense: boolean): number {
  return dense ? -5 : -3;
}

export function whyNotBuyout(g: GameState, campus: number, bx: number, by: number, eligible: boolean): string | null {
  if (hqBuilding(g).type !== "hq") return "Move into a real headquarters first.";
  if (buyoutsOf(g).some((b) => b.campus === campus && b.bx === bx && b.by === by)) return "You already own it.";
  if (!eligible) return "You can only buy out homes right next to your land.";
  if (g.cash < buyoutCost(g)) return "Not enough cash.";
  return null;
}

/** Buy out a neighbourhood and bulldoze it. People lose their homes, and the public notices. */
export function buyout(g: GameState, campus: number, bx: number, by: number, dense: boolean, place: string, eligible = true): GameState {
  if (whyNotBuyout(g, campus, bx, by, eligible)) return g;
  const before = g.approval;
  const approval = moveApproval(g.approval, buyoutApproval(dense));
  const event: PublicEvent = {
    date: g.date,
    model: g.companyName,
    text: dense ? `Evicted a block of flats in ${place} to make room for a data center.` : `Bought out and bulldozed a street of homes in ${place}.`,
    approval: approval - before,
    kind: "incident",
  };
  return {
    ...g,
    cash: g.cash - buyoutCost(g),
    approval,
    publicLog: [event, ...(g.publicLog ?? [])].slice(0, 300),
    buyouts: [...buyoutsOf(g), { campus, bx, by, farm: null, date: g.date }],
    news: addNews(g, `${g.companyName} bought out ${dense ? "an apartment block" : "a neighbourhood"} in ${place}. The bulldozers came the next morning.`),
  } as WithBuyouts;
}

export function whyNotSiteFarm(g: GameState, i: number): string | null {
  const b = buyoutsOf(g)[i];
  if (!b) return "You don't own that land.";
  if (b.farm !== null && g.farms.some((f) => f.id === b.farm)) return "There's already a data center there.";
  if (!hasUnlock(g, "farm:small")) return "Needs Small data centers from the Company expansion skill.";
  if (g.cash < farmCost(g, "small")) return "Not enough cash.";
  return null;
}

/** Put a small data center on land you bought out. It grows like any other. */
export function buildSiteFarm(g: GameState, i: number): GameState {
  if (whyNotSiteFarm(g, i)) return g;
  const def = FARM_BY_KIND.small;
  const id = g.farms.reduce((n, f) => Math.max(n, f.id), 0) + 1;
  const days = Math.ceil(def.days / algoProduct(g, "buildSpeed"));
  return {
    ...g,
    cash: g.cash - farmCost(g, "small"),
    farms: [...g.farms, { id, kind: "small", site: null, campus: null, plot: null, daysLeft: days, upgrade: null, paid: farmCost(g, "small") }],
    buyouts: buyoutsOf(g).map((b, j) => (j === i ? { ...b, farm: id } : b)),
    news: addNews(g, `Started building a small data center on the cleared lots: ${def.racks.toLocaleString("en-US")} server racks with room for ${(def.racks * RACK_SLOTS).toLocaleString("en-US")} GPUs, ready in ${days} days.`),
  } as WithBuyouts;
}

/** The buyout a data center stands on, if it stands on one. */
export function buyoutOfFarm(g: GameState, farmId: number): { b: Buyout; i: number } | null {
  const i = buyoutsOf(g).findIndex((b) => b.farm === farmId);
  return i < 0 ? null : { b: buyoutsOf(g)[i], i };
}
