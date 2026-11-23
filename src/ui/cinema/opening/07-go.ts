// GENERATED from "Game development/Singulator sourcesnew/scenes/07-go.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, type PixelLook, step, fig, figLook, tag, newsCamera, monitor, rng, divider } from "./_kit";

// The chat's scene 07: "The human champion facing a computer across a Go board. Demos and his team watch from another
// room, with news cameras everywhere."
// The champion and the operator are unnamed, fictional figures.
const CHAMPION: PixelLook = { skin: 2, hair: "short", hairColor: "black", outfit: "suit", color: "charcoal", inner: "white", tie: "navy", mouth: "frown", build: "slim", bg: "night" };
const OPERATOR: PixelLook = { skin: 2, hair: "crop", hairColor: "black", glasses: "thin", outfit: "shirt", color: "white", mouth: "neutral", build: "slim", bg: "night" };
const TEAM_A: PixelLook = { skin: 0, hair: "short", hairColor: "brown", glasses: "square", outfit: "hoodie", color: "grey", inner: "navy", mouth: "open", build: "slim", bg: "night" };
const TEAM_B: PixelLook = { skin: 3, hair: "bob", hairColor: "black", outfit: "sweater", color: "blue", inner: "white", mouth: "smile", build: "slim", bg: "night" };

export const scene: OpeningScene = {
  id: "opGo", order: 7, when: "March 2016", title: "The World Watches", status: "draft",
  caption: "March 2016. A program from {@hassabis}'s lab beats a legendary Go champion four games to one, and millions watch. The question was no longer whether machines could surprise us. It was what they would do next.",
  cast: ["hassabis"],
  composition: "Left two-thirds: the match hall. The champion sits at a real board opposite a terminal; an operator places the machine's stones. Stones appear one by one; news cameras on tripods blink. Right third: a glass-walled room where Demos and two teammates watch the same board on screens.",
  source: "Earlier chat, User 4 (pasted scene list), scene 07 'The World Watches'.",
  draw: (p, t) => {
    t = step(t);
    p.clear("#101018");
    // the hall
    p.rect("#1a1a26", 0, 0, 168, 128);
    p.rect("#2a2a36", 30, 6, 110, 40); p.text("THE MATCH  GAME 4", 85 - p.textWidth("THE MATCH  GAME 4") / 2, 10, "#e8e4dc");
    p.rect("#d8b066", 50, 18, 70, 24); for (let i = 0; i <= 6; i++) { p.hline("#7a5a2a", 52, 118, 20 + i * 3.5); p.vline("#7a5a2a", 52 + i * 11, 20, 41); }
    const r = rng(37), moves = Math.floor(t * 2) % 24;
    for (let i = 0; i < moves; i++) p.circle(i % 2 ? "#f4f1ea" : "#16161c", 52 + Math.floor(r() * 7) * 11, 20 + Math.floor(r() * 7) * 3.5, 1.5);
    // the table: champion on the left, terminal and operator on the right
    p.rect("#5a3a20", 40, 90, 96, 4); p.rect("#3a2614", 44, 94, 3, 14); p.rect("#3a2614", 129, 94, 3, 14);
    p.rect("#d8b066", 70, 86, 30, 5);
    for (let i = 0; i < moves; i += 3) p.px(i % 2 ? "#f4f1ea" : "#16161c", 72 + ((i * 7) % 26), 87 + (i % 3));
    figLook(p, CHAMPION, 54, 104, "hold");
    monitor(p, 104, 72, 18, 14, "#0d1a2a"); p.text("AI", 109, 76, "#9ad0ff");
    figLook(p, OPERATOR, 132, 104, "sit", true);
    newsCamera(p, 14, 120, t); newsCamera(p, 156, 120, t + 0.5, true);
    for (let i = 0; i < 9; i++) { const x = 6 + i * 19; p.circle("#05060a", x, 124, 6); if ((Math.floor(t * 3) + i * 5) % 17 === 0) p.glow("#ffffff", x, 116, 6, 0.9); }
    divider(p, 168, "#3a3a50");
    // the other room, behind glass
    p.rect("#141a28", 169, 0, 87, 128);
    monitor(p, 178, 18, 30, 20); monitor(p, 214, 18, 30, 20);
    for (const mx of [180, 216]) { p.rect("#d8b066", mx + 2, 22, 22, 12); for (let i = 0; i < moves; i += 2) p.px(i % 2 ? "#f4f1ea" : "#16161c", mx + 4 + ((i * 5) % 18), 24 + (i % 8)); }
    figLook(p, TEAM_A, 186, 100, "sit");
    fig(p, "hassabis", 212, 102, "stand");
    figLook(p, TEAM_B, 238, 100, Math.floor(t / 2) % 2 ? "cheer" : "sit", true);
    p.alpha(0.12); p.rect("#9ad0ff", 169, 0, 87, 128); p.alpha(1); // the glass
    for (let x = 172; x < 256; x += 21) p.line("#5a6a8a", x, 0, x - 18, 127);
    tag(p, "hassabis", 212, 106);
    p.vignette("#000", 0.45);
  },
};
