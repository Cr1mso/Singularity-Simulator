// GENERATED from "Game development/Singulator sourcesnew/scenes/05-giants.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, divider, label, rng, orgName } from "./_kit";

// The chat's scene 05: "Demos shaking hands with a Google executive on one side, and Mark welcoming Yann to a new
// laboratory on the other."
export const scene: OpeningScene = {
  id: "opGiants", order: 5, when: "2013–2014", title: "The Giants Awaken", status: "draft",
  caption: "2013 and 2014. The giants noticed. {@pages}'s search company buys {@hassabis}'s lab, and {@zuckenberg} brings in {@lekun} to lead his company's AI research. Intelligence was no longer just an academic pursuit.",
  cast: ["hassabis", "pages", "zuckenberg", "lekun"],
  composition: "Two halves. Left: in front of a glass tower, Demos shakes hands with Larry while an ACQUIRED stamp thumps onto a contract and money falls. Right: Mark holds open the door of a brand-new AI research lab for Yann.",
  source: "Earlier chat, User 4 (pasted scene list), scene 05 'The Giants Awaken'. Moodol is the game's search-and-AI company.",
  draw: (p, t) => {
    t = step(t);
    // left: the acquisition
    p.sky([[0, "#8fb4d8"], [50, "#b8d0e4"], [90, "#dfe6ea"]], 0, 128, 100);
    p.rect("#4c6e94", 12, 10, 50, 90); for (let y = 16; y < 96; y += 7) for (let x = 16; x < 58; x += 8) p.rect("#a8c4e0", x, y, 5, 4);
    p.text(orgName("deeplab").toUpperCase(), 37 - p.textWidth(orgName("deeplab").toUpperCase()) / 2, 4, "#2a3a5a");
    p.rect("#b8b4a8", 0, 100, 128, 28);
    fig(p, "pages", 58, 112);
    fig(p, "hassabis", 84, 112, "point", true);
    // the contract and the stamp
    p.rect("#f4f1ea", 92, 70, 26, 30); for (let i = 0; i < 5; i++) p.rect("#a2a5ab", 95, 74 + i * 4, 18, 1);
    const k = (t * 1.2) % 2;
    const sy = k < 0.4 ? 40 + k * 60 : 64;
    if (k >= 0.4) { p.rect("#c0403b", 94, 88, 22, 7); p.text("SOLD", 97, 89, "#f4f1ea"); }
    p.rect("#5a3a20", 101, sy - 10, 8, 10); p.rect("#3a2614", 99, sy, 12, 4);
    const r = rng(3);
    for (let i = 0; i < 6; i++) { const y = ((t * 26 + i * 20) % 70) - 6; p.rect("#4f8c4c", 10 + Math.floor(r() * 100), y, 4, 3); }
    tag(p, "pages", 58, 116); tag(p, "hassabis", 84, 116);
    divider(p, 128);
    // right: a new lab, and its new leader
    p.rect("#30343e", 128, 0, 128, 100);
    p.rect("#e8e4dc", 150, 18, 84, 66); p.rect("#2f4a8a", 150, 18, 84, 10);
    p.text("AI RESEARCH", 192 - p.textWidth("AI RESEARCH") / 2, 21, "#e8e4dc");
    p.rect("#5a6a7a", 180, 44, 24, 40); // the door, open
    p.rect("#3a4a5a", 182, 46, 6, 38);
    for (let i = 0; i < 3; i++) p.rect("#9ad0ff", 156 + i * 64 / 3, 34, 8, 6);
    p.rect("#26262e", 128, 100, 128, 28);
    fig(p, "zuckenberg", 170, 112, "wave");
    fig(p, "lekun", 216, 112, "stand", true);
    tag(p, "zuckenberg", 170, 116); tag(p, "lekun", 216, 116);
    label(p, "WELCOME", 192, 90, "#ffd23f");
    p.vignette("#000", 0.3);
  },
};
