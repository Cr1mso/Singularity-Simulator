// Builds a city section from a short spec (src/content/city/*.ts).
// Authored landmarks are placed first; then every block is packed with buildings from its zone's
// pool, facing the street on each side, so blocks read as full, crowded city blocks.
// Everything is seeded: the same spec always gives the same city, so building ids stay stable.
// (Ported from the Singulator map prototype, src/city-gen.js. Layout only: no game rules here.)
import type { CitySpec, Facing, ZoneStyle, PoolEntry, Landmark } from "../../content/city/types";
import type { UV } from "./iso";
import { hash, variantFor } from "./variants";

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pickWeighted = <T extends { weight?: number }>(list: T[], r: () => number): T => {
  const total = list.reduce((t, x) => t + (x.weight ?? 1), 0);
  let n = r() * total;
  for (const x of list) { n -= x.weight ?? 1; if (n <= 0) return x; }
  return list[list.length - 1];
};
const rect = (a: number, b: number, c: number, d: number): UV[] => [{ u: a, v: b }, { u: c, v: b }, { u: c, v: d }, { u: a, v: d }];

/** The pack manifest's per-building entry (manifest/buildings.json), and ours for custom buildings. */
export interface BuildingManifest {
  w: number; h: number;
  plot: Record<Facing, [number, number]>;
  anchor: Record<Facing, [number, number]>;
  origin: Record<Facing, [number, number]>;
  sort: Record<Facing, [number, number]>;
  /** Where the sprites live: "pack" (the purchased American Blocks) or "custom" (our renderer's output). */
  source?: "pack" | "custom";
  /** Custom sprites only: a building may face only some directions in the city (all four are rendered). */
  title?: string;
}

export interface CityBuilding {
  id: string; kind: string; facing: Facing; lotU: number; lotV: number; locations: string[]; district: string; variant: number;
  // filled in when the sprites load
  u?: number; v?: number; assetKey?: string;
}
export interface CityLocation {
  id: string; name: string; district: string; kind: string; description: string; important: boolean; address: string; access: string; note: string; facing: Facing;
}
export interface CityDistrict { id: string; name: string; caption: string; color: string; blocks: [number, number][]; center: UV }
export interface Tile { kind: string; u: number; v: number; size?: [number, number] }
export interface Prop { kind: string; u: number; v: number }
export interface Vehicle { id: string; kind: string; route: UV[]; speed: number; offset: number }
export interface EventSite { id: string; buildingId: string; staging: UV; entrance: UV }
export interface CityWorld {
  id: string; name: string; subtitle: string;
  extent: { minU: number; maxU: number; minV: number; maxV: number };
  pitch: number; road: number;
  buildings: CityBuilding[]; locations: CityLocation[]; districts: CityDistrict[];
  trees: UV[]; props: Prop[]; lots: UV[]; tiles: Tile[];
  waterfront: CitySpec["waterfront"] | null; monuments: NonNullable<CitySpec["monuments"]>;
  vehicles: Vehicle[]; pedestrianRoutes: UV[][]; eventSites: EventSite[];
}

export function buildCity(spec: CitySpec, manifest: Record<string, BuildingManifest>): CityWorld {
  const P = spec.pitch, R = spec.road ?? 2, B = P - R, rand = rng(spec.seed);
  const cols = spec.zones[0].length, rows = spec.zones.length;
  const roadAt = (i: number) => i * P - R;
  const extent = { minU: -R, maxU: cols * P - 1, minV: -R, maxV: rows * P - 1 };
  const occupied = new Set<string>(), cell = (u: number, v: number) => u + "," + v;
  const buildings: CityBuilding[] = [], locations: CityLocation[] = [], trees: UV[] = [], props: Prop[] = [], lots: UV[] = [];
  const districts = new Map(spec.districts.map((d) => [d.id, { ...d, blocks: [] as [number, number][] }]));
  const streetH = spec.streets.h, streetV = spec.streets.v;
  const usedIds = new Set<string>();
  type Box = { u0: number; v0: number; u1: number; v1: number };

  const plot = (kind: string, facing: Facing) => {
    const m = manifest[kind];
    if (!m) throw new Error("Unknown building kind " + kind);
    return m.plot[facing];
  };
  const free = (u0: number, v0: number, w: number, h: number, box: Box) => {
    if (u0 < box.u0 || v0 < box.v0 || u0 + w - 1 > box.u1 || v0 + h - 1 > box.v1) return false;
    for (let u = u0; u < u0 + w; u++) for (let v = v0; v < v0 + h; v++) if (occupied.has(cell(u, v))) return false;
    return true;
  };
  const mark = (u0: number, v0: number, w: number, h: number) => { for (let u = u0; u < u0 + w; u++) for (let v = v0; v < v0 + h; v++) occupied.add(cell(u, v)); };
  // The address uses the street the building faces.
  function address(block: [number, number], facing: Facing, u0: number, v0: number) {
    const [c, r] = block;
    let street: string, num: number;
    if (facing === "s") { street = streetH[r + 1]; num = 100 * (c + 1) + (u0 - c * P) * 4; }
    else if (facing === "n") { street = streetH[r]; num = 100 * (c + 1) + (u0 - c * P) * 4 + 1; }
    else if (facing === "e") { street = streetV[c + 1]; num = 100 * (r + 1) + (v0 - r * P) * 4; }
    else { street = streetV[c]; num = 100 * (r + 1) + (v0 - r * P) * 4 + 1; }
    return { street, num: Math.max(1, num), text: Math.max(1, num) + " " + street };
  }
  function place(b: PoolEntry | Landmark, block: [number, number], u0: number, v0: number, facing: Facing, zone: ZoneStyle) {
    const [w, h] = plot(b.kind, facing), addr = address(block, facing, u0, v0);
    const lm = "id" in b ? (b as Landmark) : null;
    let id = lm?.id;
    if (!id) {
      const base = (addr.street.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + addr.num).replace(/^-|-$/g, "");
      id = base;
      let n = 2;
      while (usedIds.has(id)) id = base + "-" + n++;
    }
    if (usedIds.has(id)) throw new Error("Duplicate building id " + id);
    usedIds.add(id);
    mark(u0, v0, w, h);
    const district = lm?.district || zone.district;
    const named = lm ? { name: lm.name, kind: lm.type, description: lm.description } : spec.describe(b.kind, { street: addr.street, zone, id, rand: rng(hash(id)) });
    buildings.push({ id, kind: b.kind, facing, lotU: u0, lotV: v0, locations: [id], district, variant: lm ? 0 : variantFor(id, b.kind) });
    locations.push({
      id, name: named.name, district, kind: named.kind, description: named.description, important: !!lm?.important, address: addr.text,
      access: lm?.access || (zone.access ?? "Street entrance"),
      note: lm?.important ? "A place to return to as the city’s story unfolds." : "Part of the everyday life of the city.", facing,
    });
  }
  // Pack one edge of a block with buildings facing that street.
  function packEdge(block: [number, number], box: Box, zone: ZoneStyle, facing: Facing) {
    const along = facing === "s" || facing === "n";
    const length = along ? box.u1 - box.u0 + 1 : box.v1 - box.v0 + 1;
    const depthCap = Math.max(3, Math.ceil((along ? box.v1 - box.v0 + 1 : box.u1 - box.u0 + 1) * (zone.depthShare ?? 0.62)));
    let t = 0;
    while (t < length) {
      const tries: PoolEntry[] = [];
      for (let i = 0; i < 10; i++) tries.push(pickWeighted(zone.pool!, rand));
      let done = false;
      for (const b of tries) {
        if (b.facings && !b.facings.includes(facing)) continue;
        const [w, h] = plot(b.kind, facing), depth = along ? h : w, span = along ? w : h;
        if (depth > depthCap || t + span > length) continue;
        const u0 = along ? box.u0 + t : facing === "e" ? box.u1 - w + 1 : box.u0, v0 = along ? (facing === "s" ? box.v1 - h + 1 : box.v0) : box.v0 + t;
        if (!free(u0, v0, w, h, box)) continue;
        place(b, block, u0, v0, facing, zone);
        t += span + (rand() < (zone.gap ?? 0) ? 1 : 0);
        done = true;
        break;
      }
      if (!done) t++;
    }
  }

  // Landmarks first, so packing flows round them.
  const zoneAt = (c: number, r: number) => spec.zoneStyles[spec.zones[r][c]];
  const boxOf = (c: number, r: number): Box => ({ u0: c * P + 1, v0: r * P + 1, u1: c * P + B - 2, v1: r * P + B - 2 });
  for (const l of spec.landmarks) {
    const [c, r] = l.block, box = boxOf(c, r), facing = l.facing || "s", [w, h] = plot(l.kind, facing);
    const u0 = box.u0 + (l.x ?? 0), v0 = box.v0 + (l.y ?? 0);
    if (!free(u0, v0, w, h, box)) throw new Error("Landmark " + l.id + " does not fit at block " + c + "," + r);
    place(l, [c, r], u0, v0, facing, zoneAt(c, r));
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const zone = zoneAt(c, r);
      if (!zone) throw new Error("No zone style for " + spec.zones[r][c]);
      const box = boxOf(c, r);
      districts.get(zone.district)?.blocks.push([c, r]);
      if (zone.park) {
        for (let i = 0; i < (zone.trees ?? 0); i++) {
          const u = box.u0 + 0.5 + rand() * (box.u1 - box.u0 - 1), v = box.v0 + 0.5 + rand() * (box.v1 - box.v0 - 1);
          if (Math.abs(u - (box.u0 + box.u1) / 2) > 1.2 && Math.abs(v - (box.v0 + box.v1) / 2) > 1.2) trees.push({ u, v });
        }
        for (const [du, dv] of [[-1.6, -1.6], [1.6, 1.6]]) props.push({ kind: "bench", u: (box.u0 + box.u1) / 2 + du, v: (box.v0 + box.v1) / 2 + dv });
        continue;
      }
      for (const facing of zone.order || (["s", "n", "e", "w"] as Facing[])) if (zone.pool?.length) packEdge([c, r], box, zone, facing);
      // Whatever is left inside becomes yard, courtyard or parking.
      for (let u = box.u0; u <= box.u1; u++)
        for (let v = box.v0; v <= box.v1; v++) {
          if (occupied.has(cell(u, v))) continue;
          if (zone.parking && u + 3 <= box.u1 && v + 3 <= box.v1 && free(u, v, 4, 4, box)) { mark(u, v, 4, 4); lots.push({ u, v }); continue; }
          if (zone.yardTrees && rand() < zone.yardTrees) trees.push({ u, v });
        }
    }

  // Ground tiles.
  const tiles: Tile[] = [];
  const kindAt = (c: number, r: number, u: number, v: number) => {
    const zone = zoneAt(c, r), box = boxOf(c, r);
    if (zone.park) { const mu = (box.u0 + box.u1) / 2, mv = (box.v0 + box.v1) / 2; return Math.abs(u - mu) < 1 || Math.abs(v - mv) < 1 ? "plaza" : "ground_grass"; }
    if (zone.plaza && !occupied.has(cell(u, v))) return "plaza";
    return zone.ground || "walk";
  };
  const lotCells = new Set<string>();
  for (const l of lots) for (let u = l.u; u < l.u + 4; u++) for (let v = l.v; v < l.v + 4; v++) lotCells.add(cell(u, v));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = c * P, b = r * P, last = B - 1;
      for (let x = 0; x <= last; x++)
        for (let y = 0; y <= last; y++) {
          const u = a + x, v = b + y;
          if (lotCells.has(cell(u, v))) continue;
          let kind: string;
          const S = y === last, N = y === 0, E = x === last, W = x === 0;
          if (S && E) kind = "walk_corner_es"; else if (N && E) kind = "walk_corner_ne"; else if (N && W) kind = "walk_corner_nw"; else if (S && W) kind = "walk_corner_sw";
          else if (S) kind = "walk_curb_s"; else if (N) kind = "walk_curb_n"; else if (E) kind = "walk_curb_e"; else if (W) kind = "walk_curb_w";
          else kind = kindAt(c, r, u, v);
          tiles.push({ kind, u, v });
        }
    }
  for (const l of lots) tiles.push({ kind: "road_lot", u: l.u, v: l.v, size: [4, 4] });
  const cross = spec.crossing || "road_cross_zebra_nesw";
  for (let j = 0; j <= rows; j++) for (let u = extent.minU; u <= extent.maxU; u++) { const v = roadAt(j); if ((((u + R) % P) + P) % P >= R) tiles.push({ kind: "road_straight_ew", u, v, size: [1, 2] }); }
  for (let i = 0; i <= cols; i++) for (let v = extent.minV; v <= extent.maxV; v++) { const u = roadAt(i); if ((((v + R) % P) + P) % P >= R) tiles.push({ kind: "road_straight_ns", u, v, size: [2, 1] }); }
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) tiles.push({ kind: cross, u: roadAt(i), v: roadAt(j), size: [2, 2] });

  // Street furniture on the sidewalk ring.
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = c * P, b = r * P, last = B - 1, zone = zoneAt(c, r);
      props.push({ kind: "lamp_post", u: a + last - 0.2, v: b + last - 0.2 }, { kind: "lamp_post", u: a + 0.2, v: b + 0.2 });
      if (rand() < 0.5) props.push({ kind: "hydrant", u: a + last - 0.25, v: b + 2 + Math.floor(rand() * (last - 4)) });
      if (rand() < 0.35) props.push({ kind: pickWeighted([{ kind: "mailbox" }, { kind: "news_box" }, { kind: "trash_can", weight: 2 }, { kind: "phone_booth", weight: 0.4 }], rand).kind, u: a + 3 + Math.floor(rand() * (last - 6)), v: b + last - 0.25 });
      if (rand() < 0.3) props.push({ kind: "traffic_light", u: a + last - 0.15, v: b + last + 0.4 });
      const step = zone.streetTrees;
      if (step) for (let x = 2; x < last - 1; x += step) { trees.push({ u: a + x + 0.5, v: b + last - 0.1 }); if (rand() < 0.6) trees.push({ u: a + last - 0.1, v: b + x + 0.5 }); }
    }

  // Traffic loops on the street grid; pedestrians round the blocks.
  const vehicles: Vehicle[] = [];
  const kinds = spec.vehicleKinds;
  for (let n = 0; n < spec.vehicles; n++) {
    const i1 = Math.floor(rand() * cols), i2 = Math.min(cols, i1 + 1 + Math.floor(rand() * 3)), j1 = Math.floor(rand() * rows), j2 = Math.min(rows, j1 + 1 + Math.floor(rand() * 3));
    const route = rect(roadAt(i1) + 1, roadAt(j1) + 1, roadAt(i2) + 1, roadAt(j2) + 1);
    vehicles.push({ id: "car-" + n, kind: kinds[Math.floor(rand() * kinds.length)], route: route.map((p, i) => ({ u: p.u - (i === 1 || i === 2 ? 1 : 0), v: p.v - (i >= 2 ? 1 : 0) })), speed: 1.4 + rand() * 0.6, offset: rand() * 200 });
  }
  const pedestrianRoutes: UV[][] = [];
  for (let n = 0; n < spec.pedestrianRoutes; n++) {
    const c = Math.floor(rand() * cols), r = Math.floor(rand() * rows), c2 = Math.min(cols - 1, c + Math.floor(rand() * 2)), r2 = Math.min(rows - 1, r + Math.floor(rand() * 2));
    if (zoneAt(c, r).park && c === c2 && r === r2) { n--; continue; }
    pedestrianRoutes.push(rect(c * P, r * P, c2 * P + B - 1, r2 * P + B - 1));
  }

  // Event attachment points: a street staging spot and the door, for listed buildings.
  const eventSites: EventSite[] = (spec.eventSites || []).map((e) => {
    const b = buildings.find((x) => x.id === e.buildingId)!, [w, h] = plot(b.kind, b.facing), cu = b.lotU + (w - 1) / 2, cv = b.lotV + (h - 1) / 2;
    const door = { s: { u: cu, v: b.lotV + h }, n: { u: cu, v: b.lotV - 1 }, e: { u: b.lotU + w, v: cv }, w: { u: b.lotU - 1, v: cv } }[b.facing];
    const near = (x: number) => roadAt(Math.round((x + R) / P)) + 0.5;
    const staging = b.facing === "s" || b.facing === "n" ? { u: door.u, v: near(door.v) } : { u: near(door.u), v: door.v };
    return { id: e.id, buildingId: e.buildingId, staging, entrance: door };
  });

  const d: CityDistrict[] = [...districts.values()]
    .map((d) => {
      const cs = d.blocks.map(([c]) => c * P + B / 2), rs = d.blocks.map(([, r]) => r * P + B / 2);
      return { ...d, center: { u: cs.reduce((a, b) => a + b, 0) / Math.max(1, cs.length), v: rs.reduce((a, b) => a + b, 0) / Math.max(1, rs.length) } };
    })
    .filter((d) => d.blocks.length);
  return {
    id: spec.id, name: spec.name, subtitle: spec.subtitle, extent, pitch: P, road: R,
    buildings, locations, districts: d, trees, props, lots, tiles,
    waterfront: spec.waterfront || null, monuments: spec.monuments || [], vehicles, pedestrianRoutes, eventSites,
  };
}
