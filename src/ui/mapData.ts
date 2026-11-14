import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";

export type Countries = FeatureCollection<Geometry, { name: string }>;

let cache: Promise<Countries> | null = null;

/** Loads the world map once and reuses it. Called during the loading screen so the map is ready later. */
export function loadCountries(): Promise<Countries> {
  if (!cache) {
    cache = import("world-atlas/countries-110m.json").then((mod) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const topo = (mod as any).default ?? mod;
      return feature(topo, topo.objects.countries) as unknown as Countries;
    });
  }
  return cache;
}

let states: Promise<Countries> | null = null;

/** The US states, loaded once, for the borders and names on the world map. */
export function loadStates(): Promise<Countries> {
  if (!states) {
    states = import("us-atlas/states-10m.json").then((mod) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const topo = (mod as any).default ?? mod;
      return feature(topo, topo.objects.states) as unknown as Countries;
    });
  }
  return states;
}

let nation: Promise<Countries> | null = null;

/** The outline of the US (coasts and borders), drawn over the states. */
export function loadNation(): Promise<Countries> {
  if (!nation) {
    nation = import("us-atlas/states-10m.json").then((mod) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const topo = (mod as any).default ?? mod;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const f = feature(topo, topo.objects.nation) as any;
      return (f.type === "FeatureCollection" ? f : { type: "FeatureCollection", features: [f] }) as Countries;
    });
  }
  return nation;
}
