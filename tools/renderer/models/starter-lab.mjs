// The player's starter lab: a two-storey brick workshop South of Market, turned into a small AI lab.
// Glass doors and a sign at the front, a roller door for GPU deliveries at the side, air conditioning on the roof.
// Plot 5 x 5 tiles (same as the pack warehouse it replaces in the city, so the layout does not move).
import { box, cylinder, TILE } from "../src/geometry.mjs";
import { windowRows, spread } from "../src/decals.mjs";

export default {
  id: "sg_starter_lab",
  title: "Starter lab (player)",
  plot: [5, 5],
  build() {
    const x = 2.2, y = 2.6, w = 12.4, d = 11.6, h = 8.4;
    const front = [
      ...windowRows({ floors: 1, t0: 5.0, floorH: 4, cols: spread(1.6, w - 1.6, 5), w: 1.5, h: 2.0, style: "sash" }),
      { kind: "panel", s: 0.6, t: 0.3, w: 7.0, h: 3.2, mat: "glass" },
      { kind: "door", s: 2.6, w: 2.2, h: 2.6, style: "glass" },
      { kind: "sign", s: 0.9, t: 3.5, w: 6.4, h: 1.4, text: "LAB", scale: 2, bg: "dark", fg: "neon_green" },
      { kind: "window", s: 8.6, t: 1.2, w: 1.5, h: 2.0, style: "sash" },
      { kind: "window", s: 10.6, t: 1.2, w: 1.2, h: 2.0, style: "sash" },
      { kind: "band", t: 4.3, h: 0.25, mat: "trim" },
      { kind: "band", t: h - 0.5, h: 0.5, mat: "trim" },
    ];
    const side = [
      ...windowRows({ floors: 2, t0: 1.2, floorH: 3.8, cols: spread(1.8, d - 4.8, 3), w: 1.4, h: 2.0, style: "sash" }),
      { kind: "roller", s: d - 3.8, w: 3.0, h: 3.0 },
      { kind: "band", t: 4.3, h: 0.25, mat: "trim" },
      { kind: "band", t: h - 0.5, h: 0.5, mat: "trim" },
    ];
    return [
      // concrete apron and the loading bay
      ...box({ x: x - 0.8, y: y + d, w: w + 1.6, d: 2.4, h: 0.12, wall: "concrete", top: "paving" }),
      ...box({ x: x + w, y: y + 1.0, w: 2.2, d: d - 1.0, h: 0.12, wall: "concrete", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "brick", top: "roof", decals: { s: front, e: side, n: side, w: side } }),
      // parapet cap
      ...box({ x: x - 0.15, y: y - 0.15, w: w + 0.3, d: 0.4, z: h, h: 0.5, wall: "trim" }),
      ...box({ x: x - 0.15, y: y + d - 0.25, w: w + 0.3, d: 0.4, z: h, h: 0.5, wall: "trim" }),
      ...box({ x: x - 0.15, y: y - 0.15, w: 0.4, d: d + 0.3, z: h, h: 0.5, wall: "trim" }),
      ...box({ x: x + w - 0.25, y: y - 0.15, w: 0.4, d: d + 0.3, z: h, h: 0.5, wall: "trim" }),
      // rooftop: two AC units, a server-room vent stack and a dish mast
      ...box({ x: x + 1.5, y: y + 1.8, w: 2.6, d: 1.8, z: h, h: 1.3, wall: "steel", top: "steel", topDecals: [{ kind: "fan", s: 1.3, t: 0.9, r: 0.7 }] }),
      ...box({ x: x + 5.0, y: y + 1.8, w: 2.6, d: 1.8, z: h, h: 1.3, wall: "steel", top: "steel", topDecals: [{ kind: "fan", s: 1.3, t: 0.9, r: 0.7 }] }),
      ...cylinder({ cx: x + w - 2.4, cy: y + d - 3.0, r: 0.55, z: h, h: 2.2, n: 10, wall: "metal", top: "dark" }),
      ...box({ x: x + w - 3.2, y: y + 2.2, w: 0.25, d: 0.25, z: h, h: 4.2, wall: "steel" }),
      ...box({ x: x + w - 3.9, y: y + 2.0, w: 1.6, d: 0.2, z: h + 3.4, h: 1.0, wall: "white" }),
    ];
  },
};
export { TILE };
