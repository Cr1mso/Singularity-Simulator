// A simple drawn portrait for an executive, made up from their id so it's the same every time,
// or drawn from a chosen look (your own character, set in your profile).
import type { Look } from "../profile";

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

export function Avatar({ id, size = 64, look }: { id: string; size?: number; look?: Look }) {
  const l = look ?? lookFromId(id);
  const skin = at(SKIN, l.skin);
  const hair = at(HAIR, l.hairColor);
  const bg = at(BG, l.background);
  const shirt = at(SHIRT, l.shirt);
  const style = ((l.hairStyle % HAIR_STYLES.length) + HAIR_STYLES.length) % HAIR_STYLES.length; // 0 short, 1 long, 2 bald, 3 curly, 4 bun
  const { glasses, beard } = l;
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 64 64" role="img" aria-hidden="true">
      <rect width="64" height="64" fill={bg} />
      {style === 1 && <path d="M14 30 Q14 10 32 10 Q50 10 50 30 L52 56 L12 56 Z" fill={hair} />}
      <path d="M10 64 Q12 46 32 46 Q52 46 54 64 Z" fill={shirt} />
      <rect x="27" y="38" width="10" height="10" rx="3" fill={skin} />
      <ellipse cx="32" cy="29" rx="13" ry="15" fill={skin} />
      {style === 0 && <path d="M19 26 Q19 13 32 13 Q45 13 45 26 Q40 19 32 19 Q24 19 19 26 Z" fill={hair} />}
      {style === 1 && <path d="M19 27 Q20 14 32 14 Q44 14 45 27 Q38 20 32 20 Q26 20 19 27 Z" fill={hair} />}
      {style === 2 && <path d="M19 27 Q19 21 22 19 Q21 24 21 28 Z M45 27 Q45 21 42 19 Q43 24 43 28 Z" fill={hair} />}
      {style === 3 && (
        <g fill={hair}>
          {[18, 23, 28, 33, 38, 43].map((x) => <circle key={x} cx={x + 1.5} cy={17 + Math.abs(x - 31) / 4} r="5" />)}
        </g>
      )}
      {style === 4 && (
        <g fill={hair}>
          <circle cx="32" cy="11" r="6" />
          <path d="M19 26 Q19 14 32 14 Q45 14 45 26 Q40 19 32 19 Q24 19 19 26 Z" />
        </g>
      )}
      <circle cx="27" cy="29" r="1.6" fill="#1d1a17" />
      <circle cx="37" cy="29" r="1.6" fill="#1d1a17" />
      <path d="M28 36 Q32 38.5 36 36" stroke="#5a3a2a" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      {beard && <path d="M20 31 Q21 44 32 45 Q43 44 44 31 Q42 40 32 41 Q22 40 20 31 Z" fill={hair} opacity="0.9" />}
      {glasses && (
        <g stroke="#1d1a17" strokeWidth="1.2" fill="none">
          <circle cx="27" cy="29" r="4" />
          <circle cx="37" cy="29" r="4" />
          <path d="M31 29 L33 29" />
        </g>
      )}
    </svg>
  );
}
