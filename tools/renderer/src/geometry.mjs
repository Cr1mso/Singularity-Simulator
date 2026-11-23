// Building parts as simple 3D solids. Units: metres. X east, Y south, Z up; the origin is the north-west corner
// of the plot at ground level (the plot is W x D tiles of 3.55 m in the building's "facing south" pose).
// Every solid is a list of planar convex faces. A face knows its material, its outward normal, and a local frame
// (s along the face, t up it) in which windows, doors and signs ("decals") are placed.
//
// Wall sides are named from the building's own point of view in its south pose: "s" is the front (main facade),
// "e" its right side as you face it... no: "e" is the side facing east, "n" the back, "w" the side facing west.
export const TILE = 3.55;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const v3 = { sub, cross, dot, norm };

/** A face from its corner points, counter-clockwise seen from outside. side: "s"|"e"|"n"|"w"|"top"|... for decals. */
export function face(points, { mat, side = null, decals = [], kind = null, catcher = false, noShadow = false, solid = 0 } = {}) {
  const n = norm(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  let s, t;
  if (Math.abs(n[2]) > 0.999) { s = [1, 0, 0]; t = [0, 1, 0]; } // flat: s east, t south
  else {
    s = norm(cross(n, [0, 0, 1])); // horizontal, left to right seen from outside
    t = cross(s, n); // up the face
    t = norm([-t[0], -t[1], -t[2]]);
    if (t[2] < 0) t = t.map((x) => -x);
  }
  return { points, n, s, t, mat, side, decals, kind: kind ?? (Math.abs(n[2]) > 0.999 ? (n[2] > 0 ? "top" : "bottom") : Math.abs(n[2]) < 0.001 ? "wall" : "slope"), catcher, noShadow, solid };
}

let solidCounter = 1;
const nextSolid = () => solidCounter++;
const sideOfNormal = (n) => (Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? "e" : "w") : n[1] > 0 ? "s" : "n");

/** Extrude a convex polygon (plan points [x,y] in metres, clockwise on screen = counter-clockwise seen from above
 * with Y south) from z0 to z1. walls: material or {s,e,n,w} map; decals: {s:[...], e:[...], ...} or per edge index. */
export function extrude(plan, z0, z1, { wall, top, bottom = null, decals = {}, topDecals = [], sideNames = null, solid = nextSolid(), noShadow = false } = {}) {
  // make the plan counter-clockwise in the X-east / Y-south frame seen from above (so normals point outward)
  let area = 0;
  for (let i = 0; i < plan.length; i++) { const a = plan[i], b = plan[(i + 1) % plan.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const P = area > 0 ? plan.slice() : plan.slice().reverse();
  const faces = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    // with Y pointing south, positive area means clockwise when drawn with Y up; walls go a -> b with outward normal
    const pts = [[a[0], a[1], z0], [a[0], a[1], z1], [b[0], b[1], z1], [b[0], b[1], z0]];
    const f = face(pts, { solid, noShadow });
    if (dot(f.n, [b[0] - a[0], b[1] - a[1], 0]) !== 0) { /* normals are horizontal */ }
    // make sure the normal points away from the polygon's centre
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length;
    const mid = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0];
    const ff = dot(f.n, mid) < 0 ? face(pts.slice().reverse(), { solid, noShadow }) : f;
    const side = sideNames ? sideNames[i] : sideOfNormal(ff.n);
    ff.side = side;
    ff.mat = typeof wall === "string" ? wall : wall?.[side] ?? wall?.default;
    ff.decals = (Array.isArray(decals) ? decals[i] : decals[side]) ?? [];
    faces.push(ff);
  }
  if (top) {
    const pts = P.map((p) => [p[0], p[1], z1]);
    let f = face(pts, { solid, noShadow });
    if (f.n[2] < 0) f = face(pts.slice().reverse(), { solid, noShadow });
    f.mat = top; f.side = "top"; f.decals = topDecals;
    faces.push(f);
  }
  if (bottom) { const pts = P.map((p) => [p[0], p[1], z0]); let f = face(pts, { solid }); if (f.n[2] > 0) f = face(pts.slice().reverse(), { solid }); f.mat = bottom; faces.push(f); }
  return faces;
}

/** A box: x, y, w (east-west), d (north-south), z, h, all in metres. */
export function box({ x, y, w, d, z = 0, h, wall, top = wall, decals = {}, topDecals = [], noShadow = false }) {
  return extrude([[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z, z + h, { wall, top, decals, topDecals, noShadow });
}

/** A gable roof over a w x d rectangle from eave height z, ridge `rise` higher. axis "x": ridge runs east-west. */
export function gable({ x, y, w, d, z, rise, roof, wall, axis = "x", overhang = 0.25, decals = {} }) {
  const solid = nextSolid(), o = overhang, faces = [];
  if (axis === "x") {
    const ym = y + d / 2, r = z + rise;
    faces.push(face([[x - o, y + d + o, z - o * rise / (d / 2)], [x + w + o, y + d + o, z - o * rise / (d / 2)], [x + w + o, ym, r], [x - o, ym, r]], { mat: roof, side: "roof-s", solid }));
    faces.push(face([[x + w + o, y - o, z - o * rise / (d / 2)], [x - o, y - o, z - o * rise / (d / 2)], [x - o, ym, r], [x + w + o, ym, r]], { mat: roof, side: "roof-n", solid }));
    faces.push(face([[x + w, y + d, z], [x + w, y, z], [x + w, ym, r]], { mat: wall, side: "gable-e", decals: decals.e ?? [], solid }));
    faces.push(face([[x, y, z], [x, y + d, z], [x, ym, r]], { mat: wall, side: "gable-w", decals: decals.w ?? [], solid }));
  } else {
    const xm = x + w / 2, r = z + rise;
    faces.push(face([[x + w + o, y + d + o, z - o * rise / (w / 2)], [x + w + o, y - o, z - o * rise / (w / 2)], [xm, y - o, r], [xm, y + d + o, r]], { mat: roof, side: "roof-e", solid }));
    faces.push(face([[x - o, y - o, z - o * rise / (w / 2)], [x - o, y + d + o, z - o * rise / (w / 2)], [xm, y + d + o, r], [xm, y - o, r]], { mat: roof, side: "roof-w", solid }));
    faces.push(face([[x, y + d, z], [x + w, y + d, z], [xm, y + d, r]], { mat: wall, side: "gable-s", decals: decals.s ?? [], solid }));
    faces.push(face([[x + w, y, z], [x, y, z], [xm, y, r]], { mat: wall, side: "gable-n", decals: decals.n ?? [], solid }));
  }
  return fixNormals(faces, [x + w / 2, y + d / 2, z + rise / 3]);
}

/** A hip roof: four slopes up to a ridge (or a point when inset covers it). */
export function hip({ x, y, w, d, z, rise, roof, overhang = 0.3, inset = null }) {
  const solid = nextSolid(), o = overhang;
  const k = inset ?? Math.min(w, d) / 2;
  const x0 = x - o, x1 = x + w + o, y0 = y - o, y1 = y + d + o, zb = z - 0.1;
  const rx0 = x + k, rx1 = x + w - k, ry0 = y + k, ry1 = y + d - k, zr = z + rise;
  const r = [[Math.min(rx0, rx1), Math.min(ry0, ry1), zr], [Math.max(rx0, rx1), Math.min(ry0, ry1), zr], [Math.max(rx0, rx1), Math.max(ry0, ry1), zr], [Math.min(rx0, rx1), Math.max(ry0, ry1), zr]];
  const faces = [
    face([[x0, y1, zb], [x1, y1, zb], r[2], r[3]], { mat: roof, side: "roof-s", solid }),
    face([[x1, y1, zb], [x1, y0, zb], r[1], r[2]], { mat: roof, side: "roof-e", solid }),
    face([[x1, y0, zb], [x0, y0, zb], r[0], r[1]], { mat: roof, side: "roof-n", solid }),
    face([[x0, y0, zb], [x0, y1, zb], r[3], r[0]], { mat: roof, side: "roof-w", solid }),
  ].filter((f) => f.points.length >= 3);
  if (r[1][0] - r[0][0] > 0.01 && r[3][1] - r[0][1] > 0.01) faces.push(face([r[0], r[3], r[2], r[1]].reverse(), { mat: roof, side: "top", solid }));
  return fixNormals(dedupe(faces), [x + w / 2, y + d / 2, z]);
}

/** A vertical n-sided prism standing on (cx, cy): water tanks, towers, columns. */
export function cylinder({ cx, cy, r, z = 0, h, n = 12, wall, top = wall, phase = 0, decals = [] }) {
  const plan = [];
  for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2; plan.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return extrude(plan, z, z + h, { wall, top, decals: plan.map(() => decals), sideNames: plan.map((_, i) => "c" + i) });
}

/** A dome: stacked frustums approximating a half sphere (or `squash` of one). */
export function dome({ cx, cy, r, z, n = 16, steps = 5, squash = 1, mat, top = mat }) {
  const faces = [];
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * (Math.PI / 2), a1 = ((i + 1) / steps) * (Math.PI / 2);
    const r0 = r * Math.cos(a0), r1 = Math.max(0.05, r * Math.cos(a1)), z0 = z + r * Math.sin(a0) * squash, z1 = z + r * Math.sin(a1) * squash;
    faces.push(...frustum({ cx, cy, r0, r1, z0, z1, n, mat, top: i === steps - 1 ? top : null }));
  }
  return faces;
}
export function frustum({ cx, cy, r0, r1, z0, z1, n = 12, mat, top = null }) {
  const solid = nextSolid(), faces = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    const p = [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, z0], [cx + Math.cos(b) * r0, cy + Math.sin(b) * r0, z0], [cx + Math.cos(b) * r1, cy + Math.sin(b) * r1, z1], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, z1]];
    faces.push(face(p, { mat, side: "c" + i, solid }));
  }
  if (top) { const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, z1]); } faces.push(face(pts, { mat: top, side: "top", solid })); }
  return fixNormals(faces, [cx, cy, (z0 + z1) / 2]);
}

/** A sloped plane (awning, canopy, solar panel): a parallelogram from a low front edge to a high back edge. */
export function slope({ x, y, w, d, z0, z1, mat, along = "y", thick = 0.15 }) {
  const solid = nextSolid();
  // along "y": the low edge is the south edge (y + d), rising to the north edge (y)
  const pts = along === "y"
    ? [[x, y + d, z0], [x + w, y + d, z0], [x + w, y, z1], [x, y, z1]]
    : [[x + w, y, z0], [x + w, y + d, z0], [x, y + d, z1], [x, y, z1]];
  const top = face(pts, { mat, side: "top", solid });
  const fixedTop = top.n[2] < 0 ? face(pts.slice().reverse(), { mat, side: "top", solid }) : top;
  const under = pts.map((p) => [p[0], p[1], p[2] - thick]);
  const faces = [fixedTop];
  // a thin front edge so it reads as a solid sheet
  const fe = along === "y" ? [under[0], under[1], pts[1], pts[0]] : [under[0], under[1], pts[1], pts[0]];
  faces.push(face(fe, { mat, side: "edge", solid }));
  return fixNormals(faces, [x + w / 2, y + d / 2, (z0 + z1) / 2 - 5]);
}

function dedupe(faces) {
  return faces.map((f) => {
    const pts = [];
    for (const p of f.points) if (!pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-6)) pts.push(p);
    return pts.length === f.points.length ? f : { ...face(pts, f), side: f.side };
  }).filter((f) => f.points.length >= 3);
}
// Flip any face whose normal points into the solid (towards `centre`).
function fixNormals(faces, centre) {
  return faces.map((f) => {
    const c = f.points.reduce((a, p) => [a[0] + p[0] / f.points.length, a[1] + p[1] / f.points.length, a[2] + p[2] / f.points.length], [0, 0, 0]);
    if (dot(f.n, sub(c, centre)) >= 0) return f;
    const g = face(f.points.slice().reverse(), f);
    return { ...g, side: f.side, decals: f.decals, mat: f.mat, solid: f.solid };
  });
}

/** The invisible ground of the plot: it only shows where something casts a shadow on it. */
export function groundCatcher(W, D) {
  const w = W * TILE, d = D * TILE;
  return [face([[0, d, 0], [w, d, 0], [w, 0, 0], [0, 0, 0]].reverse(), { mat: "shadow", side: "ground", catcher: true, noShadow: true })].map((f) => (f.n[2] < 0 ? face(f.points.slice().reverse(), { mat: "shadow", side: "ground", catcher: true, noShadow: true }) : f));
}
