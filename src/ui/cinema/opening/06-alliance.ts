// GENERATED from "Game development/Singulator sourcesnew/scenes/06-alliance.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, floorBand, flash, orgName } from "./_kit";

// The chat's scene 06: "The first group portrait of the new alliance, standing together in a modest laboratory. Peter
// and Reed can be shown as supporting figures, without implying they work in the lab."
export const scene: OpeningScene = {
  id: "opAlliance", order: 6, when: "2015", title: "The Alliance", status: "draft",
  caption: "2015. {@ram} and {@melon} start a new research lab, {@org:openlab}, with {@rockman} and {@sutsikov} leading the work; {@veil} and {@hoffmann} back it. They agreed on one thing: the future of intelligence must be shaped carefully.",
  cast: ["ram", "melon", "rockman", "sutsikov", "veil", "hoffmann"],
  composition: "The alliance's first group portrait in a small, half-unpacked lab: Ram, Melon, Greg and Ilya together in the middle in front of a whiteboard with the lab's name; Peter and Reed stand at the edges, a step apart, as backers. Boxes, one desk, a camera flash.",
  source: "Earlier chat, User 4 (pasted scene list), scene 06 'The Alliance'. The game calls the lab OpenIntelligence (the chat proposed 'OpenMind').",
  draw: (p, t) => {
    t = step(t);
    p.clear("#1f1d2c");
    p.rect("#2c2a3c", 0, 0, p.w, 96);
    // whiteboard with the lab's name
    const name = orgName("openlab").toUpperCase();
    p.rect("#f4f1ea", 70, 10, 116, 34); p.rect("#a8a498", 70, 44, 116, 2);
    p.text(name, 128 - p.textWidth(name) / 2, 16, "#1a1420");
    p.line("#2c5aa0", 80, 32, 100, 26); p.line("#2c5aa0", 100, 26, 118, 34); p.line("#2c5aa0", 118, 34, 150, 24); p.text("AGI?", 156, 28, "#c0403b");
    // boxes and a single desk: a modest lab
    for (const [x, y, w, h] of [[8, 76, 20, 20], [24, 82, 16, 14], [226, 80, 22, 16]]) { p.rect("#a07a4a", x, y, w, h); p.rect("#8a643a", x, y + h / 2 - 1, w, 2); }
    floorBand(p, 96, "#2a2636", "#24202e");
    // the founders together
    const core = ["ram", "melon", "rockman", "sutsikov"];
    core.forEach((id, i) => fig(p, id, 92 + i * 24, 108, i === 1 ? "cheer" : "stand", i >= 2));
    // the backers, a step apart
    fig(p, "veil", 40, 106, "stand"); fig(p, "hoffmann", 214, 106, "stand", true);
    core.forEach((id, i) => tag(p, id, 92 + i * 24, 112));
    tag(p, "veil", 40, 110, "#b8b4c8"); tag(p, "hoffmann", 214, 110, "#b8b4c8");
    flash(p, t, 4.5, 0.45);
    p.vignette("#05030c", 0.5);
  },
};
