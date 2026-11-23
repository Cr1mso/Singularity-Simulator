// GENERATED from "Game development/Singulator sourcesnew/scenes/09-your-lab.ts". Edit it there, then run `npm run sync` there.
import { type OpeningScene, step, fig, tag, photo, floorBand, windowCity, label } from "./_kit";

// The transition into play. The chat ended the opening on a title card ("The race began before you arrived", later
// corrected by the user: "you arent entering the race new, you are one of the friendgroup ... starting from the same
// line"). This scene shows the player in their own modest lab with the friend group a text message away.
// It does not say which company the player sold or which starts are "equal": those depend on the start you picked
// (see docs/GAME_AND_STORY.md, open questions).
export const scene: OpeningScene = {
  id: "opYourLab", order: 9, when: "Early 2017", title: "Your Turn", status: "draft",
  caption: "{year}, {city}. The race began before you arrived, but you are no stranger to it. You know these people: some are friends, some are rivals, all of them are starting labs of their own. {company} is yours. What happens next is up to you.",
  cast: ["you", "ram", "melon", "mario"],
  composition: "Night. The player stands in their own small, half-empty lab: one server rack humming, a desk, boxes, the city through the window. On the desk the phone lights up, and photos of Ram, Melon and Mario pop up one by one, like messages arriving from the old friend group.",
  source: "Earlier chat, User 4 (the opening's end card, and the user's correction that the player belongs to the friend group). Replaces the earlier 'reunion' proposal, which is kept as a review variant.",
  seconds: 9,
  draw: (p, t) => {
    t = step(t);
    p.clear("#120f1c");
    p.rect("#1c1828", 0, 0, p.w, 92);
    windowCity(p, 14, 10, 92, 46, t, 21);
    // the rack
    p.rect("#1b1b24", 200, 30, 30, 62); p.rect("#2c2c3a", 202, 34, 26, 54);
    for (let k = 0; k < 8; k++) { p.rect("#3a3a48", 204, 36 + k * 6, 22, 4); p.px(Math.sin(t * 5 + k * 1.9) > 0 ? "#63c74d" : "#1e4d22", 206, 37 + k * 6); p.px(Math.sin(t * 7 + k) > 0.3 ? "#ffd23f" : "#4a3a10", 209, 37 + k * 6); }
    p.glow("#63c74d", 215, 60, 22, 0.15);
    for (const [x, y, w, h] of [[150, 78, 20, 14], [168, 82, 16, 10], [236, 80, 16, 12]]) { p.rect("#a07a4a", x, y, w, h); p.rect("#8a643a", x, y + h / 2 - 1, w, 2); }
    floorBand(p, 92, "#2a2236", "#231c2e");
    // the desk and the phone
    p.rect("#6b4a2f", 112, 84, 70, 4); p.rect("#4a321f", 116, 88, 3, 14); p.rect("#4a321f", 175, 88, 3, 14);
    p.rect("#1a1a22", 132, 80, 8, 4);
    const lit = Math.floor(t * 2) % 2 === 0;
    p.rect(lit ? "#9ad0ff" : "#3a4a6a", 133, 80, 6, 3);
    fig(p, "you", 96, 106, "stand");
    tag(p, "you", 96, 110, "#ffd23f");
    // messages arriving: the friend group, one photo at a time
    const ids = ["ram", "melon", "mario"];
    ids.forEach((id, i) => {
      if (t < 1.2 + i * 1.4) return;
      const x = 128 + i * 40, y = 6;
      photo(p, id, x, y, 1);
      tag(p, id, x + 16, y + 38);
    });
    if (t > 5.8) label(p, "THE RACE BEGINS", 128, 118, "#ffd23f");
    p.vignette("#05030c", 0.55);
  },
};
