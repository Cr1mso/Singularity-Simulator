// GENERATED from "Game development/Singulator sourcesnew/scenes/04-breakthrough.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, table, floorBand } from "./_kit";

// The chat's scene 04: "Three scientists around a computer displaying an image correctly identified by a neural
// network, with two GPUs running the experiment."
const CAT = [
  "..o.......o..",
  ".oOo.....oOo.",
  ".oOOooooooOo.",
  ".oOOOOOOOOOo.",
  "oOOkOOOOOkOOo",
  "oOOOOOpOOOOOo",
  "oOOOOwwwOOOOo",
  ".oOOOOOOOOOo.",
  "..ooOOOOOoo..",
  "....ooooo....",
];
export const scene: OpeningScene = {
  id: "opBreakthrough", order: 4, when: "2012", title: "The Breakthrough", status: "draft",
  caption: "2012. {@hint}, his student {@sutsikov} and {@krizov} train a neural network on two graphics cards, and it sees. For decades, we taught machines rules. Now they were learning patterns from data.",
  cast: ["hint", "sutsikov", "krizov"],
  composition: "A university lab at night. A big monitor shows a pixel photo of a cat being recognised: the label CAT 97% types itself in, with confidence bars for CAT, DOG and CAR. Beside it an open computer with two green-lit graphics cards. Geoffrey points at the screen, Ilya types, Alex holds a coffee; a chalkboard shows a small network.",
  source: "Earlier chat, User 4 (pasted scene list), scene 04 'The Breakthrough'.",
  draw: (p, t) => {
    t = step(t);
    p.clear("#14162a");
    p.rect("#1d2138", 0, 0, p.w, 96);
    // chalkboard
    p.rect("#2a4a3a", 8, 10, 60, 40); p.rect("#6b4a2f", 6, 8, 64, 2);
    const cols: [number, number[]][] = [[18, [18, 30, 42]], [38, [16, 25, 34, 43]], [58, [24, 38]]];
    for (let c = 0; c + 1 < cols.length; c++) for (const a of cols[c][1]) for (const b of cols[c + 1][1]) p.line("#7aa08a", cols[c][0], a, cols[c + 1][0], b);
    for (const [x, ys] of cols) for (const y of ys) p.circle("#e8e4dc", x, y, 2);
    // the monitor: one picture, recognised
    p.rect("#0b0c14", 88, 6, 112, 70); p.rect("#06231d", 91, 9, 106, 64);
    const ox = 100, oy = 18, S = 3, pal: Record<string, string> = { o: "#3a2a1a", O: "#c9a45a", k: "#1a1420", p: "#e07aa2", w: "#e8e4dc" };
    CAT.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = pal[row[i]]; if (c) p.rect(c, ox + i * S, oy + j * S, S, S); } });
    p.rect("#3fe07a", ox - 2, oy - 2, 13 * S + 4, 1); p.rect("#3fe07a", ox - 2, oy + 10 * S + 1, 13 * S + 4, 1); p.rect("#3fe07a", ox - 2, oy - 2, 1, 10 * S + 4); p.rect("#3fe07a", ox + 13 * S + 1, oy - 2, 1, 10 * S + 4);
    const shown = Math.min(1, Math.max(0, (t - 0.8) / 1.6));
    const bars: [string, number][] = [["CAT", 0.97], ["DOG", 0.02], ["CAR", 0.01]];
    bars.forEach(([name, v], i) => { const y = 22 + i * 12; p.text(name, 148, y, "#b9ffd9"); p.rect("#0f3a2e", 164, y, 28, 5); p.rect(i === 0 ? "#3fe07a" : "#2a8a5a", 164, y, Math.max(1, Math.round(28 * v * shown)), 5); });
    if (shown >= 1 && Math.floor(t * 2) % 2) p.text("CAT 97%", 146, 60, "#ffffff");
    // the computer with two graphics cards
    p.rect("#26262e", 210, 48, 36, 48); p.rect("#3a3a44", 213, 54, 30, 12); p.rect("#3fd98a", 213, 64, 30, 1); p.rect("#3a3a44", 213, 70, 30, 12); p.rect("#3fd98a", 213, 80, 30, 1);
    p.glow("#3fd98a", 228, 68, 16, 0.25 + 0.1 * Math.sin(t * 4));
    floorBand(p, 96, "#262238", "#201c30");
    table(p, 96, 196, 88);
    fig(p, "hint", 74, 104, "point");
    fig(p, "sutsikov", 132, 104, "sit");
    fig(p, "krizov", 176, 104, "hold", true);
    tag(p, "hint", 74, 108); tag(p, "sutsikov", 132, 108); tag(p, "krizov", 176, 108);
    p.vignette("#05030c", 0.55);
  },
};
