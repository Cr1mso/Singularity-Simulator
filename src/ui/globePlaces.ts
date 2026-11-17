// Where each lab's campus stands on the world map: every lab's main campus in California, lined along the
// coast round Silicon Valley, seeded per game so it never moves. Landmarks keep their real places.
import { geoArea, geoBounds, geoContains } from "d3-geo";
import { LAB_STATES_EXCLUDED } from "../content/usMap";
import { rng } from "./components/campusArt";
import type { Countries } from "./mapData";

const VALLEY: [number, number] = [-121.95, 37.35]; // Silicon Valley, lon and lat

export interface SlotReq {
  id: string;
  fixed?: [number, number]; // lon, lat: a real place instead of a random one
  state?: string; // a state picked by the player: a random spot inside it
  size?: number; // how many times a standard campus's footprint it takes each way (a main campus with its lot: about 2)
}

export interface Placed {
  at: [number, number]; // lon, lat
  state?: string;
}

/** How many campuses a state holds, by its size: Rhode Island one, Texas five. */
export function stateCapacity(f: Countries["features"][number], foot: [number, number]): number {
  const campus = foot[0] * foot[1] * (Math.PI / 180) ** 2 * 0.77; // steradians, at about 40°N
  return Math.max(1, Math.min(5, Math.floor(geoArea(f) / (campus * 3))));
}

// `foot`: a campus's width and height in degrees, so the whole of it stands on land inside its state
export function placeSlots(seed: number, slots: SlotReq[], states: Countries, foot: [number, number] = [1, 0.5], home = "California"): Map<string, Placed> {
  const r = rng(seed);
  const pool = states.features.filter((f) => !LAB_STATES_EXCLUDED.includes(f.properties.name));
  // shuffle the states, so each game hands them out differently
  const order = pool.map((f) => ({ f, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.f);
  const out = new Map<string, Placed>();
  const used: { at: [number, number]; hw: number; hh: number }[] = []; // each campus placed so far, and its half-size
  // every corner and edge of the campus must be inside the state, which keeps it off lakes and the sea
  const fits = (f: (typeof pool)[number], pt: [number, number], hw: number, hh: number) => {
    const probes = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]];
    return probes.every(([dx, dy]) => geoContains(f, [pt[0] + dx * hw, pt[1] + dy * hh]));
  };
  const spotIn = (f: (typeof pool)[number], gapDeg: number, strict: boolean, size = 1): [number, number] | null => {
    const [[w, so], [e, no]] = geoBounds(f);
    // the campus plus a little margin; if the state is too small for it, shrink only for a state the player picked
    for (const shrink of strict ? [1.15] : [1.15, 0.8, 0.5, 0.2]) {
      const hw = (foot[0] / 2) * shrink * size;
      const hh = (foot[1] / 2) * shrink * size;
      for (let tries = 0; tries < 160; tries++) {
        const pt: [number, number] = [w + r() * (e - w), so + r() * (no - so)];
        if (!fits(f, pt, hw, hh)) continue;
        // keep clear of other campuses: no two footprints overlap (with a gap while there's room)
        const g = tries < 100 ? gapDeg : 0;
        if (used.some((u) => Math.abs(u.at[0] - pt[0]) < hw + u.hw + g && Math.abs(u.at[1] - pt[1]) < hh + u.hh + g)) continue;
        return pt;
      }
    }
    return null;
  };
  // landmarks keep their real places, nudged inland just enough that the whole campus stands on land
  for (const s of slots) {
    if (!s.fixed) continue;
    let at = s.fixed;
    const f = states.features.find((x) => geoContains(x, at));
    if (f && !fits(f, at, foot[0] / 2, foot[1] / 2)) {
      search: for (let ring = 1; ring <= 12; ring++)
        for (let a = 0; a < 16; a++) {
          const d = ring * 0.25;
          const pt: [number, number] = [at[0] + Math.cos((a / 16) * Math.PI * 2) * d, at[1] + Math.sin((a / 16) * Math.PI * 2) * d * 0.7];
          if (fits(f, pt, foot[0] / 2, foot[1] / 2)) {
            at = pt;
            break search;
          }
        }
    }
    out.set(s.id, { at, state: f?.properties.name });
    used.push({ at, hw: foot[0] / 2, hh: foot[1] / 2 });
  }
  // labs first, all in one home state (California) packed side by side; any that don't fit go to the
  // next state on the shuffled list. Seeded, so they never move.
  const homeF = pool.find((f) => f.properties.name === home);
  const homeSpots: [number, number][] = [];
  if (homeF) {
    const [[w, so], [e, no]] = geoBounds(homeF);
    for (let y = so; y <= no; y += 0.12) for (let x = w; x <= e; x += 0.12) if (fits(homeF, [x, y], foot[0] * 0.42, foot[1] * 0.42)) homeSpots.push([x, y]);
    // along the coast, closest to Silicon Valley first: a spot's score is its distance from the valley
    // plus a lot for every bit of land between it and the sea to the west
    const inland = ([x, y]: [number, number]) => {
      let dx = 0;
      while (dx < 4 && geoContains(homeF, [x - foot[0] * 0.42 - dx - 0.05, y])) dx += 0.1;
      return dx;
    };
    const score = (pt: [number, number]) => Math.hypot((pt[0] - VALLEY[0]) * 0.8, pt[1] - VALLEY[1]) + inland(pt) * 4;
    const scored = homeSpots.map((pt) => ({ pt, k: score(pt) })).sort((a, b) => a.k - b.k);
    homeSpots.splice(0, homeSpots.length, ...scored.map((x) => x.pt));
  }
  // the tree rings may touch
  const clear = (pt: [number, number], hw: number, hh: number) => used.every((u) => Math.abs(u.at[0] - pt[0]) >= (u.hw + hw) * 0.86 || Math.abs(u.at[1] - pt[1]) >= (u.hh + hh) * 0.86);
  // shuffle which lab goes first (and so nearest the valley), so each game is different
  const labs = slots.filter((s) => !s.fixed && !s.state).map((s) => ({ s, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.s);
  let next = 0;
  const claimed = new Set(slots.flatMap((s) => (s.state ? [s.state] : [])));
  for (const s of labs) {
    const size = s.size ?? 1;
    const hw = (foot[0] / 2) * size, hh = (foot[1] / 2) * size;
    const pt = homeF && homeSpots.find((q) => clear(q, hw, hh) && (size <= 1 || fits(homeF, q, hw * 0.84, hh * 0.84)));
    if (pt) {
      out.set(s.id, { at: pt, state: home });
      used.push({ at: pt, hw, hh });
      continue;
    }
    for (let n = 0; n < order.length && !out.has(s.id); n++) {
      const f = order[next++ % order.length];
      if (f.properties.name === home || (claimed.has(f.properties.name) && next <= order.length)) continue;
      const spot = spotIn(f, 0.6, true, size);
      if (spot) (out.set(s.id, { at: spot, state: f.properties.name }), used.push({ at: spot, hw, hh }));
    }
  }
  // ...then campuses in states the player picked
  for (const s of slots) {
    if (!s.state) continue;
    const f = pool.find((x) => x.properties.name === s.state);
    const size = s.size ?? 1;
    const pt = f && spotIn(f, 0.15, false, size);
    if (pt) (out.set(s.id, { at: pt, state: s.state }), used.push({ at: pt, hw: (foot[0] / 2) * size, hh: (foot[1] / 2) * size }));
  }
  return out;
}
