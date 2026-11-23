// GreenCore HQ, Santa Clara (the GPU supplier): two triangular glass buildings with dark roofs, a grid of
// triangle skylights and green trim, on a lawn. Plot 10 x 7 (the pack hospital it replaces).
import { extrude, box, TILE } from "../src/geometry.mjs";

export default {
  id: "sg_greencore_hq",
  title: "GreenCore HQ (GPU supplier)",
  plot: [10, 7],
  build() {
    const W = 10 * TILE, D = 7 * TILE; // 35.5 x 24.85 m
    const h = 11.0;
    const walls = (len) => [
      { kind: "band", t: 0, h: 0.6, mat: "dark", lip: false },
      ...[1, 2].map((f) => ({ kind: "band", t: f * 3.6, h: 0.35, mat: "white", lip: false })),
      { kind: "band", t: h - 0.9, h: 0.9, mat: "green" },
    ];
    const tri = (pts) => extrude(pts, 0, h, { wall: "glass", top: "darkroof", decals: { s: walls(), e: walls(), n: walls(), w: walls() } });
    const rim = (pts, sky) => extrude(pts, h, h + 0.5, { wall: "green", top: "darkroof", topDecals: sky });
    const t1 = [[1.2, D - 1.6], [17.2, D - 1.6], [9.2, 2.0]];
    const t2 = [[18.3, 2.0], [34.3, 2.0], [26.3, D - 1.6]];
    const inset = (pts, k) => { const c = [pts.reduce((a, p) => a + p[0], 0) / 3, pts.reduce((a, p) => a + p[1], 0) / 3]; return pts.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); };
    return [
      ...box({ x: 0.3, y: 0.6, w: W - 0.6, d: D - 1.2, h: 0.1, wall: "grass", top: "grass" }),
      ...box({ x: 16.2, y: D - 5.0, w: 3.2, d: 4.6, h: 0.14, wall: "stone", top: "paving" }),
      ...tri(t1), ...rim(t1, [5, 8, 11].map((sx, i) => ({ kind: "grid", s: sx, t: 12 + (i % 2) * 2.5, w: 2.2, h: 2.2, cell: 1.1, mat: "glass", line: "green" }))),
      ...tri(t2), ...rim(t2, [6, 9, 12].map((sx, i) => ({ kind: "grid", s: sx, t: 2.5 + (i % 2) * 2.5, w: 2.2, h: 2.2, cell: 1.1, mat: "glass", line: "green" }))),
      // a green rooftop block on each roof (the plant rooms)
      ...extrude(inset(t1, 0.28), h + 0.5, h + 2.0, { wall: "green", top: "darkroof" }),
      ...extrude(inset(t2, 0.28), h + 0.5, h + 2.0, { wall: "green", top: "darkroof" }),
      // the glass bridge between them
      ...box({ x: 15.0, y: 9.0, w: 5.0, d: 3.0, z: 4.0, h: 3.2, wall: "glass", top: "darkroof", decals: { s: [{ kind: "band", t: 2.8, h: 0.4, mat: "green" }], e: [{ kind: "band", t: 2.8, h: 0.4, mat: "green" }] } }),
      // entrance canopy and doors on the south face of the west building
      ...box({ x: 7.0, y: D - 1.6, w: 4.4, d: 1.6, z: 3.0, h: 0.35, wall: "green", top: "darkroof" }),
      ...box({ x: 7.4, y: D - 0.3, w: 0.2, d: 0.2, z: 0.1, h: 2.9, wall: "steel" }),
      ...box({ x: 10.8, y: D - 0.3, w: 0.2, d: 0.2, z: 0.1, h: 2.9, wall: "steel" }),
    ];
  },
};
