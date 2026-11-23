// Data centers: server halls on your campus plots, built full of server racks. Fill the racks with GreenCore GPUs.
// Each takes time to build. Data engineers work at their desks and security guards them.
export type FarmKind = "small" | "medium" | "large" | "hyperscale" | "gigawatt";

export interface FarmDef {
  kind: FarmKind;
  name: string;
  racks: number; // server racks it comes with
  buildCost: number; // land, power, cooling and wiring
  days: number; // build time
  upkeep: number; // no longer charged
  desks: number; // for data engineers
  posts: number; // for security
  description: string;
}

export const FARMS: FarmDef[] = [
  { kind: "small", name: "Small data center", racks: 10, buildCost: 2_000_000, days: 45, upkeep: 0, desks: 10, posts: 2, description: "A converted warehouse near a substation." },
  { kind: "medium", name: "Medium data center", racks: 30, buildCost: 8_000_000, days: 90, upkeep: 0, desks: 10, posts: 4, description: "A purpose-built hall with its own cooling." },
  { kind: "large", name: "Large data center", racks: 100, buildCost: 30_000_000, days: 150, upkeep: 0, desks: 30, posts: 10, description: "Several halls and a private power line." },
  { kind: "hyperscale", name: "Hyperscale campus", racks: 1_000, buildCost: 400_000_000, days: 300, upkeep: 0, desks: 100, posts: 30, description: "Warehouses as far as you can see. For the late game." },
  { kind: "gigawatt", name: "Gigawatt site", racks: 10_000, buildCost: 4_000_000_000, days: 450, upkeep: 0, desks: 300, posts: 100, description: "A power plant's worth of machines in the desert. For the endgame." },
];

/** Older saves used other kinds of data center. */
export const OLD_FARM_KINDS: Record<string, FarmKind> = { closet: "small", rack: "small", farm: "medium", supercluster: "gigawatt" };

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
