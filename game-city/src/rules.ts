// Rules only the city edition has. Pure functions on GameState, like the engine in ../../src/engine;
// the extra state they keep (`buyouts`) is an extra field on the save, which the engine carries along.
import { CAMPUS_SIZES, RACK_SLOTS, type CampusSize } from "../../src/content/buildings";
import { FARM_BY_KIND } from "../../src/content/farms";
import { addNews, algoProduct, buyCampus, farmCost, hasUnlock, hqBuilding, moveApproval, whyNotBuyCampus, type GameState, type PublicEvent } from "../../src/engine/game";

/* ---------------- where campuses can go ---------------- */

/** What the town around a campus looks like, after the real place it's in. */
export type Look = "sf" | "valley" | "pnw" | "desert" | "texas" | "rustbelt" | "northeast" | "south" | "bayou" | "plains" | "snow" | "london" | "paris";

export const LOOK_NAMES: Record<Look, string> = {
  sf: "Painted ladies and fog",
  valley: "Suburban sprawl",
  pnw: "Craftsman houses and rain",
  desert: "Stucco and cactus",
  texas: "Brick ranches and live oaks",
  rustbelt: "Brick streets and maples",
  northeast: "Brownstones",
  south: "Porches and magnolias",
  bayou: "Shotgun houses on the water",
  plains: "Farms and grain silos",
  snow: "Cabins in the snow",
  london: "Terraced houses",
  paris: "Boulevards",
};

export interface UsState {
  state: string;
  city: string;
  lon: number;
  lat: number;
  look: Look;
  pitch: string; // one line on why a lab would go there
}

/** States you can open a campus in, each with the town you'd build in. */
export const US_STATES: UsState[] = [
  { state: "California", city: "Fresno", lon: -119.79, lat: 36.74, look: "valley", pitch: "Cheaper than the Bay. For now." },
  { state: "Texas", city: "Abilene", lon: -99.73, lat: 32.45, look: "texas", pitch: "Cheap land, cheap gas, no questions." },
  { state: "Nevada", city: "Tonopah", lon: -117.23, lat: 38.07, look: "desert", pitch: "Nobody for a hundred miles to complain." },
  { state: "Arizona", city: "Casa Grande", lon: -111.76, lat: 32.88, look: "desert", pitch: "The aquifer won't last, but the tax break will." },
  { state: "Utah", city: "Eagle Mountain", lon: -112.01, lat: 40.31, look: "desert", pitch: "Friendly zoning board. Very friendly." },
  { state: "Colorado", city: "Boulder", lon: -105.27, lat: 40.01, look: "snow", pitch: "Mountain air for the cooling towers." },
  { state: "Ohio", city: "Youngstown", lon: -80.65, lat: 41.1, look: "rustbelt", pitch: "Old mills, old grid, people who need the work." },
  { state: "Michigan", city: "Ann Arbor", lon: -83.74, lat: 42.28, look: "rustbelt", pitch: "A college town with lots of graduates and few jobs." },
  { state: "Pennsylvania", city: "Pittsburgh", lon: -79.99, lat: 40.44, look: "rustbelt", pitch: "Coal plants that never closed." },
  { state: "Massachusetts", city: "Cambridge", lon: -71.11, lat: 42.37, look: "northeast", pitch: "Walking distance from everyone you'll poach." },
  { state: "New York", city: "Buffalo", lon: -78.88, lat: 42.89, look: "northeast", pitch: "A downtown you can buy by the block." },
  { state: "Louisiana", city: "Lake Charles", lon: -93.22, lat: 30.23, look: "bayou", pitch: "Petrochemical alley has room for one more." },
  { state: "Mississippi", city: "Greenville", lon: -91.06, lat: 33.41, look: "south", pitch: "The river floods. The servers float." },
  { state: "Georgia", city: "Atlanta", lon: -84.39, lat: 33.75, look: "south", pitch: "The data center capital of the South." },
  { state: "North Carolina", city: "Raleigh", lon: -78.64, lat: 35.78, look: "south", pitch: "Research Triangle, now a square." },
  { state: "Alaska", city: "Fairbanks", lon: -147.72, lat: 64.84, look: "snow", pitch: "Free cooling, six months of night." },
  { state: "Montana", city: "Butte", lon: -112.53, lat: 46.0, look: "snow", pitch: "A mining pit full of poison and opportunity." },
  { state: "Kansas", city: "Dodge City", lon: -100.02, lat: 37.75, look: "plains", pitch: "Flat, empty and on the fiber line." },
  { state: "Nebraska", city: "Lexington", lon: -99.74, lat: 40.78, look: "plains", pitch: "Corn country, until it isn't." },
  { state: "Oregon", city: "The Dalles", lon: -121.18, lat: 45.6, look: "pnw", pitch: "Hydropower and endless rain." },
  { state: "Washington", city: "Quincy", lon: -119.85, lat: 47.23, look: "pnw", pitch: "Every lab ends up here eventually." },
];

const STATE_BY_NAME = new Map(US_STATES.map((s) => [s.state, s]));

/** Every town a lab can call home, with where it is and what it looks like. */
interface Town {
  city: string;
  state: string; // a US state, or a country
  lon: number;
  lat: number;
  look: Look;
}

const TOWNS: Town[] = [
  { city: "San Francisco", state: "California", lon: -122.42, lat: 37.77, look: "sf" },
  { city: "Mountain View", state: "California", lon: -122.08, lat: 37.42, look: "valley" },
  { city: "Palo Alto", state: "California", lon: -122.14, lat: 37.44, look: "valley" },
  { city: "Seattle", state: "Washington", lon: -122.33, lat: 47.61, look: "pnw" },
  { city: "Portland", state: "Oregon", lon: -122.68, lat: 45.52, look: "pnw" },
  { city: "Austin", state: "Texas", lon: -97.74, lat: 30.27, look: "texas" },
  { city: "New York", state: "New York", lon: -74.0, lat: 40.71, look: "northeast" },
  { city: "Boston", state: "Massachusetts", lon: -71.06, lat: 42.36, look: "northeast" },
  { city: "Phoenix", state: "Arizona", lon: -112.07, lat: 33.45, look: "desert" },
  { city: "Salt Lake City", state: "Utah", lon: -111.89, lat: 40.76, look: "desert" },
  { city: "Denver", state: "Colorado", lon: -104.99, lat: 39.74, look: "snow" },
  { city: "Toronto", state: "Canada", lon: -79.38, lat: 43.65, look: "snow" },
  { city: "London", state: "UK", lon: -0.12, lat: 51.51, look: "london" },
  { city: "Berlin", state: "Germany", lon: 13.4, lat: 52.52, look: "london" },
  { city: "Paris", state: "France", lon: 2.35, lat: 48.86, look: "paris" },
  { city: "Zurich", state: "Switzerland", lon: 8.54, lat: 47.37, look: "paris" },
  { city: "Hangzhou", state: "China", lon: 120.16, lat: 30.27, look: "valley" },
  ...US_STATES.map((s) => ({ city: s.city, state: s.state, lon: s.lon, lat: s.lat, look: s.look })),
];

/** The town a place name ("City" or "City, State") stands for, if it's one we know. */
export function townOf(place: string): Town | null {
  const [city, state] = place.split(",").map((t) => t.trim());
  return TOWNS.find((t) => t.city === city && (!state || t.state === state)) ?? TOWNS.find((t) => t.state === state) ?? null;
}

/** What a place looks like: the town's own look, or a guess for names we don't know. */
export function lookOf(place: string): Look {
  const t = townOf(place);
  if (t) return t.look;
  if (/texas|nevada|arizona|utah|new mexico|dubai/i.test(place)) return "desert";
  if (/alaska|montana|colorado|canada|moscow|oslo|helsinki|stockholm/i.test(place)) return "snow";
  if (/ohio|michigan|pennsylvania|detroit|cleveland/i.test(place)) return "rustbelt";
  if (/seattle|oregon|washington|portland/i.test(place)) return "pnw";
  if (/louisiana|florida|mumbai|jakarta|bangalore/i.test(place)) return "bayou";
  if (/kansas|nebraska|iowa|dakota/i.test(place)) return "plains";
  if (/uk|england|germany|london|berlin/i.test(place)) return "london";
  if (/france|paris|switzerland|zurich|tokyo|japan/i.test(place)) return "paris";
  return "valley";
}

/** "City, State" for a place, filling in the state when we know the town. */
export function fullPlace(place: string): string {
  if (place.includes(",")) return place;
  const t = townOf(place);
  return t ? `${t.city}, ${t.state}` : place;
}

/** Where each lab would like to be, best first. In this edition no two labs share a state. */
const LAB_WISHES: Record<string, string[]> = {
  openintel: ["San Francisco", "Seattle", "Austin"],
  infini: ["Mountain View", "Boston", "Denver"],
  humane: ["San Francisco", "Portland", "Boston"],
  helix: ["New York", "Boston", "Austin"],
  vantage: ["Palo Alto", "Austin", "Phoenix"],
  bastion: ["Palo Alto", "Salt Lake City", "Phoenix"],
  meridian: ["Paris"],
  zephyr: ["Berlin"],
  farseek: ["Hangzhou"],
};

/**
 * Home towns for a set of labs, first come first served: each gets the first town it wants whose
 * state nobody has yet. `first` is a lab's own city when it has one (yours does).
 */
export function labHomes(labs: { id: string; city: string; fixed?: boolean }[]): Map<string, Town> {
  const out = new Map<string, Town>();
  const taken = new Set<string>();
  for (const l of labs) {
    const wishes = [...(l.fixed ? [l.city] : []), ...(LAB_WISHES[l.id] ?? []), l.city];
    const free = TOWNS.filter((t) => !taken.has(t.state));
    const town = wishes.map((w) => free.find((t) => t.city === w.split(",")[0].trim())).find(Boolean) ?? (l.fixed ? townOf(l.city) : null) ?? free.find((t) => US_STATES.some((s) => s.state === t.state)) ?? TOWNS[0];
    taken.add(town.state);
    out.set(l.id, town);
  }
  return out;
}

/** States you have no campus in yet. */
export function openStates(g: GameState, homes: string[] = []): UsState[] {
  const taken = new Set([...g.campuses.map((c) => c.city.split(",").pop()?.trim()), ...homes]);
  return US_STATES.filter((s) => !taken.has(s.state));
}

export function whyNotBuyCampusIn(g: GameState, size: CampusSize, state: string, homes: string[] = []): string | null {
  if (!STATE_BY_NAME.has(state)) return "Nowhere to build there.";
  if (homes.includes(state)) return `Another lab already has ${state}.`;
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

/** What stood on a block you bought out: it sets how much the public minds, and what the news says. */
export type LotKind = "houses" | "apartments" | "shops" | "park" | "school" | "church" | "field" | "farm";

export const LOT_INFO: Record<LotKind, { name: string; approval: number; record: string; news: string }> = {
  houses: { name: "A street of houses", approval: -3, record: "Bought out and bulldozed a street of family homes in {place}.", news: "{co} bought out a street of homes in {place}. The families got a fair price and a nice letter." },
  apartments: { name: "An apartment block", approval: -5, record: "Evicted an apartment block in {place} to make room for a data center.", news: "{co} bought an apartment block in {place}. Tenants have 30 days, and a coupon for the {co} assistant." },
  shops: { name: "Main Street", approval: -4, record: "Bulldozed the shops on Main Street in {place}.", news: "{co} bought Main Street in {place}. The diner's last day was very emotional. The pie was good." },
  park: { name: "A park", approval: -4, record: "Paved over a public park in {place}.", news: "{co} bought the park in {place}. The swings will be recycled into server racks." },
  school: { name: "The elementary school", approval: -7, record: "Bought and demolished an elementary school in {place}.", news: "{co} bought the elementary school in {place}. Officials say the children will be taught by an AI tutor, which is fine." },
  church: { name: "A church", approval: -5, record: "Demolished a church in {place} for a data center.", news: "{co} bought the old church in {place}. A spokesperson said the new building will also be a place of worship, in a sense." },
  field: { name: "The ball field", approval: -3, record: "Tore up the little league field in {place}.", news: "{co} bought the little league field in {place}. Season cancelled." },
  farm: { name: "A family farm", approval: -2, record: "Bought out a family farm in {place}.", news: "{co} bought a fourth-generation family farm in {place}. Grandpa signed. Nobody is talking to Grandpa." },
};

export function whyNotBuyout(g: GameState, campus: number, bx: number, by: number, eligible: boolean): string | null {
  if (hqBuilding(g).type !== "hq") return "Move into a real headquarters first.";
  if (buyoutsOf(g).some((b) => b.campus === campus && b.bx === bx && b.by === by)) return "You already own it.";
  if (!eligible) return "You can only buy blocks right next to your land.";
  if (g.cash < buyoutCost(g)) return "Not enough cash.";
  return null;
}

/** Buy out a block of town and bulldoze it. People lose their homes, and the public notices. */
export function buyout(g: GameState, campus: number, bx: number, by: number, kind: LotKind, place: string, eligible = true): GameState {
  if (whyNotBuyout(g, campus, bx, by, eligible)) return g;
  const info = LOT_INFO[kind];
  const fill = (t: string) => t.replace(/\{place\}/g, place).replace(/\{co\}/g, g.companyName);
  const before = g.approval;
  const approval = moveApproval(g.approval, info.approval);
  const event: PublicEvent = { date: g.date, model: g.companyName, text: fill(info.record), approval: approval - before, kind: "incident" };
  return {
    ...g,
    cash: g.cash - buyoutCost(g),
    approval,
    publicLog: [event, ...(g.publicLog ?? [])].slice(0, 300),
    buyouts: [...buyoutsOf(g), { campus, bx, by, farm: null, date: g.date }],
    news: addNews(g, fill(info.news)),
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
