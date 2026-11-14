// Where each lab's campus stands on the world map: every lab in its own US state, at a random spot
// inside it, seeded per game so it never moves. Landmarks keep their real places.
import { geoBounds, geoContains } from "d3-geo";
import { LAB_STATES_EXCLUDED } from "../content/usMap";
import { rng } from "./components/campusArt";
import type { Countries } from "./mapData";

export interface SlotReq {
  id: string;
  fixed?: [number, number]; // lon, lat: a real place instead of a random one
}

export interface Placed {
  at: [number, number]; // lon, lat
  state?: string;
}

export function placeSlots(seed: number, slots: SlotReq[], states: Countries): Map<string, Placed> {
  const r = rng(seed);
  const pool = states.features.filter((f) => !LAB_STATES_EXCLUDED.includes(f.properties.name));
  // shuffle the states, so each game hands them out differently
  const order = pool.map((f) => ({ f, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.f);
  const out = new Map<string, Placed>();
  const used: [number, number][] = [];
  for (const s of slots) if (s.fixed) (out.set(s.id, { at: s.fixed }), used.push(s.fixed));
  let next = 0;
  for (const s of slots) {
    if (s.fixed) continue;
    // the next state whose land has room for a campus
    for (let n = 0; n < order.length && !out.has(s.id); n++) {
      const f = order[next++ % order.length];
      const [[w, so], [e, no]] = geoBounds(f);
      const inset = Math.min(0.7, (e - w) / 6, (no - so) / 6);
      for (let tries = 0; tries < 80; tries++) {
        const pt: [number, number] = [w + r() * (e - w), so + r() * (no - so)];
        const inside = [[0, 0], [inset, 0], [-inset, 0], [0, inset], [0, -inset]].every(([dx, dy]) => geoContains(f, [pt[0] + dx, pt[1] + dy]));
        if (!inside) continue;
        if (used.some(([x, y]) => Math.hypot(x - pt[0], y - pt[1]) < 1.2)) continue;
        out.set(s.id, { at: pt, state: f.properties.name });
        used.push(pt);
        break;
      }
    }
  }
  return out;
}
