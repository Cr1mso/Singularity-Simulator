// Lay images side by side on a neutral background (for previews and comparisons), optionally scaled up.
// Labels use the same 3x5 font as the signs.
const FONT = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", 0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
  4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111",
  9: "111101111001110", " ": "000000000000000", "-": "000000111000000", ".": "000000000000010", ":": "000010000010000", "(": "010100100100010", ")": "010001001001010", "/": "001001010100100", "_": "000000000000111",
};
export function sheet(images, { scale = 1, gap = 10, bg = [166, 188, 175], labels = [], labelScale = 2, align = "bottom" } = {}) {
  const lh = labels.length ? 5 * labelScale + 8 : 0;
  const width = images.reduce((s, im) => s + im.width * scale + gap, gap), height = Math.max(...images.map((im) => im.height * scale)) + gap * 2 + lh;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) { data[i * 4] = bg[0]; data[i * 4 + 1] = bg[1]; data[i * 4 + 2] = bg[2]; data[i * 4 + 3] = 255; }
  let x0 = gap;
  images.forEach((im, k) => {
    const y0 = align === "bottom" ? height - gap - im.height * scale : gap + lh;
    for (let y = 0; y < im.height * scale; y++)
      for (let x = 0; x < im.width * scale; x++) {
        const s = (Math.floor(y / scale) * im.width + Math.floor(x / scale)) * 4;
        if (im.data[s + 3] < 128) continue;
        const o = ((y0 + y) * width + x0 + x) * 4;
        data[o] = im.data[s]; data[o + 1] = im.data[s + 1]; data[o + 2] = im.data[s + 2];
      }
    if (labels[k]) {
      let cx = x0;
      for (const ch of labels[k].toUpperCase()) {
        const g = FONT[ch] ?? FONT[" "];
        for (let i = 0; i < 15; i++) if (g[i] === "1") for (let dy = 0; dy < labelScale; dy++) for (let dx = 0; dx < labelScale; dx++) { const o = ((gap / 2 + Math.floor(i / 3) * labelScale + dy) * width + cx + (i % 3) * labelScale + dx) * 4; data[o] = 30; data[o + 1] = 40; data[o + 2] = 34; }
        cx += 4 * labelScale;
      }
    }
    x0 += im.width * scale + gap;
  });
  return { width, height, data };
}
