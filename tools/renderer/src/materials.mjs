// Materials: a ramp of palette shades (dark to light, four lighting levels 0-3) plus a highlight, and a pixel texture.
// Textures work in face texels: 9 per metre, the pack's scale, so one texel is one screen pixel along a wall.
// A texture returns a change of level (-1 darker, +1 lighter) for a texel, or a palette name to use directly.
const h2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const TEXTURES = {
  plain: () => 0,
  // running bond: 2-texel courses, 4-texel bricks, darker mortar, a few lighter bricks
  brick: (x, y) => {
    const course = Math.floor(y / 2);
    if (((y % 2) + 2) % 2 === 0) return -1;
    if ((((x + (course % 2) * 2) % 4) + 4) % 4 === 0) return -1;
    return h2(Math.floor((x + (course % 2) * 2) / 4), course) < 0.12 ? 1 : 0;
  },
  // stone blocks (ashlar): 4-texel courses, 9-texel blocks
  block: (x, y) => {
    const course = Math.floor(y / 4);
    if (((y % 4) + 4) % 4 === 0) return -1;
    if ((((x + (course % 2) * 4) % 9) + 9) % 9 === 0) return -1;
    return 0;
  },
  stucco: (x, y) => (h2(x, y) < 0.05 ? -1 : 0),
  siding: (x, y) => (((y % 3) + 3) % 3 === 0 ? -1 : 0),
  panel: (x, y) => ((((x % 12) + 12) % 12 === 0 || (((y % 9) + 9) % 9 === 0)) ? -1 : 0),
  ribs: (x) => ((((x % 3) + 3) % 3 === 0) ? -1 : 0),
  // flat roofs: long seams across the roof
  seams: (x, y) => ((((x + y) % 7) + 7) % 7 === 0 ? -1 : 0),
  shingle: (x, y) => {
    const row = Math.floor(y / 2);
    if (((y % 2) + 2) % 2 === 0) return -1;
    return (((x + (row % 2) * 2) % 5) + 5) % 5 === 0 ? -1 : 0;
  },
  tile: (x, y) => {
    const row = Math.floor(y / 2);
    if (((y % 2) + 2) % 2 === 0) return -1;
    return (((x + row) % 3) + 3) % 3 === 0 ? 1 : 0;
  },
  curtain: (x, y) => ((((x % 6) + 6) % 6 === 0 || (((y % 9) + 9) % 9 === 0)) ? -2 : ((x + y) % 11 === 0 ? 1 : 0)),
  grass: (x, y) => (h2(x, y) < 0.18 ? -1 : h2(y, x) < 0.1 ? 1 : 0),
};

const M = (shades, hi, tex = "plain", extra = {}) => ({ shades, hi, tex, ...extra });
export const MATERIALS = {
  brick: M(["brick0", "brick1", "brick2", "brick3"], "brick_hi", "brick"),
  clay: M(["brick0", "brick1", "brick2", "brick3"], "brick_hi", "tile"),
  stone: M(["cream0", "cream1", "cream2", "cream3"], "cream_hi", "block"),
  stucco: M(["cream0", "cream1", "cream2", "cream3"], "cream_hi", "stucco"),
  limestone: M(["white0", "white1", "white2", "white3"], "white_hi", "block"),
  trim: M(["cream0", "cream1", "cream2", "cream3"], "cream_hi", "plain"),
  white: M(["white0", "white1", "white2", "white3"], "white_hi", "stucco"),
  whitepanel: M(["white0", "white1", "white2", "white3"], "white_hi", "panel"),
  concrete: M(["grey2", "grey3", "grey4", "chrome2"], "chrome3", "stucco"),
  roof: M(["grey1", "grey2", "grey2", "grey3"], "grey4", "seams"),
  darkroof: M(["tar1", "tar2", "grey1", "grey2"], "grey3", "seams"),
  metal: M(["chrome0", "chrome1", "chrome2", "chrome3"], "chrome_hi", "ribs"),
  steel: M(["chrome0", "chrome1", "chrome2", "chrome3"], "chrome_hi", "plain"),
  glass: M(["glass0", "glass1", "glass2", "glass3"], "chrome3", "curtain"),
  siding: M(["siding0", "siding1", "siding2", "siding3"], "siding3", "siding"),
  wood: M(["wood0", "wood1", "wood2", "wood3"], "wood_hi", "siding"),
  shingle: M(["shingle0", "shingle1", "shingle2", "shingle3"], "shingle3", "shingle"),
  green: M(["leaf0", "leaf1", "leaf2", "leaf3"], "leaf_hi", "plain"),
  grass: M(["grass0", "grass1", "grass2", "leaf1"], "leaf2", "grass"),
  hedge: M(["leaf0", "leaf1", "leaf2", "leaf3"], "leaf_hi", "grass"),
  paving: M(["grey2", "grey3", "grey4", "chrome1"], "chrome2", "block"),
  red: M(["red0", "red1", "red2", "red3"], "red_hi", "plain"),
  blue: M(["blue0", "blue1", "blue2", "blue3"], "blue_hi", "plain"),
  yellow: M(["yellow0", "yellow1", "yellow2", "yellow3"], "yellow_hi", "plain"),
  pink: M(["pink0", "pink1", "pink2", "pink3"], "pink_hi", "plain"),
  dark: M(["grey0", "grey1", "grey2", "grey3"], "grey4", "plain"),
  solar: M(["blue0", "blue1", "blue1", "blue2"], "glass3", "panel"),
};

export function shadeOf(mat, level, tx, ty) {
  const m = MATERIALS[mat];
  if (!m) throw new Error("Unknown material " + mat);
  const d = TEXTURES[m.tex](tx, ty);
  if (typeof d === "string") return d;
  const l = level + d;
  if (l >= 4) return m.hi;
  return m.shades[Math.max(0, Math.min(3, l))];
}
export function rampOf(mat) { return MATERIALS[mat]; }
