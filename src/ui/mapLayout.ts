// Where everything stands on the map: each lab's campus at a random spot, the landmarks, plots of
// land for new campuses, the highways that join them, a coast, and woods and hamlets in between.
// It only depends on a seed and the list of slots, so nothing moves between visits.
import { CELLS, RING } from "./components/CampusScene";
import { rng } from "./components/campusArt";

export const MAP_W = 230;
export const MAP_H = 230;

export interface SlotReq {
  id: string;
  cols: number;
  rows: number;
}

export interface Placed {
  id: string;
  ox: number; // the campus's north corner, in map cells
  oy: number;
  cols: number;
  rows: number;
  hx: number; // the highway its road out meets
  lane: number; // the road out's y (its north edge)
}

export interface Decor {
  kind: "tree" | "palm" | "house";
  x: number;
  y: number;
  along?: "x" | "y";
  s?: number;
}

export interface MapLayout {
  highwaysX: number[];
  highwayY: number;
  coast: [number, number][]; // the shoreline, from north to south (x at each y)
  sites: Map<string, Placed>;
  decor: Decor[];
}

type Rect = { x0: number; y0: number; x1: number; y1: number };
const hit = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const grow = (a: Rect, m: number): Rect => ({ x0: a.x0 - m, y0: a.y0 - m, x1: a.x1 + m, y1: a.y1 + m });

export function siteRect(ox: number, oy: number, cols: number, rows: number): Rect {
  const GW = cols * CELLS + 1, GH = rows * CELLS + 1;
  return { x0: ox - RING - 1, y0: oy - RING - 1, x1: ox + GW + RING + 1, y1: oy + GH + RING + 1 };
}

export function layoutMap(seed: number, reqs: SlotReq[]): MapLayout {
  const r = rng(seed);
  const highwaysX = [0.27, 0.46, 0.65, 0.84, 0.96].map((f) => Math.round(MAP_W * f));
  const highwayY = Math.round(MAP_H * 0.5);
  const phase = r() * 10;
  const coastAt = (y: number) => 9 + 4 * Math.sin(y / 13 + phase) + 2 * Math.sin(y / 5 + phase * 2);
  const coast: [number, number][] = [];
  for (let y = 0; y <= MAP_H; y += 2) coast.push([coastAt(y), y]);
  const west = 20;

  const taken: Rect[] = []; // campuses
  const strips: Rect[] = []; // roads out
  const sites = new Map<string, Placed>();
  const highwayBands: Rect[] = [...highwaysX.map((hx) => ({ x0: hx - 1, y0: -10, x1: hx + 3, y1: MAP_H + 10 })), { x0: -10, y0: highwayY - 1, x1: MAP_W + 10, y1: highwayY + 3 }];

  for (const req of reqs) {
    const GW = req.cols * CELLS + 1, GH = req.rows * CELLS + 1;
    const ay = Math.floor(req.rows / 2) * CELLS;
    let placed: Placed | null = null;
    for (let tries = 0; tries < 3000 && !placed; tries++) {
      const margin = tries < 1500 ? 4 : 1;
      const ox = Math.round(west + RING + 1 + r() * (MAP_W - west - GW - 2 * RING - 8));
      const oy = Math.round(RING + 3 + r() * (MAP_H - GH - 2 * RING - 8));
      const rect = siteRect(ox, oy, req.cols, req.rows);
      if (rect.x0 < west) continue;
      const hx = highwaysX.find((h) => h > rect.x1 + 1);
      if (hx === undefined) continue;
      if (highwayBands.some((b) => hit(b, rect))) continue;
      const strip = { x0: ox + GW, y0: oy + ay - 1, x1: hx, y1: oy + ay + 2 };
      if (taken.some((t) => hit(grow(t, margin), rect) || hit(t, strip))) continue;
      if (strips.some((s) => hit(s, grow(rect, 1)))) continue;
      taken.push(rect);
      strips.push(strip);
      placed = { id: req.id, ox, oy, cols: req.cols, rows: req.rows, hx, lane: oy + ay };
    }
    if (placed) sites.set(req.id, placed);
  }

  // woods and hamlets in the gaps
  const decor: Decor[] = [];
  const clear = (x: number, y: number, pad: number) => {
    if (x < coastAt(y) + 2 || x > MAP_W - 1 || y < 1 || y > MAP_H - 1) return false;
    const pt = { x0: x - pad, y0: y - pad, x1: x + pad, y1: y + pad };
    return !taken.some((t) => hit(t, pt)) && !strips.some((s) => hit(s, pt)) && !highwayBands.some((b) => hit(b, pt));
  };
  for (let c = 0; c < 80; c++) {
    const cx = west - 6 + r() * (MAP_W - west), cy = r() * MAP_H;
    const palms = r() < 0.3;
    const n = 4 + Math.floor(r() * 9);
    for (let i = 0; i < n; i++) {
      const x = cx + (r() - 0.5) * 9, y = cy + (r() - 0.5) * 9;
      if (clear(x, y, 1)) decor.push({ kind: palms && r() < 0.7 ? "palm" : "tree", x, y, s: 0.85 + r() * 0.35 });
    }
  }
  for (let hm = 0; hm < 26; hm++) {
    const cx = west + r() * (MAP_W - west - 8), cy = r() * (MAP_H - 8);
    const along = r() < 0.5 ? "x" : "y";
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        if (r() < 0.25) continue;
        const x = cx + i * 2.6, y = cy + j * 3;
        if (clear(x, y, 1.4)) decor.push({ kind: "house", x, y, along });
      }
  }
  // trees along the highways
  for (const hx of highwaysX)
    for (let y = 3; y < MAP_H - 2; y += 3 + r() * 4) {
      const x = r() < 0.5 ? hx - 1.6 : hx + 3.6;
      if (clear(x, y, 0.4) || (Math.abs(x - hx - 1) < 3 && clear(x + (x < hx ? -1 : 1), y, 0.4))) decor.push({ kind: r() < 0.25 ? "palm" : "tree", x, y, s: 0.9 });
    }
  decor.sort((a, b) => a.x + a.y - (b.x + b.y));
  return { highwaysX, highwayY, coast, sites, decor };
}

/** The way a delivery truck drives from one site's road out to another's, on the highways (map cells). */
export function truckRoute(layout: MapLayout, from: Placed | undefined, to: Placed): [number, number][] {
  const lane = to.lane + 0.5;
  const toHx = to.hx + 1;
  const hy = layout.highwayY + 1;
  if (!from) return [[toHx, 0], [toHx, lane], [to.hx, lane]];
  const fromStart = from.ox + from.cols * CELLS + 1 + RING;
  const fl = from.lane + 0.5;
  const fh = from.hx + 1;
  const path: [number, number][] = fh === toHx ? [[fromStart, fl], [fh, fl], [toHx, lane], [to.hx, lane]] : [[fromStart, fl], [fh, fl], [fh, hy], [toHx, hy], [toHx, lane], [to.hx, lane]];
  return path.filter((q, k) => k === 0 || q[0] !== path[k - 1][0] || q[1] !== path[k - 1][1]);
}
