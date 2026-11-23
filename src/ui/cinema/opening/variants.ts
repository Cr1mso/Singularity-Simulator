// GENERATED from "Game development/Singulator sourcesnew/scenes/variants.ts". Edit it there, then run `npm run sync` there.
// Review-only variants: shown in the gallery, never played in the game, because the story they tell is not decided.
import { type OpeningScene, step, fig, tag, table, windowCity, rng } from "./_kit";
import { payday } from "./02-payday";

export const VARIANTS: OpeningScene[] = [
  {
    id: "opPaydayWithYou", order: 2.5, when: "2002", title: "The Payday (variant: you in the photo)", status: "variant",
    caption: "2002. The company is sold for $1.5 billion ... and {founder} is in the photo too.",
    cast: ["levin", "hoffmann", "veil", "stacks", "you", "melon"],
    composition: "Scene 02 with the player standing in the group photo. An assistant suggested this in the earlier chat; the user confirmed the player belongs to the friend group but never said the player worked at the payment company.",
    source: "Earlier chat, Assistant 4 ('keep the player visible in the old friend-group photograph'). Open question: was the player there?",
    draw: payday(true),
  },
  {
    id: "opReunion", order: 9.5, when: "Late 2016", title: "The Reunion (variant)", status: "variant",
    caption: "Late 2016. The old friends and rivals meet again, and {founder} is at the table. They had built the digital world. Now they wanted to build something that could think.",
    cast: ["veil", "ram", "melon", "you", "mario", "hassabis"],
    composition: "The previous draft's scene 9: a dinner over the valley at night with the player among the founders, glasses raised. Replaced in the game by 'Your Turn'; kept here because the assistant proposed it as the scene that shows the player belongs to the circle.",
    source: "Earlier chat, Assistant 4 ('SCENE 09 · LATE 2016 — THE NEXT FRONTIER'), not confirmed by the user.",
    draw: (p, t) => {
      t = step(t);
      p.clear("#120e1c");
      p.rect("#1c1528", 0, 0, p.w, 92);
      windowCity(p, 10, 6, 236, 54, t, 99);
      const r = rng(12);
      for (let i = 0; i < 60; i++) { const x = 10 + Math.floor(r() * 236), y = 44 + Math.floor(r() * 14); if (Math.sin(t * 2 + i) > -0.7) p.px(["#ffd36b", "#ffffff", "#ff9a6a"][i % 3], x, y); }
      const seats = ["veil", "ram", "melon", "you", "mario", "hassabis"];
      seats.forEach((id, i) => fig(p, id, 38 + i * 36, 108, i % 2 && Math.floor(t / 2) % 2 ? "cheer" : "sit"));
      table(p, 16, 240, 96, "#e8e4dc", "#a09a8c", "#e8e4dc");
      for (let i = 0; i < 6; i++) { const x = 34 + i * 36; p.rect("#d8f0ff", x, 90, 3, 5); p.rect("#ffe7a0", x, 92, 3, 3); }
      seats.forEach((id, i) => tag(p, id, 38 + i * 36, 112, id === "you" ? "#ffd23f" : "#e8e4dc"));
      p.vignette("#05030c", 0.5);
    },
  },
];
