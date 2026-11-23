// Loads the sprites a city needs (the purchased American Blocks pack, plus our own renderer's buildings),
// builds colour variants and click masks, and depth-sorts what is on screen.
// The pack is not in git: `npm run setup:assets` copies it into public/vendor/american-blocks (see docs/MAP_GUIDE.md).
import { analyse, recipe, recolor, type SpriteInfo } from "./variants";
import { intersect, type Rect, type XY } from "./iso";
import type { BuildingManifest, CityWorld } from "./cityGen";

const BASE = import.meta.env.BASE_URL || "/";
export const PACK_ROOT = BASE + "vendor/american-blocks/";
export const CUSTOM_ROOT = BASE + "city-custom/";

interface Base { image: HTMLImageElement; pixels: Uint8ClampedArray; width: number; height: number; info?: SpriteInfo; mask?: HTMLCanvasElement }
export interface Asset {
  image: CanvasImageSource; pixels: Uint8ClampedArray; width: number; height: number;
  anchor: [number, number]; sort?: [number, number];
  footprint?: { origin: [number, number]; size: [number, number] };
  masks: HTMLCanvasElement[];
}

const images = new Map<string, Promise<Base>>();
const variants = new Map<string, HTMLCanvasElement>();
interface Manifests { buildings: Record<string, BuildingManifest>; props: Record<string, { anchor: [number, number] }>; vehicles: { cars: { name: string; anchor: [number, number] }[] } }
let manifests: Promise<Manifests> | null = null;

function imageAt(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Missing sprite: " + url));
    image.src = url;
  });
}
async function json<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Missing manifest " + url);
  return r.json() as Promise<T>;
}
/** The pack's manifests, with our renderer's buildings (public/city-custom/manifest.json) merged in. */
export function loadManifests(): Promise<Manifests> {
  if (!manifests)
    manifests = (async () => {
      const [buildings, props, vehicles] = await Promise.all([
        json<Record<string, BuildingManifest>>(PACK_ROOT + "manifest/buildings.json"),
        json<Manifests["props"]>(PACK_ROOT + "manifest/props.json"),
        json<Manifests["vehicles"]>(PACK_ROOT + "manifest/vehicles.json"),
      ]);
      let custom: Record<string, BuildingManifest> = {};
      try {
        custom = await json<Record<string, BuildingManifest>>(CUSTOM_ROOT + "manifest.json");
      } catch {
        // no custom buildings: every landmark falls back to the pack in the city files
      }
      for (const [k, m] of Object.entries(custom)) buildings[k] = { ...m, source: "custom" };
      return { buildings, props, vehicles };
    })();
  manifests.catch(() => (manifests = null));
  return manifests;
}
function base(url: string): Promise<Base> {
  const have = images.get(url);
  if (have) return have;
  const p = (async () => {
    const image = await imageAt(url), c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    return { image, pixels: ctx.getImageData(0, 0, c.width, c.height).data, width: c.width, height: c.height };
  })();
  images.set(url, p);
  p.catch(() => images.delete(url));
  return p;
}
function makeMask(b: Base) {
  if (b.mask) return b.mask;
  const c = document.createElement("canvas");
  c.width = b.width;
  c.height = b.height;
  const ctx = c.getContext("2d")!, data = ctx.createImageData(c.width, c.height);
  for (let n = 0; n < b.pixels.length; n += 4) if (b.pixels[n + 3] >= 40) { data.data[n] = 240; data.data[n + 1] = 222; data.data[n + 2] = 157; data.data[n + 3] = 255; }
  ctx.putImageData(data, 0, 0);
  return (b.mask = c);
}

interface Def { url: string; anchor: [number, number]; sort?: [number, number]; footprint?: Asset["footprint"]; kind?: string; facing?: string; variant?: number; selectable?: boolean }

/** A Map of asset key -> asset. Building keys are kind:facing:variant. Also fills in u, v and assetKey on each building. */
export async function loadCityAssets(world: CityWorld, { variety = true } = {}): Promise<Map<string, Asset>> {
  const { buildings, props, vehicles } = await loadManifests();
  const defs: Record<string, Def> = {};
  for (const b of world.buildings) {
    const m = buildings[b.kind], f = b.facing || "s";
    if (!m) throw new Error("Unknown building " + b.kind);
    // The pack's origins change with rotation; never assume a centred footprint.
    b.u = b.lotU - m.origin[f][0];
    b.v = b.lotV - m.origin[f][1];
    const custom = m.source === "custom";
    const n = variety && !custom ? b.variant || 0 : 0;
    b.assetKey = b.kind + ":" + f + ":" + n;
    defs[b.assetKey] = {
      url: custom ? CUSTOM_ROOT + "buildings/" + b.kind + "_" + f + ".png" : PACK_ROOT + "buildings/sprites/day/" + b.kind + "_" + f + ".png",
      anchor: m.anchor[f], sort: m.sort[f], footprint: { origin: m.origin[f], size: m.plot[f] }, kind: b.kind, facing: f, variant: n, selectable: true,
    };
  }
  for (const kind of new Set([...world.props.map((p) => p.kind), "street_tree"])) defs[kind] = { url: PACK_ROOT + "props/day/" + kind + ".png", anchor: props[kind].anchor };
  for (const t of world.tiles) if (!defs[t.kind]) { const size = t.size || [1, 1]; defs[t.kind] = { url: PACK_ROOT + "ground/modules/day/" + t.kind + ".png", anchor: [size[1] * 32, 16] }; }
  for (const kind of new Set(world.vehicles.map((v) => v.kind))) {
    const m = vehicles.cars.find((c) => c.name === kind);
    if (!m) throw new Error("Unknown vehicle " + kind);
    for (const heading of ["e", "s", "w", "n"]) for (let n = 0; n < 4; n++) defs[kind + "-" + heading + "-" + n] = { url: PACK_ROOT + "vehicles/day/" + kind + "/run/" + heading + "_" + n + ".png", anchor: m.anchor };
  }
  const assets = new Map<string, Asset>();
  await Promise.all(
    Object.entries(defs).map(async ([key, def]) => {
      const b = await base(def.url);
      let image: CanvasImageSource = b.image;
      if (def.variant) {
        const vk = def.kind + ":" + def.facing + ":" + def.variant;
        if (!variants.has(vk)) {
          b.info ??= analyse(b.pixels);
          const r = recipe(def.kind!, def.variant, b.info);
          variants.set(vk, r ? recolor(b.image, b.pixels, b.info, r) : (b.image as unknown as HTMLCanvasElement));
        }
        image = variants.get(vk)!;
      }
      assets.set(key, { image, pixels: b.pixels, width: b.width, height: b.height, anchor: def.anchor, sort: def.sort, footprint: def.footprint, masks: def.selectable ? [makeMask(b)] : [] });
    }),
  );
  return assets;
}

export function spriteRect(asset: Asset, p: XY): Rect { return { x: Math.round(p.x - asset.anchor[0]), y: Math.round(p.y - asset.anchor[1]), width: asset.width, height: asset.height }; }
export function opaqueAt(a: Asset, r: Rect, p: XY) {
  const x = Math.floor(p.x - r.x), y = Math.floor(p.y - r.y);
  return x >= 0 && y >= 0 && x < a.width && y < a.height && a.pixels[(y * a.width + x) * 4 + 3] >= 40 ? { x, y } : null;
}

export interface Foot { minU: number; maxU: number; minV: number; maxV: number }
export interface Sortable { rect: Rect; foot: Foot; depth: number; key: string }
// Painter's order from ground footprints: if A's footprint is wholly behind B's on either axis
// and their pictures overlap, A is drawn first. A coarse screen grid finds overlapping pairs,
// so the cost grows with what overlaps rather than with every pair on screen.
const CELL = 160;
export function depthSort<T extends Sortable>(items: T[]): T[] {
  const base = [...items].sort((a, b) => a.depth - b.depth || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)), n = base.length;
  const edges: number[][] = base.map(() => []), indegree = new Int32Array(n);
  const grid = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = base[i].rect, x0 = Math.floor(r.x / CELL), x1 = Math.floor((r.x + r.width) / CELL), y0 = Math.floor(r.y / CELL), y1 = Math.floor((r.y + r.height) / CELL);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = (x + 2048) * 65536 + (y + 2048); let list = grid.get(k); if (!list) grid.set(k, (list = [])); list.push(i); }
  }
  const seen = new Set<number>();
  for (const list of grid.values())
    for (let p = 0; p < list.length; p++)
      for (let q = p + 1; q < list.length; q++) {
        const i = list[p], j = list[q], pair = i * n + j;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const a = base[i], b = base[j];
        if (!intersect(a.rect, b.rect)) continue;
        const ab = a.foot.maxU <= b.foot.minU || a.foot.maxV <= b.foot.minV, ba = b.foot.maxU <= a.foot.minU || b.foot.maxV <= a.foot.minV;
        if (ab === ba) continue;
        const from = ab ? i : j, to = ab ? j : i;
        edges[from].push(to);
        indegree[to]++;
      }
  // Kahn's algorithm with a min-heap on the depth order, so ties keep a stable look.
  const heap: number[] = [];
  const push = (x: number) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p] <= heap[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l] < heap[m]) m = l; if (r < heap.length && heap[r] < heap[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
    }
    return top;
  };
  for (let i = 0; i < n; i++) if (!indegree[i]) push(i);
  const out: T[] = [], used = new Uint8Array(n);
  while (heap.length) { const i = pop(); used[i] = 1; out.push(base[i]); for (const j of edges[i]) if (--indegree[j] === 0) push(j); }
  for (let i = 0; i < n; i++) if (!used[i]) out.push(base[i]);
  return out;
}
