// The renderer: turns a building model (faces in metres) into four pixel-art sprites, one per facing (s, e, n, w),
// with the American Blocks camera, scale, light and palette, plus the manifest entry in the pack's format.
//
// Camera: orthographic 2:1 isometric. A tile is 3.55 m and a 64x32 px diamond; heights are 9 px per metre.
//   screen x = (u - v) * 32, screen y = (u + v) * 16 - z * 9      (u, v in tiles; z in metres)
// Light: from the upper left of the screen. Tops are lightest, the south face (left on screen) is lit, the east face
// (right on screen) is in shade, and cast shadows fall to the right on the ground (opaque night1, like the pack).
// Every pixel is a palette colour and fully opaque or fully transparent.
import { TILE, groundCatcher, v3 } from "./geometry.mjs";
import { MATERIALS, shadeOf } from "./materials.mjs";
import { paintDecals, TEXEL } from "./decals.mjs";
import { PALETTE } from "./palette.mjs";

export const FACINGS = ["s", "e", "n", "w"];
const SHADE_LIGHT = [-0.2, 0.55, 1.0]; // which way faces get their lighting level
const SHADOW_LIGHT = v3.norm([-0.6, -0.25, 1.0]); // towards the sun, for cast shadows
const SHADOW_CELL = 0.06; // shadow map cell, metres
const PAD = 3; // transparent pixels round the frame

/** Rotate a model-space point/vector about the anchor cell centre for a facing (s is the model's own pose). */
function rotator(facing, C) {
  const r = { s: (dx, dy) => [dx, dy], e: (dx, dy) => [dy, -dx], n: (dx, dy) => [-dx, -dy], w: (dx, dy) => [-dy, dx] }[facing];
  return {
    point: (p) => { const [x, y] = r(p[0] - C[0], p[1] - C[1]); return [x, y, p[2]]; }, // relative to C
    vec: (v) => { const [x, y] = r(v[0], v[1]); return [x, y, v[2]]; },
  };
}
const project = (p) => { const u = p[0] / TILE, v = p[1] / TILE; return [(u - v) * 32, (u + v) * 16 - p[2] * 9]; };
const depthOf = (p) => p[0] / TILE + p[1] / TILE + (p[2] * 9) / 32;

function levelOf(n) {
  const lam = n[0] * SHADE_LIGHT[0] + n[1] * SHADE_LIGHT[1] + n[2] * SHADE_LIGHT[2];
  return lam >= 0.8 ? 3 : lam >= 0.35 ? 2 : lam >= -0.3 ? 1 : 0;
}

export function anchorCell(W, D) { return [Math.floor(W / 2), Math.floor(D / 2)]; }

/** Render one facing into a buffer whose origin (the anchor) sits at (ox, oy). */
function renderFacing(model, faces, facing, frame) {
  const [W, D] = model.plot, [ai, aj] = anchorCell(W, D), C = [(ai + 0.5) * TILE, (aj + 0.5) * TILE];
  const R = rotator(facing, C);
  const { width, height, ox, oy } = frame;
  const N = width * height;
  const depth = new Float32Array(N).fill(-Infinity), fid = new Int32Array(N).fill(-1);
  const mx = new Float32Array(N), my = new Float32Array(N), mz = new Float32Array(N); // model-space point per pixel
  const rf = faces.map((f) => ({ ...f, rp: f.points.map(R.point), rn: R.vec(f.n) }));
  // the light's view: a depth map along SHADOW_LIGHT over everything that casts shadows
  const la = v3.norm(v3.cross([0, 0, 1], SHADOW_LIGHT)), lb = v3.cross(SHADOW_LIGHT, la);
  const lp = (p) => [v3.dot(p, la), v3.dot(p, lb), v3.dot(p, SHADOW_LIGHT)];
  let l0 = [Infinity, Infinity], l1 = [-Infinity, -Infinity];
  for (const f of rf) for (const p of f.rp) { const q = lp(p); l0 = [Math.min(l0[0], q[0]), Math.min(l0[1], q[1])]; l1 = [Math.max(l1[0], q[0]), Math.max(l1[1], q[1])]; }
  const SW = Math.ceil((l1[0] - l0[0]) / SHADOW_CELL) + 2, SH = Math.ceil((l1[1] - l0[1]) / SHADOW_CELL) + 2;
  const smap = new Float32Array(SW * SH).fill(-Infinity);
  for (const f of rf) {
    if (f.catcher || f.noShadow) continue;
    const q = f.rp.map(lp).map(([a, b, c]) => [(a - l0[0]) / SHADOW_CELL, (b - l0[1]) / SHADOW_CELL, c]);
    for (let k = 1; k + 1 < q.length; k++) triangle(q[0], q[k], q[k + 1], SW, SH, (i, w0, w1, w2) => {
      const d = w0 * q[0][2] + w1 * q[k][2] + w2 * q[k + 1][2];
      if (d > smap[i]) smap[i] = d;
    });
  }
  const shadowed = (p) => {
    const q = lp(p), x = Math.floor((q[0] - l0[0]) / SHADOW_CELL), y = Math.floor((q[1] - l0[1]) / SHADOW_CELL);
    let best = -Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < SW && yy < SH) best = Math.max(best, smap[yy * SW + xx]); }
    return best > q[2] + 0.12;
  };
  // the camera's view
  rf.forEach((f, index) => {
    const viewDot = f.rn[0] * TILE + f.rn[1] * TILE + f.rn[2] * (32 / 9); // towards the camera: one tile east, one south, 32/9 m up
    if (!f.catcher && viewDot <= 1e-6) return; // back faces
    const sp = f.rp.map((p) => { const s = project(p); return [s[0] + ox, s[1] + oy, depthOf(p)]; });
    for (let k = 1; k + 1 < sp.length; k++) {
      const a = sp[0], b = sp[k], c = sp[k + 1], A = f.points[0], B = f.points[k], Cc = f.points[k + 1];
      triangle(a, b, c, width, height, (i, w0, w1, w2) => {
        const d = w0 * a[2] + w1 * b[2] + w2 * c[2] + (f.catcher ? -1e-3 : 0);
        if (d <= depth[i]) return;
        depth[i] = d; fid[i] = index;
        mx[i] = w0 * A[0] + w1 * B[0] + w2 * Cc[0]; my[i] = w0 * A[1] + w1 * B[1] + w2 * Cc[1]; mz[i] = w0 * A[2] + w1 * B[2] + w2 * Cc[2];
      });
    }
  });
  // shading
  const names = new Array(N).fill(null), inShadow = new Uint8Array(N);
  const origins = rf.map((f) => ({ s0: Math.min(...f.points.map((p) => v3.dot(p, f.s))), t0: Math.min(...f.points.map((p) => v3.dot(p, f.t))) }));
  for (let i = 0; i < N; i++) {
    const k = fid[i];
    if (k < 0) continue;
    const f = rf[k], P = [mx[i], my[i], mz[i]], wp = R.point(P);
    const sh = shadowed([wp[0] + f.rn[0] * 0.03, wp[1] + f.rn[1] * 0.03, wp[2] + f.rn[2] * 0.03]);
    if (f.catcher) { if (sh) names[i] = "night1"; else fid[i] = -1; continue; }
    inShadow[i] = sh ? 1 : 0;
    const level = Math.max(0, levelOf(f.rn) - (sh ? 1 : 0));
    const s = v3.dot(P, f.s) - origins[k].s0, t = v3.dot(P, f.t) - origins[k].t0;
    const tx = Math.floor(s * TEXEL), ty = Math.floor(t * TEXEL);
    names[i] = (f.decals.length && paintDecals(f.decals, tx, ty, level)) || shadeOf(f.mat, level, tx, ty);
  }
  // edges: dark silhouette and occlusion lines, light roof rims, dark wall corners
  const out = names.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? -1 : y * width + x);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x, k = fid[i];
      if (k < 0 || rf[k].catcher) continue;
      const f = rf[k], m = MATERIALS[f.mat];
      const up = at(x, y - 1), left = at(x - 1, y), right = at(x + 1, y), down = at(x, y + 1);
      const empty = (j) => j < 0 || fid[j] < 0 || rf[fid[j]].catcher;
      if (empty(up) || empty(left) || empty(right)) { out[i] = m.shades[0]; continue; }
      // an edge where this face meets a face further back: a dark line (keeps overlapping parts crisp)
      const behind = (j) => !empty(j) && fid[j] !== k && depth[j] < depth[i] - 0.35;
      if (behind(up) || behind(left) || behind(right)) { out[i] = m.shades[0]; continue; }
      // a flat top just above a wall: the light rim the pack draws on every roof edge
      if (f.kind === "top" && !empty(down) && rf[fid[down]].kind === "wall" && fid[down] !== k) { out[i] = inShadow[i] ? m.shades[3] : m.hi; continue; }
      // the vertical corner where the lit south face turns into the shaded east face
      if (f.kind === "wall" && !empty(left) && fid[left] !== k && rf[fid[left]].kind === "wall" && rf[fid[left]].solid === f.solid && levelOf(rf[fid[left]].rn) > levelOf(f.rn)) { out[i] = m.shades[0]; continue; }
    }
  const data = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) {
    if (!out[i] || fid[i] < 0) continue;
    const c = PALETTE[out[i]];
    if (!c) throw new Error("Not a palette colour: " + out[i]);
    data[i * 4] = c[0]; data[i * 4 + 1] = c[1]; data[i * 4 + 2] = c[2]; data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

// Fill a triangle given in pixel coordinates; calls back with pixel index and barycentric weights (pixel centres).
function triangle(a, b, c, width, height, plot) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxX = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxY = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(area) < 1e-9) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-7 || w1 < -1e-7 || w2 < -1e-7) continue;
      plot(y * width + x, w0, w1, w2);
    }
}

/** Render all four facings in one shared frame and build the manifest entry (pack format). */
export function renderModel(model) {
  const [W, D] = model.plot;
  const faces = [...model.build(), ...groundCatcher(W, D)];
  const [ai, aj] = anchorCell(W, D), C = [(ai + 0.5) * TILE, (aj + 0.5) * TILE];
  // one frame for all four rotations, symmetric about the anchor like the pack's
  let half = 0, top = 0, bottom = 0;
  for (const facing of FACINGS) {
    const R = rotator(facing, C);
    for (const f of faces) for (const p of f.points) { const [sx, sy] = project(R.point(p)); half = Math.max(half, Math.abs(sx)); top = Math.min(top, sy); bottom = Math.max(bottom, sy); }
  }
  const ox = Math.ceil(half) + PAD, oy = Math.ceil(-top) + PAD;
  const frame = { width: ox * 2, height: oy + Math.ceil(bottom) + PAD, ox, oy };
  const images = {}, entry = { facing: "s", w: frame.width, h: frame.height, plot: {}, anchor: {}, origin: {}, sort: {} };
  for (const facing of FACINGS) {
    images[facing] = renderFacing(model, faces, facing, frame);
    const rot = { s: (u, v) => [u, v], e: (u, v) => [v, -u], n: (u, v) => [-u, -v], w: (u, v) => [-v, u] }[facing];
    // cells of the plot relative to the anchor cell, rotated
    const cells = [];
    for (let u = 0; u < W; u++) for (let v = 0; v < D; v++) cells.push(rot(u - ai, v - aj));
    const minU = Math.min(...cells.map((c) => c[0])), minV = Math.min(...cells.map((c) => c[1])), maxU = Math.max(...cells.map((c) => c[0])), maxV = Math.max(...cells.map((c) => c[1]));
    entry.plot[facing] = facing === "s" || facing === "n" ? [W, D] : [D, W];
    entry.anchor[facing] = [ox, oy];
    entry.origin[facing] = [minU, minV];
    // the sort point: the front (bottom) corner of the plot, in sprite pixels
    const fu = maxU + 0.5, fv = maxV + 0.5;
    entry.sort[facing] = [ox + (fu - fv) * 32, oy + (fu + fv) * 16];
  }
  return { images, entry };
}
