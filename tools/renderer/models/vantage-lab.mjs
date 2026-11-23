// Vantage Labs' site in Santa Clara (the map's "Valley Research Park"): a metal-clad compute plant,
// a big loading door, cooling fans on the roof and a transformer yard at the side. Plot 5 x 5.
import { box } from "../src/geometry.mjs";
import { spread } from "../src/decals.mjs";

export default {
  id: "sg_vantage_lab",
  title: "Rival lab: compute plant (Vantage Labs)",
  plot: [5, 5],
  build() {
    const x = 1.6, y = 1.8, w = 11.4, d = 13.6, h = 9.0;
    const stripe = { kind: "band", t: h - 1.6, h: 0.5, mat: "dark", lip: false };
    const front = [
      stripe,
      { kind: "roller", s: 1.2, w: 4.6, h: 4.6, frame: "steel" },
      { kind: "door", s: 7.0, w: 1.4, h: 2.4, style: "metal" },
      { kind: "panel", s: 6.6, t: 2.8, w: 3.6, h: 0.6, mat: "yellow" },
      ...spread(1.4, w - 1.4, 6).map((c) => ({ kind: "panel", s: c - 0.5, t: h - 3.2, w: 1.0, h: 0.8, mat: "glass" })),
    ];
    const side = [stripe, ...spread(1.5, d - 1.5, 7).map((c) => ({ kind: "panel", s: c - 0.5, t: h - 3.2, w: 1.0, h: 0.8, mat: "glass" })), { kind: "door", s: d - 3.0, w: 1.4, h: 2.4, style: "metal" }];
    const fans = (n, cw) => spread(1.4, cw - 1.4, n);
    return [
      ...box({ x: x - 0.6, y: y + d, w: w + 1.2, d: 2.6, h: 0.12, wall: "concrete", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "metal", top: "roof", decals: { s: front, e: side, n: side, w: side } }),
      // rooftop cooling: two rows of fan units
      ...[0, 1].flatMap((row) => box({ x: x + 1.0, y: y + 1.4 + row * 5.6, w: w - 2.0, d: 3.2, z: h, h: 1.4, wall: "steel", top: "steel", topDecals: fans(4, w - 2.0).map((c) => ({ kind: "fan", s: c, t: 1.6, r: 0.95 })) })),
      // transformer yard on the east side, behind a low fence
      ...box({ x: x + w + 0.6, y: y + 2.0, w: 2.4, d: 2.0, h: 2.4, wall: "steel", top: "steel", decals: { s: [{ kind: "panel", s: 0.4, t: 1.4, w: 1.6, h: 0.5, mat: "yellow" }] } }),
      ...box({ x: x + w + 0.6, y: y + 5.4, w: 2.4, d: 2.0, h: 2.4, wall: "steel", top: "steel", decals: { s: [{ kind: "panel", s: 0.4, t: 1.4, w: 1.6, h: 0.5, mat: "yellow" }] } }),
      ...box({ x: x + w + 3.3, y: y + 1.4, w: 0.15, d: 7.0, h: 1.6, wall: "steel" }),
      ...box({ x: x + w + 0.4, y: y + 8.3, w: 3.05, d: 0.15, h: 1.6, wall: "steel" }),
    ];
  },
};
