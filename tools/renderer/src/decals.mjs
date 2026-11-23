// Decals: windows, doors, signs, bands and roof fittings painted onto a face in its own frame.
// Positions are in metres from the face's bottom-left corner seen from outside (s right, t up).
// Painting works on texels (9 per metre, the pack scale). Each painter returns a palette name or null.
import { MATERIALS, shadeOf } from "./materials.mjs";

// 3x5 capitals and digits (the same shapes as the game's cutscene font).
const FONT = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", 0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
  4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111",
  9: "111101111001110", " ": "000000000000000", "-": "000000111000000", ".": "000000000000010", "&": "010101010101011",
};
export const TEXEL = 9; // texels per metre
const T = (m) => Math.round(m * TEXEL);
const lv = (mat, level) => shadeOf(mat, level, 0, 0);
const plainShade = (mat, level) => { const m = MATERIALS[mat]; return level >= 4 ? m.hi : m.shades[Math.max(0, Math.min(3, level))]; };

/** Paint the decals of a face at texel (x, y) (y up). level: the face's light level 0-3. Returns a palette name or null. */
export function paintDecals(decals, x, y, level) {
  let out = null;
  for (const d of decals) {
    const c = PAINTERS[d.kind]?.(d, x, y, level);
    if (c) out = c;
  }
  return out;
}

function inRect(d, x, y) {
  const x0 = T(d.s), y0 = T(d.t ?? 0), x1 = x0 + Math.max(1, T(d.w)), y1 = y0 + Math.max(1, T(d.h));
  if (x < x0 || x >= x1 || y < y0 || y >= y1) return null;
  return { x0, y0, x1, y1, ix: x - x0, iy: y - y0, w: x1 - x0, h: y1 - y0 };
}
function glassAt(r, level, x, y) {
  const glint = (((r.ix - r.iy) % 11) + 11) % 11;
  if (glint === 0 || (glint === 1 && level >= 2)) return "glass2";
  return level >= 2 ? "glass1" : "glass0";
}

const PAINTERS = {
  // a framed window; style: "sash" (2x2 panes), "pane" (one), "grid" (3 across), "tall" (2 across, 3 up), "arch"
  window(d, x, y, level) {
    const r = inRect(d, x, y);
    const frame = d.frame ?? "trim";
    if (!r) {
      // the sill: one texel under the window, a texel wider each side
      const x0 = T(d.s), y0 = T(d.t ?? 0), x1 = x0 + T(d.w);
      if (d.sill !== false && y === y0 - 1 && x >= x0 - 1 && x <= x1) return plainShade(frame, level + 1);
      return null;
    }
    if (d.style === "arch") {
      const rad = r.w / 2, cy = r.h - rad;
      if (r.iy >= cy) {
        const dx = r.ix + 0.5 - rad, dy = r.iy + 0.5 - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > rad) return null;
        if (dist > rad - 1.2) return plainShade(frame, level + (dx < 0 ? 1 : 0));
        if (Math.abs(dx) < 0.6) return plainShade(frame, level);
        return glassAt(r, level, x, y);
      }
    }
    const edge = r.ix === 0 || r.ix === r.w - 1 || r.iy === 0 || r.iy === r.h - 1;
    if (edge) return plainShade(frame, level + (r.ix === 0 || r.iy === r.h - 1 ? 1 : 0));
    const style = d.style ?? "sash";
    const midX = Math.floor(r.w / 2), midY = Math.floor(r.h / 2);
    if (style === "sash" && (r.ix === midX || r.iy === midY)) return plainShade(frame, level);
    if (style === "grid" && (r.ix % Math.max(3, Math.round(r.w / 3)) === 0 || r.iy === midY)) return plainShade(frame, level);
    if (style === "tall" && (r.ix === midX || r.iy % Math.max(3, Math.round(r.h / 3)) === 0)) return plainShade(frame, level);
    return glassAt(r, level, x, y);
  },
  // a door; style: "glass" (double glass doors), "wood", "metal"
  door(d, x, y, level) {
    const r = inRect({ ...d, t: d.t ?? 0 }, x, y);
    if (!r) return null;
    const frame = d.frame ?? "steel";
    if (r.ix === 0 || r.ix === r.w - 1 || r.iy === r.h - 1) return plainShade(frame, level + (r.ix === 0 ? 1 : 0));
    if (d.style === "glass") { if (r.ix === Math.floor(r.w / 2)) return plainShade(frame, level); return glassAt(r, level, x, y); }
    if (d.style === "metal") return r.iy === Math.floor(r.h / 2) ? plainShade("steel", level + 1) : plainShade("steel", level);
    // wood: panels and a knob
    if (r.ix === r.w - 3 && r.iy === Math.floor(r.h / 2)) return "yellow3";
    return plainShade("wood", level - ((r.ix === 1 || r.ix === r.w - 2 || r.iy === 1 || r.iy === Math.floor(r.h / 2)) ? 1 : 0));
  },
  // a roller shutter (loading door)
  roller(d, x, y, level) {
    const r = inRect({ ...d, t: d.t ?? 0 }, x, y);
    if (!r) return null;
    if (r.ix === 0 || r.ix === r.w - 1 || r.iy === r.h - 1) return plainShade(d.frame ?? "trim", level);
    return r.iy % 2 === 0 ? plainShade("steel", level - 1) : plainShade("steel", level);
  },
  // a sign board with text in the 3x5 font
  sign(d, x, y, level) {
    const r = inRect(d, x, y);
    if (!r) return null;
    const bg = d.bg ?? "red", fg = d.fg ?? "cream_hi";
    if (r.ix === 0 || r.ix === r.w - 1 || r.iy === 0 || r.iy === r.h - 1) return plainShade(d.border ?? bg, level - 1);
    const k = d.scale ?? 1, text = (d.text ?? "").toUpperCase(), tw = (text.length * 4 - 1) * k, th = 5 * k;
    const ox = Math.floor((r.w - tw) / 2), oy = Math.floor((r.h - th) / 2);
    const gx = Math.floor((r.ix - ox) / k), gy = 4 - Math.floor((r.iy - oy) / k);
    if (r.ix - ox >= 0 && r.ix - ox < tw && r.iy - oy >= 0 && r.iy - oy < th && gx % 4 !== 3) {
      const g = FONT[text[Math.floor(gx / 4)]] ?? FONT[" "];
      if (g[gy * 3 + (gx % 4)] === "1") return fg;
    }
    return plainShade(bg, level);
  },
  // a horizontal band across the whole face (cornice, floor line, stripe of colour)
  band(d, x, y, level) {
    const y0 = T(d.t), y1 = y0 + Math.max(1, T(d.h));
    if (y < y0 || y >= y1) return null;
    if (d.s !== undefined && (x < T(d.s) || x >= T(d.s) + T(d.w))) return null;
    const top = y === y1 - 1 && d.lip !== false;
    return shadeOf(d.mat, level + (top ? 1 : 0) + (d.shift ?? 0), x, y);
  },
  // a rectangle of another material (a panel, a pilaster, a glass curtain)
  panel(d, x, y, level) {
    const r = inRect(d, x, y);
    if (!r) return null;
    if (d.edge && (r.ix === 0 || r.ix === r.w - 1)) return plainShade(d.edge, level);
    return shadeOf(d.mat, level + (d.shift ?? 0), x, y);
  },
  // vertical strips (pilasters, columns painted on a wall)
  pilasters(d, x, y, level) {
    const y0 = T(d.t ?? 0), y1 = y0 + T(d.h);
    if (y < y0 || y >= y1) return null;
    const every = T(d.every), w = Math.max(1, T(d.w)), off = T(d.s ?? 0);
    const k = (((x - off) % every) + every) % every;
    if (k >= w) return null;
    return shadeOf(d.mat, level + (k === 0 ? 1 : 0), x, y);
  },
  // round fan or vent seen from above (on a flat top: s east, t south... in face texels)
  fan(d, x, y, level) {
    const cx = T(d.s), cy = T(d.t), r = T(d.r);
    const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (dist > r) return null;
    if (dist > r - 1) return lv("steel", level);
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    return Math.abs(Math.sin(a * 2)) < 0.3 ? lv("steel", level - 1) : "grey1";
  },
  // a grid of lines (solar panels, skylights) on a top
  grid(d, x, y, level) {
    const r = inRect(d, x, y);
    if (!r) return null;
    const line = r.ix % T(d.cell) === 0 || r.iy % T(d.cell) === 0 || r.ix === r.w - 1 || r.iy === r.h - 1;
    return line ? plainShade(d.line ?? "steel", level) : shadeOf(d.mat, level, x, y);
  },
};

/** Helpers to lay out windows. floors: number; first at t0, each floorH apart; cols: centres in metres from s=0. */
export function windowRows({ floors, t0, floorH, cols, w, h, style = "sash", frame, skip = () => false }) {
  const out = [];
  for (let f = 0; f < floors; f++)
    cols.forEach((c, i) => { if (!skip(f, i)) out.push({ kind: "window", s: c - w / 2, t: t0 + f * floorH, w, h, style, frame }); });
  return out;
}
export const spread = (from, to, n) => (n === 1 ? [(from + to) / 2] : Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1)));
