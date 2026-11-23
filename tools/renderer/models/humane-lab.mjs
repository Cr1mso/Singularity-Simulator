// Humane's lab in San Francisco (the map's "Northstar Lab" site): a calm glass office on Howard Street,
// stone base, glass floors above, a set-back top floor with a planted terrace. No name on it. Plot 5 x 5.
import { box } from "../src/geometry.mjs";

export default {
  id: "sg_humane_lab",
  title: "Rival lab: glass office on Howard Street (Humane)",
  plot: [5, 5],
  build() {
    const x = 2.0, y = 2.2, w = 13.2, d = 12.4, base = 4.2, h = 15.4;
    const glassFloors = (len) => [
      { kind: "band", t: 0, h: base, mat: "stone" },
      { kind: "panel", s: 0.8, t: 0.4, w: len - 1.6, h: base - 1.2, mat: "glass" },
      ...[1, 2, 3].map((f) => ({ kind: "band", t: base + (f - 1) * 3.7 + 3.4, h: 0.3, mat: "whitepanel", lip: false })),
    ];
    const front = [...glassFloors(w), { kind: "door", s: w / 2 - 1.4, w: 2.8, h: 2.8, style: "glass" }, { kind: "panel", s: w / 2 - 2.2, t: 2.9, w: 4.4, h: 0.3, mat: "white" }];
    return [
      ...box({ x: x - 0.8, y: y + d, w: w + 1.6, d: 2.0, h: 0.12, wall: "concrete", top: "paving" }),
      // stone base and glass tower
      ...box({ x, y, w, d, h, wall: "glass", top: "roof", decals: { s: front, e: glassFloors(d), n: glassFloors(w), w: glassFloors(d) } }),
      // set-back top floor
      ...box({ x: x + 2.0, y: y + 1.2, w: w - 4.0, d: d - 4.6, z: h, h: 3.4, wall: "glass", top: "roof", decals: { s: [{ kind: "band", t: 3.0, h: 0.4, mat: "whitepanel" }], e: [{ kind: "band", t: 3.0, h: 0.4, mat: "whitepanel" }] } }),
      // terrace: rail and planters
      ...box({ x, y: y + d - 0.3, w, d: 0.3, z: h, h: 0.9, wall: "glass", top: "steel" }),
      ...box({ x: x + w - 0.3, y, w: 0.3, d, z: h, h: 0.9, wall: "glass", top: "steel" }),
      ...[0, 1, 2].map((i) => box({ x: x + 1.0 + i * 3.6, y: y + d - 2.4, w: 2.6, d: 1.0, z: h, h: 0.7, wall: "wood", top: "hedge" })).flat(),
      ...box({ x: x + w - 2.2, y: y + 1.6, w: 1.0, d: 2.8, z: h, h: 0.7, wall: "wood", top: "hedge" }),
      // white fins on the corners
      ...box({ x: x - 0.25, y: y + d - 0.3, w: 0.5, d: 0.55, h: h + 0.4, wall: "white" }),
      ...box({ x: x + w - 0.3, y: y + d - 0.3, w: 0.55, d: 0.55, h: h + 0.4, wall: "white" }),
      ...box({ x: x + w - 0.3, y: y - 0.25, w: 0.55, d: 0.5, h: h + 0.4, wall: "white" }),
    ];
  },
};
