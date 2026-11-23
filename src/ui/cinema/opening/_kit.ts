// GENERATED from "Game development/Singulator sourcesnew/scenes/_kit.ts". Edit it there, then run `npm run sync` there.
// Shared drawing helpers for the opening's scenes. Copied into Singulator2/src/ui/cinema/opening/ by `npm run sync`,
// so the imports below are relative to that folder (they resolve inside the game, not here).
// Everything is drawn on the cutscene canvas: 256 x 128 pixels, scaled up with crisp pixels by the game.
import { Painter, rng } from "../pixelkit";
import { CAST_BY_ID, orgName, storyName, type PixelLook } from "../../../content/cast";
import { paintFigure, paintPortrait, type Grid, type Pose } from "../../people/pixelPeople";
import { cinemaPlayer } from "../castContext";

export { Painter, rng, orgName, storyName };
export type { PixelLook, Pose };
export type Draw = (p: Painter, t: number) => void;

/** One scene of the opening: the picture, its caption and the notes reviewers see in the gallery. */
export interface OpeningScene {
  id: string; // stable: the game's SceneId
  order: number;
  when: string; // shown in the gallery
  title: string;
  caption: string; // {@id} cast names, {@org:x} organisations, {founder}, {company}, {city}, {year}
  cast: string[]; // cast ids on screen ("you" = the player)
  composition: string; // what the picture shows, for reviewers
  source: string; // where it comes from in the earlier chat (docs/sources/earlier-chat-extracted.txt)
  status: "draft" | "variant"; // draft: plays in the game; variant: review only, not in the game
  seconds?: number;
  draw: Draw;
}

/** Animation in pixel-art beats. */
export const step = (t: number, fps = 12) => Math.floor(t * fps) / fps;

// ---------------------------------------------------------------- people
const cache = new Map<string, Grid>();
const memo = (k: string, make: () => Grid) => { let g = cache.get(k); if (!g) { g = make(); cache.set(k, g); } return g; };
export const lookOf = (id: string): PixelLook => (id === "you" ? cinemaPlayer().look : CAST_BY_ID[id]?.look ?? cinemaPlayer().look);
const keyOf = (id: string) => (id === "you" ? "you:" + JSON.stringify(cinemaPlayer().look) : id);

/** A full figure (about 16 x 40) with its feet at (x, base). flip: facing left. */
export function fig(p: Painter, id: string, x: number, base: number, pose: Pose = "stand", flip = false) {
  const g = memo("f:" + keyOf(id) + pose, () => paintFigure(lookOf(id), pose));
  g.blit(p.ctx, Math.round(x - g.w / 2), Math.round(base - g.h), 1, flip);
}
/** A figure of any look (people with no cast entry, like the Go champion). */
export function figLook(p: Painter, look: PixelLook, x: number, base: number, pose: Pose = "stand", flip = false) {
  const g = memo("l:" + JSON.stringify(look) + pose, () => paintFigure(look, pose));
  g.blit(p.ctx, Math.round(x - g.w / 2), Math.round(base - g.h), 1, flip);
}
/** The cast portrait as a photo: 32 x 32 (times scale) with a white border and a little shadow. */
export function photo(p: Painter, id: string, x: number, y: number, scale = 1, border = "#f4f1ea") {
  const g = memo("p:" + keyOf(id), () => paintPortrait(lookOf(id)));
  const s = 32 * scale;
  p.alpha(0.35); p.rect("#000", x + 2, y + 2, s + 4, s + 4); p.alpha(1);
  p.rect(border, x - 2, y - 2, s + 4, s + 4);
  g.blit(p.ctx, x, y, scale);
}
/** A head-and-shoulders close-up (the portrait without its background), for over-the-shoulder shots. */
export function bust(p: Painter, id: string, x: number, y: number, scale = 1, flip = false) {
  const g = memo("b:" + keyOf(id), () => paintPortrait(lookOf(id), { bg: false }));
  g.blit(p.ctx, x, y, scale, flip);
}
/** A name tag: first name in the 3x5 font on a dark strip, centred on x. */
export function tag(p: Painter, id: string, x: number, y: number, color = "#e8e4dc") {
  const name = (id === "you" ? cinemaPlayer().name.split(" ")[0] || "You" : storyName(id, true)).toUpperCase();
  label(p, name, x, y, color);
}
export function label(p: Painter, text: string, x: number, y: number, color = "#e8e4dc", bg = "#0b0c14") {
  const w = p.textWidth(text);
  p.alpha(0.78); p.rect(bg, Math.round(x - w / 2) - 2, y - 1, w + 4, 7); p.alpha(1);
  p.text(text, Math.round(x - w / 2), y, color);
}

// ---------------------------------------------------------------- props and rooms
export function stars(p: Painter, seed: number, n: number, x0: number, w: number, yMax: number, t: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const x = x0 + Math.floor(r() * w), y = Math.floor(r() * yMax); if (Math.sin(t * (1 + r() * 2) + r() * 6) > -0.5) p.px(i % 3 ? "#ffffff" : "#c9d6ff", x, y); }
}
export function crt(p: Painter, x: number, y: number, t: number, seed: number, screen = "#0a2a1c", ink = "#3fe07a") {
  p.rect("#c9c0a8", x, y, 22, 17); p.rect("#a59c84", x, y + 15, 22, 2); p.rect(screen, x + 2, y + 2, 18, 12);
  for (let i = 0; i < 4; i++) { const r = rng(seed + i + Math.floor(t * 2))(); p.rect(ink, x + 4, y + 4 + i * 3, 3 + Math.floor(r * 12), 1); }
  p.rect("#b8af96", x + 6, y + 17, 10, 3); p.rect("#8f876f", x + 2, y + 20, 18, 2);
}
export function monitor(p: Painter, x: number, y: number, w: number, h: number, screen = "#0d1a2a") {
  p.rect("#26262e", x, y, w, h); p.rect(screen, x + 2, y + 2, w - 4, h - 5); p.rect("#3a3a44", x + w / 2 - 3, y + h, 6, 3); p.rect("#3a3a44", x + w / 2 - 7, y + h + 3, 14, 2);
}
export function table(p: Painter, x0: number, x1: number, y: number, top = "#6b4a2f", leg = "#4a321f", cloth?: string) {
  p.rect(cloth ?? top, x0, y, x1 - x0, 4);
  if (cloth) p.rect("#cfc8b8", x0, y + 4, x1 - x0, 9);
  else { p.rect(leg, x0 + 3, y + 4, 3, 14); p.rect(leg, x1 - 6, y + 4, 3, 14); }
}
export function floorBand(p: Painter, y: number, c1: string, c2: string, x0 = 0, w = p.w) {
  p.rect(c1, x0, y, w, p.h - y);
  for (let x = x0; x < x0 + w; x += 18) p.vline(c2, x, y, p.h - 1);
  p.hline(c2, x0, x0 + w - 1, y);
}
export function windowCity(p: Painter, x: number, y: number, w: number, h: number, t: number, seed: number, night = true) {
  p.rect(night ? "#0b0d2a" : "#9cc0dc", x, y, w, h);
  if (night) stars(p, seed, Math.round(w / 6), x, w, y + h / 2, t);
  const r = rng(seed);
  for (let xx = x; xx < x + w - 4; xx += 6) { const bh = 6 + Math.floor(r() * (h * 0.6)); p.rect(night ? "#0f0f26" : "#7a98b4", xx, y + h - bh, 5, bh); if (night && r() < 0.6) p.px("#ffd36b", xx + 2, y + h - bh + 3); }
  p.rect("#3a2f45", x - 2, y - 2, w + 4, 2); p.rect("#3a2f45", x - 2, y + h, w + 4, 2);
}
/** A camera flash every `every` seconds. */
export function flash(p: Painter, t: number, every = 4, strength = 0.55) {
  if ((t + 1) % every < 0.12) { p.alpha(strength); p.rect("#ffffff", 0, 0, p.w, p.h); p.alpha(1); }
}
/** A news camera on a tripod, facing right (or left with flip). */
export function newsCamera(p: Painter, x: number, base: number, t: number, flip = false) {
  const d = flip ? -1 : 1;
  p.line("#3a3a44", x, base, x - 5, base - 14); p.line("#3a3a44", x, base, x + 5, base - 14); p.line("#3a3a44", x, base, x, base - 14);
  p.rect("#1e1e26", x - 6, base - 22, 12, 8); p.rect("#3a3a44", x + d * 6 - (flip ? 4 : 0), base - 21, 4, 5);
  if (Math.floor(t * 2) % 2) p.px("#ff4a4a", x - d * 4, base - 21);
}
export function divider(p: Painter, x: number, c = "#0b0c14") { p.rect(c, x - 1, 0, 2, p.h); }
