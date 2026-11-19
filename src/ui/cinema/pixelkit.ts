// A tiny pixel-art painter for the cutscenes: integer rectangles, dithered gradients, sprites and a 3x5 font,
// drawn onto a small canvas (256x128 or 128x128) that CSS scales up with crisp pixels.

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

// 3x5 capitals, digits and a few marks, for signs and screens inside scenes.
const FONT: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
  "9": "111101111001110", "!": "010010010000010", "?": "110001010000010", ".": "000000000000010", ":": "000010000010000",
  "-": "000000111000000", "%": "101001010100101", "$": "011110010011110", "/": "001001010100100", " ": "000000000000000",
  ">": "100010001010100", "_": "000000000000111", "'": "010010000000000", ",": "000000000010100",
};

export type Rng = () => number;

/** A deterministic random generator: the same seed paints the same rain, stars and windows every time. */
export function rng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export class Painter {
  readonly ctx: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;
  private last = "";

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    ctx.imageSmoothingEnabled = false;
  }

  private color(c: string) {
    if (c !== this.last) {
      this.ctx.fillStyle = c;
      this.last = c;
    }
  }

  alpha(a: number) {
    this.ctx.globalAlpha = a;
  }

  rect(c: string, x: number, y: number, w: number, h: number) {
    if (w <= 0 || h <= 0) return;
    this.color(c);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  px(c: string, x: number, y: number) {
    this.color(c);
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  clear(c: string) {
    this.ctx.globalAlpha = 1;
    this.rect(c, 0, 0, this.w, this.h);
  }

  hline(c: string, x0: number, x1: number, y: number) {
    this.rect(c, Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1);
  }

  vline(c: string, x: number, y0: number, y1: number) {
    this.rect(c, x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1);
  }

  /** Filled circle, drawn row by row so it stays pixel-crisp. */
  circle(c: string, cx: number, cy: number, r: number) {
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      const half = Math.sqrt(Math.max(0, r * r - dy * dy));
      if (r * r - dy * dy < 0) continue;
      this.rect(c, Math.round(cx - half), Math.round(cy + dy), Math.round(half * 2) + 1, 1);
    }
  }

  ellipse(c: string, cx: number, cy: number, rx: number, ry: number) {
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      const k = 1 - (dy * dy) / (ry * ry);
      if (k < 0) continue;
      const half = rx * Math.sqrt(k);
      this.rect(c, Math.round(cx - half), Math.round(cy + dy), Math.round(half * 2) + 1, 1);
    }
  }

  ring(c: string, cx: number, cy: number, r: number) {
    const steps = Math.max(12, Math.round(r * 7));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      this.px(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
    }
  }

  line(c: string, x0: number, y0: number, x1: number, y1: number) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 2000; guard++) {
      this.px(c, x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Filled polygon (scanline, even-odd). */
  poly(c: string, pts: [number, number][]) {
    const ys = pts.map((p) => p[1]);
    const y0 = Math.floor(Math.min(...ys));
    const y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > yc !== yj > yc) xs.push(((xj - xi) * (yc - yi)) / (yj - yi) + xi);
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) this.rect(c, Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]), 1);
    }
  }

  /** Ordered dither between two colours: level 0 is all a, 1 is all b. */
  dither(a: string, b: string, x: number, y: number, w: number, h: number, level: number) {
    this.rect(a, x, y, w, h);
    const th = Math.round(level * 16);
    if (th <= 0) return;
    if (th >= 16) return this.rect(b, x, y, w, h);
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if (BAYER[((yy % 4) + 4) % 4][((xx % 4) + 4) % 4] < th) this.px(b, xx, yy);
  }

  /** A sky in hard bands, dithered where they meet. stops: [y, colour] from top to bottom. */
  sky(stops: [number, string][], x = 0, w = this.w, yEnd = this.h) {
    for (let i = 0; i < stops.length; i++) {
      const [y, c] = stops[i];
      const next = stops[i + 1]?.[0] ?? yEnd;
      this.rect(c, x, y, w, next - y);
      if (i + 1 < stops.length) {
        const band = Math.min(4, Math.floor((next - y) / 2));
        for (let k = 0; k < band; k++) this.dither(c, stops[i + 1][1], x, next - band + k, w, 1, (k + 1) / (band + 1));
      }
    }
  }

  /** Concentric glow: rings of a colour fading out (alpha steps keep it pixelly). */
  glow(c: string, cx: number, cy: number, r: number, strength = 0.5) {
    const steps = 4;
    for (let i = steps; i >= 1; i--) {
      this.alpha((strength * (steps - i + 1)) / (steps * 2.2));
      this.circle(c, cx, cy, (r * i) / steps);
    }
    this.alpha(1);
  }

  /** A sprite from text rows: each character maps to a colour in pal; spaces and dots are see-through. */
  sprite(rows: string[], pal: Record<string, string>, x: number, y: number, scale = 1, flip = false) {
    const wd = Math.max(...rows.map((r) => r.length));
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === " " || ch === ".") continue;
        const col = pal[ch];
        if (!col) continue;
        const xi = flip ? wd - 1 - i : i;
        this.rect(col, x + xi * scale, y + j * scale, scale, scale);
      }
    });
  }

  text(str: string, x: number, y: number, c: string, scale = 1) {
    let cx = x;
    for (const ch of str.toUpperCase()) {
      const g = FONT[ch] ?? FONT["?"];
      for (let i = 0; i < 15; i++) if (g[i] === "1") this.rect(c, cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
      cx += 4 * scale;
    }
  }

  textWidth(str: string, scale = 1) {
    return str.length * 4 * scale - scale;
  }

  /** Horizontal scanlines over everything, for a CRT feel. */
  scanlines(alpha = 0.12, c = "#000") {
    this.alpha(alpha);
    for (let y = 0; y < this.h; y += 2) this.rect(c, 0, y, this.w, 1);
    this.alpha(1);
  }

  /** Darken the edges. */
  vignette(c = "#000", strength = 0.5) {
    for (let i = 0; i < 6; i++) {
      this.alpha((strength * (6 - i)) / 14);
      this.rect(c, 0, i * 2, this.w, 2);
      this.rect(c, 0, this.h - (i + 1) * 2, this.w, 2);
      this.rect(c, i * 3, 0, 3, this.h);
      this.rect(c, this.w - (i + 1) * 3, 0, 3, this.h);
    }
    this.alpha(1);
  }
}
