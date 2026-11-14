// The pieces a town is made of: trees, people, cars, houses in every regional style, and whole
// blocks (homes, Main Street, parks, schools, churches, ball fields, farms). Bright and busy on
// purpose: it's what your campus eats.
import type { ReactElement } from "react";
import { Box, p, pts, quad, shade } from "./geo";
import { SHOPS, YARD_SIGNS, rng, type HouseStyle, type Lot, type Palette, type TreeKind } from "./terrain";

export const SH = "rgba(40,55,30,0.2)"; // shadows on grass
const SKIN = ["#f1c7a4", "#d9a07a", "#a8714f", "#7a4e33", "#f5d6bd", "#c68b62"];
const SHIRTS = ["#e8504f", "#3d8bd9", "#f2c14e", "#57b26a", "#9b6bd1", "#f08a3c", "#ffffff", "#2fb5b5", "#e86fa8"];
export const CAR_COLORS = ["#d94a3d", "#3a78c2", "#f0f0ee", "#2d2f33", "#f2c14e", "#58a36a", "#9aa3ab", "#7a4fb0", "#e8833a"];
const at = (x: number, y: number, z = 0) => {
  const [sx, sy] = p(x, y, z);
  return `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`;
};
type R = () => number;
const pick = <T,>(r: R, list: T[]) => list[Math.floor(r() * list.length)];

/* ---------------- small things ---------------- */

export function Tree({ x, y, kind, s = 1, snow = false, r }: { x: number; y: number; kind: TreeKind; s?: number; snow?: boolean; r?: R }) {
  const v = r ? r() : 0.5;
  const leaf = (base: string) => shade(base, 0.9 + v * 0.25);
  let body: ReactElement;
  switch (kind) {
    case "palm":
      body = (
        <g>
          <path d="M0 0 Q3 -14 1 -30" stroke="#8a6a45" strokeWidth="2.6" fill="none" />
          <g transform="translate(1 -30)" fill="none" stroke={leaf("#4f9a3f")} strokeWidth="2.6" strokeLinecap="round">
            <path d="M0 0 Q-8 -5 -14 2" />
            <path d="M0 0 Q8 -5 14 2" />
            <path d="M0 0 Q-4 -8 -9 -9" />
            <path d="M0 0 Q5 -8 10 -8" />
            <path d="M0 0 Q0 4 -3 9" />
          </g>
        </g>
      );
      break;
    case "pine":
      body = (
        <g>
          <rect x="-1.2" y="-5" width="2.4" height="5" fill="#6b4a32" />
          <polygon points="0,-30 -9,-6 9,-6" fill={leaf("#3e7a4c")} />
          <polygon points="0,-36 -6,-17 6,-17" fill={leaf("#468a55")} />
          {snow && <polygon points="0,-36 -3.5,-25 3.5,-25" fill="#f4f8fb" />}
          {snow && <polygon points="-9,-6 -5,-10 0,-7 5,-10 9,-6" fill="#f4f8fb" opacity="0.9" />}
        </g>
      );
      break;
    case "cypress":
      body = (
        <g>
          <rect x="-1" y="-4" width="2" height="4" fill="#6b4a32" />
          <ellipse cy="-17" rx="5" ry="15" fill={leaf("#3f6e45")} />
          <ellipse cx="-1.5" cy="-20" rx="2.2" ry="9" fill={leaf("#4c7f52")} />
        </g>
      );
      break;
    case "cactus":
      body = (
        <g fill={leaf("#5f9a52")} stroke={shade("#5f9a52", 0.75)} strokeWidth="0.6">
          <rect x="-2.2" y="-20" width="4.4" height="20" rx="2.2" />
          <path d="M-2 -9 H-6 V-15" fill="none" strokeWidth="3.2" stroke={leaf("#5f9a52")} strokeLinecap="round" />
          <path d="M2 -12 H6 V-18" fill="none" strokeWidth="3.2" stroke={leaf("#5f9a52")} strokeLinecap="round" />
        </g>
      );
      break;
    case "maple": {
      const c = pick(r ?? (() => 0.5), ["#e0702f", "#d9482f", "#e8a83a", "#6fa94f"]);
      body = (
        <g>
          <rect x="-1.4" y="-9" width="2.8" height="9" fill="#6b4a32" />
          <circle cy="-15" r="9" fill={c} />
          <circle cx="-4" cy="-18" r="5" fill={shade(c, 1.15)} />
        </g>
      );
      break;
    }
    case "magnolia":
      body = (
        <g>
          <rect x="-1.4" y="-8" width="2.8" height="8" fill="#5d4330" />
          <circle cy="-15" r="9.5" fill={leaf("#2f6b3e")} />
          {[[-4, -18], [3, -14], [-1, -11], [4, -20]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r="1.4" fill="#fbf6ee" />)}
        </g>
      );
      break;
    case "birch":
      body = (
        <g>
          <rect x="-1.2" y="-12" width="2.4" height="12" fill="#f2f0ea" />
          <line x1="-1.2" y1="-6" x2="0.6" y2="-6" stroke="#333" strokeWidth="0.8" />
          <ellipse cy="-17" rx="6" ry="8" fill={snow ? "#e8eef2" : leaf("#c9c45a")} />
        </g>
      );
      break;
    case "plane":
      body = (
        <g>
          <rect x="-1.4" y="-9" width="2.8" height="9" fill="#8b7a5c" />
          <ellipse cy="-16" rx="11" ry="8.5" fill={leaf("#79ad55")} />
          <ellipse cx="-4" cy="-19" rx="5" ry="4" fill={leaf("#8cc066")} />
        </g>
      );
      break;
    default:
      body = (
        <g>
          <rect x="-1.5" y="-9" width="3" height="9" fill="#6b4a32" />
          <circle cy="-16" r="9" fill={leaf("#5a9e48")} />
          <circle cx="-4" cy="-19" r="5" fill={leaf("#6db357")} />
          {snow && <ellipse cx="-2" cy="-23" rx="6" ry="2.5" fill="#f4f8fb" />}
        </g>
      );
  }
  return (
    <g transform={`${at(x, y)} scale(${s})`}>
      <ellipse cx="3" rx="8" ry="3.4" fill={SH} />
      {body}
    </g>
  );
}

export function Person({ x, y, r, kid, sign, className }: { x: number; y: number; r: R; kid?: boolean; sign?: string; className?: string }) {
  const shirt = pick(r, SHIRTS);
  const skin = pick(r, SKIN);
  return (
    <g transform={`${at(x, y)} scale(${kid ? 0.7 : 1})`} className={className} style={className ? { animationDelay: `${-r() * 2}s` } : undefined}>
      <PersonBody shirt={shirt} skin={skin} sign={sign} />
    </g>
  );
}

export function PersonBody({ shirt, skin, sign, pants = "#3b4a5a" }: { shirt: string; skin: string; sign?: string; pants?: string }) {
  return (
    <g>
      <ellipse rx="3" ry="1.3" fill={SH} />
      <rect x="-1.8" y="-4" width="1.5" height="4" fill={pants} />
      <rect x="0.3" y="-4" width="1.5" height="4" fill={pants} />
      <rect x="-2.3" y="-9.5" width="4.6" height="6" rx="1.4" fill={shirt} />
      <circle cy="-11.5" r="2.1" fill={skin} />
      {sign && (
        <g>
          <line x1="2.4" y1="-7" x2="2.4" y2="-19" stroke="#8a6a45" strokeWidth="1" />
          <rect x="-7" y="-27" width="19" height="9" fill="#fffdf4" stroke="#333" strokeWidth="0.4" />
          <text x="2.5" y="-21" textAnchor="middle" className="tiny-sign">{sign}</text>
        </g>
      )}
    </g>
  );
}

export function Dog({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      <ellipse rx="3" ry="1" fill={SH} />
      <rect x="-3" y="-4" width="6" height="2.6" rx="1.2" fill="#a8743f" />
      <circle cx="3.3" cy="-4.6" r="1.6" fill="#a8743f" />
      <rect x="-2.6" y="-1.6" width="0.9" height="1.6" fill="#7a5530" />
      <rect x="1.6" y="-1.6" width="0.9" height="1.6" fill="#7a5530" />
    </g>
  );
}

export function Car({ x, y, along, color }: { x: number; y: number; along: "x" | "y"; color: string }) {
  const [a, b] = along === "x" ? [0.55, 0.3] : [0.3, 0.55];
  return (
    <g>
      <polygon points={quad(x, y, x + a + 0.08, y + b + 0.08)} fill="rgba(0,0,0,0.18)" />
      <Box x0={x} y0={y} x1={x + a} y1={y + b} h={4} color={color} />
      <Box x0={x + (along === "x" ? 0.12 : 0.05)} y0={y + (along === "x" ? 0.05 : 0.12)} x1={x + a - (along === "x" ? 0.15 : 0.05)} y1={y + b - (along === "x" ? 0.05 : 0.15)} z0={4} h={3} color="#9fc3da" />
    </g>
  );
}

function Pool({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  return (
    <g>
      <polygon points={quad(x0 - 0.08, y0 - 0.08, x1 + 0.08, y1 + 0.08)} fill="#efece4" />
      <polygon points={quad(x0, y0, x1, y1)} fill="#4fc3e0" />
      <polygon points={quad(x0 + 0.1, y0 + 0.1, x1 - 0.3, y0 + 0.25)} fill="#9ee3f2" opacity="0.7" />
    </g>
  );
}

function Picket({ x0, y0, x1, y1, color = "#ffffff" }: { x0: number; y0: number; x1: number; y1: number; color?: string }) {
  // a low fence along the two front edges of a yard
  const a = p(x0, y1), b = p(x1, y1), c = p(x1, y0);
  return <polyline points={pts([a, b, c])} fill="none" stroke={color} strokeWidth="2.2" strokeDasharray="1.2 1.6" transform="translate(0 -2)" />;
}

export function YardSign({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g transform={at(x, y)}>
      <line x1="0" y1="0" x2="0" y2="-7" stroke="#6b4a32" strokeWidth="1" />
      <rect x="-12" y="-15" width="24" height="9" fill="#fffdf4" stroke="#c0392b" strokeWidth="0.8" />
      <text y="-8.6" textAnchor="middle" className="tiny-sign red">{text}</text>
    </g>
  );
}

/** Text painted flat on the front (south-west) face of a building. */
function FaceText({ x, y, z, text, cls = "face-text", color }: { x: number; y: number; z: number; text: string; cls?: string; color?: string }) {
  const [sx, sy] = p(x, y, z);
  return (
    <text transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) skewY(26.57)`} textAnchor="middle" className={cls} fill={color}>
      {text}
    </text>
  );
}

/* ---------------- roofs and walls ---------------- */

/** A pitched roof whose ridge runs along x (gable ends face east). */
function RoofX({ x0, y0, x1, y1, h, r, roof, wall, snow }: { x0: number; y0: number; x1: number; y1: number; h: number; r: number; roof: string; wall: string; snow?: boolean }) {
  const ym = (y0 + y1) / 2;
  const top = snow ? "#f3f6f9" : roof;
  return (
    <g>
      <polygon points={pts([p(x0, y0, h), p(x1, y0, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={shade(top, 0.86)} />
      <polygon points={pts([p(x1, y0, h), p(x1, y1, h), p(x1, ym, h + r)])} fill={shade(wall, 0.74)} />
      <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={top} />
    </g>
  );
}

/** A pitched roof whose ridge runs along y (gable ends face the street, south-west). */
function RoofY({ x0, y0, x1, y1, h, r, roof, wall, snow, trim }: { x0: number; y0: number; x1: number; y1: number; h: number; r: number; roof: string; wall: string; snow?: boolean; trim?: string }) {
  const xm = (x0 + x1) / 2;
  const top = snow ? "#f3f6f9" : roof;
  return (
    <g>
      <polygon points={pts([p(x0, y0, h), p(x0, y1, h), p(xm, y1, h + r), p(xm, y0, h + r)])} fill={shade(top, 0.86)} />
      <polygon points={pts([p(x1, y0, h), p(x1, y1, h), p(xm, y1, h + r), p(xm, y0, h + r)])} fill={shade(top, 0.72)} />
      <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(xm, y1, h + r)])} fill={wall} stroke={trim} strokeWidth={trim ? 1 : 0} />
    </g>
  );
}

/** A hipped roof, low and wide. */
function RoofHip({ x0, y0, x1, y1, h, r, roof }: { x0: number; y0: number; x1: number; y1: number; h: number; r: number; roof: string }) {
  const ym = (y0 + y1) / 2, d = Math.min((x1 - x0) / 2, (y1 - y0) / 2);
  const R1 = p(x0 + d, ym, h + r), R2 = p(x1 - d, ym, h + r);
  return (
    <g>
      <polygon points={pts([p(x0, y0, h), p(x1, y0, h), R2, R1])} fill={shade(roof, 0.86)} />
      <polygon points={pts([p(x0, y0, h), p(x0, y1, h), R1])} fill={shade(roof, 0.92)} />
      <polygon points={pts([p(x1, y0, h), p(x1, y1, h), R2])} fill={shade(roof, 0.72)} />
      <polygon points={pts([p(x0, y1, h), p(x1, y1, h), R2, R1])} fill={roof} />
    </g>
  );
}

/** A window on the street (south-west) face, centred at x. */
function WinS({ x, y, z, w = 0.16, h = 6, trim = "#fff", glass = "#bcdcee" }: { x: number; y: number; z: number; w?: number; h?: number; trim?: string; glass?: string }) {
  return <polygon points={pts([p(x - w / 2, y, z), p(x + w / 2, y, z), p(x + w / 2, y, z + h), p(x - w / 2, y, z + h)])} fill={glass} stroke={trim} strokeWidth="0.8" />;
}
/** A window on the side (south-east) face, centred at y. */
function WinE({ x, y, z, w = 0.16, h = 6, trim = "#fff", glass = "#a9cbe0" }: { x: number; y: number; z: number; w?: number; h?: number; trim?: string; glass?: string }) {
  return <polygon points={pts([p(x, y - w / 2, z), p(x, y + w / 2, z), p(x, y + w / 2, z + h), p(x, y - w / 2, z + h)])} fill={glass} stroke={trim} strokeWidth="0.8" />;
}

function Chimney({ x, y, z, h = 9, smoke }: { x: number; y: number; z: number; h?: number; smoke?: boolean }) {
  return (
    <g>
      <Box x0={x} y0={y} x1={x + 0.14} y1={y + 0.14} z0={z} h={h} color="#9a5a44" />
      {smoke && (
        <g transform={at(x + 0.07, y + 0.07, z + h)}>
          <circle cx="1" cy="-5" r="3" fill="rgba(240,240,240,0.8)" className="steam" />
          <circle cx="-2" cy="-12" r="4" fill="rgba(240,240,240,0.55)" className="steam s2" />
        </g>
      )}
    </g>
  );
}

/** One home, in the style of its town. `x0..y1` is the house's footprint. */
export function House({ style, x0, y0, x1, y1, wall, roof, pal, r }: { style: HouseStyle; x0: number; y0: number; x1: number; y1: number; wall: string; roof: string; pal: Palette; r: R }) {
  const trim = pal.trim;
  const door = pick(r, ["#c0392b", "#2c5d8f", "#2f7a4f", "#f2c14e", "#5b3a29"]);
  const dx = x0 + (x1 - x0) * 0.3;
  const shadow = <polygon points={quad(x0 + 0.05, y0 + 0.05, x1 + 0.3, y1 + 0.3)} fill={SH} />;
  const doorS = (z = 0, w = 0.13, hh = 7) => <polygon points={pts([p(dx - w / 2, y1, z), p(dx + w / 2, y1, z), p(dx + w / 2, y1, z + hh), p(dx - w / 2, y1, z + hh)])} fill={door} />;
  switch (style) {
    case "ranch": {
      const h = 9;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          <WinS x={x0 + (x1 - x0) * 0.6} y={y1} z={2.5} w={0.3} h={4} trim={trim} />
          <WinS x={x0 + (x1 - x0) * 0.82} y={y1} z={2.5} w={0.18} h={4} trim={trim} />
          {/* garage */}
          <polygon points={pts([p(x1, y0 + 0.1, 0), p(x1, y0 + 0.5, 0), p(x1, y0 + 0.5, 6), p(x1, y0 + 0.1, 6)])} fill="#f4f2ee" stroke="#cfcac0" strokeWidth="0.6" />
          {doorS(0, 0.12, 6.5)}
          <RoofHip x0={x0 - 0.05} y0={y0 - 0.05} x1={x1 + 0.05} y1={y1 + 0.05} h={h} r={6} roof={roof} />
        </g>
      );
    }
    case "adobe": {
      const h = 11;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} z0={h} h={2} color={shade(wall, 1.06)} />
          <polygon points={quad(x0 + 0.08, y0 + 0.08, x1 - 0.08, y1 - 0.08, h + 2)} fill={shade(wall, 0.9)} />
          {[0.2, 0.4, 0.6, 0.8].map((t) => {
            const [vx, vy] = p(x0 + (x1 - x0) * t, y1, h - 2);
            return <rect key={t} x={vx - 1} y={vy - 1} width="2" height="2" fill="#6b4a32" />;
          })}
          <WinS x={x0 + (x1 - x0) * 0.65} y={y1} z={3} w={0.2} h={4} trim="#7a5a3a" glass="#9fc4d6" />
          <WinE x={x1} y={y0 + (y1 - y0) * 0.5} z={3} w={0.2} h={4} trim="#7a5a3a" />
          {doorS(0, 0.14, 7)}
        </g>
      );
    }
    case "craftsman":
    case "brick":
    case "cabin": {
      const h = style === "brick" ? 19 : style === "cabin" ? 11 : 13;
      const rr = style === "cabin" ? 15 : style === "brick" ? 10 : 9;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          {style === "cabin" && [3, 6, 9].map((z) => <line key={z} x1={p(x0, y1, z)[0]} y1={p(x0, y1, z)[1]} x2={p(x1, y1, z)[0]} y2={p(x1, y1, z)[1]} stroke={shade(wall, 0.75)} strokeWidth="0.8" />)}
          <WinS x={x0 + (x1 - x0) * 0.7} y={y1} z={3} trim={trim} />
          {style === "brick" && <WinS x={x0 + (x1 - x0) * 0.3} y={y1} z={11} trim={trim} />}
          {style === "brick" && <WinS x={x0 + (x1 - x0) * 0.7} y={y1} z={11} trim={trim} />}
          <WinE x={x1} y={y0 + (y1 - y0) * 0.5} z={3} trim={trim} />
          {doorS()}
          {/* a porch */}
          {style !== "cabin" && (
            <g>
              <polygon points={quad(x0 - 0.02, y1, x1 + 0.02, y1 + 0.28, 8)} fill={shade(roof, 1.05)} />
              <line x1={p(x0 + 0.05, y1 + 0.26)[0]} y1={p(x0 + 0.05, y1 + 0.26)[1]} x2={p(x0 + 0.05, y1 + 0.26, 8)[0]} y2={p(x0 + 0.05, y1 + 0.26, 8)[1]} stroke={trim} strokeWidth="1.2" />
              <line x1={p(x1 - 0.05, y1 + 0.26)[0]} y1={p(x1 - 0.05, y1 + 0.26)[1]} x2={p(x1 - 0.05, y1 + 0.26, 8)[0]} y2={p(x1 - 0.05, y1 + 0.26, 8)[1]} stroke={trim} strokeWidth="1.2" />
            </g>
          )}
          <RoofY x0={x0 - 0.06} y0={y0 - 0.06} x1={x1 + 0.06} y1={y1 + 0.06} h={h} r={rr} roof={roof} wall={wall} snow={pal.snow} trim={trim} />
          {(style === "brick" || style === "cabin") && <Chimney x={x0 + 0.15} y={y0 + 0.25} z={h + rr * 0.4} smoke={style === "cabin" || r() < 0.3} />}
        </g>
      );
    }
    case "shotgun": {
      const h = 11;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          <WinS x={x0 + (x1 - x0) * 0.72} y={y1} z={2} w={0.14} h={7} trim={trim} />
          <WinE x={x1} y={y0 + (y1 - y0) * 0.35} z={3} trim={trim} />
          <WinE x={x1} y={y0 + (y1 - y0) * 0.7} z={3} trim={trim} />
          {doorS(0, 0.12, 8)}
          <polygon points={quad(x0 - 0.02, y1, x1 + 0.02, y1 + 0.25, 9)} fill={trim} />
          <RoofY x0={x0 - 0.04} y0={y0 - 0.04} x1={x1 + 0.04} y1={y1 + 0.04} h={h} r={8} roof={roof} wall={wall} trim={trim} />
        </g>
      );
    }
    case "farmhouse": {
      const h = 20;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          {[0.3, 0.7].map((t) => <WinS key={t} x={x0 + (x1 - x0) * t} y={y1} z={12} trim="#5b6670" />)}
          <WinS x={x0 + (x1 - x0) * 0.7} y={y1} z={3} trim="#5b6670" />
          {doorS()}
          <polygon points={quad(x0 - 0.02, y1, x1 + 0.02, y1 + 0.3, 8)} fill="#e0ddd5" />
          <RoofX x0={x0 - 0.06} y0={y0 - 0.06} x1={x1 + 0.06} y1={y1 + 0.06} h={h} r={10} roof={roof} wall={wall} snow={pal.snow} />
        </g>
      );
    }
    default: {
      // victorian: tall and narrow with a bay window
      const h = 26;
      return (
        <g>
          {shadow}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          <Box x0={x0 + (x1 - x0) * 0.45} y0={y1} x1={x1 - 0.06} y1={y1 + 0.12} z0={3} h={18} color={shade(wall, 1.08)} />
          <WinS x={x0 + (x1 - x0) * 0.68} y={y1 + 0.12} z={5} w={0.16} h={5} trim={trim} />
          <WinS x={x0 + (x1 - x0) * 0.68} y={y1 + 0.12} z={14} w={0.16} h={5} trim={trim} />
          <WinS x={x0 + (x1 - x0) * 0.2} y={y1} z={14} w={0.1} h={5} trim={trim} />
          {doorS(0, 0.1, 8)}
          <line x1={p(x0, y1, h - 1)[0]} y1={p(x0, y1, h - 1)[1]} x2={p(x1, y1, h - 1)[0]} y2={p(x1, y1, h - 1)[1]} stroke={trim} strokeWidth="1.6" />
          <RoofY x0={x0 - 0.03} y0={y0 - 0.03} x1={x1 + 0.03} y1={y1 + 0.03} h={h} r={13} roof={roof} wall={wall} trim={trim} />
        </g>
      );
    }
  }
}

/** A row of attached townhouses: brownstones, London terraces, Paris apartment buildings. */
function RowUnit({ style, x0, y0, x1, y1, wall, roof, pal, r }: { style: HouseStyle; x0: number; y0: number; x1: number; y1: number; wall: string; roof: string; pal: Palette; r: R }) {
  const h = style === "haussmann" ? 46 : style === "brownstone" ? 36 : 26;
  const floors = style === "haussmann" ? 5 : style === "brownstone" ? 4 : 2;
  const xm = (x0 + x1) / 2;
  return (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
      {Array.from({ length: floors }, (_, f) => (
        <g key={f}>
          <WinS x={x0 + (x1 - x0) * 0.3} y={y1} z={4 + f * (h / floors)} w={0.12} h={h / floors - 4} trim={style === "haussmann" ? "#d8ccb0" : pal.trim} />
          <WinS x={x0 + (x1 - x0) * 0.72} y={y1} z={4 + f * (h / floors)} w={0.12} h={h / floors - 4} trim={style === "haussmann" ? "#d8ccb0" : pal.trim} />
          {style === "haussmann" && f === 2 && <line x1={p(x0, y1, 4 + f * (h / floors))[0]} y1={p(x0, y1, 4 + f * (h / floors))[1]} x2={p(x1, y1, 4 + f * (h / floors))[0]} y2={p(x1, y1, 4 + f * (h / floors))[1]} stroke="#2d2f33" strokeWidth="1.4" strokeDasharray="1 1.5" />}
        </g>
      ))}
      {style === "brownstone" && <polygon points={quad(x0 + (x1 - x0) * 0.15, y1, x0 + (x1 - x0) * 0.45, y1 + 0.3, 3)} fill={shade(wall, 0.85)} />}
      {style === "haussmann" ? (
        <g>
          <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1 - 0.12, y1 - 0.12, h + 9), p(x0 + 0.12, y1 - 0.12, h + 9)])} fill={roof} />
          <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1 - 0.12, y0 + 0.12, h + 9), p(x1 - 0.12, y1 - 0.12, h + 9)])} fill={shade(roof, 0.8)} />
          <polygon points={quad(x0 + 0.12, y0 + 0.12, x1 - 0.12, y1 - 0.12, h + 9)} fill={shade(roof, 1.1)} />
          <Chimney x={xm} y={y0 + 0.2} z={h + 9} h={5} />
        </g>
      ) : style === "terrace" ? (
        <g>
          <RoofX x0={x0} y0={y0} x1={x1} y1={y1} h={h} r={9} roof={roof} wall={wall} />
          {r() < 0.6 && <Chimney x={x1 - 0.1} y={(y0 + y1) / 2 - 0.07} z={h + 7} h={6} smoke={r() < 0.2} />}
        </g>
      ) : (
        <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1, y1, h + 3), p(x0, y1, h + 3)])} fill={shade(wall, 0.7)} />
      )}
    </g>
  );
}

/* ---------------- whole blocks ---------------- */

/** One block of town, 3×3 cells from (ox, oy). `near` puts protest signs on the lawns. */
export function Block({ lot, ox, oy, pal, seed, near }: { lot: Lot; ox: number; oy: number; pal: Palette; seed: number; near: boolean }) {
  const r = rng(seed);
  const items: { d: number; el: ReactElement }[] = [];
  const add = (d: number, el: ReactElement) => items.push({ d, el });
  const tree = (x: number, y: number, s = 1) => add(x + y, <Tree key={`t${items.length}`} x={ox + x} y={oy + y} kind={pick(r, pal.trees)} s={s} snow={pal.snow} r={r} />);
  const person = (x: number, y: number, kid = false) => add(x + y + 0.01, <Person key={`p${items.length}`} x={ox + x} y={oy + y} r={r} kid={kid} className={kid ? "bob" : undefined} />);
  let ground: ReactElement = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.grass} />;
  switch (lot) {
    case "water":
      return null;
    case "houses": {
      const s = pal.house;
      if (s === "brownstone" || s === "terrace" || s === "haussmann" || s === "victorian") {
        // attached rows along the two street fronts, a shared garden behind
        ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.yard} />;
        const n = s === "victorian" ? 5 : 4;
        const w = 3 / n;
        for (let i = 0; i < n; i++) {
          const wall = pick(r, pal.walls), roof = pick(r, pal.roofs);
          const unit = s === "victorian"
            ? <House key={`s${i}`} style="victorian" x0={ox + i * w + 0.03} y0={oy + 1.95} x1={ox + (i + 1) * w - 0.03} y1={oy + 2.85} wall={wall} roof={roof} pal={pal} r={r} />
            : <RowUnit key={`s${i}`} style={s} x0={ox + i * w} y0={oy + 1.95} x1={ox + (i + 1) * w} y1={oy + 2.85} wall={wall} roof={roof} pal={pal} r={r} />;
          add(i * w + 2.4, unit);
        }
        for (let i = 0; i < n - 2; i++) {
          const wall = pick(r, pal.walls), roof = pick(r, pal.roofs);
          const y = i * w;
          const unit = s === "victorian"
            ? <House key={`e${i}`} style="victorian" x0={ox + 2.0} y0={oy + y + 0.05} x1={ox + 2.85} y1={oy + y + w - 0.05} wall={wall} roof={roof} pal={pal} r={r} />
            : <RowUnit key={`e${i}`} style={s} x0={ox + 2.0} y0={oy + y} x1={ox + 2.85} y1={oy + y + w} wall={wall} roof={roof} pal={pal} r={r} />;
          add(2.4 + y, unit);
        }
        tree(0.6, 0.6, 0.9);
        if (r() < 0.6) tree(1.4, 0.5, 0.8);
        if (r() < 0.5) person(0.9, 1.3, true);
        // street trees out front
        tree(0.4, 2.98, 0.75);
        tree(1.9, 2.98, 0.75);
        if (near && r() < 0.5) add(3.1, <YardSign key="ys" x={ox + 1.2} y={oy + 2.98} text={pick(r, YARD_SIGNS)} />);
        break;
      }
      // detached houses, one in each corner of the block
      const lots: [number, number][] = s === "farmhouse" ? [[0.2, 0.3], [1.7, 1.6]] : s === "shotgun" ? [[0.15, 0.1], [0.95, 0.1], [1.75, 0.1], [0.15, 1.55], [0.95, 1.55], [1.75, 1.55]] : [[0.15, 0.15], [1.6, 0.15], [0.15, 1.6], [1.6, 1.6]];
      lots.forEach(([lx, ly], i) => {
        const wall = pick(r, pal.walls), roof = pick(r, pal.roofs);
        const fw = s === "ranch" ? 1.15 : s === "shotgun" ? 0.5 : s === "farmhouse" ? 1.1 : s === "adobe" ? 0.95 : 0.85;
        const fd = s === "ranch" ? 0.75 : s === "shotgun" ? 1.05 : s === "farmhouse" ? 0.85 : 0.8;
        const x0 = ox + lx + 0.05, y0 = oy + ly + 0.1;
        add(lx + ly + 0.5, <House key={`h${i}`} style={s} x0={x0} y0={y0} x1={x0 + fw} y1={y0 + fd} wall={wall} roof={roof} pal={pal} r={r} />);
        if (s !== "shotgun" && s !== "farmhouse") {
          if (pal.pools && r() < 0.45) add(lx + ly - 0.2, <Pool key={`pool${i}`} x0={ox + lx + 0.05} y0={oy + ly - 0.1} x1={ox + lx + 0.5} y1={oy + ly + 0.05} />);
          if (r() < 0.6) add(lx + ly + fd + 0.6, <Car key={`car${i}`} x={x0 + fw + 0.02} y={y0 + 0.1} along="y" color={pick(r, CAR_COLORS)} />);
          if (pal.house === "craftsman" || pal.house === "brick") add(lx + ly + 1.2, <Picket key={`pk${i}`} x0={ox + lx} y0={oy + ly} x1={ox + lx + 1.4} y1={oy + ly + 1.35} />);
          if (r() < 0.55) tree(lx + 1.2, ly + 0.25, 0.85);
          if (r() < 0.3) person(lx + 0.4, ly + fd + 0.35, r() < 0.5);
          if (r() < 0.15) add(lx + ly + 1.3, <Dog key={`dog${i}`} x={ox + lx + 0.8} y={oy + ly + fd + 0.35} />);
          if (pal.snow && r() < 0.3) add(lx + ly + 1.3, <Snowman key={`sm${i}`} x={ox + lx + 0.3} y={oy + ly + fd + 0.35} />);
          if (near && r() < 0.45) add(lx + ly + 1.35, <YardSign key={`ys${i}`} x={ox + lx + 0.75} y={oy + ly + fd + 0.38} text={pick(r, YARD_SIGNS)} />);
        } else if (r() < 0.4) tree(lx + 0.4 + (s === "shotgun" ? 0.05 : 1.2), ly + 0.1, 0.8);
      });
      if (s === "farmhouse") {
        add(1.8, <Barn key="barn" x0={ox + 1.6} y0={oy + 0.2} />);
        add(0.5, <polygon key="crop" points={quad(ox + 0.15, oy + 1.5, ox + 1.4, oy + 2.85)} fill="#c9b25a" />);
        tree(0.4, 1.2, 1);
      }
      break;
    }
    case "apartments": {
      const wall = pick(r, pal.walls);
      const h = 44 + Math.floor(r() * 3) * 10;
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.yard} />;
      add(1, (
        <g key="apt">
          <polygon points={quad(ox + 0.35, oy + 0.35, ox + 2.85, oy + 2.85)} fill={SH} />
          <Box x0={ox + 0.3} y0={oy + 0.3} x1={ox + 2.6} y1={oy + 2.6} h={h} color={wall} windows={Math.round(h / 10)} glass="#bcdcee" dash="5 4" />
          {Array.from({ length: Math.round(h / 10) - 1 }, (_, f) => {
            const z = 8 + f * 10;
            return <line key={f} x1={p(ox + 0.3, oy + 2.6, z)[0]} y1={p(ox + 0.3, oy + 2.6, z)[1]} x2={p(ox + 2.6, oy + 2.6, z)[0]} y2={p(ox + 2.6, oy + 2.6, z)[1]} stroke={shade(wall, 0.75)} strokeWidth="1.2" />;
          })}
          {pal.house === "brownstone" ? (
            <g transform={at(ox + 0.9, oy + 0.9, h)}>
              <rect x="-6" y="-14" width="12" height="10" fill="#8a6a45" />
              <path d="M-7 -14 L0 -20 L7 -14 Z" fill="#6b4a32" />
              <line x1="-5" y1="-4" x2="-5" y2="0" stroke="#555" />
              <line x1="5" y1="-4" x2="5" y2="0" stroke="#555" />
            </g>
          ) : (
            <Box x0={ox + 0.7} y0={oy + 0.7} x1={ox + 1.1} y1={oy + 1.1} z0={h} h={6} color="#b8bcc0" />
          )}
        </g>
      ));
      if (r() < 0.7) tree(2.85, 0.6, 0.8);
      person(1.2, 2.85);
      if (near && r() < 0.5) add(3.2, <YardSign key="ys" x={ox + 2.0} y={oy + 2.9} text={pick(r, YARD_SIGNS)} />);
      break;
    }
    case "shops": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill="#b9b7b0" />;
      const names = [...SHOPS].sort(() => r() - 0.5);
      for (let i = 0; i < 4; i++) {
        const x0 = ox + i * 0.75, x1 = x0 + 0.72, y0 = oy + 1.9, y1 = oy + 2.75;
        const wall = pick(r, ["#e9d8b4", "#c96a4f", "#9dc3c2", "#f2e9d8", "#d9a35a", "#b7a0d0"]);
        const awn = pick(r, ["#d94a3d", "#2f7fbf", "#2f9e63", "#f2c14e", "#e86fa8"]);
        add(i * 0.75 + 2.4, (
          <g key={`shop${i}`}>
            <Box x0={x0} y0={y0} x1={x1} y1={y1} h={16} color={wall} />
            <polygon points={pts([p(x0 + 0.05, y1, 2), p(x1 - 0.05, y1, 2), p(x1 - 0.05, y1, 9), p(x0 + 0.05, y1, 9)])} fill="#bfe0f0" stroke="#fff" strokeWidth="0.6" />
            <polygon points={pts([p(x0, y1, 10), p(x1, y1, 10), p(x1, y1 + 0.22, 7), p(x0, y1 + 0.22, 7)])} fill={awn} stroke="#fff" strokeWidth="0.6" strokeDasharray="3 3" />
            <FaceText x={(x0 + x1) / 2} y={y1} z={13} text={names[i]} cls="shop-sign" />
          </g>
        ));
      }
      // a parking lot behind, a bench and people out front
      add(0.5, <g key="lot">{[0.3, 0.9, 1.5].map((x) => <Car key={x} x={ox + x} y={oy + 0.5} along="y" color={pick(r, CAR_COLORS)} />)}</g>);
      person(0.6, 2.95);
      person(1.7, 3.0);
      if (r() < 0.6) person(2.5, 2.95, true);
      tree(2.6, 0.6, 0.9);
      if (near) add(3.1, <YardSign key="ys" x={ox + 1.1} y={oy + 2.95} text="SHOP LOCAL" />);
      break;
    }
    case "park": {
      ground = (
        <g>
          <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.grass2} />
          <polygon points={quad(ox + 1.35, oy, ox + 1.65, oy + 3)} fill={pal.walk} />
          <polygon points={quad(ox, oy + 1.35, ox + 3, oy + 1.65)} fill={pal.walk} />
          <ellipse cx={p(ox + 2.25, oy + 0.7)[0]} cy={p(ox + 2.25, oy + 0.7)[1]} rx="24" ry="11" fill={pal.snow ? "#d7e6ee" : "#5ea9d6"} stroke="#e8e2d0" strokeWidth="1.5" />
        </g>
      );
      // swings and a slide
      add(2, <Swings key="sw" x={ox + 0.7} y={oy + 2.2} />);
      add(2.5, <Slide key="sl" x={ox + 2.3} y={oy + 2.3} />);
      for (let i = 0; i < 4; i++) tree(0.35 + r() * 0.8, 0.3 + r() * 0.8, 0.9);
      tree(2.7, 1.9, 1);
      person(0.6, 2.5, true);
      person(0.95, 2.45, true);
      person(2.0, 2.0, true);
      person(1.5, 0.6);
      if (r() < 0.7) add(2.2, <Dog key="dog" x={ox + 1.5} y={oy + 2.0} />);
      if (!pal.snow) add(1, <Ducks key="ducks" x={ox + 2.25} y={oy + 0.7} />);
      if (near) add(3, <YardSign key="ys" x={ox + 0.4} y={oy + 2.95} text="SAVE OUR PARK" />);
      break;
    }
    case "school": {
      add(1, (
        <g key="school">
          <polygon points={quad(ox + 0.25, oy + 0.25, ox + 2.95, oy + 1.55)} fill={SH} />
          <Box x0={ox + 0.2} y0={oy + 0.2} x1={ox + 2.8} y1={oy + 1.3} h={22} color="#b85a45" windows={2} glass="#d6ebf5" dash="6 3" />
          <polygon points={quad(ox + 0.2, oy + 0.2, ox + 2.8, oy + 1.3, 22)} fill="#8a8f94" />
          <FaceText x={ox + 1.5} y={oy + 1.3} z={18} text="ELEMENTARY" cls="shop-sign light" />
        </g>
      ));
      ground = (
        <g>
          <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.grass} />
          <polygon points={quad(ox + 0.2, oy + 1.55, ox + 1.6, oy + 2.85)} fill="#c9845a" />
          <polygon points={quad(ox + 0.35, oy + 1.7, ox + 1.45, oy + 2.7)} fill="none" stroke="#fff" strokeWidth="1" />
        </g>
      );
      add(2.6, <Flag key="flag" x={ox + 2.2} y={oy + 1.6} />);
      add(3.4, <Bus key="bus" x={ox + 1.85} y={oy + 2.45} />);
      for (let i = 0; i < 6; i++) person(0.4 + r() * 1.1, 1.8 + r() * 0.9, true);
      tree(2.7, 2.0, 0.9);
      if (near) add(3.1, <YardSign key="ys" x={ox + 1.0} y={oy + 2.95} text="THINK OF THE KIDS" />);
      break;
    }
    case "church": {
      add(1.5, (
        <g key="church">
          <polygon points={quad(ox + 0.85, oy + 0.65, ox + 2.35, oy + 2.55)} fill={SH} />
          <Box x0={ox + 0.8} y0={oy + 0.6} x1={ox + 2.0} y1={oy + 2.2} h={18} color="#f3efe6" />
          <WinE x={ox + 2.0} y={oy + 1.0} z={6} w={0.18} h={8} glass="#b9a0d8" />
          <WinE x={ox + 2.0} y={oy + 1.6} z={6} w={0.18} h={8} glass="#b9a0d8" />
          <RoofY x0={ox + 0.75} y0={oy + 0.55} x1={ox + 2.05} y1={oy + 2.25} h={18} r={14} roof="#5b6670" wall="#f3efe6" snow={pal.snow} />
          <Box x0={ox + 1.2} y0={oy + 2.15} x1={ox + 1.6} y1={oy + 2.55} h={34} color="#f8f5ee" />
          <polygon points={pts([p(ox + 1.2, oy + 2.55, 34), p(ox + 1.6, oy + 2.55, 34), p(ox + 1.4, oy + 2.35, 56)])} fill="#5b6670" />
          <polygon points={pts([p(ox + 1.6, oy + 2.55, 34), p(ox + 1.6, oy + 2.15, 34), p(ox + 1.4, oy + 2.35, 56)])} fill="#4a545d" />
        </g>
      ));
      // a little graveyard
      for (let i = 0; i < 6; i++) {
        const [gx, gy] = p(ox + 2.3 + (i % 2) * 0.3, oy + 0.4 + Math.floor(i / 2) * 0.45);
        add(2.7 + i * 0.1, <rect key={`g${i}`} x={gx - 2} y={gy - 6} width="4" height="6" rx="1.5" fill="#bfc3c6" />);
      }
      tree(0.3, 0.4);
      tree(0.4, 2.6, 0.9);
      person(1.0, 2.8);
      if (near) add(3, <YardSign key="ys" x={ox + 2.2} y={oy + 2.9} text="PRAY FOR US" />);
      break;
    }
    case "field": {
      ground = (
        <g>
          <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill="#79b35a" />
          <polygon points={pts([p(ox + 2.5, oy + 2.5), p(ox + 1.3, oy + 2.5), p(ox + 1.3, oy + 1.3), p(ox + 2.5, oy + 1.3)])} fill="#c99a62" />
          <polygon points={pts([p(ox + 2.3, oy + 2.3), p(ox + 1.5, oy + 2.3), p(ox + 1.5, oy + 1.5), p(ox + 2.3, oy + 1.5)])} fill="#79b35a" />
          {[[2.4, 2.4], [1.4, 2.4], [1.4, 1.4], [2.4, 1.4]].map(([a, b], i) => {
            const [x, y] = p(ox + a, oy + b);
            return <rect key={i} x={x - 2} y={y - 1} width="4" height="2" fill="#fff" />;
          })}
        </g>
      );
      add(0.8, <Box key="bleach" x0={ox + 0.2} y0={oy + 0.3} x1={ox + 1.0} y1={oy + 0.6} h={8} color="#c8ccd0" />);
      for (let i = 0; i < 5; i++) person(1.3 + r() * 1.3, 1.3 + r() * 1.3, true);
      person(0.5, 0.75);
      person(0.8, 0.75);
      if (near) add(3, <YardSign key="ys" x={ox + 0.4} y={oy + 2.9} text="PLAY BALL" />);
      break;
    }
    case "farm": {
      const crop = pick(r, ["#c9b25a", "#8fbf4f", "#d8c46a", "#a5c75a"]);
      ground = (
        <g>
          <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.snow ? pal.grass : shade(crop, 0.85)} />
          {!pal.snow && Array.from({ length: 9 }, (_, i) => {
            const a = p(ox + 0.1, oy + 0.15 + i * 0.32), b = p(ox + 2.9, oy + 0.15 + i * 0.32);
            return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={crop} strokeWidth="5" />;
          })}
        </g>
      );
      if (r() < 0.6) add(1.5, <Barn key="barn" x0={ox + 1.8} y0={oy + 0.3} />);
      if (r() < 0.5) add(2.5, <Tractor key="tr" x={ox + 0.8} y={oy + 1.6} />);
      break;
    }
  }
  items.sort((a, b) => a.d - b.d);
  return (
    <g>
      {ground}
      {items.map((i) => i.el)}
    </g>
  );
}

function Barn({ x0, y0 }: { x0: number; y0: number }) {
  const x1 = x0 + 0.9, y1 = y0 + 1.1;
  return (
    <g>
      <polygon points={quad(x0 + 0.05, y0 + 0.05, x1 + 0.3, y1 + 0.3)} fill={SH} />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={18} color="#b5402f" />
      <polygon points={pts([p(x1, y0 + 0.35, 0), p(x1, y1 - 0.35, 0), p(x1, y1 - 0.35, 11), p(x1, y0 + 0.35, 11)])} fill="#f4f1e8" />
      <RoofY x0={x0 - 0.05} y0={y0 - 0.05} x1={x1 + 0.05} y1={y1 + 0.05} h={18} r={12} roof="#5b5f63" wall="#b5402f" trim="#f4f1e8" />
      <g transform={at(x0 - 0.2, y0 + 0.2)}>
        <rect x="-7" y="-46" width="14" height="46" fill="#c9ccd0" />
        <rect x="-7" y="-46" width="5" height="46" fill="#dadde0" />
        <ellipse cy="-46" rx="7" ry="4" fill="#9aa0a6" />
      </g>
    </g>
  );
}

function Tractor({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      <rect x="-6" y="-9" width="10" height="6" fill="#3f9a3f" />
      <rect x="-2" y="-14" width="5" height="5" fill="#3f9a3f" stroke="#fff" strokeWidth="0.5" />
      <circle cx="-4" cy="-2" r="3.2" fill="#2d2f33" />
      <circle cx="3" cy="-2" r="2.2" fill="#2d2f33" />
    </g>
  );
}

function Swings({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)} stroke="#c0392b" strokeWidth="1.4" fill="none">
      <path d="M-12 0 L-9 -16 L-6 0 M6 0 L9 -16 L12 0 M-9 -16 H9" />
      <g stroke="#555" strokeWidth="0.7" className="swing">
        <path d="M-3 -16 V-6 M3 -16 V-6" />
        <rect x="-3" y="-6" width="6" height="1.4" fill="#f2c14e" stroke="none" />
      </g>
    </g>
  );
}

function Slide({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      <path d="M-8 0 V-16 M-4 0 V-16" stroke="#3d8bd9" strokeWidth="1.4" />
      <path d="M-6 -16 Q2 -12 8 0" stroke="#f2c14e" strokeWidth="3.5" fill="none" />
    </g>
  );
}

function Ducks({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      {[[-8, -1], [4, 2], [10, -2]].map(([a, b], i) => (
        <g key={i} transform={`translate(${a} ${b})`} className="duck" style={{ animationDelay: `${-i * 1.3}s` }}>
          <ellipse rx="2.4" ry="1.4" fill="#fff" />
          <circle cx="2" cy="-1.6" r="1.1" fill="#3f8a4f" />
        </g>
      ))}
    </g>
  );
}

function Flag({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      <line x1="0" y1="0" x2="0" y2="-40" stroke="#ccc" strokeWidth="1.2" />
      <g className="flag">
        <rect x="0" y="-40" width="14" height="9" fill="#fff" />
        {[0, 2, 4, 6].map((o) => <rect key={o} x="0" y={-40 + o * 1.3} width="14" height="1.3" fill="#c0392b" />)}
        <rect x="0" y="-40" width="6" height="5" fill="#2c4f8f" />
      </g>
    </g>
  );
}

function Bus({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <polygon points={quad(x + 0.05, y + 0.05, x + 1.05, y + 0.38)} fill="rgba(0,0,0,0.18)" />
      <Box x0={x} y0={y} x1={x + 0.95} y1={y + 0.3} h={9} color="#f2b724" windows={1} glass="#2d2f33" dash="3 2" />
    </g>
  );
}

function Snowman({ x, y }: { x: number; y: number }) {
  return (
    <g transform={at(x, y)}>
      <circle cy="-4" r="4" fill="#fbfdff" stroke="#d5dde3" strokeWidth="0.5" />
      <circle cy="-10.5" r="3" fill="#fbfdff" stroke="#d5dde3" strokeWidth="0.5" />
      <path d="M0 -10.5 l3 0.6 l-3 0.4 Z" fill="#f08a3c" />
    </g>
  );
}
