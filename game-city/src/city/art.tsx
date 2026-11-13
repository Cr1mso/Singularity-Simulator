// How each of your buildings looks in the city: a shape, a height, a colour and a rooftop detail.
// Upgrades (tiers) make buildings bigger and taller; bigger data centers fill more of their plot.
import type { ReactElement } from "react";
import type { BuildingType } from "../../../src/content/buildings";
import { Emblem } from "../../../src/ui/components/BuildingArt";
import { Box, p, pts, quad, shade } from "./geo";
import type { Palette } from "./terrain";

export type Art = BuildingType | "server_farm";

interface DrawArgs {
  gx: number;
  gy: number;
  tier: number;
  size: number; // data centers: 0 small … 4 gigawatt
  progress?: number; // < 1 while it's going up
  pal: Palette;
}

interface ArtDef {
  color: string;
  height: (tier: number, size: number) => number;
  draw: (a: DrawArgs) => ReactElement;
}

const INSET = [0.42, 0.28, 0.14];
const inset = (tier: number) => INSET[Math.max(0, Math.min(2, tier - 1))];

/** The shadow a building casts on its plot. */
function Shadow({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  return <polygon points={quad(x0 - 0.12, y0 - 0.12, x1 + 0.22, y1 + 0.22)} fill="rgba(0,0,0,0.2)" />;
}

/** A sign on the roof with the building's emblem. */
function RoofSign({ x, y, z, type, color }: { x: number; y: number; z: number; type: BuildingType; color: string }) {
  const [sx, sy] = p(x, y, z);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
      <line x1="-9" y1="0" x2="-9" y2="-10" stroke="#444" strokeWidth="2" />
      <line x1="9" y1="0" x2="9" y2="-10" stroke="#444" strokeWidth="2" />
      <rect x="-17" y="-38" width="34" height="29" rx="4" fill={shade(color, 0.55)} stroke={shade(color, 1.4)} strokeWidth="1.5" />
      <g transform="translate(-60 -43)">
        <Emblem type={type} />
      </g>
    </g>
  );
}

/** Scaffolding and a crane while it's being built. */
function Construction({ x0, y0, x1, y1, full, progress, color }: { x0: number; y0: number; x1: number; y1: number; full: number; progress: number; color: string }) {
  const h = Math.max(4, full * progress);
  const top = full + 10;
  const corners = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)];
  const crane = p(x1 - 0.2, y0 + 0.2);
  return (
    <g>
      <polygon points={quad(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3)} fill="#b89a6a" opacity="0.55" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#c9c2b4" windows={Math.floor(h / 14)} glass="rgba(90,90,90,0.35)" />
      <polygon points={quad(x0, y0, x1, y1, h)} fill={color} opacity="0.35" />
      <g stroke="#e0a526" strokeWidth="1.4" fill="none">
        {corners.map(([x, y], i) => (
          <line key={i} x1={x} y1={y} x2={x} y2={y - top} />
        ))}
        <polygon points={pts(corners.map(([x, y]) => [x, y - top]))} />
        <polygon points={pts(corners.map(([x, y]) => [x, y - top / 2]))} strokeDasharray="3 3" />
      </g>
      <g stroke="#f2b51d" strokeWidth="3" fill="none">
        <line x1={crane[0]} y1={crane[1] - top} x2={crane[0]} y2={crane[1] - top - 46} />
        <line x1={crane[0] - 58} y1={crane[1] - top - 42} x2={crane[0] + 24} y2={crane[1] - top - 42} />
      </g>
      <line x1={crane[0] - 44} y1={crane[1] - top - 42} x2={crane[0] - 44} y2={crane[1] - top - 8} stroke="#333" strokeWidth="1" className="crane-cable" />
      <rect x={crane[0] - 50} y={crane[1] - top - 9} width="12" height="6" fill="#8a8f96" className="crane-load" />
    </g>
  );
}

/** Build a definition from a base colour, a height rule and a body. */
function def(color: string, height: (tier: number, size: number) => number, body: (a: DrawArgs & { x0: number; y0: number; x1: number; y1: number; h: number }) => ReactElement, foot?: (a: DrawArgs) => number): ArtDef {
  return {
    color,
    height,
    draw: (a) => {
      const i = foot ? foot(a) : inset(a.tier);
      const x0 = a.gx + i, y0 = a.gy + i, x1 = a.gx + 3 - i, y1 = a.gy + 3 - i;
      const h = height(a.tier, a.size);
      if ((a.progress ?? 1) < 1) return <Construction x0={x0} y0={y0} x1={x1} y1={y1} full={h} progress={a.progress!} color={color} />;
      return (
        <g>
          <Shadow x0={x0} y0={y0} x1={x1} y1={y1} />
          {body({ ...a, x0, y0, x1, y1, h })}
        </g>
      );
    },
  };
}

const mid = (a: number, b: number) => (a + b) / 2;

function Steam({ x, y, z }: { x: number; y: number; z: number }) {
  const [sx, sy] = p(x, y, z);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
      <circle cx="2" cy="-10" r="7" fill="rgba(255,255,255,0.7)" className="steam" />
      <circle cx="-4" cy="-22" r="9" fill="rgba(255,255,255,0.5)" className="steam s2" />
      <circle cx="3" cy="-36" r="11" fill="rgba(255,255,255,0.35)" className="steam s3" />
    </g>
  );
}

function CoolingTower({ x, y, z = 0, s = 1 }: { x: number; y: number; z?: number; s?: number }) {
  const [tx, ty] = p(x, y, z);
  return (
    <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s})`}>
      <path d="M-15 0 Q-9 -26 -12 -48 H12 Q9 -26 15 0 Z" fill="#e4dfd2" stroke="#a49c88" />
      <path d="M-15 0 Q-9 -26 -12 -48 H-3 Q-1 -26 -4 0 Z" fill="#f4f1ea" />
      <ellipse cy="-48" rx="12" ry="4" fill="#6d675a" />
      <g transform="translate(0 -48)">
        <circle cx="2" cy="-8" r="8" fill="rgba(255,255,255,0.75)" className="steam" />
        <circle cx="-5" cy="-20" r="11" fill="rgba(255,255,255,0.5)" className="steam s2" />
        <circle cx="4" cy="-34" r="13" fill="rgba(255,255,255,0.3)" className="steam s3" />
      </g>
    </g>
  );
}

function Stack({ x, y, z, h, color = "#8a8f96" }: { x: number; y: number; z: number; h: number; color?: string }) {
  return (
    <g>
      <Box x0={x} y0={y} x1={x + 0.28} y1={y + 0.28} z0={z} h={h} color={color} />
      <polygon points={quad(x, y, x + 0.28, y + 0.28, z + h)} fill="#333" />
      <Steam x={x + 0.14} y={y + 0.14} z={z + h} />
    </g>
  );
}

export const ART: Record<Art, ArtDef> = {
  hq: def(
    "#56b3a6",
    (t) => 66 + (t - 1) * 26,
    ({ x0, y0, x1, y1, h, tier }) => {
      const pod = 12;
      const tx0 = x0 + 0.35, ty0 = y0 + 0.35, tx1 = x1 - 0.35, ty1 = y1 - 0.35;
      const [hx, hy] = p(mid(tx0, tx1), mid(ty0, ty1), h);
      return (
        <g>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={pod} color="#e4ddcd" windows={1} glass="rgba(70,120,140,0.7)" />
          <Box x0={tx0} y0={ty0} x1={tx1} y1={ty1} z0={pod} h={h - pod} color="#56b3a6" windows={Math.round(h / 9)} glass="rgba(220,250,255,0.75)" />
          <ellipse cx={hx} cy={hy} rx="15" ry="7.5" fill="#3d4a50" />
          <ellipse cx={hx} cy={hy} rx="12" ry="6" fill="none" stroke="#f2c94c" strokeWidth="1.2" />
          <text x={hx} y={hy + 3.2} textAnchor="middle" className="helipad">H</text>
          {tier >= 3 && (
            <g>
              <line x1={p(tx1 - 0.2, ty0 + 0.2, h)[0]} y1={p(tx1 - 0.2, ty0 + 0.2, h)[1]} x2={p(tx1 - 0.2, ty0 + 0.2, h + 34)[0]} y2={p(tx1 - 0.2, ty0 + 0.2, h + 34)[1]} stroke="#c8d0d4" strokeWidth="2.5" />
              <circle cx={p(tx1 - 0.2, ty0 + 0.2, h + 34)[0]} cy={p(tx1 - 0.2, ty0 + 0.2, h + 34)[1]} r="2.5" fill="#ff5a4a" className="blink" />
            </g>
          )}
        </g>
      );
    },
    (a) => [0.3, 0.18, 0.08][a.tier - 1] ?? 0.08,
  ),
  apartment: def(
    "#a9715a",
    () => 42,
    ({ x0, y0, x1, y1, h }) => (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#a9715a" windows={4} glass="rgba(255,226,160,0.8)" />
        <Box x0={x0 + 0.2} y0={y0 + 0.2} x1={x0 + 0.55} y1={y0 + 0.55} z0={h} h={10} color="#8a7a66" />
        <polygon points={quad(x0 + 0.2, y0 + 0.2, x0 + 0.55, y0 + 0.55, h + 10)} fill="#5c4c3c" />
      </g>
    ),
    () => 0.75,
  ),
  storage: def(
    "#c98a3a",
    () => 16,
    ({ x0, y0, x1, y1, h }) => (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#c98a3a" />
        {[0.25, 0.65].map((t) => {
          const a = p(x0 + (x1 - x0) * t, y1, 2), b = p(x0 + (x1 - x0) * (t + 0.25), y1, 2);
          return <polygon key={t} points={pts([a, b, [b[0], b[1] - 10], [a[0], a[1] - 10]])} fill="#9a9a92" stroke="#6d6d66" strokeWidth="0.6" />;
        })}
      </g>
    ),
    () => 0.6,
  ),
  ml_lab: def("#3f7cc4", (t) => 46 + (t - 1) * 14, ({ x0, y0, x1, y1, h }) => (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#3f7cc4" windows={Math.round(h / 12)} />
      {[0.25, 0.6].map((t) => (
        <polygon key={t} points={quad(x0 + (x1 - x0) * t, y0 + 0.25, x0 + (x1 - x0) * (t + 0.22), y1 - 0.25, h + 0.5)} fill="#bfe3ff" opacity="0.85" />
      ))}
      <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="ml_lab" color="#3f7cc4" />
    </g>
  )),
  datacenter: def("#64788a", (t) => 26 + (t - 1) * 8, ({ x0, y0, x1, y1, h }) => {
    const [dx, dy] = p(x0 + 0.6, y0 + 0.6, h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#64788a" windows={1} glass="rgba(140,220,255,0.6)" />
        <g transform={`translate(${dx} ${dy})`}>
          <line x1="0" y1="0" x2="0" y2="-10" stroke="#555" strokeWidth="2" />
          <ellipse cx="0" cy="-16" rx="12" ry="7" fill="#e8eef2" stroke="#9aa6ae" transform="rotate(-25 0 -16)" />
          <line x1="0" y1="-16" x2="7" y2="-22" stroke="#555" strokeWidth="1.2" />
        </g>
        <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="datacenter" color="#64788a" />
      </g>
    );
  }),
  server_farm: def(
    "#4a5862",
    (_t, s) => 20 + s * 4,
    ({ x0, y0, x1, y1, h, size }) => {
      const rows = Math.min(4, 2 + Math.floor(size / 2));
      const cols = Math.min(6, 2 + size);
      return (
        <g>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#4a5862" />
          {Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
              const [fx, fy] = p(x0 + ((c + 0.5) * (x1 - x0)) / cols, y0 + ((r + 0.5) * (y1 - y0)) / rows, h);
              return (
                <g key={`${r}-${c}`}>
                  <ellipse cx={fx} cy={fy} rx="7.5" ry="3.8" fill="#2f3a42" stroke="#8796a0" />
                  <line x1={fx - 5} y1={fy} x2={fx + 5} y2={fy} stroke="#8796a0" strokeWidth="1" className="fan" />
                </g>
              );
            }),
          )}
          {Array.from({ length: 6 }, (_, i) => {
            const [lx, ly] = p(x0 + ((i + 0.5) * (x1 - x0)) / 6, y1, h * 0.45);
            return <rect key={i} x={lx - 1.5} y={ly - 1} width="3" height="2" fill={i % 3 ? "#5cff8a" : "#59c3ff"} className="blink" style={{ animationDelay: `${-i * 0.37}s` }} />;
          })}
        </g>
      );
    },
    (a) => [0.55, 0.32, 0.16, 0.06, 0.02][Math.min(4, a.size)],
  ),
  alignment_center: def("#4caf86", (t) => 36 + (t - 1) * 12, ({ x0, y0, x1, y1, h }) => {
    const [dx, dy] = p(mid(x0, x1), mid(y0, y1), h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#4caf86" windows={Math.round(h / 12)} />
        <path d={`M${dx - 22} ${dy} A22 20 0 0 1 ${dx + 22} ${dy} Z`} fill="#bfe8d6" stroke="#2f7a5c" strokeWidth="1.2" />
        <path d={`M${dx - 22} ${dy} A22 20 0 0 1 ${dx} ${dy - 20}`} fill="none" stroke="#fff" strokeWidth="2" opacity="0.6" />
        <ellipse cx={dx} cy={dy} rx="22" ry="5" fill="none" stroke="#2f7a5c" strokeWidth="1.2" />
      </g>
    );
  }),
  marketing_pod: def("#e06a4f", (t) => 28 + (t - 1) * 10, ({ x0, y0, x1, y1, h }) => {
    const a = p(x0 + 0.2, y0 + 0.5, h), b = p(x1 - 0.2, y0 + 0.5, h);
    const bh = 34;
    const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#e06a4f" windows={Math.round(h / 12)} />
        <line x1={a[0] + 8} y1={a[1]} x2={a[0] + 8} y2={a[1] - 10} stroke="#444" strokeWidth="2" />
        <line x1={b[0] - 8} y1={b[1]} x2={b[0] - 8} y2={b[1] - 10} stroke="#444" strokeWidth="2" />
        <polygon points={pts([[a[0], a[1] - 10], [b[0], b[1] - 10], [b[0], b[1] - 10 - bh], [a[0], a[1] - 10 - bh]])} fill="#7a2f22" stroke="#ffd7a8" strokeWidth="1.5" />
        <g transform={`translate(${cx - 60} ${cy - 10 - bh / 2 - 20})`}>
          <Emblem type="marketing_pod" />
        </g>
        <circle cx={a[0] + 4} cy={a[1] - 12 - bh} r="2.5" fill="#ffe27a" className="blink" />
        <circle cx={b[0] - 4} cy={b[1] - 12 - bh} r="2.5" fill="#ffe27a" className="blink" style={{ animationDelay: "-0.6s" }} />
      </g>
    );
  }),
  recruiting_office: def("#c8a45a", (t) => 32 + (t - 1) * 10, ({ x0, y0, x1, y1, h }) => {
    const [fx, fy] = p(x0 + 0.4, y1 - 0.4, h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#c8a45a" windows={Math.round(h / 12)} />
        <line x1={fx} y1={fy} x2={fx} y2={fy - 36} stroke="#d9d9d9" strokeWidth="2" />
        <path d={`M${fx} ${fy - 36} q8 -3 16 0 t16 0 v11 q-8 3 -16 0 t-16 0 z`} fill="#56b3a6" className="flag" />
        <RoofSign x={x1 - 0.55} y={y0 + 0.6} z={h} type="recruiting_office" color="#c8a45a" />
      </g>
    );
  }),
  law_office: def("#e9e3d3", (t) => 34 + (t - 1) * 10, ({ x0, y0, x1, y1, h }) => {
    const cols = 6;
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#e9e3d3" />
        {Array.from({ length: cols }, (_, i) => {
          const a = p(x0 + ((i + 0.5) * (x1 - x0)) / cols, y1 + 0.02, 0), b = p(x0 + ((i + 0.5) * (x1 - x0)) / cols, y1 + 0.02, h - 6);
          return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#b9b1a0" strokeWidth="4" />;
        })}
        {(() => {
          const top = p(mid(x0, x1), mid(y0, y1), h + 16);
          const N = p(x0, y0, h), E = p(x1, y0, h), S = p(x1, y1, h), W = p(x0, y1, h);
          return (
            <g>
              <polygon points={pts([N, E, top])} fill="#6a5590" />
              <polygon points={pts([W, N, top])} fill="#7d66a6" />
              <polygon points={pts([W, S, top])} fill="#8a6fb0" />
              <polygon points={pts([S, E, top])} fill="#6f5a96" />
              <polygon points={pts([p(x0 + 0.25, y1, h), p(x1 - 0.25, y1, h), p(mid(x0, x1), y1, h + 13)])} fill="#efe9db" stroke="#b9b1a0" />
            </g>
          );
        })()}
      </g>
    );
  }),
  power_plant: def(
    "#b0a48a",
    () => 54,
    ({ x0, y0, x1, y1 }) => (
      <g>
        <Box x0={x0} y0={mid(y0, y1)} x1={x1} y1={y1} h={18} color="#b0a48a" windows={1} />
        <CoolingTower x={x0 + 0.6} y={y0 + 0.6} />
        <CoolingTower x={x0 + 1.7} y={y0 + 0.5} s={0.85} />
      </g>
    ),
    () => 0.2,
  ),
  bio_lab: def("#6fae4f", () => 40, ({ x0, y0, x1, y1, h }) => {
    const [dx, dy] = p(mid(x0, x1), mid(y0, y1), h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#6fae4f" windows={3} />
        <path d={`M${dx - 30} ${dy} A30 26 0 0 1 ${dx + 30} ${dy} Z`} fill="rgba(190,240,190,0.75)" stroke="#3f7a2f" />
        {[-15, 0, 15].map((o) => (
          <path key={o} d={`M${dx + o} ${dy} Q${dx + o * 0.6} ${dy - 24} ${dx} ${dy - 26}`} fill="none" stroke="#3f7a2f" strokeWidth="0.8" />
        ))}
      </g>
    );
  }),
  physics_lab: def("#5a6fc4", () => 44, ({ x0, y0, x1, y1, h, gx, gy }) => {
    const [cx, cy] = p(gx + 1.5, gy + 1.5);
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx="88" ry="44" fill="none" stroke="#c9d0e8" strokeWidth="7" />
        <ellipse cx={cx} cy={cy} rx="88" ry="44" fill="none" stroke="#7f8dc4" strokeWidth="2" strokeDasharray="4 10" className="ring" />
        <Box x0={x0 + 0.3} y0={y0 + 0.3} x1={x1 - 0.3} y1={y1 - 0.3} h={h} color="#5a6fc4" windows={3} />
        <RoofSign x={mid(x0, x1)} y={mid(y0, y1)} z={h} type="physics_lab" color="#5a6fc4" />
      </g>
    );
  }),
  robotics_lab: def("#c47a3f", () => 34, ({ x0, y0, x1, y1, h }) => {
    const n = 4;
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#c47a3f" windows={1} />
        {Array.from({ length: n }, (_, i) => {
          const ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n;
          return (
            <g key={i}>
              <polygon points={pts([p(x0, yb, h), p(x1, yb, h), p(x1, yb, h + 12), p(x0, yb, h + 12)])} fill="#bfe3ff" opacity="0.9" />
              <polygon points={pts([p(x0, ya, h), p(x1, ya, h), p(x1, yb, h + 12), p(x0, yb, h + 12)])} fill={shade("#c47a3f", 1.2)} />
              <polygon points={pts([p(x1, ya, h), p(x1, yb, h), p(x1, yb, h + 12)])} fill={shade("#c47a3f", 0.7)} />
            </g>
          );
        })}
      </g>
    );
  }),
  chip_foundry: def("#3f9aa0", () => 34, ({ x0, y0, x1, y1, h }) => (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#3f9aa0" windows={2} />
      <Stack x={x0 + 0.3} y={y0 + 0.3} z={h} h={30} />
      <Stack x={x0 + 0.9} y={y0 + 0.3} z={h} h={24} />
      <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="chip_foundry" color="#3f9aa0" />
    </g>
  )),
};

/** Colour for a building's icon in toolbars and panels. */
export function artColor(art: Art): string {
  return ART[art].color;
}
