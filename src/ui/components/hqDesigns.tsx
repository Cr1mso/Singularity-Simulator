// Twelve looks for a lab's headquarters, from a garage to a glass spire. Each lab gets its own
// (`labHqDesigns`), and the debug menu shows them all (`HqDesignBrowser`). Every design fills one
// 3×3 plot whose north corner is (gx, gy) and puts the lab's name somewhere on the front.
import { useEffect, useState, type ReactElement } from "react";
import { Box, p, pts, quad, shade, TH, TW } from "./campusArt";

interface Args {
  gx: number;
  gy: number;
  color: string; // the HQ's own colour
  accent: string; // the lab's colour
  sign: string; // the lab's name
}

export interface HqDesign {
  name: string;
  mood: "mellow" | "classic" | "modern" | "futuristic";
  draw: (a: Args) => ReactElement;
}

const R2 = Math.SQRT2;
const ink = (accent: string) => shade(accent, 0.62);

/** Text laid flat on the front-left face (the one at y = `y`, running along x), its baseline at height z. */
function FrontText({ x0, x1, y, z, text, color, size = 18 }: { x0: number; x1: number; y: number; z: number; text: string; color: string; size?: number }) {
  const [ox, oy] = p(x0, y, z);
  const len = (x1 - x0) * Math.hypot(TW, TH);
  const t = text.toUpperCase();
  const fs = Math.min(size, (len / Math.max(3, t.length)) * 1.7);
  return (
    <text transform={`matrix(0.894 0.447 0 1 ${ox.toFixed(1)} ${oy.toFixed(1)})`} className="hq-sign" fontSize={fs.toFixed(1)} textLength={len.toFixed(0)} lengthAdjust="spacingAndGlyphs" fill={color}>
      {t}
    </text>
  );
}

/** A low sign standing at the front of the plot with the name on it, for buildings with no flat front. */
function GroundSign({ gx, gy, text, bg, fg }: { gx: number; gy: number; text: string; bg: string; fg: string }) {
  const x0 = gx + 0.35, x1 = gx + 2.65, y0 = gy + 2.55, y1 = gy + 2.75;
  return (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={14} color={bg} />
      <FrontText x0={x0 + 0.1} x1={x1 - 0.1} y={y1} z={3} text={text} color={fg} size={13} />
    </g>
  );
}

/** A billboard on a roof: a thin panel standing along x at row y, from height z. */
function RoofSign({ x0, x1, y, z, h, text, bg, fg }: { x0: number; x1: number; y: number; z: number; h: number; text: string; bg: string; fg: string }) {
  return (
    <g>
      {[x0 + 0.2, x1 - 0.2].map((x) => {
        const [a, b] = p(x, y, z);
        return <line key={x} x1={a} y1={b} x2={a} y2={b - 6} stroke="#6b6157" strokeWidth="1.4" />;
      })}
      <Box x0={x0} y0={y - 0.06} x1={x1} y1={y} h={h} z0={z + 6} color={bg} />
      <FrontText x0={x0 + 0.08} x1={x1 - 0.08} y={y} z={z + 6 + h * 0.22} text={text} color={fg} size={h * 0.75} />
    </g>
  );
}

/** An upright cylinder of radius r cells standing at (cx, cy). */
function Cyl({ cx, cy, r, z0, h, color, top }: { cx: number; cy: number; r: number; z0: number; h: number; color: string; top?: string }) {
  const [x, y] = p(cx, cy, z0);
  const rx = r * TW * R2, ry = r * TH * R2;
  return (
    <g>
      <path d={`M${x - rx} ${y} A${rx} ${ry} 0 0 0 ${x + rx} ${y} L${x + rx} ${y - h} L${x - rx} ${y - h} Z`} fill={color} />
      <path d={`M${x} ${y + ry} A${rx} ${ry} 0 0 0 ${x + rx} ${y} L${x + rx} ${y - h} L${x} ${y - h + ry} Z`} fill={shade(color, 0.8)} />
      <ellipse cx={x} cy={y - h} rx={rx} ry={ry} fill={top ?? shade(color, 1.15)} />
    </g>
  );
}

function Tree({ x, y, z = 0, s = 1 }: { x: number; y: number; z?: number; s?: number }) {
  const [a, b] = p(x, y, z);
  return (
    <g>
      <line x1={a} y1={b} x2={a} y2={b - 7 * s} stroke="#7b6248" strokeWidth={1.6 * s} />
      <circle cx={a} cy={b - 10 * s} r={5.5 * s} fill="#8cc485" />
      <circle cx={a - 1.5 * s} cy={b - 11.5 * s} r={2.2 * s} fill="#a9d6a0" />
    </g>
  );
}

/** Glass window bands across the two front faces of a box. */
function Bands({ x0, y0, x1, y1, z0, h, step = 14, glass = "rgba(255,255,255,0.6)" }: { x0: number; y0: number; x1: number; y1: number; z0: number; h: number; step?: number; glass?: string }) {
  const out: ReactElement[] = [];
  const l = x1 - x0, d = y1 - y0;
  for (let z = z0 + 8; z + 6 < z0 + h - 4; z += step) {
    out.push(<polygon key={`a${z}`} points={pts([p(x0 + l * 0.08, y1, z), p(x1 - l * 0.08, y1, z), p(x1 - l * 0.08, y1, z + 6), p(x0 + l * 0.08, y1, z + 6)])} fill={glass} />);
    out.push(<polygon key={`b${z}`} points={pts([p(x1, y1 - d * 0.08, z), p(x1, y0 + d * 0.08, z), p(x1, y0 + d * 0.08, z + 6), p(x1, y1 - d * 0.08, z + 6)])} fill={glass} opacity="0.7" />);
  }
  return <g>{out}</g>;
}

const shadow = (gx: number, gy: number, a = 0.1) => <polygon points={quad(gx + a, gy + a, gx + 3 - a, gy + 3 - a)} fill="rgba(120,95,60,0.18)" />;

export const HQ_DESIGNS: HqDesign[] = [
  {
    name: "Garage",
    mood: "mellow",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.4, x1 = gx + 2.6, y0 = gy + 0.7, y1 = gy + 2.4, h = 30, hr = 22, ym = (y0 + y1) / 2;
      const door = (a: number, b: number) => pts([p(a, y1, 0), p(b, y1, 0), p(b, y1, 20), p(a, y1, 20)]);
      return (
        <g>
          {shadow(gx, gy, 0.3)}
          <polygon points={quad(gx + 0.6, y1, gx + 2.2, gy + 2.95)} fill="#cfc6b6" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#f4ead8" />
          <polygon points={door(x0 + 0.35, x0 + 1.45)} fill="#e7dcc6" stroke="#bfb29b" strokeWidth="0.8" />
          {[5, 10, 15].map((z) => (
            <line key={z} x1={p(x0 + 0.35, y1, z)[0]} y1={p(x0 + 0.35, y1, z)[1]} x2={p(x0 + 1.45, y1, z)[0]} y2={p(x0 + 1.45, y1, z)[1]} stroke="#bfb29b" strokeWidth="0.8" />
          ))}
          <polygon points={pts([p(x0 + 1.75, y1, 8), p(x0 + 2.05, y1, 8), p(x0 + 2.05, y1, 18), p(x0 + 1.75, y1, 18)])} fill="#9fc6e0" />
          <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1, ym, h + hr)])} fill={shade("#f4ead8", 0.8)} />
          <polygon points={pts([p(x0 - 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, ym, h + hr), p(x0 - 0.1, ym, h + hr)])} fill="#d9785a" />
          <polygon points={pts([p(x0 + 0.3, y1, 22), p(x0 + 1.5, y1, 22), p(x0 + 1.5, y1, 28), p(x0 + 0.3, y1, 28)])} fill="#fffaf0" stroke={accent} strokeWidth="0.8" />
          <FrontText x0={x0 + 0.35} x1={x0 + 1.45} y={y1} z={23.3} text={sign} color={ink(accent)} size={7} />
          <Tree x={gx + 2.75} y={gy + 0.5} />
        </g>
      );
    },
  },
  {
    name: "Brick hall",
    mood: "mellow",
    draw: ({ gx, gy, accent, sign }) => {
      const brick = "#c46f52", x0 = gx + 0.25, x1 = gx + 2.75, y0 = gy + 0.5, y1 = gy + 2.6, h = 40;
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={brick} />
          {Array.from({ length: 6 }, (_, i) => {
            const a = x0 + 0.15 + i * 0.4;
            return [8, 24].map((z) => <polygon key={`${i}${z}`} points={pts([p(a, y1, z), p(a + 0.2, y1, z), p(a + 0.2, y1, z + 10), p(a, y1, z + 10)])} fill="#f7efe2" />);
          })}
          <Box x0={x0 - 0.05} y0={y0 - 0.05} x1={x1 + 0.05} y1={y1 + 0.05} h={4} z0={h} color="#f2ece2" />
          <Box x0={gx + 1.1} y0={gy + 0.9} x1={gx + 1.9} y1={gy + 1.7} h={42} z0={h + 4} color={brick} />
          <circle cx={p(gx + 1.5, gy + 1.7, h + 30)[0]} cy={p(gx + 1.5, gy + 1.7, h + 30)[1]} r="6" fill="#fffaf0" stroke="#6b5a48" strokeWidth="1" />
          {(() => {
            const a = p(gx + 1.1, gy + 1.7, h + 46), b = p(gx + 1.9, gy + 1.7, h + 46), c = p(gx + 1.9, gy + 0.9, h + 46), t = p(gx + 1.5, gy + 1.3, h + 68);
            return (
              <g>
                <polygon points={pts([a, b, t])} fill="#3f5f55" />
                <polygon points={pts([b, c, t])} fill="#2f4a42" />
              </g>
            );
          })()}
          <polygon points={pts([p(x0, y1, h - 12), p(x1, y1, h - 12), p(x1, y1, h - 2), p(x0, y1, h - 2)])} fill="#f2ece2" />
          <FrontText x0={x0 + 0.2} x1={x1 - 0.2} y={y1} z={h - 10.5} text={sign} color={ink(accent)} size={10} />
        </g>
      );
    },
  },
  {
    name: "Columns",
    mood: "classic",
    draw: ({ gx, gy, accent, sign }) => {
      const stone = "#efe7d6", x0 = gx + 0.25, x1 = gx + 2.75, y0 = gy + 0.4, y1 = gy + 2.45, h = 48;
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0 - 0.1} y0={y0} x1={x1 + 0.1} y1={y1 + 0.35} h={6} color="#e2d8c4" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1 - 0.25} h={h} z0={6} color={shade(stone, 0.95)} />
          {Array.from({ length: 7 }, (_, i) => (
            <Cyl key={i} cx={x0 + 0.15 + i * 0.367} cy={y1 + 0.05} r={0.085} z0={6} h={h - 10} color={stone} />
          ))}
          <Box x0={x0 - 0.05} y0={y0} x1={x1 + 0.05} y1={y1 + 0.15} h={12} z0={h - 4} color={stone} />
          <FrontText x0={x0 + 0.2} x1={x1 - 0.2} y={y1 + 0.15} z={h - 1} text={sign} color={ink(accent)} size={10} />
          <polygon points={pts([p(x0 - 0.05, y1 + 0.15, h + 8), p(x1 + 0.05, y1 + 0.15, h + 8), p((x0 + x1) / 2, y1 + 0.15, h + 26)])} fill={shade(stone, 1.05)} stroke={shade(stone, 0.8)} strokeWidth="0.8" />
          <polygon points={pts([p(x1 + 0.05, y1 + 0.15, h + 8), p(x1 + 0.05, y0, h + 8), p((x0 + x1) / 2, y0, h + 26), p((x0 + x1) / 2, y1 + 0.15, h + 26)])} fill={shade(stone, 0.78)} />
        </g>
      );
    },
  },
  {
    name: "Terraces",
    mood: "mellow",
    draw: ({ gx, gy, accent, sign }) => {
      const wall = "#f1e9da", steps = [0, 1, 2];
      return (
        <g>
          {shadow(gx, gy)}
          {steps.map((i) => {
            const d = 0.15 + i * 0.4, z = i * 22;
            const x0 = gx + d, x1 = gx + 3 - d, y0 = gy + d, y1 = gy + 3 - d;
            return (
              <g key={i}>
                <Box x0={x0} y0={y0} x1={x1} y1={y1} h={22} z0={z} color={wall} />
                <Bands x0={x0} y0={y0} x1={x1} y1={y1} z0={z - 2} h={22} step={30} glass="rgba(140,180,200,0.55)" />
                <polygon points={quad(x0, y0, x1, y1, z + 22)} fill="#a8cf8e" />
                {i < 2 && [0.25, 0.5, 0.75].map((t) => <Tree key={t} x={x0 + (x1 - x0) * t} y={y1 - 0.15} z={z + 22} s={0.6} />)}
              </g>
            );
          })}
          <Tree x={gx + 1.5} y={gy + 1.5} z={66} s={0.9} />
          <FrontText x0={gx + 0.4} x1={gx + 2.6} y={gy + 2.85} z={4} text={sign} color={ink(accent)} size={12} />
        </g>
      );
    },
  },
  {
    name: "Glass tower",
    mood: "modern",
    draw: ({ gx, gy, color, accent, sign }) => {
      const x0 = gx + 0.7, x1 = gx + 2.3, y0 = gy + 0.5, y1 = gy + 2.0, h = 150;
      return (
        <g>
          {shadow(gx, gy, 0.3)}
          <polygon points={quad(gx + 0.25, gy + 0.25, gx + 2.75, gy + 2.75)} fill="#e9e1d2" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={color} />
          <Bands x0={x0} y0={y0} x1={x1} y1={y1} z0={0} h={h} step={9} />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={4} z0={h} color={accent} />
          <GroundSign gx={gx} gy={gy} text={sign} bg="#2f3438" fg="#f5f1e8" />
        </g>
      );
    },
  },
  {
    name: "Slab",
    mood: "modern",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.15, x1 = gx + 2.85, y0 = gy + 0.9, y1 = gy + 2.1, z0 = 16, h = 46;
      return (
        <g>
          {shadow(gx, gy)}
          {[0.3, 1.0, 1.7, 2.4].map((t) => (
            <Box key={t} x0={gx + t} y0={y1 - 0.25} x1={gx + t + 0.12} y1={y1 - 0.13} h={z0} color="#d8d4cc" />
          ))}
          <Box x0={gx + 1.2} y0={y0 + 0.2} x1={gx + 1.8} y1={y1 - 0.3} h={z0} color="#8fb3c7" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={z0} color="#f7f5f0" />
          {[z0 + 8, z0 + 22, z0 + 36].map((z) => (
            <polygon key={z} points={pts([p(x0, y1, z), p(x1, y1, z), p(x1, y1, z + 6), p(x0, y1, z + 6)])} fill="#3d4a55" opacity="0.85" />
          ))}
          <RoofSign x0={gx + 0.6} x1={gx + 2.4} y={y1 - 0.4} z={z0 + h} h={16} text={sign} bg={accent} fg="#fffaf2" />
        </g>
      );
    },
  },
  {
    name: "Twin towers",
    mood: "modern",
    draw: ({ gx, gy, color, accent, sign }) => {
      const A = { x0: gx + 0.3, x1: gx + 1.15, y0: gy + 0.5, y1: gy + 1.4 };
      const B = { x0: gx + 1.85, x1: gx + 2.7, y0: gy + 0.5, y1: gy + 1.4 };
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={gx + 0.2} y0={gy + 0.4} x1={gx + 2.8} y1={gy + 2.6} h={20} color="#ece6da" />
          <FrontText x0={gx + 0.4} x1={gx + 2.6} y={gy + 2.6} z={5} text={sign} color={ink(accent)} size={12} />
          <Box {...A} h={118} z0={20} color={color} />
          <Bands {...A} z0={20} h={118} step={10} />
          <Box x0={gx + 1.15} y0={gy + 0.75} x1={gx + 1.85} y1={gy + 1.15} h={10} z0={92} color={accent} />
          <Box {...B} h={118} z0={20} color={color} />
          <Bands {...B} z0={20} h={118} step={10} />
          {[A, B].map((t, i) => {
            const [a, b] = p((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, 138);
            return <line key={i} x1={a} y1={b} x2={a} y2={b - 22} stroke="#6b6157" strokeWidth="1.4" />;
          })}
        </g>
      );
    },
  },
  {
    name: "Stack",
    mood: "futuristic",
    draw: ({ gx, gy, color, accent, sign }) => {
      const blocks = [
        { x0: 0.3, x1: 2.3, y0: 0.7, y1: 2.3 },
        { x0: 0.9, x1: 2.85, y0: 0.4, y1: 1.6 },
        { x0: 0.15, x1: 1.9, y0: 0.9, y1: 2.5 },
        { x0: 0.8, x1: 2.6, y0: 0.6, y1: 1.9 },
      ];
      return (
        <g>
          {shadow(gx, gy)}
          {blocks.map((b, i) => (
            <g key={i}>
              <Box x0={gx + b.x0} y0={gy + b.y0} x1={gx + b.x1} y1={gy + b.y1} h={26} z0={i * 26} color={i % 2 ? "#f4f6f8" : color} />
              <Bands x0={gx + b.x0} y0={gy + b.y0} x1={gx + b.x1} y1={gy + b.y1} z0={i * 26 - 2} h={26} step={30} glass={i % 2 ? "rgba(60,80,100,0.5)" : "rgba(255,255,255,0.6)"} />
              <polygon points={pts([p(gx + b.x0, gy + b.y1, i * 26 + 24), p(gx + b.x1, gy + b.y1, i * 26 + 24), p(gx + b.x1, gy + b.y1, i * 26 + 26), p(gx + b.x0, gy + b.y1, i * 26 + 26)])} fill={accent} />
            </g>
          ))}
          <GroundSign gx={gx} gy={gy + 0.15} text={sign} bg="#f4f6f8" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    name: "Ring",
    mood: "futuristic",
    draw: ({ gx, gy, accent, sign }) => {
      const cx = gx + 1.5, cy = gy + 1.35;
      const [x, y] = p(cx, cy, 22);
      return (
        <g>
          {shadow(gx, gy)}
          <Cyl cx={cx} cy={cy} r={1.25} z0={0} h={22} color="#eef1f3" top="#f8fafb" />
          {[6, 14].map((z) => {
            const [a, b] = p(cx, cy, z);
            return <path key={z} d={`M${a - 1.25 * TW * R2} ${b} A${1.25 * TW * R2} ${1.25 * TH * R2} 0 0 0 ${a + 1.25 * TW * R2} ${b}`} fill="none" stroke="rgba(70,110,140,0.55)" strokeWidth="3" />;
          })}
          <ellipse cx={x} cy={y} rx={0.8 * TW * R2} ry={0.8 * TH * R2} fill="#9cc98a" />
          <ellipse cx={x} cy={y + 2} rx={0.55 * TW * R2} ry={0.55 * TH * R2} fill="#b5d9a3" />
          <Tree x={cx - 0.2} y={cy - 0.1} z={22} s={0.7} />
          <Tree x={cx + 0.3} y={cy + 0.2} z={22} s={0.6} />
          <GroundSign gx={gx} gy={gy + 0.15} text={sign} bg={accent} fg="#fffaf2" />
        </g>
      );
    },
  },
  {
    name: "Dome",
    mood: "futuristic",
    draw: ({ gx, gy, accent, sign }) => {
      const [x, y] = p(gx + 1.5, gy + 1.3);
      const rx = 1.25 * TW * R2, ry = 1.25 * TH * R2, H = 70;
      return (
        <g>
          {shadow(gx, gy)}
          <path d={`M${x - rx} ${y} A${rx} ${H} 0 0 1 ${x + rx} ${y} A${rx} ${ry} 0 0 1 ${x - rx} ${y} Z`} fill="#f4f6f7" />
          <path d={`M${x} ${y - H} A${rx} ${H} 0 0 1 ${x + rx} ${y} A${rx} ${ry} 0 0 1 ${x} ${y + ry} Z`} fill="#dfe5e9" />
          <g fill="none" stroke="#b9c5cd" strokeWidth="0.9">
            {[-0.66, -0.33, 0, 0.33, 0.66].map((k) => (
              <path key={k} d={`M${x + k * rx} ${y + ry * Math.sqrt(1 - k * k)} Q${x + k * rx} ${y - H * 0.95} ${x} ${y - H}`} />
            ))}
            {[0.3, 0.6, 0.85].map((t) => {
              const s = Math.sqrt(1 - t * t);
              return <path key={t} d={`M${x - rx * s} ${y - H * t} A${rx * s} ${ry * s} 0 0 0 ${x + rx * s} ${y - H * t}`} />;
            })}
          </g>
          <circle cx={x} cy={y - H + 4} r="4" fill={accent} />
          <Box x0={gx + 0.5} y0={gy + 2.35} x1={gx + 2.5} y1={gy + 2.8} h={18} color="#eef1f3" />
          <FrontText x0={gx + 0.62} x1={gx + 2.38} y={gy + 2.8} z={4} text={sign} color={ink(accent)} size={12} />
        </g>
      );
    },
  },
  {
    name: "Glass pyramid",
    mood: "futuristic",
    draw: ({ gx, gy, color, accent, sign }) => {
      const x0 = gx + 0.3, x1 = gx + 2.7, y0 = gy + 0.3, y1 = gy + 2.5, z0 = 16, H = 92;
      const W = p(x0, y1, z0), S = p(x1, y1, z0), E = p(x1, y0, z0), A = p((x0 + x1) / 2, (y0 + y1) / 2, z0 + H);
      const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const lines: ReactElement[] = [];
      for (const t of [0.2, 0.4, 0.6, 0.8]) {
        for (const [a, b] of [[W, S], [S, E]] as const) {
          const q = lerp(a, b, t);
          lines.push(<line key={`v${t}${a[0]}`} x1={q[0]} y1={q[1]} x2={A[0]} y2={A[1]} />);
          const l = lerp(a, A, t), r = lerp(b, A, t);
          lines.push(<line key={`h${t}${a[0]}`} x1={l[0]} y1={l[1]} x2={r[0]} y2={r[1]} />);
        }
      }
      return (
        <g>
          {shadow(gx, gy, 0.15)}
          <Box x0={x0 - 0.1} y0={y0 - 0.1} x1={x1 + 0.1} y1={y1 + 0.1} h={z0} color="#e6e1d6" />
          <polygon points={pts([W, S, A])} fill={shade(color, 1.1)} />
          <polygon points={pts([S, E, A])} fill={shade(color, 0.82)} />
          <g stroke="rgba(255,255,255,0.75)" strokeWidth="0.9">{lines}</g>
          <circle cx={A[0]} cy={A[1] - 3} r="3" fill={accent} />
          <FrontText x0={x0 + 0.2} x1={x1 - 0.2} y={y1 + 0.1} z={3} text={sign} color={ink(accent)} size={12} />
        </g>
      );
    },
  },
  {
    name: "Spire",
    mood: "futuristic",
    draw: ({ gx, gy, color, accent, sign }) => {
      const cx = gx + 1.5, cy = gy + 1.4;
      const tiers = [
        { r: 1.0, h: 40 },
        { r: 0.78, h: 40 },
        { r: 0.58, h: 36 },
        { r: 0.38, h: 30 },
      ];
      let z = 0;
      const [tx, ty] = p(cx, cy, 146);
      return (
        <g>
          {shadow(gx, gy)}
          {tiers.map((t, i) => {
            const el = (
              <g key={i}>
                <Cyl cx={cx} cy={cy} r={t.r} z0={z} h={t.h} color={i % 2 ? "#eef3f7" : color} />
                <Cyl cx={cx} cy={cy} r={t.r * 1.04} z0={z + t.h - 3} h={3} color={accent} />
              </g>
            );
            z += t.h;
            return el;
          })}
          <line x1={tx} y1={ty} x2={tx} y2={ty - 46} stroke="#9aa6ae" strokeWidth="2" />
          <circle cx={tx} cy={ty - 47} r="2.5" fill={accent} />
          <GroundSign gx={gx} gy={gy + 0.15} text={sign} bg="#2f3438" fg="#f5f1e8" />
        </g>
      );
    },
  },
];

/** Hand the HQ designs out to labs, every lab a different one while they last; `seed` shuffles the order. */
export function labHqDesigns(seed: number, ids: string[]): Record<string, number> {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = HQ_DESIGNS.map((_, i) => ({ i, k: r() })).sort((x, y) => x.k - y.k).map((x) => x.i);
  return Object.fromEntries(ids.map((id, n) => [id, order[n % order.length]]));
}

/** Debug: page through every HQ design, big, with the arrow keys or the buttons. */
export function HqDesignBrowser({ name, accent, mine, onClose }: { name: string; accent: string; mine?: number; onClose: () => void }) {
  const [i, setI] = useState(mine ?? 0);
  const n = HQ_DESIGNS.length;
  const go = (d: number) => setI((x) => (x + d + n) % n);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") (e.preventDefault(), e.stopPropagation(), go(1));
      else if (e.key === "ArrowLeft") (e.preventDefault(), e.stopPropagation(), go(-1));
      else if (e.key === "Escape") (e.stopPropagation(), onClose());
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const d = HQ_DESIGNS[i];
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal hq-browser" role="dialog" aria-modal="true" aria-labelledby="hq-browser-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">
              HQ design {i + 1} of {n} · {d.mood}
              {mine === i ? " · your lab's" : ""}
            </p>
            <h2 id="hq-browser-title">{d.name}</h2>
          </div>
          <button id="hq-browser-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <svg className="hq-browser-art" viewBox="-140 -215 280 340" role="img" aria-label={`${d.name} headquarters`}>
          <polygon points={quad(-0.6, -0.6, 3.6, 3.6)} fill="#9aa0a6" />
          <polygon points={quad(-0.45, -0.45, 3.45, 3.45)} fill="#e6dcc2" />
          {d.draw({ gx: 0, gy: 0, color: "#bcdcf3", accent, sign: name })}
        </svg>
        <div className="btn-row hq-browser-nav">
          <button id="hq-prev" className="hq-btn ghost small-btn" onClick={() => go(-1)}>← Previous</button>
          <span className="muted small">Arrow keys work too</span>
          <button id="hq-next" className="hq-btn ghost small-btn" onClick={() => go(1)}>Next →</button>
        </div>
      </section>
    </div>
  );
}

/* ---------- landmarks: one big building filling a whole 2×2 campus ---------- */

type Pt = [number, number];

/** The walls of a convex footprint (cells) that face the viewer, lit by which way they face. */
function walls(poly: Pt[], z0: number, h: number, color: string, inward = false): ReactElement[] {
  const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cy = poly.reduce((s, q) => s + q[1], 0) / poly.length;
  const out: { el: ReactElement; d: number }[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]);
    const mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
    if (nx * mx + ny * my < 0) (nx = -nx), (ny = -ny);
    if (inward) (nx = -nx), (ny = -ny);
    if (nx + ny <= 0) return; // faces away
    const len = Math.hypot(nx, ny);
    const light = 0.78 + 0.22 * (ny / len); // faces along +y are the bright ones
    out.push({
      d: (a[0] + b[0] + a[1] + b[1]) / 2,
      el: <polygon key={`${i}${inward}`} points={pts([p(a[0], a[1], z0), p(b[0], b[1], z0), p(b[0], b[1], z0 + h), p(a[0], a[1], z0 + h)])} fill={shade(color, light)} />,
    });
  });
  return out.sort((x, y) => x.d - y.d).map((x) => x.el);
}
const top = (poly: Pt[], z: number) => pts(poly.map(([x, y]) => p(x, y, z)));
const ngon = (cx: number, cy: number, r: number, n: number, turn = 0): Pt[] => Array.from({ length: n }, (_, k) => [cx + r * Math.cos(turn + (k * 2 * Math.PI) / n), cy + r * Math.sin(turn + (k * 2 * Math.PI) / n)]);

interface LandmarkArgs {
  x0: number;
  y0: number;
  x1: number;
  y1: number; // the ground it fills, in cells
  accent: string;
  sign: string;
}

export const LANDMARKS: Record<string, (a: LandmarkArgs) => ReactElement> = {
  // five sides, five rings, a courtyard with a little pavilion in the middle
  pentagon: ({ x0, y0, x1, y1, sign }) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.min(x1 - x0, y1 - y0) / 2 - 0.15, h = 20;
    const turn = Math.PI / 4 - Math.PI / 2; // a point toward the back, a flat side to the viewer
    const outer = ngon(cx, cy, R, 5, turn), inner = ngon(cx, cy, R * 0.42, 5, turn);
    const wall = "#d7d1c3", roof = "#bdb7aa";
    return (
      <g>
        <polygon points={top(ngon(cx, cy, R + 0.35, 5, turn), 0)} fill="rgba(120,95,60,0.18)" />
        {walls(outer, 0, h, wall)}
        {outer.flatMap((a, i) => {
          const b = outer[(i + 1) % 5];
          return [0.2, 0.4, 0.6, 0.8].map((t) => {
            const q = p(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0);
            return <line key={`${i}${t}`} x1={q[0]} y1={q[1] - 4} x2={q[0]} y2={q[1] - h + 4} stroke="rgba(90,85,75,0.25)" strokeWidth="1" />;
          });
        })}
        <path d={`M${top(outer, h).replace(/ /g, " L")} Z M${top(inner, h).replace(/ /g, " L")} Z`} fill={roof} fillRule="evenodd" />
        {[0.58, 0.72, 0.86].map((t) => (
          <polygon key={t} points={top(ngon(cx, cy, R * t, 5, turn), h)} fill="none" stroke={shade(roof, 0.86)} strokeWidth="1.2" />
        ))}
        {outer.map((a, i) => {
          const b = inner[i];
          const A = p(a[0], a[1], h), B = p(b[0], b[1], h);
          return <line key={`s${i}`} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke={shade(roof, 0.86)} strokeWidth="1.2" />;
        })}
        {/* the courtyard, seen over the near roof */}
        <polygon points={top(inner, h - 0.01)} fill="none" />
        <g>
          <clipPath id={`pc-${sign.length}`}>
            <polygon points={top(inner, h)} />
          </clipPath>
          <g clipPath={`url(#pc-${sign.length})`}>
            <polygon points={top(inner, h)} fill="#9fc98c" />
            {walls(inner, 0, h, wall, true)}
            <polygon points={top(inner, 0)} fill="#9fc98c" />
            {walls(ngon(cx, cy, 0.35, 8), 0, 8, "#efe9dc")}
            <polygon points={top(ngon(cx, cy, 0.35, 8), 8)} fill="#7d8f9a" />
          </g>
        </g>
      </g>
    );
  },
  // two triangles with dark roofs of little triangles and green skylights
  envy: ({ x0, y0, x1, y1, sign }) => {
    const glass = "#c9d6dc", roof = "#33383d", green = "#76b900";
    // a big triangle pointing to the back, a smaller one in the front corner
    const big: Pt[] = [[x0 + 0.4, y0 + 0.4], [x1 - 0.4, y0 + 2.0], [x0 + 2.0, y1 - 0.6]];
    const small: Pt[] = [[x1 - 0.4, y0 + 4.3], [x1 - 0.4, y1 - 0.4], [x0 + 4.3, y1 - 0.4]];
    const roofOf = (tri: Pt[], h: number, k: string) => {
      const lines: ReactElement[] = [];
      const [A, B, C] = tri;
      const lerp = (u: Pt, v: Pt, t: number): Pt => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
      const n = 6;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        for (const [u, v, w] of [[A, B, C], [B, C, A], [C, A, B]] as const) {
          const a = p(...lerp(u, v, t), h), b = p(...lerp(u, w, t), h);
          lines.push(<line key={`${k}${i}${u[0]}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
        }
      }
      const sky = [0.3, 0.5, 0.7].map((t, i) => {
        const c = lerp(lerp(A, B, t), C, 0.33);
        const q = p(c[0], c[1], h);
        return <polygon key={`${k}s${i}`} points={`${q[0]},${q[1] - 4} ${q[0] + 6},${q[1] + 2} ${q[0] - 6},${q[1] + 2}`} fill={green} opacity="0.85" />;
      });
      return (
        <g>
          <polygon points={top(tri, h)} fill={roof} />
          <g stroke="#4a5157" strokeWidth="0.9">{lines}</g>
          <polygon points={top(tri, h)} fill="none" stroke={green} strokeWidth="1.6" />
          {sky}
        </g>
      );
    };
    const glassBands = (tri: Pt[], h: number) => (
      <g stroke="rgba(255,255,255,0.55)" strokeWidth="1">
        {[0.35, 0.65].map((t) => {
          const lifted = tri.map(([x, y]) => p(x, y, h * t));
          return <polygon key={t} points={pts(lifted)} fill="none" />;
        })}
      </g>
    );
    return (
      <g>
        <polygon points={quad(x0, y0, x1, y1)} fill="rgba(120,95,60,0.12)" />
        {walls(big, 0, 34, glass)}
        {glassBands(big, 34)}
        {roofOf(big, 34, "b")}
        {walls(small, 0, 26, glass)}
        {glassBands(small, 26)}
        {roofOf(small, 26, "s")}
        {/* the sign out front */}
        <Box x0={x0 + 0.15} y0={y1 - 0.45} x1={x0 + 2.3} y1={y1 - 0.2} h={16} color="#2b2f33" />
        <polygon points={pts([p(x0 + 0.15, y1 - 0.2, 0), p(x0 + 0.42, y1 - 0.2, 0), p(x0 + 0.42, y1 - 0.2, 16), p(x0 + 0.15, y1 - 0.2, 16)])} fill={green} />
        <FrontText x0={x0 + 0.5} x1={x0 + 2.22} y={y1 - 0.2} z={4.5} text={sign} color="#f2f5ef" size={10} />
      </g>
    );
  },
};
