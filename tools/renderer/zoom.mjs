// node zoom.mjs <png> <out> [scale] [x y w h] : an enlarged crop for close inspection (magenta = transparent)
import { decodePng, encodePng } from "./src/png.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const [, , src, dst, S = 4, X = 0, Y = 0, Wd, Hd] = process.argv;
const im = decodePng(readFileSync(src)), s = +S, x0 = +X, y0 = +Y, w = +(Wd ?? im.width - x0), h = +(Hd ?? im.height - y0);
const out = new Uint8ClampedArray(w * s * h * s * 4);
for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) {
  const i = ((y0 + Math.floor(y / s)) * im.width + x0 + Math.floor(x / s)) * 4, o = (y * w * s + x) * 4, a = im.data[i + 3];
  out[o] = a ? im.data[i] : 255; out[o + 1] = a ? im.data[i + 1] : 0; out[o + 2] = a ? im.data[i + 2] : 255; out[o + 3] = 255;
}
writeFileSync(dst, encodePng({ width: w * s, height: h * s, data: out }));
