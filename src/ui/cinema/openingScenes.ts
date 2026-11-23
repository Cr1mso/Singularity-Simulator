// The illustrated opening, "Before the Race": nine animated pixel-art scenes (256 x 128), 1999 to late 2016,
// drawn with the cast figures (src/ui/people). Scenes 1-8 follow the eight-scene opening discussed in the earlier
// chat; scene 9 (the reunion) was an assistant's proposal and is marked as proposed in story.ts.
// Names on name tags follow STORY_NAMES in src/content/cast.ts.
import { Painter, rng } from "./pixelkit";
import { CAST_BY_ID, orgName, storyName, type PixelLook } from "../../content/cast";
import { paintFigure, type Grid, type Pose } from "../people/pixelPeople";
import { cinemaPlayer } from "./castContext";

type Draw = (p: Painter, t: number) => void;
const step = (t: number, fps = 12) => Math.floor(t * fps) / fps;

// ---------------------------------------------------------------- figures
const figCache = new Map<string, Grid>();
function figureGrid(look: PixelLook, pose: Pose): Grid {
  const k = JSON.stringify(look) + pose;
  let g = figCache.get(k);
  if (!g) { g = paintFigure(look, pose); figCache.set(k, g); }
  return g;
}
const lookOf = (id: string): PixelLook => (id === "you" ? cinemaPlayer().look : CAST_BY_ID[id]?.look ?? cinemaPlayer().look);
/** Draw a cast member (or "you") standing with their feet at (x, base). */
function fig(p: Painter, id: string, x: number, base: number, pose: Pose = "stand", flip = false) {
  const g = figureGrid(lookOf(id), pose);
  g.blit(p.ctx, Math.round(x - g.w / 2), Math.round(base - g.h), 1, flip);
}
/** A small name tag under a figure. */
function tag(p: Painter, id: string, x: number, y: number, color = "#e8e4dc") {
  const name = (id === "you" ? cinemaPlayer().name.split(" ")[0] || "You" : storyName(id, true)).toUpperCase();
  const w = p.textWidth(name);
  p.alpha(0.75);
  p.rect("#0b0c14", Math.round(x - w / 2) - 2, y - 1, w + 4, 7);
  p.alpha(1);
  p.text(name, Math.round(x - w / 2), y, color);
}
function stars(p: Painter, seed: number, n: number, yMax: number, t: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const x = Math.floor(r() * p.w), y = Math.floor(r() * yMax); if (Math.sin(t * (1 + r() * 2) + r() * 6) > -0.5) p.px(i % 3 ? "#ffffff" : "#c9d6ff", x, y); }
}
function crt(p: Painter, x: number, y: number, t: number, seed: number, screen = "#0a2a1c", ink = "#3fe07a") {
  p.rect("#c9c0a8", x, y, 22, 17); p.rect("#a59c84", x, y + 15, 22, 2); p.rect(screen, x + 2, y + 2, 18, 12);
  for (let i = 0; i < 4; i++) { const r = rng(seed + i + Math.floor(t * 2))(); p.rect(ink, x + 4, y + 4 + i * 3, 3 + Math.floor(r * 12), 1); }
  p.rect("#b8af96", x + 6, y + 17, 10, 3); p.rect("#8f876f", x + 2, y + 20, 18, 2);
}
function table(p: Painter, x0: number, x1: number, y: number, top = "#6b4a2f", leg = "#4a321f", cloth?: string) {
  p.rect(cloth ?? top, x0, y, x1 - x0, 4);
  if (cloth) p.rect("#cfc8b8", x0, y + 4, x1 - x0, 9);
  else { p.rect(leg, x0 + 3, y + 4, 3, 14); p.rect(leg, x1 - 6, y + 4, 3, 14); }
}
function floorBand(p: Painter, y: number, c1: string, c2: string) { p.rect(c1, 0, y, p.w, p.h - y); for (let x = 0; x < p.w; x += 18) p.vline(c2, x, y, p.h); p.hline(c2, 0, p.w, y); }

// ---------------------------------------------------------------- 1. 1999 · The Rivals
const opRivals: Draw = (p, t) => {
  t = step(t);
  p.clear("#1b1530");
  // two offices side by side, a wall between them
  for (const [x0, wall, sign] of [[0, "#3a2f55", "NETPAY"], [130, "#2f3a55", "CONFIDE"]] as const) {
    p.rect(wall, x0, 0, 126, 96);
    p.rect("#0f1022", x0 + 10, 10, 50, 30);
    p.sky([[10, "#0b0d2a"], [24, "#1a1d4a"], [36, "#2a2458"]], x0 + 10, 50, 40);
    stars(p, x0 + 7, 14, 30, t);
    p.rect("#5a4a7a", x0 + 70, 12, 46, 12);
    p.text(sign, x0 + 93 - p.textWidth(sign) / 2, 16, "#ffd23f");
  }
  p.rect("#120e22", 126, 0, 4, 128);
  floorBand(p, 96, "#2a2236", "#231c2e");
  // left: Melon at a whiteboard of arrows, CRTs on the desk
  p.rect("#e8e4dc", 70, 30, 44, 26); p.line("#c0403b", 74, 50, 90, 36); p.line("#c0403b", 90, 36, 108, 42); p.text("$", 100, 46, "#2c5aa0");
  table(p, 10, 64, 80); crt(p, 14, 63, t, 3); crt(p, 38, 63, t, 9);
  fig(p, "melon", 84, 100, "point", true);
  // lava lamp
  p.rect("#5a4a7a", 4, 70, 6, 10); p.circle(Math.sin(t * 2) > 0 ? "#ff6ad5" : "#c94ab0", 7, 66 + Math.round(Math.sin(t * 1.5) * 2), 2);
  // right: Max typing, Peter with arms crossed
  table(p, 140, 200, 80); crt(p, 150, 63, t, 21); crt(p, 174, 63, t, 33, "#0a1a2a", "#6ab0ff");
  fig(p, "levin", 168, 101, "sit");
  fig(p, "veil", 218, 100, "stand", true);
  p.rect("#c8a46a", 204, 76, 12, 3); p.rect("#e0c890", 205, 75, 10, 1); // pizza box
  tag(p, "melon", 84, 104); tag(p, "levin", 168, 104); tag(p, "veil", 218, 104);
  // a spark of rivalry over the wall
  if (Math.floor(t * 3) % 2) { p.px("#ffd23f", 128, 40); p.px("#ffd23f", 127, 41); p.px("#ffd23f", 129, 39); }
  p.vignette("#05030c", 0.6);
};

// ---------------------------------------------------------------- 2. 2002 · The Payday
const opPayday: Draw = (p, t) => {
  t = step(t);
  p.clear("#2a2a3a");
  p.rect("#3a3550", 0, 0, p.w, 92);
  // banner and confetti
  p.rect("#c0403b", 64, 8, 128, 18); p.rect("#e2625c", 64, 8, 128, 2);
  p.text("SOLD!", 128 - p.textWidth("SOLD!", 2) / 2, 12, "#fff3c4", 2);
  const r = rng(5);
  for (let i = 0; i < 60; i++) { const x = (r() * p.w + t * 6 * (r() - 0.5)) % p.w, y = (r() * 100 + t * (14 + r() * 10)) % 100; p.px(["#ffd23f", "#4c7bbf", "#e07aa2", "#4f8c4c"][i % 4], x, y); }
  floorBand(p, 92, "#2c2438", "#251e30");
  // the group photo: old colleagues, and you at the end of the row
  const row: [string, Pose][] = [["levin", "stand"], ["hoffmann", "cheer"], ["melon", "stand"], ["veil", "stand"], ["stacks", "wave"], ["you", "stand"]];
  row.forEach(([id, pose], i) => { const x = 46 + i * 33; fig(p, id, x, 104 - (i % 2) * 2, pose, i > 2); tag(p, id, x, 108 - (i % 2) * 2, id === "you" ? "#ffd23f" : "#e8e4dc"); });
  // photographer and flash
  p.rect("#0b0c14", 8, 92, 22, 36); p.circle("#0b0c14", 19, 88, 6); p.rect("#3a3a44", 22, 86, 10, 7);
  if ((t + 1) % 4 < 0.12) { p.alpha(0.6); p.rect("#ffffff", 0, 0, p.w, p.h); p.alpha(1); }
  p.vignette("#000", 0.5);
};

// ---------------------------------------------------------------- 3. 2003-2010 · The Empires
const opEmpires: Draw = (p, t) => {
  t = step(t);
  p.clear("#10121c");
  const W = 64;
  // (a) a rocket over the desert
  p.sky([[0, "#1a2a5a"], [40, "#3a4a8a"], [80, "#c08060"]], 0, W, 100);
  p.rect("#8a5a3a", 0, 100, W, 28);
  const ry = 86 - ((t * 18) % 110);
  p.rect("#e8e4dc", 29, ry, 5, 16); p.poly("#c0403b", [[29, ry], [34, ry], [31.5, ry - 5]]);
  p.glow("#ffb84a", 31, ry + 18, 6, 0.8); p.rect("#ffd23f", 30, ry + 16, 3, 3 + Math.floor(t * 12) % 3);
  fig(p, "melon", 14, 114);
  // (b) a social network
  p.rect("#2f4a8a", W, 0, W, 128);
  p.rect("#e8ecf4", W + 8, 14, 48, 56); p.rect("#4c7bbf", W + 8, 14, 48, 8);
  for (let i = 0; i < 4; i++) { const on = (Math.floor(t * 1.5) + i) % 4 !== 0; p.circle(on ? "#f2a4c2" : "#c6c8cc", W + 16, 30 + i * 10, 3); p.rect("#a2a5ab", W + 22, 29 + i * 10, 26, 2); }
  fig(p, "zuckenberg", W + 32, 116, "hold");
  // (c) search
  p.rect("#f4f1ea", 2 * W, 0, W, 128);
  p.rect("#ffffff", 2 * W + 6, 24, 52, 10); p.rect("#a2a5ab", 2 * W + 6, 24, 52, 1); p.rect("#a2a5ab", 2 * W + 6, 33, 52, 1);
  const typed = Math.floor(t * 4) % 9;
  p.text("SEARCH".slice(0, Math.min(6, typed)), 2 * W + 9, 27, "#2c5aa0");
  for (let i = 0; i < 4; i++) { p.rect("#4c7bbf", 2 * W + 8, 42 + i * 8, 30, 2); p.rect("#8a8a90", 2 * W + 8, 45 + i * 8, 44, 1); }
  fig(p, "pages", 2 * W + 20, 118); fig(p, "brinn", 2 * W + 44, 118, "stand", true);
  // (d) the graphics card
  p.rect("#141a14", 3 * W, 0, W, 128);
  p.rect("#2c2f36", 3 * W + 8, 26, 48, 22); p.rect("#3fd98a", 3 * W + 8, 46, 48, 2);
  for (const fx of [3 * W + 20, 3 * W + 44]) { p.circle("#42454e", fx, 37, 8); const a = t * 9; p.line("#7a7d84", fx - Math.cos(a) * 6, 37 - Math.sin(a) * 6, fx + Math.cos(a) * 6, 37 + Math.sin(a) * 6); p.line("#7a7d84", fx - Math.sin(a) * 6, 37 + Math.cos(a) * 6, fx + Math.sin(a) * 6, 37 - Math.cos(a) * 6); }
  p.glow("#3fd98a", 3 * W + 32, 47, 18, 0.35);
  fig(p, "hwang", 3 * W + 32, 118, "hold");
  for (let i = 1; i < 4; i++) p.rect("#0b0c14", i * W - 1, 0, 2, 128);
  tag(p, "melon", 14, 120); tag(p, "zuckenberg", W + 32, 120); tag(p, "pages", 2 * W + 20, 121); tag(p, "hwang", 3 * W + 32, 121);
  p.vignette("#000", 0.45);
};

// ---------------------------------------------------------------- 4. 2012 · The Breakthrough
const opBreakthrough: Draw = (p, t) => {
  t = step(t);
  p.clear("#14162a");
  p.rect("#1d2138", 0, 0, p.w, 96);
  // chalkboard with a little network
  p.rect("#2a4a3a", 12, 10, 70, 44); p.rect("#6b4a2f", 10, 8, 74, 2);
  const nodes = [[22, [18, 32, 46]], [46, [16, 26, 36, 46]], [70, [24, 40]]] as const;
  for (let c = 0; c + 1 < nodes.length; c++) for (const a of nodes[c][1]) for (const b of nodes[c + 1][1]) p.line("#9ac0a8", nodes[c][0], a, nodes[c + 1][0], b);
  for (const [x, ys] of nodes) for (const y of ys) p.circle("#e8e4dc", x, y, 2);
  // the big screen: pictures, and labels arriving one by one
  p.rect("#0b0c14", 100, 8, 100, 60); p.rect("#06231d", 103, 11, 94, 54);
  const labels = ["CAT", "CAR", "DOG", "SHIP", "BIRD", "TREE"];
  const shown = Math.floor(t * 1.2) % 8;
  labels.forEach((l, i) => {
    const x = 107 + (i % 3) * 30, y = 14 + Math.floor(i / 3) * 25;
    const r = rng(i * 7 + 3);
    for (let yy = 0; yy < 12; yy++) for (let xx = 0; xx < 16; xx++) if (r() < 0.55) p.px(["#c9a45a", "#5b9bd5", "#6fb36a", "#d36b5a"][i % 4], x + xx, y + yy);
    if (i < shown) p.text(l, x, y + 14, "#b9ffd9");
  });
  // the computer with two graphics cards, glowing
  p.rect("#26262e", 210, 52, 34, 44); p.rect("#3a3a44", 212, 56, 30, 12); p.rect("#3fd98a", 212, 66, 30, 1);
  p.rect("#3a3a44", 212, 72, 30, 12); p.rect("#3fd98a", 212, 82, 30, 1);
  p.glow("#3fd98a", 227, 70, 16, 0.25 + 0.1 * Math.sin(t * 4));
  floorBand(p, 96, "#262238", "#201c30");
  table(p, 110, 196, 84);
  fig(p, "hint", 64, 102, "point");
  fig(p, "sutsikov", 140, 102, "sit");
  fig(p, "krizov", 180, 102, "hold", true);
  tag(p, "hint", 64, 106); tag(p, "sutsikov", 140, 106); tag(p, "krizov", 180, 106);
  p.vignette("#05030c", 0.55);
};

// ---------------------------------------------------------------- 5. 2013-2014 · The Giants Awaken
const opGiants: Draw = (p, t) => {
  t = step(t);
  p.sky([[0, "#8fb4d8"], [40, "#b8d0e4"], [80, "#dfe6ea"]]);
  // two glass towers and a small lab between them
  for (const [x, w, h, c] of [[12, 52, 90, "#4c6e94"], [190, 56, 98, "#5a7aa0"]] as const) {
    p.rect(c, x, 100 - h, w, h);
    for (let y = 100 - h + 6; y < 96; y += 7) for (let xx = x + 4; xx < x + w - 4; xx += 8) p.rect("#a8c4e0", xx, y, 5, 4);
    p.rect("#ffd23f", x + w / 2 - 4, 100 - h - 8, 8, 8);
  }
  p.rect("#c9a46a", 104, 58, 48, 42); p.poly("#8a5a3a", [[100, 58], [156, 58], [128, 44]]);
  for (let xx = 110; xx < 148; xx += 10) p.rect("#e8e4dc", xx, 66, 6, 10);
  p.text(orgName("deeplab").toUpperCase().slice(0, 11), 128 - p.textWidth(orgName("deeplab").toUpperCase().slice(0, 11)) / 2, 84, "#3a2a1a");
  // money drops towards the little lab
  for (let i = 0; i < 6; i++) { const y = ((t * 30 + i * 22) % 60) - 10; p.rect("#4f8c4c", 116 + i * 5, y, 4, 3); p.px("#c9e4b0", 117 + i * 5, y + 1); }
  floorBand(p, 100, "#b8b4a8", "#a8a498");
  // scientists walk towards the towers
  const r = rng(9);
  for (let i = 0; i < 7; i++) { const x = (r() * 256 + t * (12 + r() * 8)) % 256, y = 108 + Math.floor(r() * 12); p.rect("#3a3a44", x, y - 7, 3, 7); p.circle("#d9a77e", x + 1, y - 9, 2); p.rect("#e8e4dc", x + 3, y - 5, 3, 3); }
  fig(p, "hassabis", 84, 126);
  fig(p, "zuckenberg", 226, 126, "point", true);
  p.rect("#e8e4dc", 196, 104, 22, 9); p.text("HIRING", 197, 106, "#c0403b");
  tag(p, "hassabis", 84, 120); tag(p, "zuckenberg", 226, 120);
  p.vignette("#000", 0.3);
};

// ---------------------------------------------------------------- 6. 2015 · The Alliance
const opAlliance: Draw = (p, t) => {
  t = step(t);
  p.clear("#1c1424");
  p.rect("#2a1e30", 0, 0, p.w, 90);
  // a window on the night city
  p.rect("#0b0d2a", 150, 8, 96, 50);
  stars(p, 17, 20, 30, t);
  const rr = rng(4);
  for (let x = 150; x < 246; x += 7) { const h = 10 + Math.floor(rr() * 22); p.rect("#0f0f26", x, 58 - h, 6, h); if (rr() < 0.6) p.px("#ffd36b", x + 2, 58 - h + 3); }
  p.rect("#4a3550", 148, 6, 100, 2); p.rect("#4a3550", 148, 58, 100, 2); p.rect("#4a3550", 196, 8, 2, 50);
  // the new lab's name on a little banner
  const name = orgName("openlab").toUpperCase();
  p.rect("#e8e4dc", 20, 14, p.textWidth(name) + 10, 11); p.text(name, 25, 17, "#1a1420");
  // standing behind: Peter and Reed, the backers
  fig(p, "veil", 78, 96); fig(p, "hoffmann", 166, 96, "stand", true);
  // the four founders at a dinner table
  const seats = ["ram", "melon", "sutsikov", "rockman"];
  seats.forEach((id, i) => fig(p, id, 56 + i * 44, 108, "sit"));
  table(p, 20, 236, 96, "#e8e4dc", "#a09a8c", "#e8e4dc");
  for (let i = 0; i < 5; i++) { const x = 40 + i * 44; p.rect("#f4efe2", x, 90, 2, 6); if (Math.sin(t * 7 + i) > -0.2) p.px("#ffb84a", x, 89); p.glow("#ffb84a", x + 1, 89, 4, 0.3); }
  seats.forEach((id, i) => tag(p, id, 56 + i * 44, 112));
  tag(p, "veil", 78, 46); tag(p, "hoffmann", 166, 46);
  p.vignette("#05030c", 0.55);
};

// ---------------------------------------------------------------- 7. 2016 · The World Watches
const opGo: Draw = (p, t) => {
  t = step(t);
  p.clear("#0e0f18");
  // the big screen with a board, stones appearing one by one
  p.rect("#2a2a36", 64, 4, 128, 70); p.rect("#d8b066", 70, 8, 116, 62);
  for (let i = 0; i <= 8; i++) { p.hline("#7a5a2a", 76, 180, 12 + i * 7); p.vline("#7a5a2a", 76 + i * 13, 12, 68); }
  const r = rng(37), moves = Math.floor(t * 2.2) % 40;
  for (let i = 0; i < moves; i++) { const x = 76 + Math.floor(r() * 9) * 13, y = 12 + Math.floor(r() * 9) * 7; p.circle(i % 2 ? "#f4f1ea" : "#16161c", x, y, 3); }
  if (moves > 0) p.ring("#ff4a4a", 76 + 4 * 13, 12 + 3 * 7, 5);
  // stage, the champion and the AI's operator
  floorBand(p, 98, "#1a1a26", "#15151f");
  table(p, 92, 164, 92, "#5a3a20", "#3a2614");
  p.rect("#d8b066", 112, 88, 32, 4);
  const champ: PixelLook = { skin: 2, hair: "short", hairColor: "black", outfit: "suit", color: "charcoal", inner: "white", tie: "navy", mouth: "frown", build: "slim", bg: "night" };
  const operator: PixelLook = { skin: 2, hair: "crop", hairColor: "black", glasses: "thin", outfit: "shirt", color: "white", mouth: "neutral", build: "slim", bg: "night" };
  figureGrid(champ, "hold").blit(p.ctx, 92 - 10, 106 - 42, 1);
  figureGrid(operator, "sit").blit(p.ctx, 166 - 10, 106 - 42, 1, true);
  fig(p, "hassabis", 222, 108, "stand", true);
  tag(p, "hassabis", 222, 111);
  // the audience, and their cameras
  for (let i = 0; i < 14; i++) { const x = 6 + i * 18 + (i % 2) * 6; p.circle("#05060a", x, 122, 8); p.rect("#05060a", x - 8, 122, 16, 8); if ((Math.floor(t * 3) + i * 5) % 17 === 0) p.glow("#ffffff", x + 4, 112, 6, 0.9); }
  p.vignette("#000", 0.5);
};

// ---------------------------------------------------------------- 8. 2016 · The Machine
const opMachine: Draw = (p, t) => {
  t = step(t);
  p.clear("#e6e2d8");
  p.rect("#d4cfc2", 0, 0, p.w, 84);
  // a whiteboard and a doorway
  p.rect("#f8f6f0", 150, 10, 90, 44); p.rect("#a8a498", 150, 54, 90, 2);
  for (let i = 0; i < 4; i++) p.rect("#5a6a8a", 156, 16 + i * 8, 40 + ((i * 17) % 30), 2);
  p.rect("#bdb6a6", 14, 16, 30, 68); p.rect("#a49c8a", 16, 18, 26, 66);
  floorBand(p, 84, "#9a948a", "#8f897f");
  // the team behind, Melon with arms folded on the right, Jinsen at the box on the left
  fig(p, "ram", 132, 96); fig(p, "rockman", 160, 96, "stand", true);
  table(p, 64, 150, 92, "#26262c", "#1a1a20");
  // the machine: a silver box with a green badge
  p.rect("#a8adb6", 82, 78, 52, 14); p.rect("#d8dde4", 82, 78, 52, 3); p.rect("#7a7f88", 82, 90, 52, 2);
  for (let x = 86; x < 130; x += 4) p.vline("#8f949c", x, 82, 89);
  p.rect("#3fd98a", 104, 82, 8, 5); p.glow("#3fd98a", 108, 84, 10, 0.25 + 0.15 * Math.sin(t * 3));
  // a signature being written on the lid
  const n = Math.floor((t * 10) % 40);
  for (let i = 0; i < Math.min(n, 24); i++) p.px("#1a1420", 88 + i, 80 + Math.round(Math.sin(i * 0.9) * 1));
  fig(p, "hwang", 66, 112, "hold");
  fig(p, "melon", 200, 112, "stand", true);
  tag(p, "hwang", 66, 115); tag(p, "melon", 200, 115); tag(p, "ram", 132, 99); tag(p, "rockman", 160, 99);
  p.vignette("#000", 0.25);
};

// ---------------------------------------------------------------- 9. Late 2016 · The Reunion (proposed)
const opReunion: Draw = (p, t) => {
  t = step(t);
  p.clear("#120e1c");
  p.rect("#1c1528", 0, 0, p.w, 92);
  // a long window over the valley at night
  p.rect("#070a1e", 10, 6, 236, 54);
  stars(p, 99, 30, 24, t);
  const r = rng(12);
  for (let i = 0; i < 90; i++) { const x = 10 + Math.floor(r() * 236), y = 40 + Math.floor(r() * 18); if (Math.sin(t * 2 + i) > -0.7) p.px(["#ffd36b", "#ffffff", "#ff9a6a"][i % 3], x, y); }
  for (let x = 10; x < 246; x += 59) p.rect("#2a2034", x, 6, 2, 54);
  // the old friends and rivals round a table, and you among them
  const seats: [string, Pose][] = [["veil", "sit"], ["ram", "cheer"], ["melon", "sit"], ["you", "cheer"], ["mario", "sit"], ["hassabis", "cheer"]];
  seats.forEach(([id, pose], i) => fig(p, id, 38 + i * 36, 108, Math.floor(t / 2) % 2 && pose === "cheer" ? "cheer" : pose === "cheer" ? "wave" : "sit"));
  table(p, 16, 240, 96, "#e8e4dc", "#a09a8c", "#e8e4dc");
  for (let i = 0; i < 6; i++) { const x = 34 + i * 36; p.rect("#d8f0ff", x, 90, 3, 5); p.rect("#ffe7a0", x, 92, 3, 3); }
  seats.forEach(([id], i) => tag(p, id, 38 + i * 36, 112, id === "you" ? "#ffd23f" : "#e8e4dc"));
  p.vignette("#05030c", 0.5);
};

export const OPENING_SCENES = { opRivals, opPayday, opEmpires, opBreakthrough, opGiants, opAlliance, opGo, opMachine, opReunion };
export type OpeningSceneId = keyof typeof OPENING_SCENES;
/** For the cutscenes that already had people in them: a figure of a given look. */
export function drawLook(p: Painter, look: PixelLook, x: number, base: number, pose: Pose = "stand", flip = false) {
  const g = figureGrid(look, pose);
  g.blit(p.ctx, Math.round(x - g.w / 2), Math.round(base - g.h), 1, flip);
}
export { cinemaPlayer };
