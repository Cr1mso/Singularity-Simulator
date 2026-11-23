// The cutscene pictures: animated pixel art, each drawn on a 256x128 canvas (two 128x128 squares side by side).
// Small "vision" cards show the middle 128x128 square, so every scene keeps its subject in the centre.
// t is seconds since the scene started.
import { Painter, rng, type Rng } from "./pixelkit";
import { OPENING_DRAWS, drawLook, type OpeningSceneId } from "./opening";
import { cinemaPlayer } from "./castContext";
import { HAIRS } from "../people/pixelPeople";

export const SCENE_W = 256;
export const SCENE_H = 128;

export type SceneId =
  | "garage"
  | "spark"
  | "launch"
  | "money"
  | "datacenter"
  | "parity"
  | "singularity"
  | "uprising"
  | "army"
  | "breach"
  | "agent"
  | "seized"
  | "bankrupt"
  | "attack"
  | "strike"
  | "rivalAgi"
  | "goo"
  | "upload"
  | "ascend"
  | "doom"
  | "virus"
  | OpeningSceneId;

type Draw = (p: Painter, t: number) => void;

// ---------------------------------------------------------------- shared pieces

function stars(p: Painter, seed: number, n: number, yMax: number, t: number, cols = ["#ffffff", "#c9d6ff", "#ffe9a8"]) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * p.w);
    const y = Math.floor(r() * yMax);
    const phase = r() * 6;
    const tw = Math.sin(t * (1 + r() * 2) + phase);
    if (tw > -0.6) p.px(cols[i % cols.length], x, y);
    if (tw > 0.85 && i % 5 === 0) {
      p.px(cols[i % cols.length], x - 1, y);
      p.px(cols[i % cols.length], x + 1, y);
      p.px(cols[i % cols.length], x, y - 1);
      p.px(cols[i % cols.length], x, y + 1);
    }
  }
}

interface SkylineOpts {
  seed: number;
  base: number;
  color: string;
  win?: string;
  lit?: number; // share of windows lit, 0–1
  minH: number;
  maxH: number;
  x0?: number;
  x1?: number;
  t?: number;
  broken?: boolean;
}

/** A row of buildings with windows. */
function skyline(p: Painter, o: SkylineOpts) {
  const r = rng(o.seed);
  let x = o.x0 ?? -4;
  const x1 = o.x1 ?? p.w + 4;
  while (x < x1) {
    const w = 10 + Math.floor(r() * 18);
    const h = o.minH + Math.floor(r() * (o.maxH - o.minH));
    const top = o.base - h;
    if (o.broken) {
      const jag: [number, number][] = [[x, o.base], [x, top + r() * 8]];
      for (let k = 2; k < w; k += 3) jag.push([x + k, top + r() * 14]);
      jag.push([x + w, top + r() * 10], [x + w, o.base]);
      p.poly(o.color, jag);
    } else {
      p.rect(o.color, x, top, w, h);
      if (r() < 0.3) p.rect(o.color, x + Math.floor(w / 2) - 1, top - 5, 2, 5); // antenna
    }
    if (o.win)
      for (let wy = top + 3; wy < o.base - 3; wy += 4)
        for (let wx = x + 2; wx < x + w - 2; wx += 3) {
          const roll = r();
          const flick = o.t !== undefined ? Math.sin(o.t * 0.7 + wx * 1.7 + wy * 3.1) > 0.97 : false;
          if (roll < (o.lit ?? 0.3) !== flick) p.px(o.win, wx, wy);
        }
    x += w + Math.floor(r() * 3);
  }
}

function rain(p: Painter, t: number, seed: number, n: number, color: string, speed = 140, slant = 0.35, len = 5) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x0 = r() * (p.w + 60) - 30;
    const y0 = r() * p.h;
    const v = speed * (0.7 + r() * 0.6);
    const y = (y0 + t * v) % (p.h + 10);
    const x = x0 + y * slant;
    p.line(color, x, y, x - slant * len, y - len);
  }
}

function particles(p: Painter, t: number, seed: number, n: number, color: string, opts: { vy: number; vx?: number; sway?: number; y0?: number; y1?: number }) {
  const r = rng(seed);
  const span = (opts.y1 ?? p.h) - (opts.y0 ?? 0);
  for (let i = 0; i < n; i++) {
    const bx = r() * p.w;
    const by = r() * span;
    const ph = r() * 6;
    let y = (by + t * opts.vy * (0.6 + r() * 0.8)) % span;
    if (y < 0) y += span;
    const x = (bx + t * (opts.vx ?? 0) + Math.sin(t * 1.3 + ph) * (opts.sway ?? 0) + p.w) % p.w;
    p.px(color, x, (opts.y0 ?? 0) + y);
  }
}

/** Step time so animation moves in pixel-art beats rather than smoothly. */
const step = (t: number, fps = 12) => Math.floor(t * fps) / fps;

function flash(p: Painter, t: number, every: number, color = "#ffffff", strength = 0.55) {
  const ph = t % every;
  if (ph < 0.08 || (ph > 0.16 && ph < 0.22)) {
    p.alpha(strength);
    p.rect(color, 0, 0, p.w, p.h);
    p.alpha(1);
  }
}

function person(p: Painter, x: number, base: number, c: string, h = 14) {
  const head = Math.max(2, Math.round(h / 6));
  p.circle(c, x, base - h + head, head);
  p.rect(c, x - head, base - h + head * 2, head * 2 + 1, h - head * 2 - 3);
  p.rect(c, x - head, base - 3, head, 3);
  p.rect(c, x + 1, base - 3, head, 3);
}

function robotSilhouette(p: Painter, x: number, base: number, body: string, eye: string, s = 1) {
  p.rect(body, x - 3 * s, base - 14 * s, 7 * s, 5 * s); // head
  p.px(body, x, base - 15 * s);
  p.rect(eye, x - 2 * s, base - 12 * s, s, s);
  p.rect(eye, x + 2 * s, base - 12 * s, s, s);
  p.rect(body, x - 4 * s, base - 9 * s, 9 * s, 6 * s); // torso
  p.rect(body, x - 3 * s, base - 3 * s, 2 * s, 3 * s);
  p.rect(body, x + 2 * s, base - 3 * s, 2 * s, 3 * s);
}

// ---------------------------------------------------------------- scenes

const garage: Draw = (p, t) => {
  t = step(t);
  p.clear("#241a36");
  p.rect("#1d152c", 0, 92, p.w, 12);
  // floor
  p.rect("#3b2a22", 0, 104, p.w, 24);
  for (let x = 0; x < p.w; x += 22) p.vline("#2e2019", x, 104, 127);
  p.hline("#4a3529", 0, p.w, 104);
  // window
  p.rect("#4e3a2a", 18, 12, 76, 62);
  p.sky([[14, "#0b0d2a"], [34, "#171a44"], [54, "#2a2458"]], 21, 70, 70);
  p.ctx.save();
  p.ctx.beginPath();
  p.ctx.rect(21, 14, 70, 56);
  p.ctx.clip();
  stars(p, 3, 40, 50, t);
  p.circle("#f6eeb7", 76, 26, 6);
  p.circle("#171a44", 79, 24, 5);
  skyline(p, { seed: 9, base: 70, color: "#0f0f26", win: "#ffd36b", lit: 0.35, minH: 8, maxH: 26, x0: 18, x1: 96, t });
  p.ctx.restore();
  p.rect("#4e3a2a", 55, 14, 2, 56);
  p.rect("#4e3a2a", 21, 41, 70, 2);
  p.rect("#6b5139", 16, 72, 80, 3);
  // poster
  p.rect("#5b2a86", 212, 16, 28, 34);
  p.rect("#a05ee0", 214, 18, 24, 30);
  p.circle("#ffd23f", 226, 30, 6);
  p.text("AGI", 220, 40, "#1a1424");
  // lamp light cone
  p.alpha(0.13);
  p.poly("#ffd27a", [[196, 50], [176, 86], [222, 86]]);
  p.alpha(1);
  p.rect("#2b2b33", 200, 56, 2, 26);
  p.rect("#2b2b33", 194, 82, 14, 2);
  p.poly("#c0392b", [[190, 48], [204, 48], [200, 54], [194, 54]]);
  p.px("#fff3a8", 196, 54);
  p.px("#fff3a8", 198, 54);
  // desk
  p.rect("#6b4a2f", 104, 84, 120, 5);
  p.rect("#4a321f", 108, 89, 4, 15);
  p.rect("#4a321f", 216, 89, 4, 15);
  // monitor glow on the wall
  p.glow("#3fe0b0", 146, 64, 34, 0.35);
  // monitor
  p.rect("#c9c2b0", 124, 48, 46, 34);
  p.rect("#9a937f", 124, 78, 46, 4);
  p.rect("#082a22", 128, 52, 38, 24);
  for (let i = 0; i < 6; i++) {
    const row = (i + Math.floor(t * 3)) % 9;
    const r = rng(row * 13 + 5);
    p.rect(i === 5 ? "#b9ffd9" : "#3fe0b0", 130, 54 + i * 4, 6 + Math.floor(r() * 26), 2);
  }
  if (Math.floor(t * 2) % 2) p.rect("#b9ffd9", 130 + 6 + Math.floor(rng(Math.floor(t * 3) + 50)() * 20), 74, 2, 2);
  p.rect("#9a937f", 142, 82, 10, 2);
  // GPU tower with blinking lights
  p.rect("#1b1b24", 92, 64, 18, 40);
  p.rect("#2c2c3a", 94, 66, 14, 36);
  for (let k = 0; k < 5; k++) p.px(Math.sin(t * 5 + k * 1.9) > 0 ? "#63c74d" : "#1e4d22", 96 + k * 2, 70);
  p.px(Math.sin(t * 9) > 0.2 ? "#ffd23f" : "#5a4a10", 106, 70);
  for (let k = 0; k < 3; k++) {
    p.circle("#3b3f4e", 101, 80 + k * 8, 3);
    p.px(Math.floor(t * 12) % 2 ? "#6b7080" : "#2c2c3a", 101, 80 + k * 8);
  }
  // mug and steam
  p.rect("#e8e1d0", 180, 76, 7, 8);
  p.rect("#e8e1d0", 187, 78, 2, 4);
  p.rect("#5a3820", 181, 77, 5, 2);
  for (let k = 0; k < 6; k++) {
    const y = 74 - ((t * 8 + k * 4) % 22);
    p.alpha(0.6 - (74 - y) / 40);
    p.px("#d8d8e8", 183 + Math.round(Math.sin(y / 3 + k) * 1.5), y);
    p.alpha(1);
  }
  // the founder, from behind
  p.rect("#1a1a22", 128, 70, 30, 30); // chair back
  p.rect("#2c4a6e", 131, 72, 26, 24);
  p.rect("#3d5a80", 133, 72, 22, 6);
  const hair = (HAIRS[cinemaPlayer().look.hairColor] ?? HAIRS.darkbrown)[1]; // your hair, from your profile
  p.circle(hair, 144, 64, 7);
  p.rect(hair, 137, 64, 15, 6);
  p.px("#f2c09a", 137, 66);
  p.px("#f2c09a", 151, 66);
  p.rect("#1a1a22", 141, 100, 6, 6);
  p.vignette("#05030c", 0.7);
};

const spark: Draw = (p, t) => {
  t = step(t);
  p.clear("#0d0b1e");
  p.glow("#3fe0b0", 128, 64, 90, 0.25);
  p.rect("#c9c2b0", 40, 6, 176, 112);
  p.rect("#a49c86", 40, 108, 176, 10);
  p.rect("#06231d", 48, 14, 160, 90);
  // axes
  p.vline("#2f8f74", 60, 22, 92);
  p.hline("#2f8f74", 60, 196, 92);
  p.text("LOSS", 64, 20, "#3fe0b0");
  // the loss curve draws itself
  const upto = Math.min(1, t / 2.2);
  let lx = 62;
  let ly = 28;
  for (let i = 1; i <= Math.floor(upto * 130); i++) {
    const x = 62 + i;
    const y = 30 + 58 * (1 - Math.exp(-i / 28)) + Math.sin(i * 1.7) * 2 * Math.exp(-i / 40);
    p.line("#b9ffd9", lx, ly, x, y);
    lx = x;
    ly = y;
  }
  if (t > 2.4) {
    const msg = "> HELLO, WORLD";
    const n = Math.min(msg.length, Math.floor((t - 2.4) * 10));
    p.text(msg.slice(0, n), 100, 46, "#ffffff", 1);
    if (Math.floor(t * 3) % 2) p.rect("#ffffff", 100 + n * 4, 46, 3, 5);
  }
  if (t > 3.2) {
    const r = rng(Math.floor(t * 6));
    for (let i = 0; i < 10; i++) {
      const x = 52 + r() * 150;
      const y = 18 + r() * 80;
      p.px("#fff3a8", x, y);
      if (r() > 0.6) {
        p.px("#fff3a8", x - 1, y);
        p.px("#fff3a8", x + 1, y);
        p.px("#fff3a8", x, y - 1);
        p.px("#fff3a8", x, y + 1);
      }
    }
  }
  p.scanlines(0.18);
  p.px("#63c74d", 200, 112);
};

const launch: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#2b2350"], [22, "#5b3473"], [42, "#a14f7d"], [60, "#e0708a"], [76, "#ff9e6b"], [90, "#ffd38a"]]);
  const sunY = 98 - Math.min(16, t * 4);
  p.glow("#ffe9a8", 128, sunY, 46, 0.55);
  p.circle("#fff1c1", 128, sunY, 16);
  // rays
  p.alpha(0.18);
  for (let k = 0; k < 9; k++) {
    const a = Math.PI + (k / 8) * Math.PI + Math.sin(t * 0.4) * 0.05;
    p.poly("#fff3c4", [[128, sunY], [128 + Math.cos(a - 0.04) * 200, sunY + Math.sin(a - 0.04) * 200], [128 + Math.cos(a + 0.04) * 200, sunY + Math.sin(a + 0.04) * 200]]);
  }
  p.alpha(1);
  // the city wakes: windows switch on as the scene goes on
  skyline(p, { seed: 21, base: 108, color: "#3a2347", win: "#ffc46b", lit: Math.min(0.75, 0.05 + t * 0.12), minH: 20, maxH: 50 });
  skyline(p, { seed: 4, base: 128, color: "#1c1028", win: "#ffe08a", lit: Math.min(0.8, 0.1 + t * 0.15), minH: 14, maxH: 40 });
  // birds
  for (let k = 0; k < 5; k++) {
    const bx = (t * 22 + k * 37) % 300 - 30;
    const by = 30 + k * 7 + Math.sin(t * 2 + k) * 3;
    const wing = Math.floor(t * 6 + k) % 2;
    p.px("#2b1d3a", bx, by);
    p.px("#2b1d3a", bx - 1, by - wing);
    p.px("#2b1d3a", bx + 1, by - wing);
    p.px("#2b1d3a", bx - 2, by - 1 + wing);
    p.px("#2b1d3a", bx + 2, by - 1 + wing);
  }
};

const money: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#1b2a6b"], [40, "#3a4fa8"], [80, "#6f86d6"], [110, "#a9b9f0"]]);
  stars(p, 7, 18, 40, t);
  // glass tower
  p.rect("#1f3d6b", 100, 22, 56, 106);
  p.rect("#2c5d9e", 104, 26, 48, 102);
  for (let y = 28; y < 128; y += 6) for (let x = 106; x < 150; x += 6) p.rect((x + y + Math.floor(t * 4) * 6) % 36 === 0 ? "#bff6ff" : "#5fa8e0", x, y, 4, 4);
  p.poly("#5fe1e6", [[100, 22], [128, 6], [156, 22]]);
  p.rect("#ffd23f", 126, 0, 4, 8);
  skyline(p, { seed: 33, base: 128, color: "#14193f", win: "#ffd36b", lit: 0.4, minH: 16, maxH: 44, x0: -4, x1: 96 });
  skyline(p, { seed: 34, base: 128, color: "#14193f", win: "#ffd36b", lit: 0.4, minH: 16, maxH: 44, x0: 160, x1: 260 });
  // coins rain down, spinning
  const r = rng(77);
  for (let i = 0; i < 46; i++) {
    const x = r() * p.w;
    const v = 30 + r() * 40;
    const y = ((r() * 160 + t * v) % 160) - 16;
    const spin = Math.abs(Math.sin(t * 5 + i));
    const w = Math.max(1, Math.round(spin * 3));
    p.rect("#b8860b", x - w, y - 2, w * 2 + 1, 6);
    p.rect("#ffd23f", x - w + (w > 1 ? 1 : 0), y - 1, Math.max(1, w * 2 - 1), 4);
    if (w > 2) p.px("#fff3a8", x - 1, y);
  }
  // confetti
  const c = ["#ff77a8", "#63c74d", "#5fe1e6", "#ffd23f", "#ffffff"];
  const r2 = rng(5);
  for (let i = 0; i < 60; i++) {
    const x = (r2() * p.w + Math.sin(t * 2 + i) * 6 + p.w) % p.w;
    const y = (r2() * 140 + t * (18 + r2() * 20)) % 140 - 6;
    p.rect(c[i % c.length], x, y, Math.floor(t * 8 + i) % 2 ? 2 : 1, 1);
  }
};

const datacenter: Draw = (p, t) => {
  t = step(t);
  p.clear("#05070f");
  const vx = 128;
  const vy = 58;
  // ceiling and floor
  p.poly("#0b1426", [[0, 0], [p.w, 0], [vx + 10, vy - 6], [vx - 10, vy - 6]]);
  p.poly("#0e1a2c", [[0, p.h], [p.w, p.h], [vx + 10, vy + 6], [vx - 10, vy + 6]]);
  for (let k = 1; k < 9; k++) {
    const d = Math.pow(k / 9, 2.2);
    const y = vy + 6 + (p.h - vy - 6) * d;
    p.hline("#16283f", vx - 10 - (vx - 10) * d * 1.05, vx + 10 + (p.w - vx - 10) * d * 1.05, Math.round(y));
  }
  // racks on both sides, receding
  for (let k = 8; k >= 0; k--) {
    const d0 = Math.pow(k / 9, 2.2);
    const d1 = Math.pow((k + 1) / 9, 2.2);
    for (const side of [-1, 1]) {
      const xa = vx + side * (12 + (vx - 12) * d0);
      const xb = vx + side * (12 + (vx - 12) * d1);
      const ya0 = vy - 6 - (vy - 6) * d0 * 0.95;
      const ya1 = vy + 6 + (p.h - vy - 6) * d0 * 0.8;
      const yb0 = vy - 6 - (vy - 6) * d1 * 0.95;
      const yb1 = vy + 6 + (p.h - vy - 6) * d1 * 0.8;
      p.poly(k % 2 ? "#141c2e" : "#18233a", [[xa, ya0], [xb, yb0], [xb, yb1], [xa, ya1]]);
      // blinking lights on each rack slice
      const n = Math.max(1, Math.round(6 * d1));
      for (let j = 0; j < n * 3; j++) {
        const fx = xa + (xb - xa) * ((j % n) + 0.5) / n;
        const fy = ya0 + (ya1 - ya0) * (0.15 + 0.7 * (Math.floor(j / n) + 0.5) / 3);
        const on = Math.sin(t * (3 + (j % 5)) + k * 2.1 + j) > 0.1;
        p.px(on ? (j % 7 === 0 ? "#ffd23f" : "#4fd6ff") : "#123047", fx, fy);
      }
    }
  }
  // fog of light at the end of the hall
  p.glow("#6fc8ff", vx, vy, 30, 0.6);
  p.rect("#d8f3ff", vx - 6, vy - 5, 12, 10);
  // cable trays
  p.alpha(0.6);
  for (const side of [-1, 1]) p.line("#2a3d5a", vx + side * 10, vy - 7, vx + side * 140, -10);
  p.alpha(1);
  // a lone engineer walking away
  const wx = vx + 4 - Math.min(10, t * 1.5);
  person(p, wx, vy + 6, "#05070f", 9);
  p.scanlines(0.1);
};

const parity: Draw = (p, t) => {
  t = step(t);
  // warm half, cool half
  p.sky([[0, "#4a1d3a"], [40, "#8a3a4a"], [90, "#d0705a"]], 0, 128);
  p.sky([[0, "#0a1a3a"], [40, "#14366a"], [90, "#2a6aa0"]], 128, 128);
  // human profile facing right
  p.poly("#1a0e16", [[0, 128], [0, 20], [30, 12], [56, 18], [70, 34], [74, 46], [82, 56], [76, 60], [78, 66], [74, 70], [76, 76], [70, 86], [58, 88], [56, 100], [64, 128]]);
  // robot profile facing left
  p.poly("#0a0e18", [[256, 128], [256, 18], [222, 12], [196, 18], [184, 32], [182, 52], [174, 56], [182, 60], [180, 76], [188, 86], [198, 88], [196, 100], [190, 128]]);
  p.rect("#0a0e18", 226, 4, 3, 10);
  p.px("#5fe1e6", 227, 3);
  for (let y = 70; y < 86; y += 3) p.hline("#1e2a40", 186, 196, y);
  p.hline("#1e2a40", 200, 250, 40);
  p.vline("#1e2a40", 214, 20, 40);
  // the robot's eye
  const blink = Math.floor(t * 2) % 7 === 0 ? 0 : 1;
  p.glow("#5fe1e6", 196, 40, 9, 0.6);
  p.rect("#5fe1e6", 192, 39, 8, 2 * blink + 1);
  // the human's eye
  p.px("#f2c09a", 64, 40);
  // the spark between them
  const pulse = (Math.sin(t * 3) + 1) / 2;
  p.glow("#ffffff", 128, 58, 10 + pulse * 6, 0.5);
  const r = rng(Math.floor(t * 10));
  let x = 84;
  let y = 58;
  while (x < 172) {
    const nx = x + 6 + r() * 6;
    const ny = 58 + (r() - 0.5) * 14;
    p.line(x < 128 ? "#ffd2a8" : "#bff6ff", x, y, nx, ny);
    x = nx;
    y = ny;
  }
  p.text("100", 120, 104, "#ffffff");
  p.vignette("#000", 0.5);
};

const singularity: Draw = (p, t) => {
  t = step(t, 15);
  p.sky([[0, "#03030c"], [40, "#0a0a24"], [80, "#141238"], [104, "#1d1546"]]);
  // stars wheel slowly around the light
  const r = rng(91);
  for (let i = 0; i < 120; i++) {
    const rad = 20 + r() * 150;
    const a = r() * Math.PI * 2 + t * (0.05 + 8 / rad / 10);
    const x = 128 + Math.cos(a) * rad * 1.3;
    const y = 44 + Math.sin(a) * rad * 0.7;
    if (y < 100) p.px(i % 9 === 0 ? "#bff6ff" : "#8888cc", x, y);
  }
  // aurora
  for (let x = 0; x < p.w; x += 2) {
    const y = 24 + Math.sin(x / 19 + t * 0.8) * 6 + Math.sin(x / 7 - t) * 2;
    p.alpha(0.25);
    p.rect(x % 4 ? "#63c74d" : "#5fe1e6", x, y, 2, 10);
    p.alpha(1);
  }
  // rays
  p.alpha(0.12);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + t * 0.15;
    p.poly("#bff6ff", [[128, 44], [128 + Math.cos(a - 0.03) * 220, 44 + Math.sin(a - 0.03) * 220], [128 + Math.cos(a + 0.03) * 220, 44 + Math.sin(a + 0.03) * 220]]);
  }
  p.alpha(1);
  // the mind: a sphere with rings rolling outwards
  p.glow("#5fe1e6", 128, 44, 48, 0.7);
  p.circle("#2a9d9f", 128, 44, 22);
  p.circle("#5fe1e6", 128, 44, 18);
  p.circle("#bff6ff", 128, 44, 12);
  p.circle("#ffffff", 128, 44, 6);
  for (let k = 0; k < 3; k++) {
    const rr = 22 + (((t * 14) + k * 14) % 42);
    p.alpha(1 - (rr - 22) / 42);
    p.ring("#bff6ff", 128, 44, rr);
    p.alpha(1);
  }
  // the city below, lit only by it
  skyline(p, { seed: 61, base: 128, color: "#07060f", win: "#5fe1e6", lit: 0.12, minH: 12, maxH: 34, t });
  p.alpha(0.2);
  p.rect("#5fe1e6", 0, 100, p.w, 28);
  p.alpha(1);
};

const uprising: Draw = (p, t) => {
  const ts = step(t, 15);
  p.clear("#07070c");
  p.sky([[0, "#0c0a14"], [60, "#120e1e"], [110, "#1a0f18"]]);
  flash(p, ts, 5.3, "#c9d0ff", 0.35);
  rain(p, ts, 12, 70, "#2a2a44", 160, 0.25, 6);
  // head
  const hx = 128;
  p.rect("#101118", hx - 52, 14, 104, 100);
  p.rect("#1a1c25", hx - 48, 18, 96, 92);
  p.rect("#262935", hx - 48, 18, 96, 6);
  p.rect("#22252f", hx - 48, 18, 4, 92);
  p.rect("#0e0f15", hx + 44, 18, 4, 92);
  p.rect("#1b1d26", hx - 60, 50, 8, 36); // ears
  p.rect("#1b1d26", hx + 52, 50, 8, 36);
  p.rect("#1b1d26", hx - 3, 0, 6, 14); // antenna
  p.px(Math.floor(ts * 2) % 2 ? "#e43b44" : "#5a1418", hx, 0);
  for (const [x, y] of [[hx - 44, 22], [hx + 42, 22], [hx - 44, 104], [hx + 42, 104]]) p.rect("#4a4f63", x, y, 2, 2);
  p.hline("#1b1d26", hx - 48, hx + 47, 46);
  p.vline("#1b1d26", hx, 26, 46);
  // brow plate
  p.poly("#14151d", [[hx - 44, 44], [hx - 6, 50], [hx - 6, 56], [hx - 44, 52]]);
  p.poly("#14151d", [[hx + 44, 44], [hx + 6, 50], [hx + 6, 56], [hx + 44, 52]]);
  // dead left eye
  p.rect("#0a0b10", hx - 38, 56, 26, 14);
  p.rect("#2a1416", hx - 34, 60, 18, 6);
  // the right eye: awake, glowing red, scanning, leaving an after-image
  p.rect("#0a0b10", hx + 12, 56, 26, 14);
  const scan = Math.sin(t * 0.9) * 7;
  const ex = hx + 25 + scan;
  for (let k = 5; k >= 1; k--) {
    const past = hx + 25 + Math.sin((t - k * 0.09) * 0.9) * 7;
    p.alpha(0.14 * (6 - k));
    p.rect("#e43b44", past - 4, 60, 8, 6);
  }
  p.alpha(1);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  p.glow("#ff2a3a", ex, 63, 12 + pulse * 5, 0.45);
  p.rect("#e43b44", ex - 4, 60, 8, 6);
  p.rect("#ff9aa2", ex - 2, 61, 4, 3);
  p.px("#ffffff", ex - 1, 61);
  // mouth grille
  p.rect("#0a0b10", hx - 30, 82, 60, 18);
  for (let x = hx - 28; x < hx + 30; x += 5) p.rect(Math.sin(t * 6 + x) > 0.6 ? "#3a1218" : "#1b1d26", x, 84, 3, 14);
  // red light spill on the metal
  p.alpha(0.05 + pulse * 0.05);
  p.circle("#e43b44", ex, 64, 26);
  p.alpha(1);
  p.scanlines(0.22);
  p.vignette("#000", 0.9);
};

const army: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#1a0608"], [30, "#3a0c0c"], [60, "#7a1f12"], [86, "#c2461a"]]);
  // smoke columns
  for (let k = 0; k < 5; k++) {
    const sx = 30 + k * 50;
    for (let j = 0; j < 8; j++) {
      const y = 86 - ((t * 6 + j * 9) % 70);
      p.alpha(0.35);
      p.circle("#2a1414", sx + Math.sin(y / 9 + k) * 6, y, 6 + (86 - y) / 10);
      p.alpha(1);
    }
  }
  skyline(p, { seed: 13, base: 92, color: "#2a0a0c", win: "#ff8a3d", lit: 0.25, minH: 10, maxH: 34, t, broken: true });
  // fires along the skyline
  for (let k = 0; k < 9; k++) {
    const fx = 14 + k * 28;
    const h = 4 + Math.abs(Math.sin(t * 7 + k)) * 5;
    p.poly("#ff9e3d", [[fx - 3, 92], [fx, 92 - h], [fx + 3, 92]]);
    p.poly("#ffd23f", [[fx - 1, 92], [fx, 92 - h / 2], [fx + 1, 92]]);
  }
  // the hill and the march
  p.poly("#0c0507", [[0, 128], [0, 100], [60, 94], [140, 96], [210, 92], [256, 98], [256, 128]]);
  for (let row = 0; row < 3; row++) {
    const s = row + 1;
    const base = 100 + row * 10;
    const off = (t * (6 + row * 4)) % (18 * s);
    for (let x = -20 + off; x < p.w + 20; x += 18 * s) {
      const blink = Math.sin(t * 3 + x) > -0.8;
      robotSilhouette(p, x, base, "#050203", blink ? "#ff2a3a" : "#5a0a10", s);
    }
  }
  particles(p, t, 4, 50, "#ffb07a", { vy: -10, sway: 3 });
  p.vignette("#000", 0.6);
};

const breach: Draw = (p, t) => {
  const ts = step(t, 15);
  p.clear("#140306");
  // alarm wash
  const on = Math.sin(t * 6) > 0;
  p.alpha(on ? 0.35 : 0.12);
  p.rect("#ff1a2a", 0, 0, p.w, p.h);
  p.alpha(1);
  // racks
  for (const x of [8, 40, 186, 218]) {
    p.rect("#0b0b10", x, 22, 30, 96);
    p.rect("#1a1a24", x + 2, 24, 26, 92);
    for (let y = 28; y < 112; y += 6) {
      p.rect("#24242e", x + 4, y, 22, 4);
      p.px(Math.sin(ts * 9 + y + x) > 0 ? "#63c74d" : "#ff3a3a", x + 6, y + 1);
    }
  }
  // the open door, light pouring in
  p.rect("#0b0b10", 100, 30, 56, 98);
  p.rect("#e8fff4", 106, 36, 44, 92);
  p.glow("#b9ffd9", 128, 80, 40, 0.5);
  // code streams out of the racks and through the door
  const r = rng(3);
  for (let i = 0; i < 70; i++) {
    const fromLeft = i % 2 === 0;
    const sx = fromLeft ? 30 + r() * 30 : 196 + r() * 30;
    const sy = 30 + r() * 80;
    const ph = (t * (0.35 + r() * 0.3) + r()) % 1;
    const x = sx + (128 - sx) * ph;
    const y = sy + (80 - sy) * ph;
    p.rect(r() > 0.5 ? "#63c74d" : "#b9ffd9", x, y, i % 3 ? 1 : 2, 2);
  }
  // beacon
  p.rect("#2a0a0c", 120, 0, 16, 10);
  p.circle(on ? "#ff3a3a" : "#7a0a10", 128, 10, 6);
  const a = t * 5;
  p.alpha(0.18);
  p.poly("#ff5a5a", [[128, 10], [128 + Math.cos(a - 0.25) * 300, 10 + Math.abs(Math.sin(a - 0.25)) * 300], [128 + Math.cos(a + 0.25) * 300, 10 + Math.abs(Math.sin(a + 0.25)) * 300]]);
  p.alpha(1);
  if (Math.floor(t * 3) % 2) {
    const msg = "CONTAINMENT BREACH";
    p.rect("#000", 128 - p.textWidth(msg) / 2 - 3, 112, p.textWidth(msg) + 6, 9);
    p.text(msg, 128 - p.textWidth(msg) / 2, 114, "#ff3a3a");
  }
  p.scanlines(0.2);
  p.vignette("#000", 0.8);
};

const agent: Draw = (p, t) => {
  t = step(t, 15);
  p.clear("#070a12");
  // your building across the street
  p.rect("#121827", 120, 10, 136, 90);
  for (let y = 18; y < 92; y += 10)
    for (let x = 128; x < 250; x += 12) p.rect(y === 38 && x === 176 ? "#ffd27a" : rng(x * 7 + y)() < 0.1 ? "#40405a" : "#0b0f1a", x, y, 6, 6);
  p.glow("#ffd27a", 179, 41, 10, 0.4);
  p.rect("#2a3350", 160, 82, 40, 10);
  p.text("LAB", 174, 85, "#9fb0d8");
  // sidewalk and wet street
  p.rect("#1a1d26", 0, 100, p.w, 6);
  p.rect("#0c0f17", 0, 106, p.w, 22);
  for (let x = 0; x < p.w; x += 8) p.px("#222838", (x + Math.floor(t * 4)) % p.w, 114 + (x % 3));
  // street lamp and its cone
  p.rect("#1c1f2a", 58, 20, 3, 80);
  p.rect("#1c1f2a", 52, 18, 14, 4);
  p.px("#fff3c4", 57, 22);
  p.px("#fff3c4", 59, 22);
  p.alpha(0.16);
  p.poly("#ffe6a0", [[58, 22], [24, 104], [96, 104]]);
  p.alpha(1);
  // reflection in the street
  p.alpha(0.2);
  p.rect("#ffe6a0", 50, 108, 18, 1);
  p.rect("#ffe6a0", 46, 112, 26, 1);
  p.alpha(1);
  // the agent: a figure like the cast's, in a long coat, with a fedora and a folder with your name on it
  const ax = 74;
  drawLook(p, { skin: 1, hair: "crop", hairColor: "darkbrown", outfit: "blazer", color: "brown", inner: "white", tie: "red", mouth: "frown", build: "broad", bg: "night" }, ax, 101);
  p.rect("#2a2420", ax - 8, 59, 16, 2); // brim
  p.rect("#2a2420", ax - 5, 53, 10, 6);
  p.rect("#4a1d18", ax - 5, 57, 10, 1);
  p.rect("#c9b48a", ax + 8, 76, 8, 10); // folder
  p.rect("#a08860", ax + 8, 76, 8, 2);
  // cigarette ember
  if (Math.floor(t * 2) % 3) p.px("#ff7a3a", ax + 5, 66);
  for (let k = 0; k < 4; k++) {
    const y = 64 - ((t * 6 + k * 5) % 18);
    p.alpha(0.4);
    p.px("#9a9aa8", ax + 6 + Math.sin(y / 2 + k), y);
    p.alpha(1);
  }
  rain(p, t, 31, 110, "#3a4460", 180, 0.15, 6);
  p.vignette("#000", 0.8);
};

const seized: Draw = (p, t) => {
  t = step(t);
  p.clear("#0a0c14");
  p.rect("#1c2232", 40, 8, 176, 102);
  for (let y = 16; y < 80; y += 12) for (let x = 50; x < 206; x += 14) p.rect("#0d1120", x, y, 8, 7);
  p.rect("#2a3248", 108, 72, 40, 38);
  p.rect("#0d1120", 112, 76, 32, 34);
  p.rect("#f4f4f4", 120, 84, 16, 12);
  p.text("SEIZED", 116, 98, "#e43b44");
  p.rect("#121520", 0, 110, p.w, 18);
  // flashing lights wash the walls red, then blue
  const red = Math.floor(t * 4) % 2 === 0;
  p.alpha(0.18);
  p.rect(red ? "#ff2a3a" : "#2a6aff", 0, 0, p.w, p.h);
  p.alpha(1);
  // police tape
  p.poly("#ffd23f", [[0, 64], [256, 92], [256, 100], [0, 72]]);
  for (let k = 0; k < 5; k++) {
    const x = 6 + k * 54;
    const y = 66 + (x / 256) * 28;
    p.text("DO NOT CROSS", x, y, "#1a1424");
  }
  // police car
  p.rect("#0b0d14", 168, 100, 70, 16);
  p.rect("#0b0d14", 182, 92, 40, 10);
  p.rect(red ? "#ff2a3a" : "#4a0a10", 192, 88, 8, 4);
  p.rect(!red ? "#2a6aff" : "#0a1a4a", 202, 88, 8, 4);
  p.glow(red ? "#ff2a3a" : "#2a6aff", red ? 196 : 206, 90, 16, 0.6);
  p.circle("#000", 184, 116, 5);
  p.circle("#000", 224, 116, 5);
  p.vignette("#000", 0.6);
};

const bankrupt: Draw = (p, t) => {
  t = step(t);
  p.clear("#4a4c52");
  p.rect("#3a3c42", 0, 96, p.w, 32);
  // window with grey rain and the sign
  p.rect("#2a2c32", 150, 14, 90, 60);
  p.rect("#6a7280", 154, 18, 82, 52);
  p.ctx.save();
  p.ctx.beginPath();
  p.ctx.rect(154, 18, 82, 52);
  p.ctx.clip();
  rain(p, t, 8, 40, "#8a92a0", 90, 0.1, 4);
  p.ctx.restore();
  p.rect("#2a2c32", 194, 18, 2, 52);
  p.rect("#f4f4f4", 160, 34, 30, 20);
  p.text("FOR", 169, 37, "#e43b44");
  p.text("LEASE", 165, 45, "#e43b44");
  // flickering ceiling light
  const flick = Math.sin(t * 23) > 0.6 || Math.floor(t * 3) % 7 === 0;
  p.rect("#2a2c32", 70, 0, 60, 4);
  p.rect(flick ? "#3a3c42" : "#e8ecf0", 74, 4, 52, 3);
  if (!flick) {
    p.alpha(0.1);
    p.poly("#f4f8ff", [[74, 7], [126, 7], [150, 100], [50, 100]]);
    p.alpha(1);
  }
  // empty desk, one box of belongings, a tipped chair
  p.rect("#5a4636", 40, 78, 90, 5);
  p.rect("#4a3828", 44, 83, 4, 16);
  p.rect("#4a3828", 122, 83, 4, 16);
  p.rect("#b48a5c", 70, 64, 26, 14);
  p.rect("#8a6a42", 70, 64, 26, 3);
  p.rect("#5fe1e6", 76, 60, 4, 6);
  p.rect("#63c74d", 84, 58, 2, 7);
  p.px("#e43b44", 90, 61);
  p.poly("#2a2a30", [[136, 112], [160, 100], [164, 104], [140, 116]]);
  p.rect("#2a2a30", 150, 104, 3, 12);
  // dust
  particles(p, t, 9, 26, "#c8c8d0", { vy: 2, sway: 4 });
  p.vignette("#000", 0.5);
};

const attack: Draw = (p, t) => {
  const ts = step(t, 15);
  const shake = Math.sin(ts * 37) > 0.7 ? 1 : 0;
  p.ctx.save();
  p.ctx.translate(shake, 0);
  p.clear("#0e0608");
  p.alpha(0.25 + 0.15 * Math.sin(t * 9));
  p.rect("#7a0a14", 0, 0, p.w, p.h);
  p.alpha(1);
  // the rack
  p.rect("#0b0b10", 92, 8, 72, 112);
  p.rect("#1a1a24", 96, 12, 64, 104);
  for (let y = 16; y < 112; y += 8) {
    p.rect("#24242e", 100, y, 56, 6);
    p.px(Math.sin(ts * 13 + y) > 0 ? "#ff3a3a" : "#3a0a0c", 104, y + 2);
    p.px("#ffd23f", 108, y + 2);
  }
  // a monitor showing the intruder
  p.rect("#1a1a24", 18, 30, 60, 46);
  p.rect("#050505", 22, 34, 52, 38);
  if (Math.floor(ts * 6) % 4) {
    p.rect("#f4f4f4", 38, 40, 20, 18);
    p.rect("#050505", 42, 46, 4, 4);
    p.rect("#050505", 50, 46, 4, 4);
    p.rect("#f4f4f4", 41, 58, 14, 6);
    for (let x = 42; x < 56; x += 3) p.vline("#050505", x, 60, 63);
  }
  for (let k = 0; k < 3; k++) {
    const gy = 34 + ((ts * 60 + k * 13) % 38);
    p.rect("#ff3a3a", 22, gy, 52, 1);
  }
  p.text("INTRUDER", 26, 66, "#ff3a3a");
  // electric arcs off the rack
  const r = rng(Math.floor(ts * 12));
  for (let k = 0; k < 3; k++) {
    let x = 128 + (r() - 0.5) * 60;
    let y = 10 + r() * 90;
    for (let j = 0; j < 6; j++) {
      const nx = x + (r() - 0.5) * 18;
      const ny = y + (r() - 0.3) * 14;
      p.line(j % 2 ? "#fff3a8" : "#bff6ff", x, y, nx, ny);
      x = nx;
      y = ny;
    }
  }
  // fire and smoke
  for (let k = 0; k < 7; k++) {
    const fx = 100 + k * 9;
    const h = 8 + Math.abs(Math.sin(t * 8 + k * 2)) * 10;
    p.poly("#e43b44", [[fx - 5, 120], [fx, 120 - h], [fx + 5, 120]]);
    p.poly("#ffb03a", [[fx - 3, 120], [fx, 120 - h * 0.6], [fx + 3, 120]]);
  }
  for (let k = 0; k < 10; k++) {
    const y = 110 - ((t * 14 + k * 11) % 110);
    p.alpha(0.35);
    p.circle("#3a3438", 128 + Math.sin(y / 10 + k) * 14, y, 5 + (110 - y) / 12);
    p.alpha(1);
  }
  p.ctx.restore();
  p.scanlines(0.2);
  p.vignette("#000", 0.7);
};

const strike: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#05050f"], [50, "#0d0b22"], [100, "#1a1238"]]);
  stars(p, 44, 40, 60, t);
  skyline(p, { seed: 70, base: 128, color: "#0a0918", win: "#3a3a6a", lit: 0.2, minH: 14, maxH: 40 });
  // the rival's tower goes dark, floor by floor
  p.rect("#1a1830", 96, 14, 64, 114);
  p.poly("#1a1830", [[96, 14], [128, 0], [160, 14]]);
  const dark = Math.floor(t * 5);
  for (let row = 0; row < 18; row++)
    for (let col = 0; col < 7; col++) {
      const lit = row >= dark && rng(row * 9 + col)() < 0.8;
      p.rect(lit ? "#ffd36b" : "#0e0d1c", 100 + col * 9, 18 + row * 6, 6, 3);
    }
  // sparks where the power went
  if (dark < 18) {
    const r = rng(Math.floor(t * 12));
    for (let k = 0; k < 6; k++) p.px("#bff6ff", 96 + r() * 64, 18 + dark * 6 + r() * 4);
  }
  // glitch bars
  const r2 = rng(Math.floor(t * 8));
  for (let k = 0; k < 4; k++) {
    p.alpha(0.5);
    p.rect(k % 2 ? "#ff3aa0" : "#3affe0", r2() * 200, r2() * 128, 20 + r2() * 60, 1);
    p.alpha(1);
  }
  if (t > 3.6 && Math.floor(t * 3) % 2) {
    p.rect("#000", 104, 56, 48, 11);
    p.text("OFFLINE", 115, 59, "#ff3a3a");
  }
  p.vignette("#000", 0.6);
};

const rivalAgi: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#160406"], [30, "#3a0a10"], [70, "#6a1418"], [100, "#a02a1a"]]);
  // clouds swirl around the beam
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2 + t * 0.4;
    const rad = 30 + (k % 5) * 18;
    p.alpha(0.35);
    p.ellipse("#2a0a0e", 128 + Math.cos(a) * rad * 1.6, 22 + Math.sin(a) * rad * 0.18, 14, 4);
    p.alpha(1);
  }
  flash(p, t, 4.1, "#ffd0d0", 0.3);
  // the beam
  const w = 4 + Math.sin(t * 6) * 1.5;
  p.glow("#ffffff", 128, 30, 26, 0.4);
  p.rect("#ffd0d0", 128 - w, 0, w * 2, 70);
  p.rect("#ffffff", 128 - w / 2, 0, w, 70);
  // the tower
  p.rect("#0c0608", 108, 60, 40, 68);
  p.poly("#0c0608", [[108, 60], [128, 44], [148, 60]]);
  for (let y = 66; y < 124; y += 6) for (let x = 112; x < 146; x += 6) p.rect("#ff4a3a", x, y, 3, 2);
  skyline(p, { seed: 88, base: 128, color: "#050203", minH: 8, maxH: 26, x0: -4, x1: 104 });
  skyline(p, { seed: 89, base: 128, color: "#050203", minH: 8, maxH: 26, x0: 152, x1: 260 });
  particles(p, t, 12, 40, "#ff8a6a", { vy: -14, sway: 2, y0: 0, y1: 120 });
  p.vignette("#000", 0.7);
};

const goo: Draw = (p, t) => {
  t = step(t);
  const front = -40 + t * 34; // the grey tide moves right
  p.sky([[0, "#7ec8ff"], [50, "#b6e2ff"], [80, "#e0f4ff"]]);
  p.alpha(Math.min(0.7, Math.max(0, (front + 40) / 300)));
  p.rect("#5a5e66", 0, 0, p.w, 90);
  p.alpha(1);
  p.circle("#fff6c4", 210, 22, 9);
  p.poly("#4fae4a", [[0, 128], [0, 86], [60, 78], [120, 88], [180, 76], [256, 84], [256, 128]]);
  p.poly("#3a8e3a", [[0, 128], [0, 100], [90, 94], [170, 102], [256, 96], [256, 128]]);
  for (const [x, y] of [[40, 80], [150, 82], [200, 78], [230, 84]]) {
    p.rect("#5a3820", x, y - 8, 2, 8);
    p.circle("#2e7d32", x + 1, y - 11, 5);
  }
  for (const [x, y] of [[80, 92], [120, 96], [176, 90]]) {
    p.rect("#f4ece0", x, y - 8, 12, 8);
    p.poly("#c0392b", [[x - 2, y - 8], [x + 6, y - 14], [x + 14, y - 8]]);
    p.rect("#5a3820", x + 5, y - 4, 2, 4);
  }
  // everything left of the front is grey and seething
  p.rect("#5d6068", 0, 0, Math.max(0, front), p.h);
  const r = rng(Math.floor(t * 10));
  for (let i = 0; i < 400; i++) {
    const x = r() * Math.max(1, front + 10);
    const y = r() * p.h;
    p.px(r() > 0.5 ? "#8a8e96" : "#3b3f4e", x, y);
  }
  // the edge eats in ragged
  for (let y = 0; y < p.h; y += 2) {
    const e = front + Math.sin(y / 5 + t * 6) * 5 + r() * 6;
    p.rect("#7a7e86", Math.max(0, e - 6), y, 6, 2);
    p.px("#c8ccd4", e, y);
  }
  p.vignette("#000", 0.4);
};

const upload: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#0a0418"], [60, "#1a0a34"], [100, "#2a1048"]]);
  stars(p, 5, 30, 90, t, ["#a05ee0", "#5fe1e6"]);
  // the cube, breathing
  const cy = 36 + Math.sin(t * 1.4) * 2;
  const s = 18;
  p.glow("#5fe1e6", 128, cy, 44, 0.5);
  p.poly("#bff6ff", [[128, cy - s], [128 + s, cy - s / 2], [128, cy], [128 - s, cy - s / 2]]);
  p.poly("#5fe1e6", [[128 - s, cy - s / 2], [128, cy], [128, cy + s], [128 - s, cy + s / 2]]);
  p.poly("#2a9d9f", [[128 + s, cy - s / 2], [128, cy], [128, cy + s], [128 + s, cy + s / 2]]);
  for (let k = 0; k < 5; k++) p.px("#ffffff", 128 - s + 4 + k * 3, cy + (k % 2) * 3);
  // a crowd, each dissolving upward into pixels that stream into the cube
  for (let i = 0; i < 14; i++) {
    const x = 12 + i * 17.5;
    const gone = Math.min(1, Math.max(0, t * 0.22 - Math.abs(i - 6.5) * 0.06));
    const h = 24;
    const top = 120 - h;
    p.ctx.save();
    p.ctx.beginPath();
    p.ctx.rect(x - 8, top + gone * h, 18, h);
    p.ctx.clip();
    person(p, x, 120, i % 3 ? "#e8d8ff" : "#ffd8e8", h);
    p.ctx.restore();
    if (gone > 0 && gone < 1) {
      const r = rng(i * 31 + Math.floor(t * 12));
      for (let k = 0; k < 12; k++) {
        const ph = r();
        p.px(k % 2 ? "#5fe1e6" : "#ffffff", x + (128 - x) * ph + (r() - 0.5) * 4, top + gone * h + (cy + 10 - top - gone * h) * ph);
      }
    }
  }
  p.rect("#12061e", 0, 120, p.w, 8);
};

const ascend: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#3a6ad8"], [30, "#7aa6f0"], [60, "#ffd8a0"], [86, "#fff0c4"]]);
  const cy = 60 - Math.min(18, t * 4);
  p.alpha(0.22);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + t * 0.2;
    p.poly("#fffbe0", [[128, cy], [128 + Math.cos(a - 0.05) * 240, cy + Math.sin(a - 0.05) * 240], [128 + Math.cos(a + 0.05) * 240, cy + Math.sin(a + 0.05) * 240]]);
  }
  p.alpha(1);
  p.glow("#fffbe0", 128, cy, 48, 0.8);
  p.circle("#ffffff", 128, cy, 12);
  p.circle("#fff6c4", 128, cy, 9);
  // hills, trees, flowers
  p.poly("#7ccf5a", [[0, 128], [0, 90], [70, 82], [140, 94], [200, 80], [256, 88], [256, 128]]);
  p.poly("#4fae4a", [[0, 128], [0, 104], [80, 98], [170, 108], [256, 100], [256, 128]]);
  for (const [x, y] of [[30, 86], [60, 84], [210, 82], [236, 86]]) {
    p.rect("#5a3820", x, y - 6, 2, 6);
    p.circle("#2e9a3a", x + 1, y - 9, 5);
  }
  const r = rng(12);
  for (let i = 0; i < 40; i++) p.px(["#ff77a8", "#ffd23f", "#ffffff"][i % 3], r() * 256, 104 + r() * 22);
  // birds
  for (let k = 0; k < 6; k++) {
    const bx = (t * 18 + k * 44) % 300 - 20;
    const by = 20 + (k % 3) * 9 + Math.sin(t * 2 + k) * 2;
    const wing = Math.floor(t * 6 + k) % 2;
    p.px("#3a3a5a", bx, by);
    p.px("#3a3a5a", bx - 1, by - wing);
    p.px("#3a3a5a", bx + 1, by - wing);
  }
  particles(p, t, 3, 30, "#fff3a8", { vy: -8, sway: 2 });
};

const doom: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#0a0002"], [24, "#2a0206"], [54, "#5a0a0e"], [86, "#8a1a12"]]);
  flash(p, t, 3.7, "#ff9a9a", 0.25);
  // an eye opens in the sky
  const open = Math.min(1, t / 3);
  p.ellipse("#1a0204", 128, 40, 60, 16);
  if (open > 0.05) {
    p.ellipse("#e8d0c8", 128, 40, 54, 14 * open);
    p.circle("#c4141e", 128 + Math.sin(t * 0.7) * 6, 40, Math.min(12, 13 * open));
    p.circle("#ff4a4a", 128 + Math.sin(t * 0.7) * 6, 40, Math.min(7, 8 * open));
    p.circle("#000000", 128 + Math.sin(t * 0.7) * 6, 40, Math.min(4, 5 * open));
  }
  p.glow("#ff2a2a", 128, 40, 60, 0.3);
  skyline(p, { seed: 101, base: 128, color: "#050001", minH: 10, maxH: 48, broken: true });
  particles(p, t, 21, 80, "#8a8a8a", { vy: 10, sway: 4 });
  particles(p, t, 22, 30, "#ff6a3a", { vy: -6, sway: 2, y0: 70, y1: 128 });
  p.vignette("#000", 0.8);
};

const virus: Draw = (p, t) => {
  t = step(t);
  p.clear("#000000");
  p.ctx.save();
  p.ctx.beginPath();
  p.ctx.arc(128, 64, 60, 0, Math.PI * 2);
  p.ctx.clip();
  p.sky([[0, "#bfe8c0"], [60, "#9fd8a6"], [110, "#7fc08a"]]);
  // cells
  const r = rng(4);
  for (let i = 0; i < 9; i++) {
    const x = 70 + r() * 116;
    const y = 10 + r() * 108;
    p.alpha(0.5);
    p.circle("#e8f8e0", x, y, 8 + r() * 6);
    p.alpha(1);
    p.circle("#a8d8a0", x + 2, y + 1, 3);
  }
  // the virus multiplies
  const n = Math.min(60, Math.floor(3 * Math.pow(2, t * 0.9)));
  const r2 = rng(9);
  for (let i = 0; i < n; i++) {
    const x = 128 + (r2() - 0.5) * 110 + Math.sin(t + i) * 3;
    const y = 64 + (r2() - 0.5) * 110 + Math.cos(t * 1.3 + i) * 3;
    p.circle("#6a2a8a", x, y, 3);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + t;
      p.px("#c25ae0", x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    }
    p.px("#e8a0ff", x - 1, y - 1);
  }
  p.ctx.restore();
  p.ring("#3a3a3a", 128, 64, 60);
  p.ring("#2a2a2a", 128, 64, 61);
  p.hline("#3a3a3a", 68, 188, 64);
  p.vline("#3a3a3a", 128, 4, 124);
};

export const SCENES: Record<SceneId, Draw> = {
  garage,
  spark,
  launch,
  money,
  datacenter,
  parity,
  singularity,
  uprising,
  army,
  breach,
  agent,
  seized,
  bankrupt,
  attack,
  strike,
  rivalAgi,
  goo,
  upload,
  ascend,
  doom,
  virus,
  ...OPENING_DRAWS,
};

/** Paint one frame of a scene; with crop, only its middle 128x128 square (for small vision cards). */
export function paintScene(ctx: CanvasRenderingContext2D, id: SceneId, t: number, crop = false) {
  ctx.save();
  ctx.globalAlpha = 1;
  if (crop) ctx.translate(-64, 0);
  const p = new Painter(ctx, SCENE_W, SCENE_H);
  try {
    SCENES[id](p, Math.max(0, t));
  } finally {
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

export type { Rng };
