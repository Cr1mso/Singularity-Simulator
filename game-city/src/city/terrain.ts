// The town around a campus: what it looks like in each kind of place, and what stands on each
// block that isn't yours yet. Towns are bright and lived in, after the real places they stand for;
// your campus is the grey, quiet part. Everything is made the same way every time from the place's name.
import { lookOf, type Look, type LotKind } from "../rules";

export type { Look };

export type HouseStyle = "victorian" | "ranch" | "craftsman" | "adobe" | "brick" | "brownstone" | "shotgun" | "farmhouse" | "cabin" | "terrace" | "haussmann";
export type TreeKind = "oak" | "palm" | "pine" | "cypress" | "maple" | "cactus" | "magnolia" | "birch" | "plane";

export interface Palette {
  grass: string; // lawns and verges
  grass2: string; // patches
  yard: string; // back yards, a little worn
  road: string;
  walk: string;
  water: string;
  waterHi: string;
  house: HouseStyle;
  walls: string[];
  roofs: string[];
  trim: string;
  trees: TreeKind[];
  pools: boolean; // back-yard pools
  snow: boolean; // snow on the roofs and the ground
  weather: "none" | "rain" | "snow" | "fog";
  water_: "always" | "never" | "some"; // a shoreline along one edge
  apartments: number; // how much of town is apartment blocks, 0–1
  farms: number; // how much of town is farmland, 0–1
}

/** Your campus, wherever it is: poured concrete, dead grass, chain link. */
export const CAMPUS = { pad: "#c3c6c8", padLine: "#b2b5b8", path: "#d4d6d7", dead: "#b3ad93", fence: "#8f969c", cleared: "#b9b1a2" };

const P = (p: Partial<Palette> & Pick<Palette, "house" | "walls" | "roofs" | "trees">): Palette => ({
  grass: "#7fb069",
  grass2: "#8cbc74",
  yard: "#93b56c",
  road: "#5d6166",
  walk: "#c9c4b8",
  water: "#4f8fc0",
  waterHi: "#a8d4f0",
  trim: "#ffffff",
  pools: false,
  snow: false,
  weather: "none",
  water_: "some",
  apartments: 0.1,
  farms: 0,
  ...p,
});

export const PALETTES: Record<Look, Palette> = {
  sf: P({ house: "victorian", walls: ["#f2b5c4", "#a7d8de", "#f7e3a1", "#c9b6e4", "#b8e0b0", "#f5c9a0"], roofs: ["#5b6670", "#6d5f73", "#4f6a74"], trees: ["cypress", "plane", "oak"], grass: "#86b36e", weather: "fog", water_: "always", apartments: 0.2 }),
  valley: P({ house: "ranch", walls: ["#f1e6d2", "#e8d9bd", "#f4efe6", "#dfe6e8", "#f2dcc4"], roofs: ["#c9643b", "#b85a35", "#8a8d91"], trees: ["oak", "palm", "palm", "magnolia"], grass: "#93b85f", grass2: "#a8c06a", yard: "#a9bd70", pools: true, water_: "never", apartments: 0.08 }),
  pnw: P({ house: "craftsman", walls: ["#6f8f7a", "#8aa3b5", "#c9b48a", "#a6735a", "#e0d7c3", "#5f7d8c"], roofs: ["#3f4a4f", "#4c4540", "#56606a"], trees: ["pine", "pine", "cypress", "maple"], grass: "#5f9a57", grass2: "#6aa760", yard: "#6f9d5c", weather: "rain", water_: "always" }),
  desert: P({ house: "adobe", walls: ["#e3c39d", "#d9a77c", "#f0d9b5", "#c98d68", "#ead2b0"], roofs: ["#b86b45", "#c97d52"], trees: ["cactus", "palm", "cactus"], grass: "#d9c49a", grass2: "#e3d0a6", yard: "#cdb486", road: "#6a6762", walk: "#e4d6bd", pools: true, water_: "never", apartments: 0.06 }),
  texas: P({ house: "ranch", walls: ["#b5654a", "#c4876a", "#e9dcc6", "#a8573f", "#f0e6d4"], roofs: ["#5d5550", "#6e6862", "#4e4945"], trees: ["oak", "oak", "magnolia"], grass: "#9db35c", grass2: "#b2b96a", yard: "#a9b064", pools: true, water_: "never" }),
  rustbelt: P({ house: "brick", walls: ["#a55340", "#b86a4f", "#8c4a3a", "#e6dccb", "#9fb3c4", "#d9c48f"], roofs: ["#4a4442", "#5c4a42", "#3f4549"], trees: ["maple", "maple", "oak"], grass: "#78a95e", water_: "some", apartments: 0.12 }),
  northeast: P({ house: "brownstone", walls: ["#8a5a44", "#a26b50", "#7a4e3c", "#b88a6c", "#c7a07e"], roofs: ["#3c3836", "#45403d"], trees: ["plane", "maple", "oak"], grass: "#73a35d", water_: "always", apartments: 0.35 }),
  south: P({ house: "craftsman", walls: ["#f4f1e8", "#e8d6a8", "#b9d3c2", "#f2c7b5", "#cfdbe8"], roofs: ["#5c6670", "#6b5d55", "#4f5b52"], trees: ["magnolia", "oak", "oak", "pine"], grass: "#6fae5c", grass2: "#7dba66", water_: "some" }),
  bayou: P({ house: "shotgun", walls: ["#f2a65a", "#7cc6b8", "#f5d76e", "#e57f84", "#9fc5e8", "#c3e88d"], roofs: ["#55606a", "#6b5a50", "#4c5a5f"], trees: ["oak", "cypress", "magnolia"], grass: "#69a35a", water: "#5b8a6e", waterHi: "#a6cfb4", water_: "always" }),
  plains: P({ house: "farmhouse", walls: ["#f5f2ea", "#efe3c8", "#e9eef0"], roofs: ["#55595d", "#9c3d30", "#6b6f73"], trees: ["oak", "maple"], grass: "#a7b85e", grass2: "#c2c06a", yard: "#9fb35a", water_: "never", apartments: 0.02, farms: 0.45 }),
  snow: P({ house: "cabin", walls: ["#8a5a3c", "#a36b45", "#c74b3c", "#6f7d8a", "#e9e2d0"], roofs: ["#f4f7fa", "#eef2f6"], trees: ["pine", "pine", "birch"], grass: "#eef2f5", grass2: "#e2e8ee", yard: "#e6ecf0", road: "#6d7277", walk: "#d9dee3", snow: true, weather: "snow", water_: "some", water: "#7fa6c4", waterHi: "#dbe9f3" }),
  london: P({ house: "terrace", walls: ["#a5604a", "#b9755c", "#d8cfc0", "#9a5643", "#c9bfae"], roofs: ["#4b4f55", "#55504c"], trees: ["plane", "oak"], grass: "#6e9f58", weather: "rain", water_: "always", apartments: 0.2 }),
  paris: P({ house: "haussmann", walls: ["#eadfc8", "#e3d5b8", "#f0e6d2", "#dccdb0"], roofs: ["#5e6670", "#6a7079"], trees: ["plane", "plane", "oak"], grass: "#7aa35e", walk: "#d8d0c0", water_: "always", apartments: 0.15 }),
};

export function paletteOf(place: string): { look: Look; pal: Palette } {
  const look = lookOf(place);
  return { look, pal: PALETTES[look] };
}

/** What stands on a block of town. All of it can be bought out once it's next to your land. */
export type Lot = LotKind | "water";

/** A small, steady random number generator, so the same town always looks the same. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The block at (bx, by), counted in blocks from the campus's top corner. Mostly homes. */
export function lotAt(place: string, pal: Palette, bx: number, by: number, waterRow: number | null): Lot {
  if (waterRow !== null && by >= waterRow) return "water";
  const r = rng(hash(`${place}:${bx}:${by}`))();
  const r2 = rng(hash(`${place}:${bx}:${by}:2`))();
  if (r < pal.farms) return r2 < 0.85 ? "farm" : "houses";
  const t = (r - pal.farms) / (1 - pal.farms);
  if (t < pal.apartments) return "apartments";
  if (t < pal.apartments + 0.08) return "shops";
  if (t < pal.apartments + 0.15) return "park";
  if (t < pal.apartments + 0.19) return r2 < 0.5 ? "school" : "church";
  if (t < pal.apartments + 0.22) return "field";
  return "houses";
}

/** Places by water get a shore along one edge: a bay, a river, a lake. */
export function hasWater(pal: Palette, place: string): boolean {
  return pal.water_ === "always" || (pal.water_ === "some" && hash(place) % 2 === 0);
}

/** Shop signs on Main Street. */
export const SHOPS = ["DINER", "ICE CREAM", "HARDWARE", "BOOKS", "BAKERY", "DONUTS", "PHARMACY", "LAUNDRY", "PIZZA", "BARBER", "FLOWERS", "TOYS"];

/** Slogans on your own buildings and on the signs on the land you clear. */
export const SLOGANS = ["WE CARE", "TRUST US", "IT'S SAFE", "SMILE :)", "THANK YOU"];

/** Hand-painted signs on lawns near your land, and at the protests. */
export const YARD_SIGNS = ["NOT FOR SALE", "SAVE OUR STREET", "NO DATA CENTERS", "WE LIVE HERE", "HONK IF HUMAN", "GO AWAY"];
