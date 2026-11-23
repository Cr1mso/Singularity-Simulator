// The pixel-art city section on a canvas: drawing, ground cache, picking, labels, the overview box, input,
// cars and people. Ported from the Singulator map prototype (src/app.js); it only draws, no game rules.
// CityScene.tsx wraps it for React.
import { Camera, intersect, project, sampleRoute, type Rect, type XY } from "./iso";
import { buildCity, type CityWorld } from "./cityGen";
import { depthSort, loadCityAssets, loadManifests, opaqueAt, spriteRect, type Asset, type Foot } from "./sprites";
import type { CitySpec } from "../../content/city/types";

export interface Entity {
  kind: string; key: string; u: number; v: number; asset?: Asset; rect: Rect; foot: Foot; depth: number;
  locations?: string[]; district?: string; shade?: number; phase?: number; slot?: number;
}
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface LabelOverride { name: string; important?: boolean; mine?: boolean }
export interface CityCallbacks {
  onHover?: (id: string | null, at: XY | null) => void;
  onSelect?: (id: string | null) => void;
  onReady?: (world: CityWorld) => void;
  onError?: (error: Error) => void;
  onZoom?: (zoom: number) => void;
  insets?: () => Insets;
}

const worlds = new Map<string, CityWorld>();
const GRID = 192, CHUNK = 1024, LOW = 0.3, MAX_CHUNKS = 24; // about 100 MB of ground at most

export class CityRenderer {
  readonly camera = new Camera();
  world: CityWorld | null = null;
  ready = false;
  selectedId: string | null = null;
  hoverId: string | null = null;
  labels = false;
  variety = true;
  paused = false;
  hidden = false;
  overrides = new Map<string, LabelOverride>();
  metrics = { frameMs: 0, drawn: 0 };
  private ctx: CanvasRenderingContext2D;
  private mctx: CanvasRenderingContext2D | null;
  private assets: Map<string, Asset> | null = null;
  private statics: Entity[] = [];
  private staticOrder: Entity[] = [];
  drawList: Entity[] = [];
  private rank = new Map<Entity, number>();
  private grid = new Map<string, Entity[]>();
  probes = new Map<string, XY | null>();
  worldBounds: Rect | null = null;
  private ground: { buckets: Map<string, { a: Asset; r: Rect }[]>; chunks: Map<string, HTMLCanvasElement>; low: HTMLCanvasElement } | null = null;
  private miniBase: HTMLCanvasElement | null = null;
  private miniTransform = { s: 1, ox: 0, oy: 0 };
  private elapsed = 0;
  private lastTime = 0;
  private frame = 0;
  private dpr = 1;
  private token: symbol | null = null;
  private pointer: { id: number; start: XY; last: XY; dragged: boolean } | null = null;
  private disposers: (() => void)[] = [];
  private spec: CitySpec | null = null;

  constructor(private canvas: HTMLCanvasElement, private mini: HTMLCanvasElement | null, private cb: CityCallbacks = {}) {
    this.ctx = canvas.getContext("2d")!;
    this.mctx = mini?.getContext("2d") ?? null;
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(canvas);
    this.disposers.push(() => ro.disconnect());
    this.bindInput();
    this.resize();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.token = null;
    for (const d of this.disposers) d();
    this.freeGround();
  }
  /** Let go of the cached ground pictures (their canvases are freed at once, not when collected). */
  private freeGround() {
    if (!this.ground) return;
    for (const c of this.ground.chunks.values()) c.width = c.height = 0;
    this.ground.low.width = this.ground.low.height = 0;
    this.ground = null;
  }

  // ---------------------------------------------------------------- opening a city
  async open(spec: CitySpec) {
    this.ready = false;
    this.spec = spec;
    this.selectedId = null;
    const token = (this.token = Symbol(spec.id));
    try {
      const { buildings } = await loadManifests();
      if (!worlds.has(spec.id)) worlds.set(spec.id, buildCity(spec, buildings));
      const world = worlds.get(spec.id)!, assets = await loadCityAssets(world, { variety: this.variety });
      if (this.token !== token) return;
      this.world = world;
      this.assets = assets;
      this.setup();
      this.ready = true;
      this.fit();
      this.cb.onReady?.(world);
    } catch (error) {
      if (this.token === token) this.cb.onError?.(error as Error);
    }
  }
  async setVariety(on: boolean) {
    this.variety = on;
    if (!this.world) return;
    const token = this.token;
    const assets = await loadCityAssets(this.world, { variety: on });
    if (this.token !== token) return;
    this.assets = assets;
    this.setup();
    this.invalidate();
  }
  private setup() {
    const world = this.world!;
    this.statics = world.buildings.map((b) => this.entity(b.assetKey!, b.id, b.u!, b.v!, { locations: b.locations, district: b.district }));
    world.trees.forEach((p, i) => this.statics.push(this.entity("street_tree", "tree-" + i, p.u, p.v)));
    world.props.forEach((p, i) => this.statics.push(this.entity(p.kind, "prop-" + i, p.u, p.v)));
    world.monuments.forEach((m) => this.statics.push(this.geometryEntity("monument", m.id, m.u, m.v, 40, 65)));
    this.staticOrder = depthSort(this.statics);
    const e = world.extent, water = world.waterfront ? 16 : 0;
    const corners = [[e.minU - 0.5, e.minV - 0.5], [e.maxU + 0.5 + water, e.minV - 0.5], [e.maxU + 0.5 + water, e.maxV + 0.5], [e.minU - 0.5, e.maxV + 0.5]].map(([u, v]) => project(u, v));
    this.worldBounds = boundsOf([...this.statics.map((x) => x.rect), ...corners.map((p) => ({ ...p, width: 1, height: 30 }))], 24);
    this.indexStatics();
    this.findProbes();
    this.pruneHidden();
    this.buildGround();
    this.buildMinimap();
  }
  // A generated building completely hidden behind taller neighbours can never be clicked or seen,
  // so it is dropped. Landmarks are never dropped; if one is hidden, the layout needs fixing.
  private pruneHidden() {
    const w = this.world!;
    const hidden = new Set(w.buildings.filter((b) => !this.probes.get(b.id)).map((b) => b.id));
    if (!hidden.size) return;
    const important = (id: string) => w.locations.find((l) => l.id === id)?.important;
    for (const id of hidden) if (important(id)) console.warn("Landmark is hidden behind other buildings:", id);
    const keep = (id: string) => !hidden.has(id) || important(id);
    w.buildings = w.buildings.filter((b) => keep(b.id));
    w.locations = w.locations.filter((l) => keep(l.id));
    this.statics = this.statics.filter((e) => !e.locations || keep(e.key));
    this.staticOrder = this.staticOrder.filter((e) => !e.locations || keep(e.key));
    this.indexStatics();
  }
  private entity(kind: string, key: string, u: number, v: number, extra: Partial<Entity> = {}): Entity {
    const asset = this.assets!.get(kind);
    if (!asset) throw new Error("Asset not loaded: " + kind);
    const point = project(u, v), rect = spriteRect(asset, point);
    let foot: Foot = { minU: u - 0.18, maxU: u + 0.18, minV: v - 0.18, maxV: v + 0.18 };
    if (asset.footprint) { const f = asset.footprint; foot = { minU: u + f.origin[0] - 0.5, minV: v + f.origin[1] - 0.5, maxU: u + f.origin[0] + f.size[0] - 0.5, maxV: v + f.origin[1] + f.size[1] - 0.5 }; }
    return { kind, key, u, v, asset, rect, foot, depth: point.y + (asset.sort ? asset.sort[1] - asset.anchor[1] : 2), ...extra };
  }
  private geometryEntity(kind: string, key: string, u: number, v: number, width: number, height: number, extra: Partial<Entity> = {}): Entity {
    const p = project(u, v);
    return { kind, key, u, v, rect: { x: p.x - width / 2, y: p.y - height, width, height: height + 6 }, foot: { minU: u - 0.25, maxU: u + 0.25, minV: v - 0.25, maxV: v + 0.25 }, depth: p.y + 2, ...extra };
  }
  // Static things are sorted once (staticOrder). Each frame, moving things are slotted in just after the
  // last static thing they stand in front of, so the whole picture never needs re-sorting.
  private indexStatics() {
    this.rank = new Map(this.staticOrder.map((e, i) => [e, i]));
    this.grid = new Map();
    for (const e of this.staticOrder) {
      const r = e.rect;
      for (let x = Math.floor(r.x / GRID); x <= Math.floor((r.x + r.width) / GRID); x++)
        for (let y = Math.floor(r.y / GRID); y <= Math.floor((r.y + r.height) / GRID); y++) {
          const k = x + "," + y;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k)!.push(e);
        }
    }
  }
  private mergeMoving(statics: Entity[], moving: Entity[]) {
    for (const d of moving) {
      let lo = -1, hi = Infinity;
      const r = d.rect, f = d.foot;
      for (let x = Math.floor(r.x / GRID); x <= Math.floor((r.x + r.width) / GRID); x++)
        for (let y = Math.floor(r.y / GRID); y <= Math.floor((r.y + r.height) / GRID); y++)
          for (const e of this.grid.get(x + "," + y) || []) {
            if (!intersect(e.rect, r)) continue;
            const g = e.foot, behind = g.maxU <= f.minU || g.maxV <= f.minV, front = f.maxU <= g.minU || f.maxV <= g.minV;
            if (behind && !front) lo = Math.max(lo, this.rank.get(e)!);
            else if (front && !behind) hi = Math.min(hi, this.rank.get(e)!);
          }
      d.slot = lo < hi ? lo + 0.5 : hi - 0.5;
    }
    moving.sort((a, b) => a.slot! - b.slot! || a.depth - b.depth);
    const out: Entity[] = [];
    let j = 0;
    for (const e of statics) { const k = this.rank.get(e)!; while (j < moving.length && moving[j].slot! < k) out.push(moving[j++]); out.push(e); }
    while (j < moving.length) out.push(moving[j++]);
    return out;
  }

  // ---------------------------------------------------------------- ground: cached in chunks, plus one small copy for far zoom
  private drawBackdrop(g: CanvasRenderingContext2D) {
    const w = this.world!, e = w.extent, water = w.waterfront ? 16 : 0;
    const edge = (pts: XY[], color: string, drop: number) => { polygon(g, [...pts, ...pts.slice().reverse().map((p) => ({ x: p.x, y: p.y + drop }))]); g.fillStyle = color; g.fill(); };
    // The city sits on a slab of earth, like a model on a table.
    edge([[e.minU - 0.5, e.maxV + 0.5], [e.maxU + 0.5, e.maxV + 0.5]].map(([u, v]) => project(u, v)), "#6b6152", 14);
    if (!water) edge([[e.maxU + 0.5, e.maxV + 0.5], [e.maxU + 0.5, e.minV - 0.5]].map(([u, v]) => project(u, v)), "#5a5246", 14);
    if (water && w.waterfront) {
      const u0 = e.maxU + 0.5, u1 = u0 + water;
      isoRect(g, u0, e.minV - 0.5, u1, e.maxV + 0.5, "#5f8688");
      g.strokeStyle = "#7aa0a1";
      g.lineWidth = 1;
      for (let i = 0; i < 160; i++) { const u = u0 + 1 + ((i * 7.31) % (water - 2)), v = e.minV + ((i * 13.7) % (e.maxV - e.minV)), p = project(u, v); g.beginPath(); g.moveTo(p.x - 6, p.y); g.lineTo(p.x + 6, p.y); g.stroke(); }
      edge([[u0, e.minV - 0.5], [u0, e.maxV + 0.5]].map(([u, v]) => project(u, v)), "#8d8678", 5);
      edge([[u0, e.maxV + 0.5], [u1, e.maxV + 0.5]].map(([u, v]) => project(u, v)), "#4b6d70", 14);
      edge([[u1, e.maxV + 0.5], [u1, e.minV - 0.5]].map(([u, v]) => project(u, v)), "#43615f", 14);
      for (const [v0, len] of w.waterfront.piers) {
        const a = u0, c = u0 + len, b2 = v0, d = v0 + 3;
        isoRect(g, a, b2, c, d, "#938776");
        g.strokeStyle = "#786e6080";
        for (let u = a; u <= c; u += 0.25) { const p = project(u, b2), q = project(u, d); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
        const p = project(c, b2), q = project(c, d);
        polygon(g, [p, q, { x: q.x, y: q.y + 9 }, { x: p.x, y: p.y + 9 }]);
        g.fillStyle = "#6c655a";
        g.fill();
        for (const v of [b2 + 0.2, d - 0.2]) for (let u = a + 1; u < c; u += 2) { const s = project(u, v); g.fillStyle = "#5b6359"; g.fillRect(s.x - 2, s.y - 1, 4, 8); }
      }
    }
  }
  private buildGround() {
    this.freeGround();
    const b = this.worldBounds!, items = this.world!.tiles.map((t) => { const a = this.assets!.get(t.kind)!; return { a, r: spriteRect(a, project(t.u, t.v)) }; });
    const buckets = new Map<string, { a: Asset; r: Rect }[]>();
    for (const it of items) {
      const x0 = Math.floor((it.r.x - b.x) / CHUNK), x1 = Math.floor((it.r.x + it.r.width - b.x) / CHUNK), y0 = Math.floor((it.r.y - b.y) / CHUNK), y1 = Math.floor((it.r.y + it.r.height - b.y) / CHUNK);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + "," + y; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k)!.push(it); }
    }
    const low = document.createElement("canvas");
    low.width = Math.ceil(b.width * LOW);
    low.height = Math.ceil(b.height * LOW);
    const g = low.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.scale(LOW, LOW);
    g.translate(-b.x, -b.y);
    this.drawBackdrop(g);
    for (const it of items) g.drawImage(it.a.image, it.r.x, it.r.y);
    this.ground = { buckets, chunks: new Map(), low };
  }
  private chunk(cx: number, cy: number) {
    const k = cx + "," + cy, G = this.ground!;
    const have = G.chunks.get(k);
    if (have) { G.chunks.delete(k); G.chunks.set(k, have); return have; } // most recently used last
    // A ground chunk is 1024 x 1024 (4 MB). Panning a whole city up close used to keep every chunk it had seen
    // (hundreds of MB; a browser tab ran out of memory in testing): only the most recent MAX_CHUNKS are kept.
    while (G.chunks.size >= MAX_CHUNKS) {
      const [oldest, old] = G.chunks.entries().next().value as [string, HTMLCanvasElement];
      old.width = old.height = 0;
      G.chunks.delete(oldest);
    }
    const b = this.worldBounds!, c = document.createElement("canvas");
    c.width = CHUNK;
    c.height = CHUNK;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.translate(-(b.x + cx * CHUNK), -(b.y + cy * CHUNK));
    this.drawBackdrop(g);
    for (const it of G.buckets.get(k) || []) g.drawImage(it.a.image, it.r.x, it.r.y);
    G.chunks.set(k, c);
    return c;
  }
  private drawGround(view: Rect) {
    const b = this.worldBounds!, G = this.ground!, ctx = this.ctx;
    if (this.camera.zoom * this.dpr < LOW * 1.8) { ctx.imageSmoothingEnabled = true; ctx.drawImage(G.low, b.x, b.y, b.width, b.height); ctx.imageSmoothingEnabled = false; return; }
    const x0 = Math.max(0, Math.floor((view.x - b.x) / CHUNK)), x1 = Math.min(Math.ceil(b.width / CHUNK) - 1, Math.floor((view.x + view.width - b.x) / CHUNK));
    const y0 = Math.max(0, Math.floor((view.y - b.y) / CHUNK)), y1 = Math.min(Math.ceil(b.height / CHUNK) - 1, Math.floor((view.y + view.height - b.y) / CHUNK));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ctx.drawImage(this.chunk(x, y), b.x + x * CHUNK, b.y + y * CHUNK);
  }

  // ---------------------------------------------------------------- picking and probes
  pick(p: XY): string | null {
    if (!this.ready) return null;
    const w = this.camera.toWorld(p);
    for (let i = this.drawList.length - 1; i >= 0; i--) { const item = this.drawList[i]; if (item.locations && item.asset && opaqueAt(item.asset, item.rect, w)) return item.locations[0]; }
    return null;
  }
  objectFor(id: string) { return this.statics.find((e) => e.locations?.includes(id)); }
  // One visible, clickable point per building, even when a taller neighbour hides most of it.
  private findProbes() {
    this.probes = new Map();
    const order = this.staticOrder.filter((e) => e.locations), rank = new Map(order.map((e, i) => [e, i]));
    for (const item of order) {
      const above = order.slice(rank.get(item)! + 1).filter((o) => intersect(o.rect, item.rect)), r = item.rect;
      const target = { x: r.x + r.width * 0.5, y: r.y + r.height * 0.55 }, points: XY[] = [];
      for (let y = 5; y < r.height - 5; y += 5) for (let x = 5; x < r.width - 5; x += 5) points.push({ x: r.x + x, y: r.y + y });
      points.sort((a, b) => (a.x - target.x) ** 2 + (a.y - target.y) ** 2 - ((b.x - target.x) ** 2 + (b.y - target.y) ** 2));
      let best: XY | null = null;
      for (const p of points) {
        const ok = [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0]].every(([dx, dy]) => { const q = { x: p.x + dx, y: p.y + dy }; return opaqueAt(item.asset!, r, q) && !above.some((o) => o.asset && opaqueAt(o.asset, o.rect, q)); });
        if (ok) { best = p; break; }
      }
      this.probes.set(item.locations![0], best);
    }
  }
  /** A screen point on a building that a real click would hit (for tests and fly-to). */
  locationScreenPoint(id: string): XY | null {
    const p = this.probes.get(id) ?? (this.objectFor(id) ? { x: this.objectFor(id)!.rect.x + 30, y: this.objectFor(id)!.rect.y + 30 } : null);
    return p ? this.camera.toScreen(p) : null;
  }

  // ---------------------------------------------------------------- camera helpers
  invalidate() { if (!this.frame && !this.hidden) this.frame = requestAnimationFrame((t) => this.draw(t)); }
  private insets(): Insets { return this.cb.insets?.() ?? { top: 70, right: 24, bottom: 70, left: 24 }; }
  fit() { if (!this.ready) return; this.camera.fit(this.worldBounds!, this.insets()); this.zoomed(); }
  focusDistrict(id: string) {
    if (id === "all" || !this.ready) return this.fit();
    this.camera.fit(boundsOf(this.statics.filter((e) => e.district === id).map((e) => e.rect), 65), this.insets());
    this.zoomed();
  }
  focus(id: string) { const o = this.objectFor(id); if (!o) return; this.camera.fit(o.rect, this.insets()); this.zoomed(); }
  keepInView(id: string, forceFit = false) {
    const o = this.objectFor(id);
    if (!o) return;
    const rect = o.rect, cam = this.camera, i = this.insets(), left = i.left, right = cam.width - i.right, top = i.top, bottom = cam.height - i.bottom;
    if (forceFit || rect.width * cam.zoom > right - left || rect.height * cam.zoom > bottom - top) { cam.fit(rect, i); this.zoomed(); return; }
    const p = cam.toScreen(rect), x2 = p.x + rect.width * cam.zoom, y2 = p.y + rect.height * cam.zoom;
    cam.x += (p.x < left ? p.x - left : x2 > right ? x2 - right : 0) / cam.zoom;
    cam.y += (p.y < top ? p.y - top : y2 > bottom ? y2 - bottom : 0) / cam.zoom;
    this.invalidate();
  }
  zoomBy(factor: number, p: XY = { x: this.camera.width / 2, y: this.camera.height / 2 }) { this.camera.zoomAt(p, this.camera.zoom * factor); this.setHover(null, null); this.zoomed(); }
  private zoomed() { this.cb.onZoom?.(this.camera.zoom); this.invalidate(); }
  select(id: string | null) { this.selectedId = id; if (id) this.keepInView(id); this.invalidate(); }
  private setHover(id: string | null, at: XY | null) {
    if (id !== this.hoverId) { this.hoverId = id; this.canvas.classList.toggle("is-hovering", !!id); this.invalidate(); }
    this.cb.onHover?.(this.pointer ? null : id, at);
  }

  // ---------------------------------------------------------------- moving things
  private vehicles(): Entity[] {
    return this.world!.vehicles.map((v) => {
      const p = sampleRoute(this.elapsed * v.speed + v.offset, v.route), phase = Math.floor(this.elapsed * 8) % 4;
      const item = this.entity(v.kind + "-" + p.heading + "-" + phase, v.id, p.u, p.v);
      item.depth = project(p.u, p.v).y + 3;
      return item;
    });
  }
  private pedestrians(): Entity[] {
    const list: Entity[] = [];
    this.world!.pedestrianRoutes.forEach((route, r) => {
      for (let i = 0; i < 4; i++) {
        const p = sampleRoute(this.elapsed * (0.38 + i * 0.025) + i * 11 + r * 7, route);
        list.push(this.geometryEntity("person", "person-" + r + "-" + i, p.u, p.v, 12, 19, { shade: (r + i) % 5, phase: Math.floor(this.elapsed * 5 + i) % 4 }));
      }
    });
    return list;
  }
  private drawPerson(item: Entity) {
    const ctx = this.ctx, p = project(item.u, item.v), x = Math.round(p.x), y = Math.round(p.y), step = item.phase! % 2 ? 1 : -1;
    ctx.fillStyle = "#3e51432b"; ctx.fillRect(x - 5, y - 1, 11, 3);
    ctx.fillStyle = "#424a49"; ctx.fillRect(x - 3, y - 7, 3, 7 + step); ctx.fillRect(x + 1, y - 7, 3, 7 - step);
    ctx.fillStyle = ["#546d72", "#9c7461", "#5d7355", "#938d68", "#625c70"][item.shade!];
    ctx.fillRect(x - 4, y - 15, 8, 9); ctx.fillRect(x - 5, y - 13, 2, 6); ctx.fillRect(x + 4, y - 13, 2, 6);
    ctx.fillStyle = "#d2b291"; ctx.fillRect(x - 3, y - 20, 6, 5);
    ctx.fillStyle = "#5f5547"; ctx.fillRect(x - 3, y - 21, 6, 2);
  }
  private drawMonument(item: Entity) {
    const ctx = this.ctx, p = project(item.u, item.v), x = p.x, y = p.y;
    const poly = (pts: number[][], color: string) => { polygon(ctx, pts.map(([a, b]) => ({ x: x + a, y: y + b }))); ctx.fillStyle = color; ctx.fill(); };
    poly([[-22, -8], [0, -19], [22, -8], [0, 3]], "#d8cdb2"); poly([[-22, -8], [0, 3], [0, 10], [-22, -1]], "#aea68f"); poly([[0, 3], [22, -8], [22, -1], [0, 10]], "#8c917d");
    poly([[-6, -13], [-6, -56], [0, -65], [0, -10]], "#ddd3bb"); poly([[0, -10], [0, -65], [6, -56], [6, -13]], "#aeb09c");
  }

  // ---------------------------------------------------------------- labels and overview
  private drawLabels() {
    const ctx = this.ctx, cam = this.camera, ins = this.insets(), world = this.world!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const occupied: Rect[] = [];
    const label = (text: string, p: XY, small: boolean, mine = false) => {
      if (p.x < ins.left + 20 || p.x > cam.width - ins.right - 20 || p.y < ins.top + 10 || p.y > cam.height - ins.bottom) return;
      ctx.font = (small ? "500 11px" : "600 12px") + " system-ui, sans-serif";
      const w = ctx.measureText(text).width + 18, r = { x: p.x - w / 2, y: p.y - 21, width: w, height: 25 };
      if (occupied.some((b) => intersect(r, b))) return;
      occupied.push(r);
      ctx.fillStyle = mine ? "#2f4b3cf2" : small ? "#f6f6eadd" : "#f6f6eaf2";
      ctx.fillRect(r.x, r.y, r.width, r.height);
      ctx.fillStyle = mine ? "#f6f6ea" : "#3c5244";
      ctx.fillText(text, r.x + 9, r.y + 17);
    };
    const nameOf = (id: string, fallback: string) => this.overrides.get(id)?.name ?? fallback;
    const isImportant = (l: { id: string; important: boolean }) => this.overrides.get(l.id)?.important ?? l.important;
    // your own buildings first, then the rest of the important ones
    const mineFirst = world.locations.filter((l) => this.overrides.get(l.id)?.mine);
    for (const loc of mineFirst) { const item = this.objectFor(loc.id); if (item) label(nameOf(loc.id, loc.name), cam.toScreen({ x: item.rect.x + item.rect.width * 0.5, y: item.rect.y + 9 }), false, true); }
    if (cam.zoom < 0.42 && !this.labels) { for (const d of world.districts) label(d.name, cam.toScreen(project(d.center.u, d.center.v)), false); return; }
    const list = world.locations.filter((l) => (this.labels || isImportant(l)) && !this.overrides.get(l.id)?.mine).sort((a, b) => +isImportant(b) - +isImportant(a));
    for (const loc of list) { const item = this.objectFor(loc.id); if (item) label(nameOf(loc.id, loc.name), cam.toScreen({ x: item.rect.x + item.rect.width * 0.5, y: item.rect.y + 9 }), !isImportant(loc)); }
  }
  private buildMinimap() {
    if (!this.mini) return;
    const b = this.worldBounds!, W = this.mini.width, H = this.mini.height, s = Math.min((W - 10) / b.width, (H - 10) / b.height), ox = (W - b.width * s) / 2, oy = (H - b.height * s) / 2;
    this.miniTransform = { s, ox, oy };
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const iso = (f: Foot, color: string) => { polygon(g, [[f.minU, f.minV], [f.maxU, f.minV], [f.maxU, f.maxV], [f.minU, f.maxV]].map(([u, v]) => { const p = project(u, v); return { x: ox + (p.x - b.x) * s, y: oy + (p.y - b.y) * s }; })); g.fillStyle = color; g.fill(); };
    const e = this.world!.extent;
    iso({ minU: e.minU - 0.5, maxU: e.maxU + 0.5, minV: e.minV - 0.5, maxV: e.maxV + 0.5 }, "#d9ddcf");
    if (this.world!.waterfront) iso({ minU: e.maxU + 0.5, maxU: e.maxU + 16, minV: e.minV - 0.5, maxV: e.maxV + 0.5 }, "#9fbcbc");
    const colors = new Map(this.world!.districts.map((d) => [d.id, d.color]));
    for (const item of this.statics) if (item.locations) iso(item.foot, this.overrides.get(item.key)?.mine ? "#2f4b3c" : colors.get(item.district!) ?? "#aaa");
    this.miniBase = c;
  }
  private drawMinimap() {
    if (!this.mctx || !this.miniBase || !this.mini) return;
    const m = this.mctx, W = this.mini.width, H = this.mini.height;
    m.clearRect(0, 0, W, H);
    m.drawImage(this.miniBase, 0, 0);
    const { s, ox, oy } = this.miniTransform, b = this.worldBounds!, p = this.camera.toWorld({ x: 0, y: 0 }), q = this.camera.toWorld({ x: this.camera.width, y: this.camera.height });
    m.strokeStyle = "#3d5f4e";
    m.lineWidth = 1;
    m.strokeRect(ox + (p.x - b.x) * s, oy + (p.y - b.y) * s, (q.x - p.x) * s, (q.y - p.y) * s);
  }
  refreshOverrides() { if (this.ready) this.buildMinimap(); this.invalidate(); }
  miniRecenter(clientX: number, clientY: number) {
    if (!this.ready || !this.mini) return;
    const r = this.mini.getBoundingClientRect(), { s, ox, oy } = this.miniTransform, b = this.worldBounds!;
    this.camera.x = b.x + ((clientX - r.left) * this.mini.width / r.width - ox) / s;
    this.camera.y = b.y + ((clientY - r.top) * this.mini.height / r.height - oy) / s;
    this.camera.zoom = Math.max(this.camera.zoom, 0.65);
    this.zoomed();
  }

  // ---------------------------------------------------------------- frame
  private draw(now: number) {
    const started = performance.now(), ctx = this.ctx, cam = this.camera;
    this.frame = 0;
    if (this.lastTime && this.ready && !this.paused && !document.hidden) this.elapsed += Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, cam.height);
    sky.addColorStop(0, "#cbd2c3"); sky.addColorStop(0.55, "#a6bcaf"); sky.addColorStop(1, "#82a6a6");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cam.width, cam.height);
    if (this.ready && this.ground) {
      ctx.translate(cam.width / 2, cam.height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      ctx.imageSmoothingEnabled = false;
      const top = cam.toWorld({ x: 0, y: 0 }), view = { ...top, width: cam.width / cam.zoom, height: cam.height / cam.zoom };
      this.drawGround(view);
      const moving = [...this.vehicles(), ...(cam.zoom >= 0.35 ? this.pedestrians() : [])];
      this.drawList = this.mergeMoving(this.staticOrder.filter((e) => intersect(e.rect, view)), moving.filter((e) => intersect(e.rect, view)));
      for (const item of this.drawList) {
        if (item.kind === "person") { this.drawPerson(item); continue; }
        if (item.kind === "monument") { this.drawMonument(item); continue; }
        const a = item.asset!;
        const active = item.locations?.includes(this.selectedId ?? "\0"), hover = item.locations?.includes(this.hoverId ?? "\0");
        if (active || hover) { const spread = 1.5 / cam.zoom; for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(a.masks[0], item.rect.x + x * spread, item.rect.y + y * spread); }
        ctx.drawImage(a.image, item.rect.x, item.rect.y);
        if (active || hover) { ctx.globalAlpha = active ? 0.16 : 0.08; ctx.drawImage(a.masks[0], item.rect.x, item.rect.y); ctx.globalAlpha = 1; }
      }
      this.drawLabels();
      this.drawMinimap();
      this.metrics = { frameMs: performance.now() - started, drawn: this.drawList.length };
    }
    if (this.ready && !this.paused && !document.hidden) this.invalidate();
  }
  private resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.camera.resize(r.width, r.height);
    this.dpr = Math.min(devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    if (this.ready && this.selectedId) this.keepInView(this.selectedId);
    this.invalidate();
  }
  setPaused(on: boolean) { this.paused = on; this.lastTime = 0; this.invalidate(); }
  /** Hidden (another tab is showing): no frames at all until shown again. */
  setHidden(on: boolean) {
    if (this.hidden === on) return;
    this.hidden = on;
    if (on) { cancelAnimationFrame(this.frame); this.frame = 0; }
    else { this.lastTime = 0; this.resize(); this.invalidate(); }
  }

  // ---------------------------------------------------------------- input
  private bindInput() {
    const c = this.canvas;
    const pt = (e: PointerEvent | WheelEvent): XY => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions) => { c.addEventListener(type, fn as EventListener, opts); this.disposers.push(() => c.removeEventListener(type, fn as EventListener)); };
    on("pointerdown", (e) => {
      if (e.button !== 0 || this.pointer) return;
      c.focus({ preventScroll: true });
      const p = pt(e);
      this.pointer = { id: e.pointerId, start: p, last: p, dragged: false };
      c.setPointerCapture(e.pointerId);
      this.cb.onHover?.(null, null);
    });
    on("pointermove", (e) => {
      const p = pt(e), g = this.pointer;
      if (g && g.id === e.pointerId) {
        if (Math.hypot(p.x - g.start.x, p.y - g.start.y) > 5) g.dragged = true;
        if (g.dragged) { this.camera.pan(p.x - g.last.x, p.y - g.last.y); c.classList.add("is-dragging"); this.setHover(null, null); }
        g.last = p;
        this.invalidate();
      } else if (!g) this.setHover(this.pick(p), p);
    });
    const finish = (e: PointerEvent, cancelled: boolean) => {
      const g = this.pointer;
      if (!g || g.id !== e.pointerId) return;
      this.pointer = null;
      c.classList.remove("is-dragging");
      if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      if (cancelled) return this.setHover(null, null);
      const p = pt(e);
      if (!g.dragged) { const id = this.pick(p); this.selectedId = id; this.cb.onSelect?.(id); this.invalidate(); }
      this.setHover(this.pick(p), p);
    };
    on("pointerup", (e) => finish(e, false));
    on("pointercancel", (e) => finish(e, true));
    on("lostpointercapture", (e) => finish(e, true));
    on("pointerleave", () => { if (!this.pointer) this.setHover(null, null); });
    on("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.camera.height : 1);
      this.zoomBy(Math.exp(-Math.max(-250, Math.min(250, delta)) * 0.0018), pt(e));
    }, { passive: false });
    on("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const moves: Record<string, [number, number]> = { ArrowLeft: [45, 0], ArrowRight: [-45, 0], ArrowUp: [0, 45], ArrowDown: [0, -45] };
      if (moves[e.key]) { e.preventDefault(); e.stopPropagation(); this.camera.pan(...moves[e.key]); this.invalidate(); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); this.zoomBy(1.25); }
      else if (e.key === "-") { e.preventDefault(); this.zoomBy(0.8); }
      else if (e.key === "Home") { e.preventDefault(); this.fit(); }
    });
    const vis = () => { this.lastTime = 0; if (!document.hidden) this.invalidate(); };
    document.addEventListener("visibilitychange", vis);
    this.disposers.push(() => document.removeEventListener("visibilitychange", vis));
  }
}

function polygon(c: CanvasRenderingContext2D, points: XY[]) { c.beginPath(); points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); }
function isoRect(c: CanvasRenderingContext2D, a: number, b: number, d: number, e: number, color: string) { polygon(c, [[a, b], [d, b], [d, e], [a, e]].map(([u, v]) => project(u, v))); c.fillStyle = color; c.fill(); }
function boundsOf(rects: Rect[], pad = 10): Rect {
  const x = Math.min(...rects.map((r) => r.x)), y = Math.min(...rects.map((r) => r.y));
  return { x: x - pad, y: y - pad, width: Math.max(...rects.map((r) => r.x + r.width)) - x + pad * 2, height: Math.max(...rects.map((r) => r.y + r.height)) - y + pad * 2 };
}
