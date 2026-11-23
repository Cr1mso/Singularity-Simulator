// GENERATED from "Game development/Singulator sourcesnew/scenes/03-empires.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, divider, rng } from "./_kit";

// The chat's scene 03: "A collage of distinct scenes—Melon watching a rocket, Peter shaking Mark's hand, Jinsen
// examining a GPU, and Demos standing in a small laboratory."
export const scene: OpeningScene = {
  id: "opEmpires", order: 3, when: "2003–2010", title: "The New Empires", status: "draft",
  caption: "2003 to 2010. {@melon} builds rockets and electric cars. {@veil} backs {@zuckenberg}'s social network. {@hwang}'s graphics chips get faster every year, and {@hassabis} starts an AI lab in London. Their paths diverged. Their ambitions only grew.",
  cast: ["melon", "veil", "zuckenberg", "hwang", "hassabis"],
  composition: "Four panels side by side: Melon watching a rocket lift off at dusk; Peter shaking Mark's hand under a 'BETA' banner; Jinsen holding up a green graphics card, fans spinning; Demos in a small rainy-window lab in London.",
  source: "Earlier chat, User 4 (pasted scene list), scene 03 'The New Empires'.",
  draw: (p, t) => {
    t = step(t);
    const W = 64;
    // (a) rockets
    p.sky([[0, "#1a2a5a"], [40, "#3a4a8a"], [80, "#c08060"]], 0, W, 100);
    p.rect("#8a5a3a", 0, 100, W, 28);
    const ry = 86 - ((t * 16) % 110);
    p.rect("#e8e4dc", 37, ry, 5, 16); p.poly("#c0403b", [[37, ry], [42, ry], [39.5, ry - 5]]);
    p.glow("#ffb84a", 39, ry + 18, 6, 0.8); p.rect("#ffd23f", 38, ry + 16, 3, 3 + (Math.floor(t * 12) % 3));
    p.rect("#5a5a66", 46, 70, 3, 30); // the tower
    fig(p, "melon", 16, 114);
    tag(p, "melon", 16, 118);
    // (b) the handshake
    p.rect("#2f4a8a", W, 0, W, 128);
    p.rect("#e8ecf4", W + 6, 8, 52, 18); p.text("BETA", W + 32 - p.textWidth("BETA") / 2, 14, "#2f4a8a");
    for (let i = 0; i < 3; i++) p.circle((Math.floor(t * 1.5) + i) % 3 ? "#f2a4c2" : "#c6c8cc", W + 14 + i * 18, 40, 4);
    p.rect("#253b6e", W, 100, W, 28);
    fig(p, "veil", W + 20, 112); fig(p, "zuckenberg", W + 44, 112, "point", true);
    if (Math.floor(t * 2) % 2) { p.px("#ffd23f", W + 32, 82); p.px("#ffd23f", W + 31, 81); p.px("#ffd23f", W + 33, 81); }
    tag(p, "veil", W + 18, 116); tag(p, "zuckenberg", W + 46, 122);
    // (c) the graphics card
    p.rect("#141a14", 2 * W, 0, W, 128);
    p.rect("#2c2f36", 2 * W + 8, 22, 48, 22); p.rect("#3fd98a", 2 * W + 8, 42, 48, 2);
    for (const fx of [2 * W + 20, 2 * W + 44]) { p.circle("#42454e", fx, 33, 8); const a = t * 9; p.line("#7a7d84", fx - Math.cos(a) * 6, 33 - Math.sin(a) * 6, fx + Math.cos(a) * 6, 33 + Math.sin(a) * 6); p.line("#7a7d84", fx - Math.sin(a) * 6, 33 + Math.cos(a) * 6, fx + Math.sin(a) * 6, 33 - Math.cos(a) * 6); }
    p.glow("#3fd98a", 2 * W + 32, 43, 18, 0.35);
    p.rect("#202420", 2 * W, 100, W, 28);
    fig(p, "hwang", 2 * W + 32, 114, "hold");
    tag(p, "hwang", 2 * W + 32, 118);
    // (d) a small lab in London
    p.rect("#2a2a36", 3 * W, 0, W, 128);
    p.rect("#5a6a7a", 3 * W + 6, 10, 30, 28);
    const r = rng(11);
    for (let i = 0; i < 18; i++) { const x = 3 * W + 7 + Math.floor(r() * 28), y = (10 + r() * 28 + t * 30) % 28 + 10; p.px("#9ab4c8", x, y); }
    p.rect("#3a3a44", 3 * W + 38, 30, 22, 14); p.rect("#0d1a2a", 3 * W + 40, 32, 18, 9); p.text("GO", 3 * W + 45, 34, "#9ad0ff");
    p.rect("#5a3a20", 3 * W + 36, 46, 26, 3);
    p.rect("#26222e", 3 * W, 100, W, 28);
    fig(p, "hassabis", 3 * W + 22, 114);
    tag(p, "hassabis", 3 * W + 22, 118);
    p.text("LONDON", 3 * W + 32 - p.textWidth("LONDON") / 2, 54, "#c8c0b0");
    for (let i = 1; i < 4; i++) divider(p, i * W);
    p.vignette("#000", 0.4);
  },
};
