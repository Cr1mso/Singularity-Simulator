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
