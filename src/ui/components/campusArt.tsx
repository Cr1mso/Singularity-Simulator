// Drawing pieces for the isometric campuses on the map and in the Campus view: bright boxes for
// buildings, little houses with red roofs, trees and palms, people and delivery trucks. Positions are
// in cells: x runs down to the right on screen, y down to the left.
import type { ReactElement } from "react";
import type { ArtType } from "./BuildingArt";

export const TW = 32; // half a cell's width on screen
export const TH = 16; // half a cell's height

export function p(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}
export const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
export const quad = (x0: number, y0: number, x1: number, y1: number, z = 0) => pts([p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z)]);

export function shade(hex: string, f: number): string {
  // takes "#rrggbb" or an "rgb(r,g,b)" this made, so shades can be shaded again
  const m = hex.match(/\d+/g);
  const n = hex.startsWith("rgb") && m ? (+m[0] << 16) | (+m[1] << 8) | +m[2] : parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** A small seeded random number generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The palette: sand, roads, roofs. */
export const LAND = {
  sand: "#eadcbd",
  grid: "rgba(150,125,85,0.13)",
  pad: "#e2d1ac",
  padEdge: "#d3bf95",
  road: "#9ea2aa",
  roadEdge: "#8d9199",
  dash: "#f6f3ea",
  water: "#bcdbe6",
  waterEdge: "#a9cfdc",
  roof: "#e08d6f",
  wall: "#f6efe4",
  leaf: "#8cc485",
  trunk: "#7b6248",
};

/** Bright colours for each kind of building, after the picture the campus look came from. */
export const PASTEL: Record<ArtType, string> = {
  hq: "#bcdcf3",
  ml_lab: "#f6a27f",
  alignment_center: "#9fd2c8",
  marketing_pod: "#cfc6f0",
  recruiting_office: "#f3d590",
  law_office: "#e2bfe0",
  datacenter: "#c6ccd5",
  server_farm: "#bfc6d0",
  apartment: "#f1caa9",
  storage: "#ead09a",
  power_plant: "#d9d3c6",
  office: "#cdd8e0",
  bio_lab: "#bfe0a6",
  physics_lab: "#b5c2f2",
  robotics_lab: "#f4bf90",
  chip_foundry: "#a9dade",
};

/** Height in pixels. */
export const HEIGHT: Record<ArtType, number> = {
  apartment: 46,
  storage: 22,
  hq: 163, // podium and tower
  power_plant: 34,
  ml_lab: 104,
  alignment_center: 58,
  marketing_pod: 50,
  recruiting_office: 56,
  datacenter: 30,
  law_office: 60,
  server_farm: 26,
  office: 110,
  bio_lab: 58,
  physics_lab: 72,
  robotics_lab: 52,
  chip_foundry: 44,
};

/** How far in from the plot's edge a building stands, in cells. */
export function inset(type: ArtType): number {
  if (type === "datacenter" || type === "server_farm") return 0.3;
  if (type === "storage") return 0.6;
  if (type === "power_plant") return 0.5;
  if (type === "apartment" || type === "office") return 0.6;
  return 0.35;
}

/** An isometric box on cells [x0,x1]×[y0,y1], from height z0 up `h` pixels. */
export function Box({ x0, y0, x1, y1, h, color, z0 = 0 }: { x0: number; y0: number; x1: number; y1: number; h: number; color: string; z0?: number }) {
  const W = p(x0, y1, z0), S = p(x1, y1, z0), E = p(x1, y0, z0), N = p(x0, y0, z0);
  const up = (q: [number, number]): [number, number] => [q[0], q[1] - h];
  return (
    <g>
      <polygon points={pts([W, S, up(S), up(W)])} fill={color} />
      <polygon points={pts([S, E, up(E), up(S)])} fill={shade(color, 0.8)} />
      <polygon points={pts([up(N), up(E), up(S), up(W)])} fill={shade(color, 1.16)} />
    </g>
  );
}

type Windows = "bands" | "columns" | "panel" | "none";
const WINDOWS: Partial<Record<ArtType, Windows>> = {
  hq: "bands",
  ml_lab: "bands",
  marketing_pod: "bands",
  office: "bands",
  physics_lab: "bands",
  recruiting_office: "columns",
  law_office: "columns",
  apartment: "columns",
  alignment_center: "panel",
  bio_lab: "panel",
  robotics_lab: "panel",
  chip_foundry: "panel",
};

/** Windows on the front-left face of a box. */
function FaceWindows({ x0, x1, y1, h, kind }: { x0: number; x1: number; y1: number; h: number; kind: Windows }) {
  const glass = "rgba(255,255,255,0.55)";
  const len = x1 - x0;
  const out: ReactElement[] = [];
  if (kind === "bands") {
    const floors = Math.max(1, Math.round(h / 20));
    for (let i = 0; i < floors; i++) {
      const z = 8 + ((h - 14) * i) / floors;
      const z2 = z + Math.min(9, (h - 14) / floors - 4);
      out.push(<polygon key={i} points={pts([p(x0 + 0.12 * len, y1, z), p(x1 - 0.12 * len, y1, z), p(x1 - 0.12 * len, y1, z2), p(x0 + 0.12 * len, y1, z2)])} fill={glass} />);
    }
  } else if (kind === "columns") {
    const n = Math.max(2, Math.round(len * 1.3));
    for (let i = 0; i < n; i++) {
      const a = x0 + (len * (i + 0.3)) / n, b = a + (len * 0.4) / n;
      out.push(<polygon key={i} points={pts([p(a, y1, 6), p(b, y1, 6), p(b, y1, h - 8), p(a, y1, h - 8)])} fill={glass} />);
    }
  } else if (kind === "panel") {
    out.push(<polygon key="p" points={pts([p(x0 + 0.12 * len, y1, h * 0.3), p(x1 - 0.12 * len, y1, h * 0.3), p(x1 - 0.12 * len, y1, h * 0.72), p(x0 + 0.12 * len, y1, h * 0.72)])} fill={glass} />);
  }
  return <g>{out}</g>;
}

/** A building on a 3×3 plot whose north corner is (gx, gy). `progress` below 1 draws it going up. */
export function BuildingArt({ type, gx, gy, progress = 1, color, sign, accent }: { type: ArtType; gx: number; gy: number; progress?: number; color?: string; sign?: string; accent?: string }) {
  const c = color ?? PASTEL[type];
  const full = HEIGHT[type];
  const d = inset(type);
  const x0 = gx + d, y0 = gy + d, x1 = gx + 3 - d, y1 = gy + 3 - d;
  if (progress < 1) {
    const h = Math.max(5, full * progress);
    const top = full + 8;
    const corners = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)];
    const crane = p(x1 - 0.2, y0 + 0.2);
    return (
      <g>
        <polygon points={quad(x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1)} fill="rgba(120,95,60,0.18)" />
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={shade(c, 0.92)} />
        <g stroke="#d49a3a" strokeWidth="1.4" fill="none">
          {corners.map(([x, y], i) => (
            <line key={i} x1={x} y1={y} x2={x} y2={y - top} />
          ))}
          <polygon points={pts(corners.map(([x, y]) => [x, y - top]))} />
          <polygon points={pts(corners.map(([x, y]) => [x, y - top / 2]))} strokeDasharray="3 3" />
          <line x1={crane[0]} y1={crane[1] - top} x2={crane[0]} y2={crane[1] - top - 36} strokeWidth="2.4" />
          <line x1={crane[0] - 46} y1={crane[1] - top - 32} x2={crane[0] + 20} y2={crane[1] - top - 32} strokeWidth="2.4" />
          <line x1={crane[0] - 36} y1={crane[1] - top - 32} x2={crane[0] - 36} y2={crane[1] - top - 6} className="crane-cable" />
        </g>
      </g>
    );
  }
  if (type === "hq") return <HqArt gx={gx} gy={gy} color={c} sign={sign} accent={accent} />;
  const farm = type === "datacenter" || type === "server_farm";
  return (
    <g>
      <polygon points={quad(x0 - 0.12, y0 - 0.12, x1 + 0.12, y1 + 0.12)} fill="rgba(120,95,60,0.16)" />
      {type === "power_plant" && <CoolingTower x={gx + 2.2} y={gy + 0.8} />}
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={full} color={c} />
      <FaceWindows x0={x0} x1={x1} y1={y1} h={full} kind={WINDOWS[type] ?? "none"} />
      {farm && (
        <g>
          {[0.25, 0.5, 0.75].map((t) => {
            const [fx, fy] = p(x0 + (x1 - x0) * t, y0 + (y1 - y0) * 0.35, full);
            return <ellipse key={t} cx={fx} cy={fy} rx="7" ry="3.5" fill={shade(c, 0.7)} stroke={shade(c, 1.2)} />;
          })}
          {[0.2, 0.45, 0.7].map((t) => {
            const [vx, vy] = p(x0 + (x1 - x0) * t, y1, full * 0.5);
            return <rect key={t} x={vx - 5} y={vy - 4} width="10" height="7" fill={shade(c, 0.72)} opacity="0.7" />;
          })}
        </g>
      )}
      {!farm && type !== "storage" && (
        (() => {
          const [ax, ay] = p(x1 - 0.5, y0 + 0.5, full);
          return <rect x={ax - 4} y={ay - 6} width="8" height="7" fill={shade(c, 1.3)} stroke={shade(c, 0.75)} strokeWidth="0.6" />;
        })()
      )}
    </g>
  );
}

/** Headquarters: a wide stone podium with the lab's name across its front, a glass tower set back on it
 * with a lit crown, and the lab's flag on the roof. */
function HqArt({ gx, gy, color, sign, accent = "#b5452f" }: { gx: number; gy: number; color: string; sign?: string; accent?: string }) {
  const stone = "#f3ead9";
  const x0 = gx + 0.15, y0 = gy + 0.15, x1 = gx + 2.85, y1 = gy + 2.85;
  const podH = 30;
  const tx0 = gx + 0.75, ty0 = gy + 0.55, tx1 = gx + 2.45, ty1 = gy + 2.1;
  const towH = 118;
  // text laid flat on the podium's front face, which runs along x at y = y1
  const len = x1 - x0;
  const [ox, oy] = p(x0 + len * 0.06, y1, 0);
  const faceLen = len * 0.88 * Math.hypot(32, 16);
  const name = (sign ?? "HQ").toUpperCase();
  const size = Math.min(19, (faceLen / Math.max(4, name.length)) * 1.55);
  const [fx, fy] = p(tx1 - 0.2, ty0 + 0.25, podH + towH);
  const door = [p(x0 + len * 0.42, y1, 0), p(x0 + len * 0.58, y1, 0), p(x0 + len * 0.58, y1, 10), p(x0 + len * 0.42, y1, 10)];
  return (
    <g>
      <polygon points={quad(x0 - 0.15, y0 - 0.15, x1 + 0.2, y1 + 0.2)} fill="rgba(120,95,60,0.2)" />
      {/* the front steps */}
      <Box x0={x0 + len * 0.3} y0={y1} x1={x0 + len * 0.7} y1={y1 + 0.18} h={3} color="#e6dcc8" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={podH} color={stone} />
      {/* columns along the front, then the name above them */}
      {Array.from({ length: 7 }, (_, i) => {
        const a = x0 + len * (0.08 + i * 0.14);
        return <polygon key={i} points={pts([p(a, y1, 0), p(a + 0.07, y1, 0), p(a + 0.07, y1, 12), p(a, y1, 12)])} fill={shade(stone, 0.86)} />;
      })}
      <polygon points={pts(door)} fill={shade(accent, 0.8)} />
      <polygon points={pts([p(x0, y1, podH - 1), p(x1, y1, podH - 1), p(x1, y1, podH + 1), p(x0, y1, podH + 1)])} fill={accent} />
      <text
        transform={`matrix(0.894 0.447 0 1 ${ox.toFixed(1)} ${(oy - 15).toFixed(1)})`}
        className="hq-sign"
        fontSize={size.toFixed(1)}
        textLength={faceLen.toFixed(0)}
        lengthAdjust="spacingAndGlyphs"
        fill={shade(accent, 0.7)}
      >
        {name}
      </text>
      <Box x0={tx0} y0={ty0} x1={tx1} y1={ty1} h={towH} z0={podH} color={color} />
      {/* glass bands on the tower's two faces */}
      {Array.from({ length: 7 }, (_, i) => {
        const z = podH + 10 + i * 14;
        const l = tx1 - tx0, d = ty1 - ty0;
        return (
          <g key={i} fill="rgba(255,255,255,0.6)">
            <polygon points={pts([p(tx0 + l * 0.08, ty1, z), p(tx1 - l * 0.08, ty1, z), p(tx1 - l * 0.08, ty1, z + 7), p(tx0 + l * 0.08, ty1, z + 7)])} />
            <polygon points={pts([p(tx1, ty1 - d * 0.08, z), p(tx1, ty0 + d * 0.08, z), p(tx1, ty0 + d * 0.08, z + 7), p(tx1, ty1 - d * 0.08, z + 7)])} opacity="0.7" />
          </g>
        );
      })}
      {/* a lit crown in the lab's colour */}
      <Box x0={tx0} y0={ty0} x1={tx1} y1={ty1} h={7} z0={podH + towH} color={accent} />
      <Box x0={tx0 + 0.3} y0={ty0 + 0.25} x1={tx1 - 0.3} y1={ty1 - 0.25} h={8} z0={podH + towH + 7} color={shade(color, 0.9)} />
      <line x1={fx} y1={fy - 15} x2={fx} y2={fy - 48} stroke="#6b5a48" strokeWidth="1.6" />
      <path d={`M${fx} ${fy - 48} l16 4 l-16 5 z`} fill={accent} />
    </g>
  );
}

function CoolingTower({ x, y }: { x: number; y: number }) {
  const [tx, ty] = p(x, y);
  return (
    <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
      <path d="M-15 0 Q-8 -30 -11 -62 H11 Q8 -30 15 0 Z" fill="#f2eee6" stroke="#d6cfc2" />
      <ellipse cx="0" cy="-62" rx="11" ry="3.5" fill="#cfc8ba" />
      <circle cx="3" cy="-74" r="7" fill="rgba(255,255,255,0.8)" className="steam" />
      <circle cx="-3" cy="-86" r="9" fill="rgba(255,255,255,0.55)" className="steam s2" />
    </g>
  );
}

/** A little house with a red gable roof, its ridge along x or y. */
export function House({ x, y, along = "x", roof = LAND.roof, wall = LAND.wall, w = 1.6, d = 1.15 }: { x: number; y: number; along?: "x" | "y"; roof?: string; wall?: string; w?: number; d?: number }) {
  const [lx, ly] = along === "x" ? [w, d] : [d, w];
  const x0 = x - lx / 2, x1 = x + lx / 2, y0 = y - ly / 2, y1 = y + ly / 2;
  const h = 14, hr = 11;
  const top = (a: number, b: number) => p(a, b, h);
  const ridge = (a: number, b: number) => p(a, b, h + hr);
  const win = p(x0 + lx * 0.3, y1, 7);
  return (
    <g>
      <polygon points={quad(x0 - 0.1, y0 - 0.1, x1 + 0.15, y1 + 0.15)} fill="rgba(120,95,60,0.14)" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
      <rect x={win[0] - 3} y={win[1] - 3} width="6" height="5" fill="#9fc6e0" />
      {along === "x" ? (
        <g>
          <polygon points={pts([top(x0, y0), top(x1, y0), ridge(x1, (y0 + y1) / 2), ridge(x0, (y0 + y1) / 2)])} fill={shade(roof, 0.82)} />
          <polygon points={pts([top(x1, y0), top(x1, y1), ridge(x1, (y0 + y1) / 2)])} fill={shade(wall, 0.84)} />
          <polygon points={pts([ridge(x0, (y0 + y1) / 2), ridge(x1, (y0 + y1) / 2), top(x1, y1), top(x0, y1)])} fill={roof} />
        </g>
      ) : (
        <g>
          <polygon points={pts([top(x0, y0), top(x0, y1), ridge((x0 + x1) / 2, y1), ridge((x0 + x1) / 2, y0)])} fill={shade(roof, 1.08)} />
          <polygon points={pts([top(x0, y1), top(x1, y1), ridge((x0 + x1) / 2, y1)])} fill={wall} />
          <polygon points={pts([ridge((x0 + x1) / 2, y0), ridge((x0 + x1) / 2, y1), top(x1, y1), top(x1, y0)])} fill={shade(roof, 0.86)} />
        </g>
      )}
    </g>
  );
}

export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="8" ry="3.5" fill="rgba(120,95,60,0.18)" />
      <rect x="-1.6" y="-14" width="3.2" height="14" fill={LAND.trunk} />
      <circle cx="0" cy="-21" r="10" fill={LAND.leaf} />
      <circle cx="-3" cy="-24" r="5" fill="#a3d39b" opacity="0.7" />
    </g>
  );
}

export function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="7" ry="3" fill="rgba(120,95,60,0.16)" />
      <path d="M0 0 Q2 -18 0 -36" stroke={LAND.trunk} strokeWidth="2.6" fill="none" />
      <g stroke="#6aa46a" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M0 -36 Q-9 -40 -16 -32" />
        <path d="M0 -36 Q9 -40 16 -32" />
        <path d="M0 -36 Q-4 -45 -10 -46" />
        <path d="M0 -36 Q5 -45 11 -45" />
        <path d="M0 -36 Q0 -42 0 -48" />
      </g>
    </g>
  );
}

/** A person standing at a point; they face nowhere in particular. */
export function Person({ x, y, color, skin = "#e8c2a0", step = 0 }: { x: number; y: number; color: string; skin?: string; step?: number }) {
  const [sx, sy] = p(x, y);
  const bob = Math.abs(Math.sin(step * Math.PI)) * 0.8;
  return (
    <g transform={`translate(${sx.toFixed(1)} ${(sy - bob).toFixed(1)})`}>
      <ellipse cx="0" cy={bob} rx="3" ry="1.3" fill="rgba(80,60,40,0.22)" />
      <rect x="-2.2" y="-9" width="4.4" height="8.5" rx="1.8" fill={color} />
      <circle cx="0" cy="-11.2" r="2.4" fill={skin} />
    </g>
  );
}

/** A box truck centred at (x, y), driving along x or y; `back` turns it round. */
export function Truck({ x, y, along, back, cab = "#3f7cc4" }: { x: number; y: number; along: "x" | "y"; back: boolean; cab?: string }) {
  const L = 0.62, Wd = 0.26, C = 0.26; // half lengths, in cells
  const f = back ? -1 : 1;
  const box = along === "x" ? { x0: x - L, x1: x + L - 2 * C * 0.9, y0: y - Wd, y1: y + Wd } : { x0: x - Wd, x1: x + Wd, y0: y - L, y1: y + L - 2 * C * 0.9 };
  const cabBox = along === "x" ? { x0: x + L - 2 * C * 0.85, x1: x + L, y0: y - Wd * 0.92, y1: y + Wd * 0.92 } : { x0: x - Wd * 0.92, x1: x + Wd * 0.92, y0: y + L - 2 * C * 0.85, y1: y + L };
  // turn round by mirroring about the centre
  const flip = (b: { x0: number; x1: number; y0: number; y1: number }) => (f > 0 ? b : along === "x" ? { ...b, x0: 2 * x - b.x1, x1: 2 * x - b.x0 } : { ...b, y0: 2 * y - b.y1, y1: 2 * y - b.y0 });
  const cargo = flip(box), front = flip(cabBox);
  // draw whichever part is further back first
  const cargoFirst = f > 0;
  const parts = [<Box key="c" {...cargo} h={17} color="#f4f1ea" />, <Box key="f" {...front} h={11} color={cab} />];
  const label = p((cargo.x0 + cargo.x1) / 2, cargo.y1, 9);
  return (
    <g>
      <polygon points={quad(Math.min(cargo.x0, front.x0) - 0.05, Math.min(cargo.y0, front.y0) - 0.05, Math.max(cargo.x1, front.x1) + 0.08, Math.max(cargo.y1, front.y1) + 0.08)} fill="rgba(60,50,40,0.22)" />
      {cargoFirst ? parts : parts.reverse()}
      {along === "x" && <text x={label[0]} y={label[1] + 2} textAnchor="middle" className="truck-text">GPU</text>}
    </g>
  );
}

export function ForSaleSign({ x, y, price }: { x: number; y: number; price?: string }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
      <line x1="0" y1="0" x2="0" y2="-24" stroke="#8a6b3c" strokeWidth="2.6" />
      <rect x="-28" y="-42" width="56" height="19" rx="2" fill="#f3d590" stroke="#c99a45" />
      <text x="0" y="-29" textAnchor="middle" className="csign">FOR SALE</text>
      {price && (
        <text x="0" y="14" textAnchor="middle" className="cprice">
          {price}
        </text>
      )}
    </g>
  );
}

/** A flag in the lab's colour. */
export function Flag({ x, y, color }: { x: number; y: number; color: string }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
      <line x1="0" y1="0" x2="0" y2="-40" stroke="#8a8f96" strokeWidth="1.6" />
      <path d="M0 -40 L18 -35 L0 -29 Z" fill={color} className="flag" />
    </g>
  );
}
