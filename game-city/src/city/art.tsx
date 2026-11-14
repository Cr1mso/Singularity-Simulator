// How each of your buildings looks: dark concrete and black glass, lit from inside in the lab's own
// colour. Each lab builds its headquarters in its own form (a monolith, a spire, a bunker or a
// ziggurat). Upgrades (tiers) make buildings bigger; bigger data centers fill more of their plot.
import type { ReactElement } from "react";
import type { BuildingType } from "../../../src/content/buildings";
import { Emblem } from "../../../src/ui/components/BuildingArt";
import { Box, p, pts, quad, shade } from "./geo";
import { hash } from "./terrain";
import type { Palette } from "./terrain";

export type Art = BuildingType | "server_farm";

/** How a lab builds. */
export interface LabStyle {
  accent: string; // the light inside its windows
  form: "monolith" | "spire" | "bunker" | "ziggurat";
}

const FORMS: LabStyle["form"][] = ["monolith", "spire", "bunker", "ziggurat"];
const ACCENTS = ["#3b7dd8", "#16a3a3", "#7a5cd6", "#d8562b", "#2f9e6a"];

/** A lab's look, the same every time for the same lab. Pass its colour when it has one. */
export function labStyle(key: string, color?: string): LabStyle {
  const h = hash(key);
  return { accent: color ?? ACCENTS[h % ACCENTS.length], form: FORMS[(h >> 3) % FORMS.length] };
}

interface DrawArgs {
  gx: number;
  gy: number;
  tier: number;
  size: number; // data centers: 0 small … 4 gigawatt
  progress?: number; // < 1 while it's going up
  pal: Palette;
  style: LabStyle;
  glow: string; // id of a radial gradient in the lab's colour
}

interface ArtDef {
  color: string; // the colour it's known by in toolbars
  height: (tier: number, size: number, form: LabStyle["form"]) => number;
  draw: (a: DrawArgs) => ReactElement;
}

const CONCRETE = "#cfd2d5";
const DARK = "#a7adb3";
const GLASS = "#7d8f9e";
const PANE = "rgba(214,228,238,0.95)"; // cold glass, nobody at the window

const INSET = [0.42, 0.28, 0.14];
const inset = (tier: number) => INSET[Math.max(0, Math.min(2, tier - 1))];
const mid = (a: number, b: number) => (a + b) / 2;
const at = (x: number, y: number, z: number) => {
  const [sx, sy] = p(x, y, z);
  return `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`;
};

/** Light spilling onto the ground around a building. */
function Spill({ x0, y0, x1, y1, glow }: { x0: number; y0: number; x1: number; y1: number; glow: string }) {
  const [cx, cy] = p(mid(x0, x1) + 0.4, mid(y0, y1) + 0.4);
  const w = (x1 - x0 + y1 - y0) * 32;
  void cx; void cy; void w; void glow;
  return null;
}

function Shadow({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) {
  return <polygon points={quad(x0 - 0.12, y0 - 0.12, x1 + 0.25, y1 + 0.25)} fill="rgba(40,50,60,0.2)" />;
}

/** A glowing sign on the roof with the building's emblem. */
function RoofSign({ x, y, z, type, accent }: { x: number; y: number; z: number; type: BuildingType; accent: string }) {
  return (
    <g transform={at(x, y, z)}>
      <line x1="-9" y1="0" x2="-9" y2="-10" stroke="#9aa0a6" strokeWidth="2" />
      <line x1="9" y1="0" x2="9" y2="-10" stroke="#111" strokeWidth="2" />
      <rect x="-17" y="-38" width="34" height="29" rx="3" fill="#f6f7f8" stroke={accent} strokeWidth="1.2" />
      <g transform="translate(-60 -43)">
        <Emblem type={type} />
      </g>
    </g>
  );
}

/** A red light on a mast. */
function Beacon({ x, y, z, h = 18 }: { x: number; y: number; z: number; h?: number }) {
  const [bx, by] = p(x, y, z);
  return (
    <g>
      <line x1={bx} y1={by} x2={bx} y2={by - h} stroke="#0d0f12" strokeWidth="2" />
      <circle cx={bx} cy={by - h} r="2.4" fill="#ff2020" className="blink" />
      <circle cx={bx} cy={by - h} r="7" fill="#ff2020" opacity="0.25" className="blink" />
    </g>
  );
}

/** An eye. Some buildings watch. */
export function Eye({ cx, cy, w, color, className }: { cx: number; cy: number; w: number; color: string; className?: string }) {
  const h = w * 0.42;
  return (
    <g className={className}>
      <path d={`M${cx - w} ${cy} Q${cx} ${cy - h * 2} ${cx + w} ${cy} Q${cx} ${cy + h * 2} ${cx - w} ${cy} Z`} fill="#e9ecee" stroke="#9aa0a6" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r={h * 0.9} fill={color} />
      <ellipse cx={cx} cy={cy} rx={h * 0.22} ry={h * 0.8} fill="#000" />
    </g>
  );
}

function Construction({ x0, y0, x1, y1, full, progress, accent }: { x0: number; y0: number; x1: number; y1: number; full: number; progress: number; accent: string }) {
  const h = Math.max(4, full * progress);
  const top = full + 10;
  const corners = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)];
  const crane = p(x1 - 0.2, y0 + 0.2);
  return (
    <g>
      <polygon points={quad(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3)} fill="#cfc6b5" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#d9d9d5" windows={Math.floor(h / 14)} glass="rgba(160,170,180,0.6)" dash="2 9" />
      <g stroke="#c98a1a" strokeWidth="1.2" fill="none" opacity="0.85">
        {corners.map(([x, y], i) => (
          <line key={i} x1={x} y1={y} x2={x} y2={y - top} />
        ))}
        <polygon points={pts(corners.map(([x, y]) => [x, y - top]))} />
        <polygon points={pts(corners.map(([x, y]) => [x, y - top / 2]))} strokeDasharray="3 3" />
      </g>
      <g stroke="#d99a1a" strokeWidth="3" fill="none">
        <line x1={crane[0]} y1={crane[1] - top} x2={crane[0]} y2={crane[1] - top - 46} />
        <line x1={crane[0] - 58} y1={crane[1] - top - 42} x2={crane[0] + 24} y2={crane[1] - top - 42} />
      </g>
      <circle cx={crane[0] + 24} cy={crane[1] - top - 42} r="2.5" fill="#ff2020" className="blink" />
      <line x1={crane[0] - 44} y1={crane[1] - top - 42} x2={crane[0] - 44} y2={crane[1] - top - 8} stroke="#111" strokeWidth="1" className="crane-cable" />
      <rect x={crane[0] - 50} y={crane[1] - top - 9} width="12" height="6" fill="#55595e" className="crane-load" />
      <circle cx={p(x0, y1)[0]} cy={p(x0, y1)[1] - 4} r="0" fill={accent} />
    </g>
  );
}

type Body = (a: DrawArgs & { x0: number; y0: number; x1: number; y1: number; h: number }) => ReactElement;

function def(color: string, height: ArtDef["height"], body: Body, foot?: (a: DrawArgs) => number): ArtDef {
  return {
    color,
    height,
    draw: (a) => {
      const i = foot ? foot(a) : inset(a.tier);
      const x0 = a.gx + i, y0 = a.gy + i, x1 = a.gx + 3 - i, y1 = a.gy + 3 - i;
      const h = height(a.tier, a.size, a.style.form);
      if ((a.progress ?? 1) < 1) return <Construction x0={x0} y0={y0} x1={x1} y1={y1} full={h} progress={a.progress!} accent={a.style.accent} />;
      return (
        <g>
          <Spill x0={x0} y0={y0} x1={x1} y1={y1} glow={a.glow} />
          <Shadow x0={x0} y0={y0} x1={x1} y1={y1} />
          {body({ ...a, x0, y0, x1, y1, h })}
        </g>
      );
    },
  };
}

function Smoke({ x, y, z, tone = "rgba(235,238,241" }: { x: number; y: number; z: number; tone?: string }) {
  return (
    <g transform={at(x, y, z)}>
      <circle cx="2" cy="-10" r="8" fill={`${tone},0.75)`} className="steam" />
      <circle cx="-5" cy="-24" r="11" fill={`${tone},0.55)`} className="steam s2" />
      <circle cx="4" cy="-40" r="14" fill={`${tone},0.35)`} className="steam s3" />
    </g>
  );
}

function CoolingTower({ x, y, s = 1, glow }: { x: number; y: number; s?: number; glow: string }) {
  return (
    <g transform={`${at(x, y, 0)} scale(${s})`}>
      <path d="M-15 0 Q-9 -26 -12 -48 H12 Q9 -26 15 0 Z" fill="#c4c8cc" stroke="#a9aeb3" />
      <path d="M-15 0 Q-9 -26 -12 -48 H-3 Q-1 -26 -4 0 Z" fill="#d8dbde" />
      <ellipse cy="-48" rx="12" ry="4" fill="#8f959b" />
      <ellipse cy="-48" rx="9" ry="2.6" fill={glow} opacity="0" />
      <g transform="translate(0 -48)">
        <circle cx="2" cy="-8" r="9" fill="rgba(240,242,244,0.85)" className="steam" />
        <circle cx="-5" cy="-22" r="12" fill="rgba(240,242,244,0.6)" className="steam s2" />
        <circle cx="4" cy="-38" r="15" fill="rgba(240,242,244,0.4)" className="steam s3" />
      </g>
    </g>
  );
}

function Stack({ x, y, z, h, fire }: { x: number; y: number; z: number; h: number; fire?: boolean }) {
  return (
    <g>
      <Box x0={x} y0={y} x1={x + 0.28} y1={y + 0.28} z0={z} h={h} color="#c3c7cb" />
      <polygon points={quad(x, y, x + 0.28, y + 0.28, z + h)} fill={fire ? "#ff7a1a" : "#000"} />
      {fire && <circle cx={p(x + 0.14, y + 0.14, z + h)[0]} cy={p(x + 0.14, y + 0.14, z + h)[1] - 4} r="6" fill="#ff8a2a" opacity="0.6" className="flame" />}
      <Smoke x={x + 0.14} y={y + 0.14} z={z + h} />
    </g>
  );
}

/* ---------------- headquarters, one form per lab ---------------- */

function Hq({ x0, y0, x1, y1, h, tier, style }: DrawArgs & { x0: number; y0: number; x1: number; y1: number; h: number }) {
  const a = style.accent;
  const glass = PANE;
  switch (style.form) {
    case "monolith": {
      // a black slab, too tall, with one eye near the top
      const sx0 = x0 + 0.25, sx1 = x1 - 0.25, sy0 = mid(y0, y1) - 0.45, sy1 = mid(y0, y1) + 0.45;
      const [ex, ey] = p(mid(sx0, sx1), sy1, h * 0.86);
      return (
        <g>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={6} color={DARK} />
          <Box x0={sx0} y0={sy0} x1={sx1} y1={sy1} z0={6} h={h} color={GLASS} windows={Math.round(h / 12)} glass={PANE} dash="2 11 4 7" />
          <line x1={p(sx0, sy1, 6)[0] + 2} y1={p(sx0, sy1, 6)[1]} x2={p(sx0, sy1, h + 6)[0] + 2} y2={p(sx0, sy1, h + 6)[1]} stroke={a} strokeWidth="1.5" />
          <Eye cx={ex} cy={ey} w={13 + tier * 2} color={a} className="hq-eye" />
        </g>
      );
    }
    case "spire": {
      const steps = 3 + tier;
      const out: ReactElement[] = [];
      let z = 0;
      for (let i = 0; i < steps; i++) {
        const k = i * 0.22;
        const sh = (h / steps) * (i === steps - 1 ? 0.8 : 1);
        out.push(<Box key={i} x0={x0 + k} y0={y0 + k} x1={x1 - k} y1={y1 - k} z0={z} h={sh} color={i % 2 ? GLASS : DARK} windows={Math.max(1, Math.round(sh / 12))} glass={glass} dash="6 3" />);
        z += sh;
      }
      const top = steps * 0.22;
      return (
        <g>
          {out}
          <Beacon x={mid(x0 + top, x1 - top)} y={mid(y0 + top, y1 - top)} z={z} h={30 + tier * 8} />
        </g>
      );
    }
    case "bunker": {
      // low and wide, with a slab pyramid on top and a dish listening to everything
      const z = h * 0.45;
      const apex = p(mid(x0, x1), mid(y0, y1), h);
      const N = p(x0, y0, z), E = p(x1, y0, z), S = p(x1, y1, z), W = p(x0, y1, z);
      return (
        <g>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={z} color={CONCRETE} windows={2} glass={glass} dash="14 6" />
          <polygon points={pts([N, E, apex])} fill="#b3b8bd" />
          <polygon points={pts([W, N, apex])} fill="#c9cdd1" />
          <polygon points={pts([W, S, apex])} fill="#dcdfe2" />
          <polygon points={pts([S, E, apex])} fill="#bfc4c8" />
          <polyline points={pts([W, apex, E])} fill="none" stroke={a} strokeWidth="1" opacity="0.7" />
          <circle cx={apex[0]} cy={apex[1]} r="5" fill={a} />
          <g transform={at(x0 + 0.4, y1 - 0.4, z)}>
            <line x1="0" y1="0" x2="0" y2="-12" stroke="#111" strokeWidth="2" />
            <ellipse cx="0" cy="-18" rx="13" ry="7" fill="#eef0f2" stroke="#9aa0a6" transform="rotate(-25 0 -18)" className="dish" />
          </g>
        </g>
      );
    }
    case "ziggurat": {
      const steps = 3 + tier;
      const out: ReactElement[] = [];
      let z = 0;
      for (let i = 0; i < steps; i++) {
        const k = i * 0.32;
        const sh = h / steps;
        out.push(<Box key={i} x0={x0 + k} y0={y0 + k} x1={x1 - k} y1={y1 - k} z0={z} h={sh} color={i % 2 ? CONCRETE : DARK} windows={1} glass={glass} dash="1 5" />);
        z += sh;
      }
      const k = steps * 0.32;
      const [cx, cy] = p(mid(x0 + k, x1 - k), mid(y0 + k, y1 - k), z);
      return (
        <g>
          {out}
          <ellipse cx={cx} cy={cy} rx="10" ry="5" fill={a} />
          
        </g>
      );
    }
  }
}

export const ART: Record<Art, ArtDef> = {
  hq: def("#5a5f66", (t, _s, form) => (form === "bunker" ? 40 : form === "ziggurat" ? 50 : 76) + (t - 1) * 26, (a) => <Hq {...a} />, (a) => [0.3, 0.18, 0.08][a.tier - 1] ?? 0.08),
  apartment: def(
    "#4a3b33",
    () => 42,
    ({ x0, y0, x1, y1, h }) => (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#cdb9a2" windows={4} glass="rgba(190,215,232,0.9)" dash="3 12 3 20" />
        <Box x0={x0 + 0.2} y0={y0 + 0.2} x1={x0 + 0.55} y1={y0 + 0.55} z0={h} h={10} color="#9a8f84" />
      </g>
    ),
    () => 0.75,
  ),
  storage: def("#4a3a26", () => 16, ({ x0, y0, x1, y1, h }) => <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#b9ad9c" />, () => 0.6),
  ml_lab: def("#2f6bb0", (t) => 48 + (t - 1) * 14, ({ x0, y0, x1, y1, h, style }) => (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={GLASS} windows={Math.round(h / 9)} glass={PANE} dash="7 2" />
      {[0.3, 0.65].map((t) => (
        <polygon key={t} points={quad(x0 + (x1 - x0) * t, y0 + 0.25, x0 + (x1 - x0) * (t + 0.18), y1 - 0.25, h + 0.5)} fill="#eef3f6" opacity="0.8" />
      ))}
      <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="ml_lab" accent={style.accent} />
    </g>
  )),
  datacenter: def("#4d5a66", (t) => 28 + (t - 1) * 8, ({ x0, y0, x1, y1, h, style }) => (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={2} glass="rgba(120,130,140,0.5)" dash="2 2" />
      <g transform={at(x0 + 0.6, y0 + 0.6, h)}>
        <line x1="0" y1="0" x2="0" y2="-10" stroke="#111" strokeWidth="2" />
        <ellipse cx="0" cy="-16" rx="12" ry="7" fill="#eef0f2" stroke="#9aa0a6" transform="rotate(-25 0 -16)" className="dish" />
        <circle cx="7" cy="-22" r="2" fill="#ff2020" className="blink" />
      </g>
      <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="datacenter" accent={style.accent} />
    </g>
  )),
  server_farm: def(
    "#3a444c",
    (_t, s) => 20 + s * 4,
    ({ x0, y0, x1, y1, h, size, style }) => {
      const rows = Math.min(4, 2 + Math.floor(size / 2));
      const cols = Math.min(6, 2 + size);
      return (
        <g>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#c2c6ca" />
          {Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
              const [fx, fy] = p(x0 + ((c + 0.5) * (x1 - x0)) / cols, y0 + ((r + 0.5) * (y1 - y0)) / rows, h);
              return (
                <g key={`${r}-${c}`}>
                  <ellipse cx={fx} cy={fy} rx="7.5" ry="3.8" fill="#6f767d" stroke="#9aa0a6" />
                  <line x1={fx - 5} y1={fy} x2={fx + 5} y2={fy} stroke="#d5d9dc" strokeWidth="1" className="fan" />
                </g>
              );
            }),
          )}
          {Array.from({ length: 10 }, (_, i) => {
            const [lx, ly] = p(x0 + ((i + 0.5) * (x1 - x0)) / 10, y1, h * 0.45);
            return <rect key={i} x={lx - 1.5} y={ly - 1} width="3" height="2" fill={i % 3 ? style.accent : "#ff2a2a"} className="blink" style={{ animationDelay: `${-i * 0.29}s` }} />;
          })}
          <Smoke x={mid(x0, x1)} y={mid(y0, y1)} z={h} tone="rgba(240,242,244" />
        </g>
      );
    },
    (a) => [0.55, 0.32, 0.16, 0.06, 0.02][Math.min(4, a.size)],
  ),
  alignment_center: def("#3c8a6b", (t) => 30 + (t - 1) * 12, ({ x0, y0, x1, y1, h, style }) => {
    const [dx, dy] = p(mid(x0, x1), mid(y0, y1), h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={Math.round(h / 14)} glass={PANE} dash="1 7" />
        <path d={`M${dx - 26} ${dy} A26 24 0 0 1 ${dx + 26} ${dy} Z`} fill="#eef1f3" stroke="#a9aeb3" strokeWidth="1.2" />
        <path d={`M${dx - 26} ${dy} A26 24 0 0 1 ${dx} ${dy - 24}`} fill="none" stroke="#ffffff" strokeWidth="2" />
        <Eye cx={dx} cy={dy - 11} w={14} color={style.accent} className="dome-eye" />
      </g>
    );
  }),
  marketing_pod: def("#b8443a", (t) => 28 + (t - 1) * 10, ({ x0, y0, x1, y1, h, style, gx, gy }) => {
    const a = p(x0 + 0.2, y0 + 0.5, h), b = p(x1 - 0.2, y0 + 0.5, h);
    const bh = 34;
    const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const slogans = ["TRUST US", "IT'S SAFE", "WE CARE", "SMILE :)"];
    const slogan = slogans[hash(`${gx}:${gy}`) % slogans.length];
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={Math.round(h / 12)} glass={PANE} dash="4 6" />
        <line x1={a[0] + 8} y1={a[1]} x2={a[0] + 8} y2={a[1] - 10} stroke="#111" strokeWidth="2" />
        <line x1={b[0] - 8} y1={b[1]} x2={b[0] - 8} y2={b[1] - 10} stroke="#111" strokeWidth="2" />
        <polygon points={pts([[a[0], a[1] - 10], [b[0], b[1] - 10], [b[0], b[1] - 10 - bh], [a[0], a[1] - 10 - bh]])} fill="#fbfbf9" stroke={style.accent} strokeWidth="1.5" />
        <text x={cx} y={cy - 10 - bh / 2 + 4} textAnchor="middle" className="screen-text" transform={`skewY(${((b[1] - a[1]) / (b[0] - a[0])) * 57.3 * 0.9})`} style={{ transformOrigin: `${cx}px ${cy - 10 - bh / 2}px` }}>
          {slogan}
        </text>
      </g>
    );
  }),
  recruiting_office: def("#a8873f", (t) => 32 + (t - 1) * 10, ({ x0, y0, x1, y1, h, style }) => {
    const [lx, ly] = p(x0 + 0.5, y0 + 0.5, h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={Math.round(h / 12)} glass={PANE} dash="3 9" />
        <g transform={`translate(${lx} ${ly})`}>
          
          
        </g>
        <RoofSign x={x1 - 0.55} y={y1 - 0.6} z={h} type="recruiting_office" accent={style.accent} />
      </g>
    );
  }),
  law_office: def("#6b5590", (t) => 36 + (t - 1) * 10, ({ x0, y0, x1, y1, h, style }) => {
    const cols = 6;
    const top = p(mid(x0, x1), mid(y0, y1), h + 16);
    const N = p(x0, y0, h), E = p(x1, y0, h), S = p(x1, y1, h), W = p(x0, y1, h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} />
        {Array.from({ length: cols }, (_, i) => {
          const t = x0 + ((i + 0.5) * (x1 - x0)) / cols;
          const a = p(t, y1 + 0.02, 0), b = p(t, y1 + 0.02, h - 6);
          return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#eceef0" strokeWidth="4.5" />;
        })}
        {Array.from({ length: cols - 1 }, (_, i) => {
          const t = x0 + ((i + 1) * (x1 - x0)) / cols;
          const a = p(t, y1 + 0.02, 3), b = p(t, y1 + 0.02, h - 9);
          return <line key={`g${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={style.accent} strokeWidth="1.2" opacity="0.5" />;
        })}
        <polygon points={pts([N, E, top])} fill="#aeb3b8" />
        <polygon points={pts([W, N, top])} fill="#c4c8cc" />
        <polygon points={pts([W, S, top])} fill="#d6d9dc" />
        <polygon points={pts([S, E, top])} fill="#b8bdc2" />
        <polygon points={pts([p(x0 + 0.25, y1, h), p(x1 - 0.25, y1, h), p(mid(x0, x1), y1, h + 13)])} fill="#e6e8ea" stroke={style.accent} strokeWidth="0.8" />
      </g>
    );
  }),
  power_plant: def(
    "#7a7058",
    () => 54,
    ({ x0, y0, x1, y1, glow }) => (
      <g>
        <Box x0={x0} y0={mid(y0, y1)} x1={x1} y1={y1} h={18} color={CONCRETE} windows={1} glass={PANE} dash="10 4" />
        <CoolingTower x={x0 + 0.6} y={y0 + 0.6} glow="#7dff9a" />
        <CoolingTower x={x0 + 1.7} y={y0 + 0.5} s={0.85} glow="#7dff9a" />
        <circle r="0" fill={`url(#${glow})`} />
      </g>
    ),
    () => 0.2,
  ),
  bio_lab: def("#4f8a3a", () => 40, ({ x0, y0, x1, y1, h }) => {
    const [dx, dy] = p(mid(x0, x1), mid(y0, y1), h);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={3} glass={PANE} dash="5 5" />
        <path d={`M${dx - 30} ${dy} A30 26 0 0 1 ${dx + 30} ${dy} Z`} fill="rgba(225,240,232,0.85)" stroke="#a9b8ae" />
        {[-15, 0, 15].map((o) => (
          <path key={o} d={`M${dx + o} ${dy} Q${dx + o * 0.6} ${dy - 24} ${dx} ${dy - 26}`} fill="none" stroke="#5f9a2a" strokeWidth="0.8" />
        ))}
        <text x={dx} y={dy - 6} textAnchor="middle" className="biohazard">☣</text>
      </g>
    );
  }),
  physics_lab: def("#4a58a8", () => 44, ({ x0, y0, x1, y1, h, gx, gy }) => {
    const [cx, cy] = p(gx + 1.5, gy + 1.5);
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx="88" ry="44" fill="none" stroke="#b9bec3" strokeWidth="8" />
        <ellipse cx={cx} cy={cy} rx="88" ry="44" fill="none" stroke="#a66bff" strokeWidth="2" strokeDasharray="4 10" className="ring" />
        <Box x0={x0 + 0.3} y0={y0 + 0.3} x1={x1 - 0.3} y1={y1 - 0.3} h={h} color={GLASS} windows={3} glass={PANE} />
        <RoofSign x={mid(x0, x1)} y={mid(y0, y1)} z={h} type="physics_lab" accent="#a66bff" />
      </g>
    );
  }),
  robotics_lab: def("#a8602c", () => 34, ({ x0, y0, x1, y1, h }) => {
    const n = 4;
    const [rx, ry] = p(x1 + 0.15, y1 - 0.6);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={1} glass={PANE} dash="12 4" />
        {Array.from({ length: n }, (_, i) => {
          const ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n;
          return (
            <g key={i}>
              <polygon points={pts([p(x0, yb, h), p(x1, yb, h), p(x1, yb, h + 12), p(x0, yb, h + 12)])} fill="#cfe0ea" opacity="0.9" />
              <polygon points={pts([p(x0, ya, h), p(x1, ya, h), p(x1, yb, h + 12), p(x0, yb, h + 12)])} fill="#c9ccd0" />
              <polygon points={pts([p(x1, ya, h), p(x1, yb, h), p(x1, yb, h + 12)])} fill="#a9aeb3" />
            </g>
          );
        })}
        {/* something standing guard */}
        <g transform={`translate(${rx} ${ry})`}>
          <rect x="-4" y="-22" width="8" height="14" fill="#1a1c1f" />
          <rect x="-3" y="-8" width="2" height="8" fill="#1a1c1f" />
          <rect x="1" y="-8" width="2" height="8" fill="#1a1c1f" />
          <rect x="-3.5" y="-29" width="7" height="6" fill="#1a1c1f" />
          <rect x="-2.5" y="-27" width="5" height="1.5" fill="#ff2020" className="blink" />
        </g>
      </g>
    );
  }),
  chip_foundry: def("#2f7f84", () => 34, ({ x0, y0, x1, y1, h }) => (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={CONCRETE} windows={2} glass={PANE} dash="6 3" />
      <Stack x={x0 + 0.3} y={y0 + 0.3} z={h} h={30} />
      <Stack x={x0 + 0.9} y={y0 + 0.3} z={h} h={24} />
      <RoofSign x={x1 - 0.5} y={y1 - 0.5} z={h} type="chip_foundry" accent="#9aa0a6" />
    </g>
  )),
};

/** Colour for a building's icon in toolbars and panels. */
export function artColor(art: Art): string {
  return ART[art].color;
}

export { shade };
