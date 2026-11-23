// Moodol's campus in Santa Clara: low white buildings under a long canopy roof of overlapping solar and glass
// "scales", a lawn, bikes in four bright colours. Plot 7 x 7 (the pack university it replaces).
import { box, gable, TILE } from "../src/geometry.mjs";
import { spread } from "../src/decals.mjs";

export default {
  id: "sg_moodol_campus",
  title: "Rival lab: canopy campus (Moodol)",
  plot: [7, 7],
  build() {
    const P = 7 * TILE;
    const x = 1.4, y = 3.0, w = P - 2.8, d = 12.4, h = 7.4;
    const front = [
      { kind: "panel", s: 0.6, t: 0.3, w: w - 1.2, h: 2.8, mat: "glass" },
      { kind: "panel", s: 0.6, t: 3.8, w: w - 1.2, h: 2.4, mat: "glass" },
      { kind: "band", t: 3.2, h: 0.5, mat: "white", lip: false },
      { kind: "door", s: w / 2 - 1.4, w: 2.8, h: 2.6, style: "glass" },
      // four small bright tiles by the door: a nod, not a logo
      ...["blue", "red", "yellow", "green"].map((mat, i) => ({ kind: "panel", s: w / 2 + 2.0 + i * 0.55, t: 2.2, w: 0.45, h: 0.45, mat })),
    ];
    const side = [{ kind: "panel", s: 0.6, t: 0.3, w: d - 1.2, h: 2.8, mat: "glass" }, { kind: "band", t: 3.2, h: 0.5, mat: "white", lip: false }, { kind: "panel", s: 0.6, t: 3.8, w: d - 1.2, h: 2.4, mat: "glass" }];
    const bays = 6, bw = w / bays;
    return [
      ...box({ x: 0.3, y: y + d, w: P - 0.6, d: P - y - d - 0.3, h: 0.1, wall: "grass", top: "grass" }),
      ...box({ x: x + w / 2 - 1.6, y: y + d, w: 3.2, d: P - y - d - 0.3, h: 0.14, wall: "stone", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "white", top: "roof", decals: { s: front, e: side, n: side, w: side } }),
      // the canopy: a row of shallow tents, alternating solar and glass scales
      ...Array.from({ length: bays }, (_, i) => gable({ x: x + i * bw, y: y - 0.4, w: bw, d: d + 0.8, z: h, rise: 1.6, roof: i % 2 ? "glass" : "solar", wall: "white", axis: "y", overhang: 0.2 })).flat(),
      // bike racks in four colours
      ...spread(2.0, 9.0, 8).map((bx, i) => box({ x: bx, y: y + d + 1.4, w: 0.6, d: 0.15, z: 0.1, h: 0.6, wall: ["blue", "red", "yellow", "green"][i % 4] })).flat(),
      // round seating on the lawn
      ...[14.5, 19.0].flatMap((bx) => box({ x: bx, y: y + d + 3.0, w: 2.4, d: 2.4, z: 0.1, h: 0.45, wall: "wood", top: "wood" })),
    ];
  },
};
