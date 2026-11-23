// Bastion's site in Santa Clara: a plain pale stone block with narrow frosted windows, no sign, a guard booth
// and a gate. It looks like nothing is going on. Plot 5 x 5.
import { box } from "../src/geometry.mjs";
import { spread } from "../src/decals.mjs";

export default {
  id: "sg_bastion_lab",
  title: "Rival lab: the quiet block (Bastion)",
  plot: [5, 5],
  build() {
    const x = 2.4, y = 1.6, w = 12.0, d = 11.6, h = 10.8;
    const slits = (len) => [
      ...[1.2, 4.8, 8.4].flatMap((t) => spread(1.6, len - 1.6, 6).map((c) => ({ kind: "window", s: c - 0.3, t, w: 0.6, h: 2.2, style: "pane", frame: "white", sill: false }))),
      { kind: "band", t: h - 0.5, h: 0.5, mat: "white" },
    ];
    const front = slits(w).filter((dd) => !(dd.t < 2 && Math.abs(dd.s + 0.3 - w / 2) < 1.5));
    front.push({ kind: "door", s: w / 2 - 0.9, w: 1.8, h: 2.6, style: "metal" }, { kind: "panel", s: w / 2 - 1.5, t: 2.7, w: 3.0, h: 0.2, mat: "dark" });
    return [
      ...box({ x: x - 0.6, y: y + d, w: w + 1.2, d: 2.4, h: 0.12, wall: "concrete", top: "paving" }),
      ...box({ x, y, w, d, h, wall: "limestone", top: "roof", decals: { s: front, e: slits(d), n: slits(w), w: slits(d) } }),
      ...box({ x: x - 0.15, y: y - 0.15, w: w + 0.3, d: d + 0.3, z: h, h: 0.3, wall: "white", top: "roof" }),
      ...box({ x: x + 3.0, y: y + 3.0, w: 5.0, d: 4.0, z: h, h: 1.6, wall: "white", top: "roof" }),
      // guard booth and gate arm at the front
      ...box({ x: x + w - 1.6, y: y + d + 0.4, w: 1.6, d: 1.4, z: 0.12, h: 2.4, wall: "white", top: "dark", decals: { s: [{ kind: "window", s: 0.3, t: 1.0, w: 1.0, h: 0.9, style: "pane", frame: "white" }], w: [{ kind: "window", s: 0.3, t: 1.0, w: 0.8, h: 0.9, style: "pane", frame: "white" }] } }),
      ...box({ x: x + 3.0, y: y + d + 1.7, w: w - 4.8, d: 0.15, z: 0.9, h: 0.15, wall: "red" }),
      ...box({ x: x + w - 2.0, y: y + d + 1.6, w: 0.3, d: 0.3, z: 0.12, h: 1.1, wall: "dark" }),
    ];
  },
};
