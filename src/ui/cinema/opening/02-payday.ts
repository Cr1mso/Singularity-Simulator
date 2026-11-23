// GENERATED from "Game development/Singulator sourcesnew/scenes/02-payday.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, type Draw, step, fig, tag, flash, floorBand, rng } from "./_kit";

// The chat's scene 02: "A celebratory group photograph, a giant acquisition announcement, and perhaps Melon standing
// slightly apart."
export function payday(withYou: boolean): Draw {
  return (p, t) => {
    t = step(t);
    p.clear("#262435");
    p.rect("#34304a", 0, 0, p.w, 90);
    // the announcement on a big screen
    p.rect("#0b0c14", 40, 6, 176, 30); p.rect("#12223a", 43, 9, 170, 24);
    p.text("ACQUIRED", 128 - p.textWidth("ACQUIRED") / 2, 12, "#9ad0ff");
    const ticker = "$1.5 BILLION   ";
    const off = Math.floor(t * 18) % (ticker.length * 8);
    p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(43, 20, 170, 12); p.ctx.clip();
    for (let k = -1; k < 3; k++) p.text(ticker, 43 + k * ticker.length * 8 - off + 40, 22, "#ffd23f", 2);
    p.ctx.restore();
    // confetti
    const r = rng(5);
    for (let i = 0; i < 50; i++) { const x = (r() * p.w + t * 6 * (r() - 0.5) + p.w) % p.w, y = (r() * 96 + t * (12 + r() * 10)) % 96; p.px(["#ffd23f", "#4c7bbf", "#e07aa2", "#4f8c4c"][i % 4], x, y); }
    floorBand(p, 92, "#2c2438", "#251e30");
    // the photo: the payment people together...
    const row = withYou ? ["levin", "hoffmann", "veil", "stacks", "you"] : ["levin", "hoffmann", "veil", "stacks"];
    const x0 = withYou ? 34 : 44;
    row.forEach((id, i) => { const x = x0 + i * 30; fig(p, id, x, 106 - (i % 2) * 2, id === "hoffmann" ? "cheer" : id === "stacks" ? "wave" : "stand"); tag(p, id, x, 110 - (i % 2) * 2, id === "you" ? "#ffd23f" : "#e8e4dc"); });
    // ...and Melon, slightly apart
    fig(p, "melon", 222, 106, "stand", true);
    tag(p, "melon", 222, 110);
    // the photographer
    p.rect("#0b0c14", 4, 96, 18, 32); p.circle("#0b0c14", 13, 92, 5); p.rect("#3a3a44", 16, 90, 9, 6);
    flash(p, t, 4, 0.5);
    p.vignette("#000", 0.5);
  };
}

export const scene: OpeningScene = {
  id: "opPayday", order: 2, when: "2002", title: "The Payday", status: "draft",
  caption: "2002. The company is sold for $1.5 billion. {@veil}, {@levin}, {@hoffmann}, {@stacks} and {@melon} now have money, experience and a history together. The company was gone. The people behind it were just getting started.",
  cast: ["levin", "hoffmann", "veil", "stacks", "melon"],
  composition: "The sale on a big screen with a scrolling $1.5 BILLION ticker and confetti. Below, the group photo of the payment people; Melon stands slightly apart on the right (he had just been removed as CEO). A photographer's flash every few seconds.",
  source: "Earlier chat, User 4 (pasted scene list), scene 02 'The Payday'.",
  draw: payday(false),
};
