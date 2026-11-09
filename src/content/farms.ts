// Data centers: buildings that hold GPUs. Build one first, then fill its slots with Envy chips.
// Each takes time to build and costs upkeep every month once it's running.
export type FarmKind = "closet" | "rack" | "farm" | "hyperscale" | "gigawatt" | "supercluster";

export interface FarmDef {
  kind: FarmKind;
  name: string;
  slots: number; // GPUs it can hold
  buildCost: number; // land, power, cooling and wiring
  days: number; // build time
  upkeep: number; // per month once running
  description: string;
}

export const FARMS: FarmDef[] = [
  { kind: "closet", name: "Server closet", slots: 32, buildCost: 15_000, days: 5, upkeep: 1_000, description: "A few racks in a rented cupboard." },
  { kind: "rack", name: "Colocation cage", slots: 128, buildCost: 80_000, days: 14, upkeep: 6_000, description: "Rented space in someone else's data center." },
  { kind: "farm", name: "Data center", slots: 1_024, buildCost: 1_500_000, days: 60, upkeep: 50_000, description: "Your own building, wired for GPUs." },
  { kind: "hyperscale", name: "Hyperscale campus", slots: 8_192, buildCost: 25_000_000, days: 150, upkeep: 400_000, description: "Several warehouses and a substation." },
  { kind: "gigawatt", name: "Gigawatt site", slots: 65_536, buildCost: 500_000_000, days: 300, upkeep: 3_000_000, description: "A power plant's worth of data center in the desert." },
  { kind: "supercluster", name: "Supercluster", slots: 524_288, buildCost: 4_000_000_000, days: 450, upkeep: 20_000_000, description: "A city-sized machine with its own power stations. For the endgame." },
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
