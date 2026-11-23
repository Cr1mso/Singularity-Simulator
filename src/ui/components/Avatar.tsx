// Portraits for talent and for you. They are pixel-art now (src/ui/people/pixelPeople.ts); the palettes below are
// still what the profile's look picks from, and pixelLookOf turns that look into a pixel-art one.
import type { Look } from "../profile";
import type { PixelLook } from "../../content/cast";
import { Portrait, eliteLook } from "../people/Portrait";

export const SKIN = ["#f5d6c0", "#eac3a2", "#d9a77f", "#c08a5f", "#9a6a45", "#6f4a2f", "#4e3322"];
export const HAIR = ["#1d1a17", "#3b2a1e", "#6a4527", "#a8743f", "#d9b26b", "#9d9d9d", "#e8e4dc", "#7a2f1e"];
export const BG = ["#2f4858", "#3d5a6c", "#4a3f5c", "#5c4a3d", "#3d5c4a", "#5c3d48", "#34495e", "#4b5d3a"];
export const SHIRT = ["#c9a45a", "#5b9bd5", "#6fb36a", "#d36b5a", "#8d6cc9", "#e0e0e0", "#2f3b45", "#c47f3a"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const HAIR_STYLES = ["Short", "Long", "Bald", "Curly", "Bun"];

/** The look made up from an id: the same every time. */
export function lookFromId(id: string): Look {
  const h = hash(id);
  return {
    skin: h % SKIN.length,
    hairColor: (h >>> 3) % HAIR.length,
    background: (h >>> 6) % BG.length,
    shirt: (h >>> 9) % SHIRT.length,
    hairStyle: (h >>> 12) % HAIR_STYLES.length,
    glasses: (h >>> 15) % 3 === 0,
    beard: (h >>> 17) % 4 === 0,
  };
}

const at = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length];

/** A profile Look (indices into the palettes above, set in the profile) as a pixel-art look. */
export function pixelLookOf(l: Look): PixelLook {
  const style = ((l.hairStyle % HAIR_STYLES.length) + HAIR_STYLES.length) % HAIR_STYLES.length;
  return {
    skin: Math.min(5, Math.round((at([0, 1, 2, 3, 4, 5, 6], l.skin) * 5) / 6)),
    hair: (["short", "long", "bald", "curly", "bun"] as const)[style],
    hairColor: at(["black", "darkbrown", "brown", "orange", "blond", "grey", "white", "auburn"] as const, l.hairColor),
    glasses: l.glasses ? "square" : undefined,
    face: l.beard ? "beard" : undefined,
    outfit: "tee",
    color: at(["tan", "blue", "green", "red", "plum", "white", "charcoal", "brown"], l.shirt),
    mouth: "smile",
    bg: at(["slate", "blue", "plum", "sand", "green", "red", "night", "teal"], l.background),
  };
}

/** A pixel-art portrait (src/ui/people): from a chosen look (your own character), or the talent's cast look or one
 * made up from its id, the same every time. */
export function Avatar({ id, size = 64, look }: { id: string; size?: number; look?: Look }) {
  return <Portrait look={look ? pixelLookOf(look) : eliteLook(id)} size={size} className="avatar" />;
}
