// GENERATED from "Game development/Singulator sourcesnew/scenes/08-machine.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, floorBand, table } from "./_kit";

// The chat's scene 08 (the one the user singled out: "i like"): "Jinsen opening the enormous computer on a table, with
// Melon and the research team watching. This is based on an actual, memorable event."
export const scene: OpeningScene = {
  id: "opMachine", order: 8, when: "August 2016", title: "The Machine", status: "draft",
  caption: "August 2016. {@hwang} carries the first {@org:supplier} AI supercomputer into {@org:openlab}'s office himself, and signs the lid. The scientists had their theories. The billionaires had their ambitions. Now they had the machines.",
  cast: ["hwang", "melon", "ram", "rockman", "sutsikov"],
  composition: "A bright, plain office. On the table, a big silver box with a green badge; its lid lifts as Jinsen, in his leather jacket, leans over it and a signature writes itself across the top. Melon stands on the right with arms folded, smiling; Ram, Greg and Ilya crowd in behind. The whiteboard holds the team's notes.",
  source: "Earlier chat, User 4 (pasted scene list), scene 08 'The Machine' (marked 'i like' by the user). GreenCore is the GPU supplier (confirmed by the user).",
  draw: (p, t) => {
    t = step(t);
    p.clear("#e6e2d8");
    p.rect("#d4cfc2", 0, 0, p.w, 84);
    // whiteboard and a doorway
    p.rect("#f8f6f0", 150, 8, 92, 44); p.rect("#a8a498", 150, 52, 92, 2);
    for (let i = 0; i < 4; i++) p.rect("#5a6a8a", 156, 14 + i * 8, 40 + ((i * 17) % 30), 2);
    p.text("TO THE FUTURE", 196 - p.textWidth("TO THE FUTURE") / 2, 44, "#c0403b");
    p.rect("#bdb6a6", 12, 14, 30, 70); p.rect("#a49c8a", 14, 16, 26, 68);
    floorBand(p, 84, "#9a948a", "#8f897f");
    // the team behind the table
    fig(p, "ram", 118, 94); fig(p, "rockman", 142, 94, "stand", true); fig(p, "sutsikov", 166, 94, "stand", true);
    table(p, 56, 160, 92, "#26262c", "#1a1a20");
    // the machine, its lid lifting
    const open = Math.min(1, (t % 8) / 2);
    p.rect("#a8adb6", 76, 78, 60, 14); p.rect("#7a7f88", 76, 90, 60, 2);
    for (let x = 80; x < 132; x += 4) p.vline("#8f949c", x, 82, 89);
    const lift = Math.round(open * 6);
    p.rect("#d8dde4", 76, 74 - lift, 60, 4); p.rect("#bfc4cc", 76, 78 - lift, 60, lift);
    p.rect("#3fd98a", 100, 82, 10, 5); p.glow("#3fd98a", 105, 84, 12, 0.3 + 0.15 * Math.sin(t * 3));
    const n = Math.floor(((t % 8) * 10) % 60);
    for (let i = 0; i < Math.min(n, 36); i++) p.px("#1a1420", 86 + i, 75 - lift + Math.round(Math.sin(i * 0.9)));
    fig(p, "hwang", 62, 112, "hold");
    fig(p, "melon", 206, 112, "stand", true);
    tag(p, "hwang", 62, 115); tag(p, "melon", 206, 115);
    tag(p, "ram", 118, 99); tag(p, "rockman", 142, 99); tag(p, "sutsikov", 166, 99);
    p.vignette("#000", 0.25);
  },
};
