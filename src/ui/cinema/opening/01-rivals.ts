// GENERATED from "Game development/Singulator sourcesnew/scenes/01-rivals.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, stars, crt, table, floorBand, label } from "./_kit";

// The chat's scene 01: "Two rival startup offices, then Melon and Peter facing one another across a conference table."
export const scene: OpeningScene = {
  id: "opRivals", order: 1, when: "1999–2000", title: "The Rivals", status: "draft",
  caption: "1999. The internet is a gold rush. {@melon} is building an online bank; across town {@veil} and {@levin} are building a payment system. The companies merge. They had competing visions of the future, and working together proved even harder.",
  cast: ["melon", "veil", "levin"],
  composition: "Left: the two rival offices in small windows (NETPAY, CONFIDE). Right, the big picture: after the merger, Melon and Peter face each other across a conference table, Max at Peter's shoulder, a spark of tension between them.",
  source: "Earlier chat, User 4 (pasted scene list), scene 01 'The Rivals'.",
  draw: (p, t) => {
    t = step(t);
    p.clear("#16121f");
    // left: the two offices, small, stacked like two memories
    for (const [y, sign, wall, glow] of [[6, "NETPAY", "#3a2f55", "#3fe07a"], [66, "CONFIDE", "#2f3a55", "#6ab0ff"]] as const) {
      p.rect(wall, 6, y, 76, 56);
      p.rect("#0f1022", 10, y + 4, 30, 18); stars(p, y + 3, 8, 10, 30, y + 18, t);
      p.rect("#5a4a7a", 44, y + 6, 34, 9); p.text(sign, 61 - p.textWidth(sign) / 2, y + 8, "#ffd23f");
      floorBand(p, y + 44, "#2a2236", "#231c2e", 6, 76);
      crt(p, 12, y + 26, t, y, glow === "#3fe07a" ? "#0a2a1c" : "#0a1a2a", glow);
    }
    // (the people are in the big picture on the right; the left shows only their two offices)
    p.rect("#0b0c14", 84, 0, 3, 128);
    // right: the merged company's boardroom
    p.rect("#2a2233", 87, 0, 169, 96);
    p.rect("#e8e4dc", 120, 10, 104, 30); // the org chart nobody agrees on
    p.rect("#c0403b", 130, 16, 22, 8); p.rect("#2c5aa0", 192, 16, 22, 8); p.line("#5a5a66", 141, 24, 171, 32); p.line("#5a5a66", 203, 24, 171, 32); p.rect("#a2a5ab", 162, 30, 18, 6);
    p.text("CEO?", 165, 31, "#1a1420");
    floorBand(p, 96, "#3a2e3e", "#30263a", 87, 169);
    // Melon on the left of the table, Peter and Max on the right
    fig(p, "melon", 116, 104, "point");
    fig(p, "veil", 214, 104, "stand", true);
    fig(p, "levin", 236, 104, "hold", true);
    table(p, 128, 202, 90, "#5a3a20", "#3a2614");
    p.rect("#e8e4dc", 140, 87, 10, 3); p.rect("#e8e4dc", 180, 87, 10, 3); // two different plans
    // the spark
    const k = Math.floor(t * 3) % 3;
    if (k) { p.px("#ffd23f", 165, 66 - k); p.px("#ffd23f", 163 + k, 68); p.px("#ffd23f", 167 - k, 68); p.px("#ff8a3a", 165, 69 + k); }
    tag(p, "melon", 116, 108); tag(p, "veil", 210, 108); tag(p, "levin", 238, 115);
    label(p, "1999", 44, 120, "#ffd23f");
    p.vignette("#05030c", 0.55);
  },
};
