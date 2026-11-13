// The town around a campus: climate, ground colours and what stands on each block that isn't yours.
// Everything here is decoration, made the same way every time from the city's name.

export type Climate = "temperate" | "snow" | "desert" | "coastal" | "tropical" | "metro";

const CLIMATES: [Climate, RegExp][] = [
  ["snow", /toronto|zurich|denver|salt lake|montreal|oslo|stockholm|helsinki|moscow|seoul/i],
  ["desert", /austin|phoenix|dalles|quincy|nevada|vegas|texas|utah|dubai|riyadh|abilene|arizona/i],
  ["tropical", /bangalore|singapore|miami|mumbai|jakarta|hong kong|shenzhen|hangzhou/i],
  ["metro", /tokyo|new york|london|paris|berlin|beijing|shanghai|chicago/i],
  ["coastal", /san francisco|seattle|boston|mountain view|palo alto|pittsburgh|raleigh|los angeles|sydney/i],
];

export function climateOf(city: string): Climate {
  return CLIMATES.find(([, re]) => re.test(city))?.[0] ?? "temperate";
}

export interface Palette {
  grass: string;
  grass2: string; // a second shade, for patches
  lawn: string; // your campus
  edge: string; // the cut side of the ground slab
  edge2: string;
  road: string;
  walk: string; // sidewalks and campus paths
  water: string;
  tree: "round" | "pine" | "palm" | "cactus";
  roofs: string[];
  walls: string[];
}

export const PALETTES: Record<Climate, Palette> = {
  temperate: { grass: "#7fb35f", grass2: "#74a957", lawn: "#93c66d", edge: "#7a5a3a", edge2: "#5e4429", road: "#5d6368", walk: "#cfc8b4", water: "#4f9fd0", tree: "round", roofs: ["#b4523f", "#8c4a3a", "#5d6f7e", "#6b5444"], walls: ["#efe3c8", "#e2d2b0", "#d9c9b8", "#f2eee6", "#c9d6d9"] },
  coastal: { grass: "#86b866", grass2: "#79ad5b", lawn: "#9bcc74", edge: "#7a5a3a", edge2: "#5e4429", road: "#5b6268", walk: "#d6cfbc", water: "#3f97cf", tree: "round", roofs: ["#c45f45", "#7f8f9a", "#a8664a", "#53606b"], walls: ["#f3ead6", "#e6dccb", "#cfe0e4", "#f6efe2", "#e8c9b0"] },
  snow: { grass: "#e9eff2", grass2: "#dce6ea", lawn: "#f4f8fa", edge: "#8a8f96", edge2: "#6b7077", road: "#6b7176", walk: "#c4ccd1", water: "#7fb3d1", tree: "pine", roofs: ["#f7fbfd", "#e8eef2", "#8d4a3a"], walls: ["#b9744f", "#c99c76", "#d8d2c8", "#8f6b56"] },
  desert: { grass: "#dcc28f", grass2: "#d1b47c", lawn: "#a9c278", edge: "#a7804f", edge2: "#86653c", road: "#6d6a64", walk: "#e6d6b2", water: "#4fa4c4", tree: "cactus", roofs: ["#c86f4b", "#b85d3d", "#e1c79c"], walls: ["#f0dcb6", "#e8c999", "#f5e8cf", "#d9b88a"] },
  tropical: { grass: "#6fbe5d", grass2: "#62b052", lawn: "#84d070", edge: "#8a5e3b", edge2: "#6a4529", road: "#5e6266", walk: "#ddd3b8", water: "#36b0c9", tree: "palm", roofs: ["#d06a3f", "#3f8a8a", "#c9a03c", "#b64d4d"], walls: ["#f6e8c8", "#fbd9a8", "#d7efe2", "#f4c6b8"] },
  metro: { grass: "#8db27a", grass2: "#82a86f", lawn: "#9cc787", edge: "#6f6a62", edge2: "#55514b", road: "#565b60", walk: "#c8c4ba", water: "#4a8fbf", tree: "round", roofs: ["#5a6470", "#73808c", "#8a5c4a", "#3f4952"], walls: ["#d8d4cc", "#bfc8cf", "#e8e2d6", "#a9b4bd", "#cfc2b0"] },
};

/** What stands on a block of town. */
export type Lot = "houses" | "apartments" | "shops" | "tower" | "park" | "forest" | "field" | "parking" | "water" | "plaza";

/** A small, steady random number generator, so the same city always looks the same. */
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

/**
 * The block at (bx, by), counted in blocks from the campus's top corner. `ring` is how many blocks
 * away from the campus it is (1 = next door).
 */
export function lotAt(city: string, climate: Climate, bx: number, by: number, ring: number, waterRow: number | null): Lot {
  if (waterRow !== null && by >= waterRow) return "water";
  const r = rng(hash(`${city}:${bx}:${by}`))();
  const dense = climate === "metro";
  if (ring === 1) {
    // next door: something to look at from the office windows
    if (r < 0.22) return "park";
    if (r < 0.42) return "shops";
    if (r < 0.55) return "parking";
    if (r < 0.65) return dense ? "tower" : "plaza";
    return dense ? "apartments" : "houses";
  }
  if (dense) return r < 0.35 ? "tower" : r < 0.65 ? "apartments" : r < 0.8 ? "shops" : r < 0.92 ? "park" : "plaza";
  if (climate === "desert") return r < 0.3 ? "field" : r < 0.6 ? "houses" : r < 0.75 ? "shops" : r < 0.85 ? "parking" : "park";
  if (ring >= 3 && r < 0.3) return climate === "snow" || climate === "temperate" ? "forest" : "field";
  return r < 0.45 ? "houses" : r < 0.6 ? "apartments" : r < 0.72 ? "shops" : r < 0.84 ? "park" : r < 0.92 ? "tower" : "forest";
}

/** Cities by the sea or a big river get water along one edge. */
export function hasWater(climate: Climate, city: string): boolean {
  if (climate === "coastal" || climate === "tropical") return true;
  if (climate === "desert") return false;
  return hash(city) % 2 === 0;
}
