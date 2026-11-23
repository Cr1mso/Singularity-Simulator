// Colour variants for the purchased building sprites, made in the browser at load time.
// Every sprite pixel is an exact colour from the pack palette, so a material can be swapped by
// replacing one shade ramp (dark → light) with another. Shading, windows and outlines stay as drawn.
// The original PNG files are never changed. (Ported from the Singulator map prototype, src/variants.js.)
import { PALETTE, type RGB } from "./palette";

const key = ([r, g, b]: RGB) => (r << 16) | (g << 8) | b;
const NAME_OF = new Map(Object.entries(PALETTE).map(([name, rgb]) => [key(rgb), name]));
// A ramp is the family's shades from dark to light, then its highlight if it has one.
const ramp = (family: string) => {
  const out: string[] = [];
  for (let i = 0; i < 6; i++) if (PALETTE[family + i]) out.push(family + i);
  if (PALETTE[family + "_hi"]) out.push(family + "_hi");
  return out;
};
const FAMILY_OF = new Map<string, string>();
for (const name of Object.keys(PALETTE)) {
  const m = name.match(/^([a-z]+?)(\d|_hi|_mid)$/);
  if (m) FAMILY_OF.set(name, m[1]);
}

// Muted hues for materials the pack doesn't have: [hue, saturation]. Each keeps the lightness of the shade it replaces.
const CUSTOM: Record<string, [number, number]> = {
  sage: [95, 0.2], slate: [212, 0.17], ochre: [38, 0.42], terracotta: [12, 0.4], teal: [182, 0.24], plum: [322, 0.16],
  charcoal: [220, 0.07], butter: [46, 0.45], moss: [80, 0.22], rust: [18, 0.45], navy: [222, 0.28], mint: [150, 0.2],
  dustyblue: [208, 0.27], rose: [350, 0.27], lilac: [265, 0.16], seafoam: [165, 0.18],
};
const WALL_SOURCES = ["brick", "siding", "wood", "blue", "pink", "yellow", "white"];
type Style = { wall: string[]; roof: (string | null)[]; trim: (string | null)[] };
export const STYLE: Record<string, Style | null> = {
  house: { wall: ["dustyblue", "rose", "butter", "sage", "teal", "ochre", "slate", "white", "lilac", "mint", "seafoam", "cream"], roof: ["slate", "charcoal", "moss", "rust", null], trim: ["teal", "navy", "sage", "butter", null] },
  commercial: { wall: ["cream", "terracotta", "ochre", "charcoal", "slate", "sage", "white"], roof: [null], trim: ["teal", "navy", "sage", "butter", "moss", null] },
  tower: { wall: ["white", "charcoal", "slate", "ochre", "sage", "butter"], roof: [null], trim: [null] },
  none: null,
};
export const KIND_STYLE: Record<string, string> = {
  victorian: "house", shotgun: "house", cape_cod: "house", bungalow: "house", ranch: "house", farmhouse: "house", rowhouse: "house", brownstone: "house", trailer: "house",
  warehouse: "commercial", corner_store: "commercial", diner: "commercial", clinic: "commercial", school: "commercial", strip_mall: "commercial", motel: "commercial",
  gas_station: "commercial", police: "commercial", cinema: "commercial", church: "commercial", hospital: "commercial",
  artdeco: "tower", archtower: "tower", skyliner: "tower", terraces: "tower",
};
export const VARIANTS_PER_KIND = 5;

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255)) as RGB;
}
export function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface SpriteInfo { wall: string | null; roof: string | null; trim: string | null; share: (f: string) => number }

// Count how much of each palette family a sprite uses (opaque pixels only).
export function analyse(pixels: Uint8ClampedArray): SpriteInfo {
  const counts: Record<string, number> = {};
  let total = 0;
  for (let n = 0; n < pixels.length; n += 4) {
    if (pixels[n + 3] < 40) continue;
    total++;
    const f = FAMILY_OF.get(NAME_OF.get((pixels[n] << 16) | (pixels[n + 1] << 8) | pixels[n + 2]) ?? "");
    if (f) counts[f] = (counts[f] || 0) + 1;
  }
  const share = (f: string) => (counts[f] || 0) / Math.max(1, total);
  let wall: string | null = null, best = 0;
  for (const f of WALL_SOURCES) if (share(f) > 0.12 && share(f) > best) { best = share(f); wall = f; }
  if (!wall && share("cream") > 0.15) wall = "cream";
  return { wall, roof: share("shingle") > 0.08 ? "shingle" : null, trim: share("red") > 0.004 ? "red" : null, share };
}

// Map one family's shades onto a target (a palette family or a custom hue).
function rampMap(source: string, target: string, map: Map<number, RGB>) {
  const src = ramp(source);
  if (source === "shingle") src.push("shingle_mid");
  if (CUSTOM[target]) {
    const [h, s] = CUSTOM[target];
    for (const name of src) { const [, , l] = rgbToHsl(PALETTE[name]); map.set(key(PALETTE[name]), hslToRgb(h, s, Math.min(0.9, l))); }
    return;
  }
  const dst = ramp(target);
  if (!dst.length) return;
  const dark = dst.filter((n) => !n.endsWith("_hi")), hi = dst.find((n) => n.endsWith("_hi")) || dark[dark.length - 1];
  const srcDark = src.filter((n) => /\d$/.test(n));
  for (const name of src) {
    let to: string;
    if (name.endsWith("_hi")) to = hi;
    else if (name === "shingle_mid") to = dark[Math.min(dark.length - 1, 2)];
    else { const i = srcDark.indexOf(name), t = srcDark.length < 2 ? 0 : i / (srcDark.length - 1); to = dark[Math.round(t * (dark.length - 1))]; }
    map.set(key(PALETTE[name]), PALETTE[to]);
  }
}

export interface Recipe { wall: string | null; roof: string | null; trim: string | null }

// The recipe for variant n (1..VARIANTS_PER_KIND) of a building kind. Variant 0 is the original.
export function recipe(kind: string, n: number, info: SpriteInfo): Recipe | null {
  const style = STYLE[KIND_STYLE[kind]];
  if (!style || !n) return null;
  const pick = <T,>(list: T[], salt: string) => list[hash(kind + ":" + n + ":" + salt) % list.length];
  const ok = (t: string | null): t is string => !!t && (!!CUSTOM[t] || info.share(t) < 0.03);
  let wall: string | null = null;
  if (info.wall) for (let i = 0; i < 6 && !wall; i++) { const t = pick(style.wall, "w" + i); if (t !== info.wall && ok(t)) wall = t; }
  const roof = info.roof ? pick(style.roof, "r") : null, trim = info.trim ? pick(style.trim, "t") : null;
  return { wall, roof: ok(roof) ? roof : null, trim: ok(trim) ? trim : null };
}

export function recolor(image: CanvasImageSource & { width: number; height: number }, pixels: Uint8ClampedArray, info: SpriteInfo, r: Recipe): HTMLCanvasElement {
  const map = new Map<number, RGB>();
  if (r.wall && info.wall) rampMap(info.wall, r.wall, map);
  if (r.roof && info.roof) rampMap(info.roof, r.roof, map);
  if (r.trim && info.trim) rampMap(info.trim, r.trim, map);
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d")!, out = ctx.createImageData(c.width, c.height), d = out.data;
  for (let n = 0; n < pixels.length; n += 4) {
    const to = pixels[n + 3] >= 40 && map.get((pixels[n] << 16) | (pixels[n + 1] << 8) | pixels[n + 2]);
    if (to) { d[n] = to[0]; d[n + 1] = to[1]; d[n + 2] = to[2]; } else { d[n] = pixels[n]; d[n + 1] = pixels[n + 1]; d[n + 2] = pixels[n + 2]; }
    d[n + 3] = pixels[n + 3];
  }
  ctx.putImageData(out, 0, 0);
  return c;
}
export const variantFor = (id: string, kind: string) => (STYLE[KIND_STYLE[kind]] ? hash(id) % (VARIANTS_PER_KIND + 1) : 0);
