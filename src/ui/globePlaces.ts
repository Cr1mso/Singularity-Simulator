// Where each lab's campus stands on the world map: a random spot on land, seeded per game so it
// never moves, kept clear of every other campus. Landmarks keep their real places.
import { geoContains, geoNaturalEarth1 } from "d3-geo";
import { rng } from "./components/campusArt";
import type { Countries } from "./mapData";

export interface SlotReq {
  id: string;
  fixed?: [number, number]; // lon, lat: a real place instead of a random one
}

// a fixed projection for measuring distances, so spacing doesn't depend on the window
const REF = geoNaturalEarth1().scale(160).translate([480, 250]);
const LAB_GAP = 34; // reference pixels between labs, so their name tags don't pile up
const SPOT_GAP = 10; // and around plots of land for sale

export function placeSlots(seed: number, slots: SlotReq[], countries: Countries): Map<string, [number, number]> {
  const r = rng(seed);
  const land = countries.features.filter((f) => f.properties.name !== "Antarctica" && f.properties.name !== "Greenland");
  const onLand = (pt: [number, number]) => land.some((f) => geoContains(f, pt));
  const out = new Map<string, [number, number]>();
  const used: [number, number][] = [];
  for (const s of slots) if (s.fixed) (out.set(s.id, s.fixed), used.push(REF(s.fixed)!));
  for (const s of slots) {
    if (s.fixed) continue;
    for (let tries = 0; tries < 600; tries++) {
      const pt: [number, number] = [-170 + r() * 340, -42 + r() * 104];
      const xy = REF(pt)!;
      const base = s.id.startsWith("spot:") ? SPOT_GAP : LAB_GAP;
      const gap = tries < 300 ? base : tries < 500 ? base * 0.6 : base * 0.3;
      if (used.some(([x, y]) => Math.hypot(x - xy[0], y - xy[1]) < gap)) continue;
      if (!onLand(pt)) continue;
      out.set(s.id, pt);
      used.push(xy);
      break;
    }
  }
  return out;
}
