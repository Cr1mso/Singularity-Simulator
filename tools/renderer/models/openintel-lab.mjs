// OpenIntelligence's lab in San Francisco (the map's "OpenMind Lab" site): an old three-storey brick trunk factory
// in the Mission, arched windows on the top floor, a faded painted sign on the side, a water tank on stilts.
// No lab name on the building: who occupies it changes with the game date. Plot 5 x 5.
import { box, cylinder, hip } from "../src/geometry.mjs";
import { windowRows, spread } from "../src/decals.mjs";

export default {
  id: "sg_openintel_lab",
  title: "Rival lab: old trunk factory (OpenIntelligence)",
  plot: [5, 5],
  build() {
    const x = 1.8, y = 2.0, w = 13.6, d = 12.6, h = 12.6;
    const facade = (len) => [
      ...windowRows({ floors: 2, t0: 1.0, floorH: 3.8, cols: spread(1.5, len - 1.5, 5), w: 1.6, h: 2.4, style: "tall" }),
      ...windowRows({ floors: 1, t0: 8.6, floorH: 4, cols: spread(1.5, len - 1.5, 5), w: 1.6, h: 2.8, style: "arch" }),
      { kind: "band", t: 3.9, h: 0.3, mat: "stone" },
      { kind: "band", t: 7.8, h: 0.3, mat: "stone" },
      { kind: "band", t: h - 0.7, h: 0.7, mat: "stone" },
      { kind: "pilasters", s: 0, every: len / 4.2, w: 0.35, h: h, mat: "brick", shift: -1 },
    ];
    const front = facade(w).filter((dd) => !(dd.kind === "window" && dd.t < 2 && Math.abs(dd.s + 0.8 - w / 2) < 2.5));
    front.push({ kind: "door", s: w / 2 - 1.3, w: 2.6, h: 3.0, style: "glass" }, { kind: "panel", s: w / 2 - 1.8, t: 3.0, w: 3.6, h: 0.5, mat: "dark" });
    const east = [...facade(d), { kind: "sign", s: 1.2, t: 8.5, w: d - 2.4, h: 2.6, text: "TRUNK FACTORY", bg: "brick", fg: "cream2", border: "brick", scale: 1 }];
    // the painted ghost sign sits above the top-floor windows on the east wall
    east.splice(east.findIndex((dd) => dd.kind === "window" && dd.style === "arch"), 0);
    return [
      ...box({ x: x - 0.6, y: y + d, w: w + 1.2, d: 1.8, h: 0.12, wall: "concrete", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "brick", top: "roof", decals: { s: front, e: east.filter((dd) => !(dd.kind === "window" && dd.style === "arch")), n: facade(w), w: facade(d) } }),
      ...box({ x: x - 0.2, y: y - 0.2, w: w + 0.4, d: d + 0.4, z: h, h: 0.35, wall: "stone", top: "roof" }),
      // water tank on stilts
      ...[0, 1].flatMap((i) => [0, 1].flatMap((j) => box({ x: x + 2.0 + i * 2.2, y: y + 2.0 + j * 2.2, w: 0.25, d: 0.25, z: h, h: 2.6, wall: "dark" }))),
      ...box({ x: x + 1.8, y: y + 1.8, w: 2.8, d: 2.8, z: h + 2.6, h: 0.25, wall: "wood" }),
      ...cylinder({ cx: x + 3.2, cy: y + 3.2, r: 1.5, z: h + 2.85, h: 2.6, n: 14, wall: "wood", top: "wood" }),
      ...hip({ x: x + 1.7, y: y + 1.7, w: 3.0, d: 3.0, z: h + 5.45, rise: 0.9, roof: "shingle", overhang: 0 }),
      // skylight and plant room
      ...box({ x: x + 7.0, y: y + 5.0, w: 4.4, d: 2.6, z: h, h: 0.8, wall: "steel", top: "glass" }),
      ...box({ x: x + 8.5, y: y + 9.0, w: 3.0, d: 2.0, z: h, h: 1.4, wall: "steel", top: "steel", topDecals: [{ kind: "fan", s: 1.5, t: 1.0, r: 0.7 }] }),
    ];
  },
};
