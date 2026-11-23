// City Hall, San Francisco: a Beaux-Arts stone block with a columned centre, a pediment, a drum and a dome.
// Plot 7 x 7 (the pack university it replaces), facing the civic plaza to the south.
import { box, cylinder, dome, gable, TILE } from "../src/geometry.mjs";
import { windowRows, spread } from "../src/decals.mjs";

export default {
  id: "sg_city_hall",
  title: "City Hall",
  plot: [7, 7],
  build() {
    const P = 7 * TILE; // 24.85 m
    const x = 1.6, y = 3.2, w = P - 3.2, d = 16.6, h = 12.0;
    const cx = x + w / 2, cy = y + d / 2;
    const wing = (len) => [
      { kind: "band", t: 0, h: 2.2, mat: "stone", shift: -1 },
      ...windowRows({ floors: 1, t0: 0.6, floorH: 4, cols: spread(1.4, len - 1.4, Math.round(len / 2.2)), w: 0.9, h: 1.2, style: "pane", frame: "stone" }),
      ...windowRows({ floors: 2, t0: 3.2, floorH: 4.1, cols: spread(1.4, len - 1.4, Math.round(len / 2.2)), w: 1.1, h: 2.6, style: "tall", frame: "stone" }),
      { kind: "band", t: 2.2, h: 0.35, mat: "stone" },
      { kind: "band", t: h - 1.0, h: 1.0, mat: "stone", shift: 1 },
    ];
    const pw = 8.4; // the columned centre pavilion
    const parts = [
      // steps and plaza apron
      ...box({ x: x - 0.6, y: y + d, w: w + 1.2, d: 3.4, h: 0.15, wall: "stone", top: "paving" }),
      ...box({ x: cx - pw / 2 - 0.6, y: y + d, w: pw + 1.2, d: 2.4, h: 0.45, wall: "stone", top: "stone" }),
      ...box({ x: cx - pw / 2 - 0.3, y: y + d, w: pw + 0.6, d: 1.4, h: 0.85, wall: "stone", top: "stone" }),
      // main block
      ...box({ x, y, w, d, h, wall: "stone", top: "roof", decals: { s: wing(w), e: wing(d), n: wing(w), w: wing(d) } }),
      ...box({ x: x - 0.3, y: y - 0.3, w: w + 0.6, d: d + 0.6, z: h, h: 0.6, wall: "stone", top: "roof" }),
      // centre pavilion pushed forward, with columns and a pediment
      ...box({ x: cx - pw / 2, y: y + d - 0.6, w: pw, d: 1.6, h: h + 0.6, wall: "stone", top: "roof", decals: { s: [{ kind: "door", s: pw / 2 - 1.2, w: 2.4, h: 3.4, style: "wood" }, ...windowRows({ floors: 2, t0: 4.2, floorH: 4, cols: spread(1.6, pw - 1.6, 3), w: 1.3, h: 2.8, style: "arch", frame: "stone" })] } }),
      ...spread(cx - pw / 2 + 0.6, cx + pw / 2 - 0.6, 6).flatMap((c) => cylinder({ cx: c, cy: y + d + 1.4, r: 0.38, z: 0.85, h: h - 0.85 - 0.2, n: 8, wall: "white" })),
      ...box({ x: cx - pw / 2 - 0.2, y: y + d - 0.6, w: pw + 0.4, d: 2.6, z: h - 0.2, h: 0.9, wall: "stone", top: "stone" }),
      ...gable({ x: cx - pw / 2 - 0.2, y: y + d - 0.6, w: pw + 0.4, d: 2.6, z: h + 0.7, rise: 2.0, roof: "roof", wall: "stone", axis: "y", overhang: 0.1 }),
      // drum, dome and lantern
      ...cylinder({ cx, cy, r: 4.4, z: h + 0.6, h: 3.6, n: 20, wall: "stone", top: "roof", decals: spread(0.2, 1.5, 3).map((s) => ({ kind: "window", s, t: 0.8, w: 0.6, h: 2.0, style: "pane", frame: "stone", sill: false })) }),
      ...cylinder({ cx, cy, r: 4.0, z: h + 4.2, h: 0.6, n: 20, wall: "stone", top: "roof" }),
      ...dome({ cx, cy, r: 3.9, z: h + 4.8, n: 20, steps: 6, squash: 1.05, mat: "steel" }),
      ...cylinder({ cx, cy, r: 0.9, z: h + 4.8 + 4.0, h: 1.8, n: 10, wall: "stone", top: "yellow" }),
      ...dome({ cx, cy, r: 0.9, z: h + 4.8 + 5.8, n: 10, steps: 3, mat: "yellow" }),
      ...box({ x: cx - 0.08, y: cy - 0.08, w: 0.16, d: 0.16, z: h + 4.8 + 6.6, h: 1.2, wall: "yellow" }),
      // flag poles in front
      ...[-1, 1].flatMap((sgn) => box({ x: cx + sgn * 7.0, y: y + d + 2.6, w: 0.15, d: 0.15, z: 0.15, h: 6.5, wall: "steel" })),
      ...[-1, 1].flatMap((sgn) => box({ x: cx + sgn * 7.0 + 0.15, y: y + d + 2.6, w: 1.4, d: 0.05, z: 5.6, h: 0.9, wall: sgn < 0 ? "blue" : "red" })),
    ];
    return parts;
  },
};
