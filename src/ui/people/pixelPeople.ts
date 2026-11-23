// Pixel-art people in one style and one limited palette: a 32x32 portrait (profile pictures on the phone, Twiddle
// and talent cards) and a full figure (about 16x40) for the 256x128 cutscenes. Both are drawn from a PixelLook
// (src/content/cast.ts): broad traits only, so every character is a stylised original, not a likeness.
import type { HairStyle, Mouth, Outfit, PixelLook } from "../../content/cast";

// ---------------------------------------------------------------- the palette
export const OUTLINE = "#1a1420";
const EYE_WHITE = "#f4f1ea", LIP = "#9a4a44", TEETH = "#f4efe2", METAL = "#a3a9b2", LENS_HI = "#5a6378";
// skin: highlight, base, shade, deep
export const SKINS: [string, string, string, string][] = [
  ["#fbe3d0", "#f2c9ad", "#d9a283", "#9a6650"],
  ["#f6d6bb", "#e8b892", "#c98e6a", "#8a5a40"],
  ["#eac39b", "#d6a476", "#b17c52", "#7a5434"],
  ["#d6a274", "#bd8456", "#95623b", "#64412a"],
  ["#b07c52", "#94633d", "#714827", "#4a311c"],
  ["#7d5536", "#5f3f27", "#46301c", "#2c1d11"],
];
// hair: highlight, base, shade
export const HAIRS: Record<PixelLook["hairColor"], [string, string, string]> = {
  black: ["#3e3e4a", "#24242d", "#131318"],
  darkbrown: ["#5c4130", "#3f2b1e", "#271a12"],
  brown: ["#8c6343", "#6b4a30", "#4a321f"],
  auburn: ["#b0603e", "#86422a", "#5c2a1a"],
  blond: ["#f2da92", "#d8b766", "#a8873f"],
  orange: ["#f6b862", "#e0913a", "#b06a24"],
  grey: ["#b0b0b4", "#8a8a90", "#62626a"],
  white: ["#f6f4ee", "#dcd9d0", "#b0aca2"],
  salt: ["#b8b8bc", "#7e7e85", "#45454d"],
};
// clothes: highlight, base, shade
export const CLOTH: Record<string, [string, string, string]> = {
  navy: ["#3d5280", "#283b60", "#18243e"], black: ["#3c3c46", "#25252d", "#141418"], charcoal: ["#5c606b", "#42454e", "#2b2d34"],
  grey: ["#c6c8cc", "#a2a5ab", "#7a7d84"], white: ["#ffffff", "#e6e6e9", "#bdbdc4"], blue: ["#72a1da", "#4c7bbf", "#335a91"],
  red: ["#e2625c", "#c0403b", "#8a2826"], green: ["#72b06c", "#4f8c4c", "#356535"], brown: ["#a27c57", "#7f5c3c", "#5a3f28"],
  plum: ["#8c5c8c", "#6b4069", "#4a2b48"], pink: ["#f2a4c2", "#e07aa2", "#b8557c"], tan: ["#dac59c", "#bba57a", "#8f7c58"],
  denim: ["#4a5f88", "#344668", "#222f4a"],
};
export const BGS: Record<string, string> = { teal: "#2f5d62", slate: "#3d4a5c", sand: "#8a7458", plum: "#4f3a55", green: "#3f5a3a", red: "#6a3434", blue: "#2f4a6a", night: "#1f2333", pink: "#7a4a5e" };

// ---------------------------------------------------------------- a tiny pixel grid
export class Grid {
  readonly px: (string | null)[];
  constructor(readonly w: number, readonly h: number) { this.px = new Array(w * h).fill(null); }
  set(x: number, y: number, c: string | null) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  get(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : null; }
  rect(c: string, x: number, y: number, w: number, h: number) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  /** A dark line round everything drawn, against empty pixels (selective outline). */
  outline(color = OUTLINE, keepBottom = false) {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || (!keepBottom && this.get(x, y + 1))) add.push([x, y]);
    }
    for (const [x, y] of add) this.set(x, y, color);
  }
  /** Draw onto a 2D context at (x, y), each grid pixel `scale` pixels, optionally mirrored. */
  blit(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1, flip = false) {
    let last = "";
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const c = this.px[j * this.w + i];
      if (!c) continue;
      if (c !== last) { ctx.fillStyle = c; last = c; }
      ctx.fillRect(Math.round(x + (flip ? this.w - 1 - i : i) * scale), Math.round(y + j * scale), scale, scale);
    }
  }
}

const h2 = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cloth = (name: string | undefined, fallback = "grey") => CLOTH[name ?? fallback] ?? CLOTH[fallback];
const isJacket = (o: Outfit) => o === "suit" || o === "blazer" || o === "tux" || o === "leather" || o === "cardigan";

// ---------------------------------------------------------------- hair
interface HairShape { vol: number; line: (dx: number, x: number) => number; side: number; bumpy?: number; thin?: boolean; topOnly?: boolean; sidesOnly?: boolean; stipple?: boolean; part?: number; bun?: boolean; swoop?: boolean; shine?: boolean; jagged?: boolean }
const HAIR_SHAPES: Record<HairStyle, HairShape> = {
  short: { vol: 0.3, line: (dx) => (dx < -0.5 && dx > -5 ? 10 : 9), side: 13 },
  messy: { vol: 0.8, line: (dx, x) => 9 + (x % 3 === 0 ? 1 : 0), side: 13, jagged: true },
  curly: { vol: 1.6, line: () => 9.5, side: 14, bumpy: 1.0 },
  crop: { vol: -0.1, line: () => 9, side: 12 },
  receding: { vol: 0, line: (dx) => (Math.abs(dx) > 1.5 && Math.abs(dx) < 5.5 ? 7.5 : 8.5), side: 13 },
  wild: { vol: 2.4, line: () => 9, side: 17, bumpy: 1.4 },
  swept: { vol: 0.9, line: () => 8.5, side: 12, swoop: true },
  combed: { vol: 0.4, line: () => 8.5, side: 13, part: 12 },
  thin: { vol: -0.3, line: () => 7.5, side: 14, thin: true },
  bald: { vol: 0, line: () => 0, side: 15, sidesOnly: true },
  long: { vol: 0.7, line: (dx) => (Math.abs(dx) < 1 ? 8 : 9), side: 27 },
  bob: { vol: 0.9, line: () => 10, side: 20 },
  bun: { vol: 0.2, line: () => 9, side: 13, bun: true },
  pompadour: { vol: 1.3, line: () => 9, side: 12, swoop: true },
  slick: { vol: 0.1, line: () => 8.5, side: 12, shine: true },
  buzz: { vol: -0.5, line: () => 8.5, side: 12, stipple: true },
};

// ---------------------------------------------------------------- the portrait (32 x 32)
const FACE = [
  "...######...",
  "..########..",
  ".##########.",
  ".##########.",
  "############",
  "############",
  "############",
  "############",
  "############",
  ".##########.",
  ".##########.",
  ".##########.",
  "..########..",
  "...######...",
  "....####....",
]; // x 10..21, y 7..21

export function paintPortrait(look: PixelLook, opts: { bg?: boolean } = {}): Grid {
  const g = new Grid(32, 32);
  const skin = SKINS[Math.max(0, Math.min(5, look.skin))], hair = HAIRS[look.hairColor] ?? HAIRS.brown;
  const main = cloth(look.color), inner = cloth(look.inner, "white");
  const build = look.build ?? "average";
  // ---- body
  const hw0 = build === "slim" ? 8.5 : build === "broad" ? 10.5 : 9.5;
  for (let y = 24; y < 32; y++) {
    const hw = Math.min(15.5, hw0 + (y - 24) * 0.55);
    for (let x = Math.round(15.5 - hw); x <= Math.round(15.5 + hw); x++) {
      const right = x > 15.5 + hw - 2.5, left = x < 15.5 - hw + 1.5;
      g.set(x, y, look.outfit === "dress" ? (right ? cloth(look.color)[2] : left ? cloth(look.color)[0] : cloth(look.color)[1]) : right ? main[2] : left && y < 27 ? main[0] : main[1]);
    }
  }
  // neck
  for (let y = 20; y < 25; y++) for (let x = 14; x <= 17; x++) g.set(x, y, x === 17 || y === 20 ? skin[2] : skin[1]);
  paintOutfitPortrait(g, look, main, inner, skin);
  // ---- head
  FACE.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === "#") { const x = 10 + i, y = 7 + j; g.set(x, y, i >= 10 ? skin[2] : i <= 1 && j < 6 ? skin[0] : skin[1]); } });
  for (let y = 13; y <= 16; y++) { g.set(9, y, skin[1]); g.set(22, y, skin[2]); }
  g.set(9, 14, skin[2]); g.set(22, 14, skin[3]);
  // jaw shadow and chin
  for (let x = 13; x <= 18; x++) g.set(x, 21, skin[2]);
  if (look.age === "old") { g.set(12, 10, skin[2]); g.set(13, 10, skin[2]); g.set(18, 10, skin[2]); g.set(19, 10, skin[2]); g.set(12, 15, skin[2]); g.set(19, 15, skin[2]); g.set(13, 18, skin[2]); g.set(18, 18, skin[2]); }
  // nose
  g.set(16, 15, skin[2]); g.set(16, 16, skin[2]); g.set(15, 17, skin[2]); g.set(16, 17, skin[3]);
  // eyes and brows
  const eye = look.eyes === "blue" ? "#3d6fb0" : look.eyes === "green" ? "#4a8a5a" : OUTLINE;
  g.set(12, 14, EYE_WHITE); g.set(13, 14, eye); g.set(18, 14, eye); g.set(19, 14, EYE_WHITE);
  g.set(13, 13, skin[2]); g.set(18, 13, skin[2]);
  const brow = look.hairColor === "white" || look.hairColor === "grey" || look.hairColor === "blond" ? hair[2] : hair[1];
  const frown = look.mouth === "frown";
  for (const [x, y] of frown ? [[11, 11], [12, 12], [13, 12], [20, 11], [19, 12], [18, 12]] : [[11, 12], [12, 11], [13, 11], [18, 11], [19, 11], [20, 12]]) g.set(x, y, brow);
  paintMouth(g, look.mouth ?? "neutral");
  // facial hair
  if (look.face) {
    for (let y = 16; y <= 21; y++) for (let x = 10; x <= 21; x++) {
      if (!g.get(x, y) || FACE[y - 7]?.[x - 10] !== "#") continue;
      const mouthArea = y >= 18 && y <= 20 && x >= 13 && x <= 18;
      if (look.face === "stubble") { if (y >= 18 && !mouthArea && (x + y) % 2 === 0) g.set(x, y, hair[2]); }
      else if (look.face === "beard") { if ((y >= 17 && (x <= 12 || x >= 19)) || y >= 20 || (y === 18 && x >= 13 && x <= 18)) g.set(x, y, x >= 19 ? hair[2] : hair[1]); }
      else if (look.face === "mustache") { if (y === 18 && x >= 13 && x <= 18) g.set(x, y, hair[1]); }
      else if (look.face === "goatee") { if ((y >= 20 && x >= 14 && x <= 17) || (y === 18 && x >= 14 && x <= 17)) g.set(x, y, hair[1]); }
    }
  }
  paintHairPortrait(g, look.hair, hair, look.hairColor === "salt");
  if (look.cap) paintCapPortrait(g, cloth(look.cap, "black"), look.capText);
  if (look.glasses) paintGlassesPortrait(g, look.glasses);
  g.outline(OUTLINE, true);
  // background
  if (opts.bg !== false) {
    const bg = BGS[look.bg] ?? BGS.slate;
    for (let i = 0; i < g.px.length; i++) if (!g.px[i]) g.px[i] = bg;
  }
  return g;
}

function paintMouth(g: Grid, m: Mouth) {
  const L = (pts: number[][], c = LIP) => pts.forEach(([x, y]) => g.set(x, y, c));
  if (m === "smile") { L([[14, 19], [15, 19], [16, 19], [17, 19], [13, 18], [18, 18]]); }
  else if (m === "grin") { L([[13, 18], [18, 18], [13, 19], [18, 19]]); L([[14, 19], [15, 19], [16, 19], [17, 19]], TEETH); L([[14, 20], [15, 20], [16, 20], [17, 20]]); L([[14, 18], [15, 18], [16, 18], [17, 18]], OUTLINE); }
  else if (m === "smirk") { L([[14, 19], [15, 19], [16, 19], [17, 18]]); }
  else if (m === "frown") { L([[14, 19], [15, 19], [16, 19], [17, 19], [13, 20], [18, 20]]); }
  else if (m === "open") { L([[15, 19], [16, 19], [15, 20], [16, 20]], OUTLINE); }
  else L([[14, 19], [15, 19], [16, 19], [17, 19]]);
}

function hairAt(s: HairShape, x: number, y: number, scale = 1): boolean {
  const cx = 15.5, dx = x + 0.5 - cx;
  const rx = 7 + s.vol + (s.bumpy ? s.bumpy * Math.sin(Math.atan2(y - 10, dx) * 7) * 0.8 : 0), ry = 6.2 + s.vol;
  const cy = 10.2 + (s.swoop && dx < 0 ? -0.6 : 0);
  const inCrown = (dx / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  void scale;
  if (s.sidesOnly) return Math.abs(dx) >= 5 && Math.abs(dx) <= 7.2 && y >= 10 && y <= s.side;
  if (!inCrown && !(Math.abs(dx) >= 5 && Math.abs(dx) <= 7.5 + s.vol * 0.6 && y >= 10 && y <= s.side)) return false;
  if (y + 0.5 < s.line(dx, x)) return true;
  return Math.abs(dx) > 5.6 && y <= s.side;
}

function paintHairPortrait(g: Grid, style: HairStyle, c: [string, string, string], salt: boolean) {
  const s = HAIR_SHAPES[style];
  for (let y = 0; y < 30; y++) for (let x = 3; x < 29; x++) {
    if (!hairAt(s, x, y)) continue;
    if (s.thin && y < 8 && (x + y) % 2 === 0) continue;
    const dx = x + 0.5 - 15.5;
    let col = dx > 3.2 || (y > 13 && dx > 0) ? c[2] : dx < -2 && y < 7 ? c[0] : c[1];
    if (s.bumpy && (x * 3 + y * 5) % 7 === 0) col = c[2];
    if (s.bumpy && (x * 5 + y * 3) % 9 === 0) col = c[0];
    if (s.stipple) col = (x + y) % 2 ? c[1] : c[2];
    if (s.jagged && y <= 5 && (x % 3 === 1)) continue;
    if (s.part !== undefined && x === s.part && y < 9) col = c[0];
    if (s.shine && y === 5 && dx > -4 && dx < 1) col = c[0];
    if (salt && h2(x, y) < 0.35) col = c[0];
    // hair on the face only where the face is not (keep the forehead below the hairline)
    if (s.sidesOnly && g.get(x, y) && Math.abs(dx) < 5.5) continue;
    g.set(x, y, col);
  }
  if (s.bun) for (let y = 0; y < 6; y++) for (let x = 12; x < 20; x++) if (Math.hypot(x + 0.5 - 15.5, y + 0.5 - 3) <= 2.6) g.set(x, y, x > 16 ? c[2] : c[1]);
  if (s.jagged) for (const x of [11, 14, 17, 20]) { g.set(x, 3, c[1]); }
}

function paintCapPortrait(g: Grid, c: [string, string, string], text?: string) {
  for (let y = 2; y <= 9; y++) for (let x = 8; x <= 23; x++) {
    const dx = x + 0.5 - 15.5, dy = y + 0.5 - 9.5;
    if ((dx / 7.6) ** 2 + (dy / 7.2) ** 2 > 1) continue;
    g.set(x, y, dx > 3.5 ? c[2] : c[1]);
  }
  for (let x = 9; x <= 22; x++) g.set(x, 10, x > 19 ? c[2] : c[0]); // brim
  if (text) for (let x = 12; x <= 19; x++) if ((x - 12) % 2 === 0 || x === 15) g.set(x, 6, "#e8e4dc"); // a row of letters, too small to read
}

function paintGlassesPortrait(g: Grid, kind: NonNullable<PixelLook["glasses"]>) {
  const frame = kind === "thin" ? METAL : OUTLINE;
  for (const x0 of [11, 17]) {
    for (let x = x0; x <= x0 + 3; x++) { g.set(x, 13, frame); if (kind !== "thin") g.set(x, 15, frame); }
    g.set(x0, 14, frame); g.set(x0 + 3, 14, frame);
    if (kind === "round") { g.set(x0, 13, null); g.set(x0 + 3, 13, null); g.set(x0, 13, g.get(x0, 12) ?? null); }
    if (kind === "shades") { g.set(x0 + 1, 14, OUTLINE); g.set(x0 + 2, 14, OUTLINE); g.set(x0 + 1, 14, LENS_HI); }
  }
  g.set(15, 14, frame); g.set(16, 14, frame); g.set(10, 14, frame); g.set(21, 14, frame);
  // round frames: soften the corners back to skin
  if (kind === "round") for (const [x, y] of [[11, 13], [14, 13], [17, 13], [20, 13], [11, 15], [14, 15], [17, 15], [20, 15]]) { const below = g.get(x, y === 13 ? 12 : 16); g.set(x, y, below === OUTLINE ? null : below); }
}

function paintOutfitPortrait(g: Grid, look: PixelLook, main: [string, string, string], inner: [string, string, string], skin: [string, string, string, string]) {
  const o = look.outfit;
  const V = (y: number) => Math.max(0, (y - 23) * 0.62);
  if (isJacket(o)) {
    // shirt in a V, lapels, tie
    for (let y = 24; y < 32; y++) for (let x = 12; x <= 19; x++) if (Math.abs(x + 0.5 - 16) <= V(y)) g.set(x, y, inner[1]);
    for (let y = 24; y < 32; y++) { const v = V(y); g.set(Math.round(16 - v - 1), y, main[2]); g.set(Math.round(16 + v), y, main[2]); }
    if (o === "tux") { g.set(14, 25, OUTLINE); g.set(15, 25, OUTLINE); g.set(16, 25, OUTLINE); g.set(17, 25, OUTLINE); g.set(15, 26, OUTLINE); g.set(16, 26, OUTLINE); }
    else if (look.tie) { const t = cloth(look.tie, "navy"); g.set(15, 25, t[1]); g.set(16, 25, t[1]); for (let y = 26; y < 32; y++) { g.set(15, y, t[1]); g.set(16, y, t[2]); } }
    if (o === "leather") { g.set(8, 26, main[0]); g.set(9, 25, main[0]); g.set(22, 26, main[0]); for (let y = 24; y < 27; y++) { g.set(12, y, main[0]); g.set(19, y, main[0]); } }
    if (o === "cardigan") for (let y = 27; y < 32; y += 2) g.set(Math.round(16 + V(y)) + 1, y, "#e8d9b0");
  } else if (o === "hoodie") {
    for (let x = 11; x <= 20; x++) { g.set(x, 23, main[0]); g.set(x, 24, x > 18 ? main[2] : main[1]); }
    g.set(11, 22, main[0]); g.set(20, 22, main[2]); g.set(12, 22, main[1]); g.set(19, 22, main[1]);
    for (let x = 14; x <= 17; x++) g.set(x, 25, inner[1]);
    for (let y = 25; y < 30; y++) { g.set(14, y, "#e8e4dc"); g.set(17, y, "#e8e4dc"); }
  } else if (o === "tee") {
    for (let x = 13; x <= 18; x++) g.set(x, 24, main[2]);
  } else if (o === "sweater") {
    for (let x = 13; x <= 18; x++) g.set(x, 24, main[2]);
    g.set(13, 24, inner[1]); g.set(14, 25, inner[1]); g.set(18, 24, inner[1]); g.set(17, 25, inner[1]);
  } else if (o === "shirt") {
    g.set(13, 24, main[0]); g.set(14, 25, main[0]); g.set(18, 24, main[0]); g.set(17, 25, main[0]);
    for (let y = 26; y < 32; y += 2) g.set(16, y, main[2]);
  } else if (o === "dress") {
    for (let y = 24; y < 27; y++) for (let x = 13; x <= 18; x++) if (Math.abs(x + 0.5 - 16) <= 3 - (y - 24)) g.set(x, y, skin[1]);
  }
  if (look.lanyard) {
    const l = cloth(look.lanyard, "blue")[1];
    for (let y = 24; y < 30; y++) { g.set(13 + Math.floor((y - 24) / 2), y, l); g.set(18 - Math.floor((y - 24) / 2), y, l); }
    g.rect("#e8e4dc", 14, 30, 4, 2);
  }
}

// ---------------------------------------------------------------- the full figure (cutscenes)
export type Pose = "stand" | "wave" | "point" | "hold" | "cheer" | "sit";
const HEAD_S = ["..####..", ".######.", "########", "########", "########", "########", "########", ".######.", "..####.."]; // x 4..11, y 2..10

/** A standing figure about 16 wide and 40 tall; its feet are on the bottom row. */
export function paintFigure(look: PixelLook, pose: Pose = "stand"): Grid {
  const g = new Grid(20, 42), ox = 2; // 2 columns of room each side for arms
  const skin = SKINS[Math.max(0, Math.min(5, look.skin))], hair = HAIRS[look.hairColor] ?? HAIRS.brown;
  const main = cloth(look.color), inner = cloth(look.inner, "white");
  const broad = look.build === "broad" ? 1 : 0, slim = look.build === "slim" ? 1 : 0;
  const legs = isJacket(look.outfit) && look.outfit !== "leather" && look.outfit !== "cardigan" ? main : look.outfit === "dress" ? skin.slice(0, 3) as [string, string, string] : CLOTH.denim;
  // legs and shoes (y 26..41)
  const sit = pose === "sit";
  for (let y = 26; y < 40; y++) for (let x = 4; x <= 11; x++) {
    if (x === 7 || x === 8) { if (y > 29) continue; }
    if (sit && y > 33) continue;
    g.set(ox + x, y, x >= 10 || x === 6 ? legs[2] : legs[1]);
  }
  if (look.outfit === "dress") for (let y = 24; y < 33; y++) for (let x = 3 - (y > 28 ? 1 : 0); x <= 12 + (y > 28 ? 1 : 0); x++) g.set(ox + x, y, x >= 10 ? main[2] : main[1]);
  if (!sit) for (const x0 of [3, 8]) for (let x = x0; x < x0 + 4; x++) { g.set(ox + x, 40, OUTLINE); g.set(ox + x, 41, "#2a2a30"); }
  // torso (y 12..26)
  const tl = 3 + slim - broad, tr = 12 - slim + broad;
  for (let y = 12; y < 27; y++) for (let x = tl; x <= tr; x++) g.set(ox + x, y, x >= tr - 1 ? main[2] : x === tl && y < 18 ? main[0] : main[1]);
  // outfit details
  if (isJacket(look.outfit)) {
    for (let y = 12; y < 20; y++) { const v = Math.floor((y - 12) / 2.5); for (let x = 7 - v; x <= 8 + v; x++) g.set(ox + x, y, inner[1]); g.set(ox + 6 - v, y, main[2]); g.set(ox + 9 + v, y, main[2]); }
    if (look.outfit === "tux") { g.set(ox + 7, 13, OUTLINE); g.set(ox + 8, 13, OUTLINE); }
    else if (look.tie) { const t = cloth(look.tie, "navy"); for (let y = 13; y < 21; y++) { g.set(ox + 7, y, t[1]); g.set(ox + 8, y, t[2]); } }
  } else if (look.outfit === "hoodie") {
    for (let x = 5; x <= 10; x++) g.set(ox + x, 12, main[0]);
    g.set(ox + 6, 14, "#e8e4dc"); g.set(ox + 6, 15, "#e8e4dc"); g.set(ox + 9, 14, "#e8e4dc"); g.set(ox + 9, 15, "#e8e4dc");
    for (let x = 5; x <= 10; x++) g.set(ox + x, 21, main[2]);
  } else if (look.outfit === "shirt" || look.outfit === "sweater") {
    g.set(ox + 6, 12, look.outfit === "shirt" ? main[0] : inner[1]); g.set(ox + 9, 12, look.outfit === "shirt" ? main[0] : inner[1]);
  }
  if (look.lanyard) { const l = cloth(look.lanyard)[1]; for (let y = 12; y < 18; y++) { g.set(ox + 6 + Math.floor((y - 12) / 3), y, l); g.set(ox + 9 - Math.floor((y - 12) / 3), y, l); } g.rect("#e8e4dc", ox + 7, 18, 2, 2); }
  // belt line for suits and jeans
  if (look.outfit !== "dress") for (let x = tl; x <= tr; x++) g.set(ox + x, 26, look.outfit === "hoodie" || look.outfit === "tee" || look.outfit === "leather" ? legs[2] : main[2]);
  // arms
  const arm = (side: -1 | 1, raised: boolean, forward: boolean) => {
    const x = side < 0 ? tl - 2 : tr + 1;
    if (raised) { for (let y = 3; y < 14; y++) g.set(ox + x + (side > 0 ? 1 : -1) * (y < 8 ? 1 : 0), y, main[side > 0 ? 2 : 1]); g.set(ox + x + side, 1, skin[1]); g.set(ox + x + side, 2, skin[1]); return; }
    if (forward) { for (let y = 12; y < 18; y++) g.set(ox + x, y, main[1]); for (let i = 0; i < 4; i++) g.set(ox + x + side * (i + 1), 18, main[1]); g.set(ox + x + side * 5, 18, skin[1]); return; }
    for (let y = 12; y < 24; y++) { g.set(ox + x, y, side > 0 ? main[2] : main[1]); g.set(ox + x + (side > 0 ? 1 : -1) * 0, y, side > 0 ? main[2] : main[1]); }
    g.set(ox + x, 24, skin[1]); g.set(ox + x, 25, skin[2]);
  };
  arm(-1, pose === "cheer", pose === "hold");
  arm(1, pose === "wave" || pose === "cheer", pose === "point" || pose === "hold");
  // neck and head (head x 4..11, y 2..10)
  g.set(ox + 7, 11, skin[2]); g.set(ox + 8, 11, skin[2]);
  HEAD_S.forEach((row, j) => { for (let i = 0; i < 8; i++) if (row[i] === "#") g.set(ox + 4 + i, 2 + j, i >= 6 ? skin[2] : skin[1]); });
  g.set(ox + 3, 6, skin[1]); g.set(ox + 12, 6, skin[2]);
  const eye = OUTLINE;
  g.set(ox + 6, 6, eye); g.set(ox + 9, 6, eye);
  const m = look.mouth ?? "neutral";
  if (m === "grin" || m === "open") { g.set(ox + 7, 8, OUTLINE); g.set(ox + 8, 8, OUTLINE); } else if (m !== "frown") { g.set(ox + 7, 8, LIP); g.set(ox + 8, 8, LIP); if (m === "smile") { g.set(ox + 6, 8, LIP); } } else { g.set(ox + 7, 9, LIP); g.set(ox + 8, 9, LIP); }
  if (look.face === "beard") for (let x = 4; x <= 11; x++) { g.set(ox + x, 9, hair[1]); if (x > 4 && x < 11) g.set(ox + x, 10, hair[2]); }
  if (look.face === "stubble") { g.set(ox + 5, 9, hair[2]); g.set(ox + 10, 9, hair[2]); g.set(ox + 7, 10, hair[2]); }
  // hair, small
  const s = HAIR_SHAPES[look.hair];
  for (let y = 0; y < 30; y++) for (let x = 1; x < 15; x++) {
    const dx = x + 0.5 - 8, vol = s.vol * 0.55;
    const rx = 4.4 + vol + (s.bumpy ? 0.5 * Math.sin(Math.atan2(y - 5, dx) * 6) : 0), ry = 3.8 + vol;
    let on = (dx / rx) ** 2 + ((y + 0.5 - 5.2) / ry) ** 2 <= 1 && y + 0.5 < 4 + (s.line(dx * 1.4, x) - 9) * 0.5;
    const sideLen = 2 + Math.round((s.side - 9) * 0.55);
    if (Math.abs(dx) > 3 && Math.abs(dx) < 4.8 + vol && y >= 3 && y < 2 + sideLen) on = true;
    if (s.sidesOnly) on = Math.abs(dx) > 3 && Math.abs(dx) < 4.8 && y >= 4 && y <= 7;
    if (s.thin && y < 3 && (x + y) % 2 === 0) on = false;
    if (!on) continue;
    let col = dx > 2 ? hair[2] : dx < -1.5 && y < 3 ? hair[0] : hair[1];
    if (look.hairColor === "salt" && h2(x, y) < 0.35) col = hair[0];
    if (s.stipple) col = (x + y) % 2 ? hair[1] : hair[2];
    g.set(ox + x, y, col);
  }
  if (s.bun) { g.rect(hair[1], ox + 7, 0, 2, 1); }
  if (look.cap) { const c = cloth(look.cap, "black"); for (let y = 0; y < 4; y++) for (let x = 4; x <= 11; x++) if (!(y === 0 && (x === 4 || x === 11))) g.set(ox + x, y, x > 9 ? c[2] : c[1]); for (let x = 3; x <= 12; x++) g.set(ox + x, 4, c[0]); }
  if (look.glasses) {
    const f = look.glasses === "thin" ? METAL : OUTLINE;
    if (look.glasses === "shades") { g.set(ox + 5, 6, OUTLINE); g.set(ox + 6, 6, OUTLINE); g.set(ox + 9, 6, OUTLINE); g.set(ox + 10, 6, OUTLINE); g.set(ox + 7, 6, OUTLINE); g.set(ox + 8, 6, OUTLINE); }
    else { g.set(ox + 5, 6, f); g.set(ox + 7, 6, f); g.set(ox + 8, 6, f); g.set(ox + 10, 6, f); g.set(ox + 5, 5, f); g.set(ox + 6, 5, f); g.set(ox + 9, 5, f); g.set(ox + 10, 5, f); }
  }
  g.outline(OUTLINE);
  return g;
}

// ---------------------------------------------------------------- looks made from an id or a profile
const pick = <T,>(list: T[], h: number) => list[h % list.length];
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

/** A drawn look made up from an id: the same every time (talent and accounts without a cast entry). */
export function lookFromSeed(id: string): PixelLook {
  const h = hash(id), r = (k: number) => hash(id + ":" + k);
  const hairStyles: HairStyle[] = ["short", "messy", "curly", "crop", "receding", "swept", "combed", "long", "bob", "bun", "slick", "buzz", "bald", "thin"];
  const style = pick(hairStyles, r(1));
  const outfits: Outfit[] = ["suit", "hoodie", "tee", "blazer", "sweater", "shirt", "cardigan"];
  return {
    skin: h % 6,
    hair: style,
    hairColor: pick(["black", "darkbrown", "brown", "auburn", "blond", "grey", "black", "darkbrown"] as const, r(2)),
    eyes: pick(["dark", "dark", "blue", "green"] as const, r(3)),
    glasses: r(4) % 4 === 0 ? pick(["round", "square", "thin"] as const, r(5)) : undefined,
    face: r(6) % 6 === 0 && !["long", "bob", "bun"].includes(style) ? pick(["stubble", "beard", "mustache"] as const, r(7)) : undefined,
    outfit: pick(outfits, r(8)),
    color: pick(["navy", "charcoal", "blue", "green", "red", "brown", "plum", "grey", "tan"], r(9)),
    inner: "white",
    tie: r(10) % 3 === 0 ? pick(["red", "navy", "blue", "green"], r(11)) : undefined,
    build: pick(["slim", "average", "broad"] as const, r(12)),
    mouth: pick(["smile", "neutral", "smile", "grin", "smirk"] as const, r(13)),
    bg: pick(Object.keys(BGS), r(14)),
  };
}

// ---------------------------------------------------------------- images (cached data URLs) for <img>
const cache = new Map<string, string>();
export function portraitUrl(look: PixelLook, opts: { bg?: boolean } = {}): string {
  const key = JSON.stringify(look) + (opts.bg === false ? ":nobg" : "");
  const have = cache.get(key);
  if (have) return have;
  const g = paintPortrait(look, opts), c = document.createElement("canvas");
  c.width = 32; c.height = 32;
  g.blit(c.getContext("2d")!, 0, 0, 1);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
