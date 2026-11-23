// Mayfield University's main hall, Santa Clara: a sandstone hall with an arcade of round arches,
// red clay tile roofs and a bell tower at one end, on a lawn with a path. Plot 7 x 7.
import { box, gable, hip, TILE } from "../src/geometry.mjs";
import { windowRows, spread } from "../src/decals.mjs";

export default {
  id: "sg_mayfield_hall",
  title: "Mayfield University main hall",
  plot: [7, 7],
  build() {
    const P = 7 * TILE;
    const x = 1.4, y = 4.0, w = 19.0, d = 9.6, h = 8.2;
    const arcade = (len) => [
      ...spread(1.4, len - 1.4, Math.round(len / 2.4)).map((c) => ({ kind: "window", s: c - 0.9, t: 0, w: 1.8, h: 3.4, style: "arch", frame: "stone", sill: false })),
      { kind: "band", t: 3.8, h: 0.3, mat: "stone", shift: 1 },
      ...windowRows({ floors: 1, t0: 4.8, floorH: 4, cols: spread(1.4, len - 1.4, Math.round(len / 2.4)), w: 1.0, h: 2.0, style: "sash", frame: "trim" }),
    ];
    const tower = { x: x + w - 4.4, y: y + d - 4.6, w: 4.4, d: 4.4, h: 15.5 };
    return [
      // lawn and a path to the door
      ...box({ x: 0.4, y: y + d, w: P - 0.8, d: P - y - d - 0.4, h: 0.1, wall: "grass", top: "grass" }),
      ...box({ x: x + 6.6, y: y + d, w: 2.6, d: P - y - d - 0.4, h: 0.14, wall: "stone", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "stucco", top: "roof", decals: { s: arcade(w), e: arcade(d), n: arcade(w), w: arcade(d) } }),
      ...gable({ x, y, w, d, z: h, rise: 3.0, roof: "clay", wall: "stucco", axis: "x", overhang: 0.5 }),
      // the bell tower
      ...box({ ...tower, wall: "stucco", top: "roof", decals: {
        s: [{ kind: "window", s: 1.4, t: 12.0, w: 1.6, h: 2.6, style: "arch", frame: "stone", sill: false }, { kind: "window", s: 1.6, t: 6.0, w: 1.2, h: 1.8, style: "sash" }, { kind: "band", t: 11.2, h: 0.35, mat: "stone", shift: 1 }],
        e: [{ kind: "window", s: 1.4, t: 12.0, w: 1.6, h: 2.6, style: "arch", frame: "stone", sill: false }, { kind: "band", t: 11.2, h: 0.35, mat: "stone", shift: 1 }],
        n: [], w: [],
      } }),
      ...hip({ x: tower.x, y: tower.y, w: tower.w, d: tower.d, z: tower.h, rise: 2.4, roof: "clay", overhang: 0.4 }),
      // a lower wing to the west with its own roof
      ...box({ x: x - 0.2, y: y + 1.0, w: 5.2, d: d - 2.0, z: 0, h: 5.0, wall: "stucco", top: "roof" }),
      // entrance porch with a pediment
      ...box({ x: x + 6.4, y: y + d, w: 3.0, d: 1.4, h: 4.0, wall: "stone", top: "roof", decals: { s: [{ kind: "window", s: 0.5, t: 0, w: 2.0, h: 3.4, style: "arch", frame: "stone", sill: false }] } }),
      ...gable({ x: x + 6.4, y: y + d - 0.2, w: 3.0, d: 1.6, z: 4.0, rise: 1.2, roof: "clay", wall: "stone", axis: "y", overhang: 0.15 }),
      // two palms' worth of hedges along the lawn
      ...[2.0, 13.0, 17.0].flatMap((px) => box({ x: x + px, y: y + d + 1.2, w: 2.2, d: 1.0, z: 0.1, h: 0.9, wall: "hedge", top: "hedge" })),
    ];
  },
};
