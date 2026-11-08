// Server farms: the way to get more GPUs. Each takes time to set up, then adds its GPUs for good and
// costs upkeep every month. Prices follow the GPU price of the day, with a bulk discount for bigger sites.
export type FarmKind = "closet" | "rack" | "farm" | "hyperscale" | "gigawatt" | "supercluster";

export interface FarmDef {
  kind: FarmKind;
  name: string;
  gpus: number;
  priceMult: number; // times the GPU price, per GPU
  buildCost: number; // land, cooling and wiring on top of the GPUs
  days: number; // setup time
  upkeep: number; // per month once online
  description: string;
}

export const FARMS: FarmDef[] = [
  { kind: "closet", name: "Server closet", gpus: 16, priceMult: 1, buildCost: 10_000, days: 5, upkeep: 1_000, description: "A few machines in a rented cupboard." },
  { kind: "rack", name: "Colocation racks", gpus: 64, priceMult: 0.95, buildCost: 60_000, days: 14, upkeep: 6_000, description: "Rented racks in someone else's datacenter." },
  { kind: "farm", name: "Server farm", gpus: 512, priceMult: 0.9, buildCost: 1_000_000, days: 60, upkeep: 50_000, description: "Your own building full of GPUs." },
  { kind: "hyperscale", name: "Hyperscale campus", gpus: 4_096, priceMult: 0.82, buildCost: 20_000_000, days: 150, upkeep: 400_000, description: "Several warehouses and a substation." },
  { kind: "gigawatt", name: "Gigawatt site", gpus: 32_768, priceMult: 0.75, buildCost: 400_000_000, days: 300, upkeep: 3_000_000, description: "A power plant's worth of compute in the desert." },
  { kind: "supercluster", name: "Supercluster", gpus: 262_144, priceMult: 0.7, buildCost: 3_000_000_000, days: 450, upkeep: 20_000_000, description: "A city-sized machine with its own power stations. For the endgame." },
];

export const FARM_BY_KIND = Object.fromEntries(FARMS.map((f) => [f.kind, f])) as Record<FarmKind, FarmDef>;

/** Where new sites go, in order. Cheap power and cool air. */
export const FARM_SITES: { city: string; lon: number; lat: number }[] = [
  { city: "Quincy, Washington", lon: -119.85, lat: 47.23 },
  { city: "The Dalles, Oregon", lon: -121.18, lat: 45.6 },
  { city: "Council Bluffs, Iowa", lon: -95.86, lat: 41.26 },
  { city: "Abilene, Texas", lon: -99.73, lat: 32.45 },
  { city: "Reno, Nevada", lon: -119.81, lat: 39.53 },
  { city: "Phoenix, Arizona", lon: -112.07, lat: 33.45 },
  { city: "Columbus, Ohio", lon: -83.0, lat: 39.96 },
  { city: "Dublin, Ireland", lon: -6.26, lat: 53.35 },
  { city: "Luleå, Sweden", lon: 22.15, lat: 65.58 },
  { city: "Reykjavík, Iceland", lon: -21.94, lat: 64.15 },
  { city: "Singapore", lon: 103.82, lat: 1.35 },
  { city: "Montréal, Canada", lon: -73.57, lat: 45.5 },
];
