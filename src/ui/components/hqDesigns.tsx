// Looks for a lab's headquarters, each after a real one: every story rival has its own (`storyDesigns`),
// the rest go to you; Vanilla labs share them all out (`labHqDesigns`). The debug menu shows them all
// (`HqDesignBrowser`). Every design fills one
// 3×3 plot whose north corner is (gx, gy) and puts the lab's name somewhere on the front.
import { useEffect, useState, type ReactElement } from "react";
import { Box, p, pts, quad, shade, TH, TW } from "./campusArt";
import { RIVALS } from "../../content/rivals";

const labName = (id: string) => RIVALS.find((r) => r.id === id)?.name ?? id;

interface Args {
  gx: number;
  gy: number;
  color: string; // the HQ's own colour
  accent: string; // the lab's colour
  sign: string; // the lab's name
}

export interface HqDesign {
  id: string;
  name: string;
  lab?: string; // the story rival whose headquarters this is
  note: string; // what it's after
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

/** The big sign on the road into a campus: a board on two legs, along x at row y, from x0 to x1. */
export function EntranceSign({ x0, x1, y, text, color }: { x0: number; x1: number; y: number; text: string; color: string }) {
  const legs = [x0 + 0.4, x1 - 0.4];
  return (
    <g>
      <polygon points={quad(x0, y - 0.25, x1, y + 0.05)} fill="rgba(120,95,60,0.18)" />
      {legs.map((x) => (
        <Box key={x} x0={x - 0.08} y0={y - 0.14} x1={x + 0.08} y1={y} h={20} color="#7d6a55" />
      ))}
      <Box x0={x0} y0={y - 0.14} x1={x1} y1={y} h={42} z0={18} color="#fbf7ee" />
      <polygon points={pts([p(x0, y, 18), p(x1, y, 18), p(x1, y, 23), p(x0, y, 23)])} fill={color} />
      <FrontText x0={x0 + 0.25} x1={x1 - 0.25} y={y} z={28} text={text} color={shade(color, 0.55)} size={28} />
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

const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A rectangular tent roof over [x0,x1]×[y0,y1] from height z, peaking `h` higher in the middle. */
function Tent({ x0, y0, x1, y1, z, h, color }: { x0: number; y0: number; x1: number; y1: number; z: number; h: number; color: string }) {
  const W = p(x0, y1, z), S = p(x1, y1, z), E = p(x1, y0, z), A = p((x0 + x1) / 2, (y0 + y1) / 2, z + h);
  const scales: ReactElement[] = [];
  for (const t of [0.25, 0.5, 0.75]) {
    for (const [a, b, k] of [[W, S, "f"], [S, E, "r"]] as const) {
      const l = lerp2(a, A, t), r = lerp2(b, A, t);
      scales.push(<line key={`${k}${t}`} x1={l[0]} y1={l[1]} x2={r[0]} y2={r[1]} />);
    }
  }
  return (
    <g>
      <polygon points={pts([W, S, A])} fill={shade(color, 1.08)} />
      <polygon points={pts([S, E, A])} fill={shade(color, 0.78)} />
      <g stroke="rgba(255,255,255,0.45)" strokeWidth="0.8">{scales}</g>
    </g>
  );
}

/** A row of windows across the front-left face (y = y) between x0 and x1, from z to z + h. */
function FrontWindows({ x0, x1, y, z, h, n, fill = "rgba(70,95,115,0.55)", arch = false }: { x0: number; x1: number; y: number; z: number; h: number; n: number; fill?: string; arch?: boolean }) {
  const out: ReactElement[] = [];
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + w * (i + 0.22), b = x0 + w * (i + 0.78);
    out.push(<polygon key={i} points={pts([p(a, y, z), p(b, y, z), p(b, y, z + h), p(a, y, z + h)])} fill={fill} />);
    if (arch) {
      const [mx, my] = p((a + b) / 2, y, z + h);
      const r = ((b - a) * Math.hypot(TW, TH)) / 2;
      out.push(<ellipse key={`a${i}`} cx={mx} cy={my} rx={r} ry={r * 0.7} fill={fill} transform={`rotate(26.6 ${mx} ${my})`} />);
    }
  }
  return <g>{out}</g>;
}

/** The same on the front-right face (x = x), between y0 and y1. */
function SideWindows({ y0, y1, x, z, h, n, fill = "rgba(70,95,115,0.45)" }: { y0: number; y1: number; x: number; z: number; h: number; n: number; fill?: string }) {
  const out: ReactElement[] = [];
  const w = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const a = y0 + w * (i + 0.22), b = y0 + w * (i + 0.78);
    out.push(<polygon key={i} points={pts([p(x, a, z), p(x, b, z), p(x, b, z + h), p(x, a, z + h)])} fill={fill} />);
  }
  return <g>{out}</g>;
}

// Every design is after a real headquarters; `lab` is the rival that has it in the story.
export const HQ_DESIGNS: HqDesign[] = [
  {
    id: "canopy",
    name: "Canopy campus",
    lab: "infini",
    note: "Low glass halls under peaked tent roofs covered in solar scales, after a Mountain View campus.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.15, x1 = gx + 2.85, y0 = gy + 0.55, y1 = gy + 2.35, h = 14;
      const segs = [0, 1, 2].map((i) => [x0 + ((x1 - x0) * i) / 3, x0 + ((x1 - x0) * (i + 1)) / 3]);
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#dfe9ee" />
          <FrontWindows x0={x0} x1={x1} y={y1} z={2} h={10} n={9} fill="rgba(90,140,170,0.5)" />
          {segs.map(([a, b], i) => (
            <Tent key={i} x0={a} y0={y0 - 0.1} x1={b} y1={y1 + 0.1} z={h} h={30} color="#9fb4c4" />
          ))}
          <GroundSign gx={gx} gy={gy + 0.15} text={sign} bg="#f6f7f4" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "pioneer",
    name: "Old trunk factory",
    lab: "openintel",
    note: "A three-storey brick factory from the 1920s in San Francisco's Mission, with tall arched windows.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.2, x1 = gx + 2.8, y0 = gy + 0.35, y1 = gy + 2.6, h = 58, wall = "#e3d3bb";
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          {[4, 22, 40].map((z) => (
            <g key={z}>
              <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={10} n={6} arch fill="rgba(60,80,95,0.6)" />
              <SideWindows y0={y0} y1={y1} x={x1} z={z} h={12} n={5} fill="rgba(60,80,95,0.5)" />
            </g>
          ))}
          <Box x0={x0 - 0.06} y0={y0 - 0.06} x1={x1 + 0.06} y1={y1 + 0.06} h={5} z0={h} color={shade(wall, 0.9)} />
          <polygon points={pts([p(x0, y1, h - 7), p(x1, y1, h - 7), p(x1, y1, h - 1), p(x0, y1, h - 1)])} fill={shade(wall, 1.1)} />
          <FrontText x0={x0 + 0.4} x1={x1 - 0.4} y={y1} z={h - 6.2} text={sign} color="#3b3a36" size={6} />
          <Cyl cx={gx + 0.9} cy={gy + 0.9} r={0.25} z0={h + 5} h={14} color="#9a7a58" top="#7d6247" />
        </g>
      );
    },
  },
  {
    id: "greenroof",
    name: "Park on the roof",
    lab: "helix",
    note: "One huge low hall with a park on its roof, trees and walking paths, after a Menlo Park building.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.1, x1 = gx + 2.9, y0 = gy + 0.3, y1 = gy + 2.45, h = 24;
      const path: [number, number][] = [[x0 + 0.3, y1 - 0.3], [x0 + 1.2, y0 + 0.9], [x1 - 0.8, y1 - 0.6], [x1 - 0.3, y0 + 0.4]];
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#d9dde0" />
          <FrontWindows x0={x0} x1={x1} y={y1} z={4} h={14} n={10} fill="rgba(80,110,130,0.55)" />
          <SideWindows y0={y0} y1={y1} x={x1} z={4} h={14} n={7} />
          <polygon points={quad(x0, y0, x1, y1, h)} fill="#9cc98a" />
          <polyline points={pts(path.map(([x, y]) => p(x, y, h)))} fill="none" stroke="#efe6cf" strokeWidth="3" />
          {[[0.5, 0.6], [1.0, 1.7], [1.7, 0.7], [2.3, 1.6], [2.6, 0.6], [0.6, 1.9], [1.5, 1.2]].map(([a, b], i) => (
            <Tree key={i} x={gx + a} y={gy + b} z={h} s={0.7 + (i % 3) * 0.1} />
          ))}
          <polygon points={pts([p(x1 - 0.1, y1, 0), p(x1 - 0.1, y1, h), p(x1 + 0.1, y1 - 0.5, h), p(x1 + 0.1, y1 - 0.5, 0)])} fill="#b9a27f" opacity="0.6" />
          <FrontText x0={x0 + 0.5} x1={x1 - 0.9} y={y1} z={h - 5} text={sign} color={ink(accent)} size={7} />
        </g>
      );
    },
  },
  {
    id: "colossus",
    name: "Supercomputer plant",
    lab: "vantage",
    note: "An old appliance factory in Memphis filled with GPUs in months, gas turbines lined up outside.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.1, x1 = gx + 2.9, y0 = gy + 0.2, y1 = gy + 2.15, h = 28;
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#eef0f1" />
          {[0.4, 0.9, 1.4].flatMap((yy) =>
            [0.4, 0.9, 1.4, 1.9, 2.4].map((xx) => <Box key={`${xx}${yy}`} x0={gx + xx} y0={gy + yy} x1={gx + xx + 0.3} y1={gy + yy + 0.3} h={5} z0={h} color="#b9c0c6" />),
          )}
          <FrontText x0={x0 + 0.2} x1={x1 - 0.2} y={y1} z={8} text={sign} color="#1d2124" size={17} />
          {[0.35, 0.8, 1.25, 1.7, 2.15, 2.6].map((xx) => (
            <Cyl key={xx} cx={gx + xx} cy={gy + 2.6} r={0.17} z0={0} h={16} color="#cfd4d8" top="#9aa3aa" />
          ))}
        </g>
      );
    },
  },
  {
    id: "townhouse",
    name: "Paris townhouse",
    lab: "meridian",
    note: "A cream stone apartment block with iron balconies and a grey zinc mansard roof, in central Paris.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.3, x1 = gx + 2.7, y0 = gy + 0.4, y1 = gy + 2.5, h = 56, stone = "#eadcc0", zinc = "#7f8c96";
      const m = 0.3, H = 18;
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={stone} />
          {[3, 18, 32, 45].map((z, i) => (
            <g key={z}>
              <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={i === 0 ? 11 : 9} n={6} fill="rgba(55,70,85,0.6)" />
              <SideWindows y0={y0} y1={y1} x={x1} z={z} h={9} n={5} fill="rgba(55,70,85,0.5)" />
              {i > 0 && <line x1={p(x0, y1, z - 1)[0]} y1={p(x0, y1, z - 1)[1]} x2={p(x1, y1, z - 1)[0]} y2={p(x1, y1, z - 1)[1]} stroke="#2e2a26" strokeWidth="1.6" />}
            </g>
          ))}
          <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1 - m, y1 - m, h + H), p(x0 + m, y1 - m, h + H)])} fill={zinc} />
          <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1 - m, y0 + m, h + H), p(x1 - m, y1 - m, h + H)])} fill={shade(zinc, 0.8)} />
          <polygon points={quad(x0 + m, y0 + m, x1 - m, y1 - m, h + H)} fill={shade(zinc, 1.15)} />
          {[0.25, 0.5, 0.75].map((t) => {
            const xx = x0 + (x1 - x0) * t;
            return <Box key={t} x0={xx - 0.12} y0={y1 - 0.25} x1={xx + 0.12} y1={y1 - 0.1} h={10} z0={h + 3} color="#f3ead6" />;
          })}
          <FrontText x0={x0 + 0.8} x1={x1 - 0.8} y={y1} z={1} text={sign} color="#6b5a3a" size={5} />
          <Box x0={x0 - 0.02} y0={y1 - 0.02} x1={x1 + 0.02} y1={y1 + 0.02} h={1} z0={0} color={accent} />
        </g>
      );
    },
  },
  {
    id: "painted",
    name: "Painted ladies",
    lab: "zephyr",
    note: "A row of three Victorian houses in pastel colours, shared by whoever is hacking that week.",
    draw: ({ gx, gy, accent, sign }) => {
      const y0 = gy + 0.5, y1 = gy + 2.4, h = 44, hr = 20;
      const colors = ["#f3c9c2", "#c8dfe3", "#f1e2a7"];
      return (
        <g>
          {shadow(gx, gy)}
          {[0, 1, 2].map((i) => {
            const a = gx + 0.2 + i * 0.87, b = a + 0.82, mid = (a + b) / 2, c = colors[i];
            return (
              <g key={i}>
                <Box x0={a} y0={y0} x1={b} y1={y1} h={h} color={c} />
                <FrontWindows x0={a} x1={b} y={y1} z={8} h={12} n={2} fill="rgba(60,80,95,0.55)" />
                <FrontWindows x0={a} x1={b} y={y1} z={26} h={10} n={2} fill="rgba(60,80,95,0.55)" />
                <polygon points={pts([p(a, y1, h), p(b, y1, h), p(mid, y1, h + hr)])} fill={shade(c, 1.08)} stroke="#fffaf2" strokeWidth="1" />
                <polygon points={pts([p(mid, y1, h + hr), p(b, y1, h), p(b, y0, h), p(mid, y0, h + hr)])} fill="#8a6f73" />
                <polygon points={pts([p(a, y1 + 0.02, h), p(mid, y1 + 0.02, h + hr), p(mid, y0, h + hr)])} fill="none" />
              </g>
            );
          })}
          <GroundSign gx={gx} gy={gy + 0.2} text={sign} bg="#fffaf2" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "whitecity",
    name: "White City block",
    lab: "bastion",
    note: "A white Bauhaus block on stilts with long ribbon balconies, after Tel Aviv's White City.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.35, x1 = gx + 2.65, y0 = gy + 0.5, y1 = gy + 2.3, z0 = 12, h = 56, white = "#f7f6f2";
      return (
        <g>
          {shadow(gx, gy)}
          {[0.5, 1.3, 2.1].map((t) => (
            <Box key={t} x0={gx + t} y0={y1 - 0.2} x1={gx + t + 0.1} y1={y1 - 0.1} h={z0} color="#d9d7d0" />
          ))}
          <Box x0={gx + 1.0} y0={y0 + 0.3} x1={gx + 2.0} y1={y1 - 0.4} h={z0} color="#9fb2bd" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={z0} color={white} />
          {[z0 + 4, z0 + 18, z0 + 32, z0 + 46].map((z) => (
            <g key={z}>
              <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={8} n={5} fill="rgba(70,90,105,0.55)" />
              <Box x0={x0 - 0.05} y0={y1} x1={x1 + 0.15} y1={y1 + 0.18} h={3} z0={z - 3} color={white} />
            </g>
          ))}
          <SideWindows y0={y0} y1={y1} x={x1} z={z0 + 6} h={44} n={3} fill="rgba(70,90,105,0.35)" />
          <FrontText x0={x0 + 0.2} x1={x1 - 0.2} y={y1 + 0.18} z={z0 + h - 9} text={sign} color={ink(accent)} size={8} />
        </g>
      );
    },
  },
  {
    id: "howard",
    name: "Glass on Howard Street",
    lab: "humane",
    note: "A warm glass mid-rise in downtown San Francisco, its facade cut into slanted panes.",
    draw: ({ gx, gy, color, accent, sign }) => {
      const x0 = gx + 0.45, x1 = gx + 2.55, y0 = gy + 0.5, y1 = gy + 2.2, h = 120, glass = "#e7d7c6";
      const fins: ReactElement[] = [];
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        const a = p(x0 + (x1 - x0) * t, y1, 4), b = p(x0 + (x1 - x0) * (t - 0.06), y1, h - 4);
        fins.push(<line key={`f${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
      }
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const a = p(x1, y1 - (y1 - y0) * t, 4), b = p(x1, y1 - (y1 - y0) * (t - 0.08), h - 4);
        fins.push(<line key={`s${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
      }
      return (
        <g>
          {shadow(gx, gy, 0.3)}
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={glass} />
          <Bands x0={x0} y0={y0} x1={x1} y1={y1} z0={0} h={h} step={12} glass="rgba(255,250,240,0.45)" />
          <g stroke="rgba(120,90,60,0.35)" strokeWidth="1">{fins}</g>
          <Box x0={x0 + 0.2} y0={y0 + 0.2} x1={x1 - 0.2} y1={y1 - 0.2} h={8} z0={h} color={shade(glass, 0.85)} />
          <GroundSign gx={gx} gy={gy + 0.1} text={sign} bg="#efe4d4" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "hangzhou",
    name: "Hangzhou tower",
    lab: "farseek",
    note: "A slim blue-green office tower over a podium, in Hangzhou's business district.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.8, x1 = gx + 2.2, y0 = gy + 0.6, y1 = gy + 1.9, h = 168, glass = "#a9cfd0";
      return (
        <g>
          {shadow(gx, gy, 0.2)}
          <Box x0={gx + 0.3} y0={gy + 0.35} x1={gx + 2.7} y1={gy + 2.4} h={18} color="#e4e1da" />
          <FrontText x0={gx + 0.5} x1={gx + 2.5} y={gy + 2.4} z={5} text={sign} color={ink(accent)} size={11} />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={18} color={glass} />
          <g stroke="rgba(255,255,255,0.5)" strokeWidth="1">
            {[0.2, 0.4, 0.6, 0.8].map((t) => {
              const a = p(x0 + (x1 - x0) * t, y1, 18), b = p(x0 + (x1 - x0) * t, y1, 18 + h);
              const c = p(x1, y1 - (y1 - y0) * t, 18), d = p(x1, y1 - (y1 - y0) * t, 18 + h);
              return (
                <g key={t}>
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  <line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />
                </g>
              );
            })}
          </g>
          <Box x0={x0 + 0.15} y0={y0 + 0.15} x1={x1 - 0.15} y1={y1 - 0.15} h={14} z0={18 + h} color={shade(glass, 0.85)} />
        </g>
      );
    },
  },
  {
    id: "ring",
    name: "The ring",
    note: "A ring of glass around a wooded courtyard, after a Cupertino campus.",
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
    id: "spheres",
    name: "The spheres",
    note: "Three glass domes full of plants at the foot of an office tower, after a Seattle campus.",
    draw: ({ gx, gy, accent, sign }) => {
      const balls: { x: number; y: number; r: number }[] = [
        { x: 1.0, y: 1.2, r: 30 },
        { x: 2.0, y: 1.0, r: 36 },
        { x: 1.6, y: 2.0, r: 26 },
      ];
      return (
        <g>
          {shadow(gx, gy)}
          <Box x0={gx + 0.2} y0={gy + 0.1} x1={gx + 1.0} y1={gy + 0.7} h={110} color="#c9d3d9" />
          <Bands x0={gx + 0.2} y0={gy + 0.1} x1={gx + 1.0} y1={gy + 0.7} z0={0} h={110} step={10} />
          {balls.map((s, i) => {
            const [bx, by] = p(gx + s.x, gy + s.y, 0);
            const cy = by - s.r * 0.85;
            return (
              <g key={i}>
                <circle cx={bx} cy={cy} r={s.r} fill="#cfe3e6" stroke="#8fa9b0" strokeWidth="1.2" />
                <circle cx={bx + 4} cy={cy + 8} r={s.r * 0.6} fill="#a8cf8e" opacity="0.6" />
                <g fill="none" stroke="#8fa9b0" strokeWidth="0.8">
                  {[0.35, 0.7].map((k) => (
                    <ellipse key={k} cx={bx} cy={cy} rx={s.r * k} ry={s.r} />
                  ))}
                  {[-0.5, 0, 0.5].map((k) => (
                    <ellipse key={`h${k}`} cx={bx} cy={cy + s.r * k} rx={s.r * Math.sqrt(1 - k * k)} ry={s.r * 0.25 * Math.sqrt(1 - k * k)} />
                  ))}
                </g>
                <circle cx={bx - s.r * 0.35} cy={cy - s.r * 0.4} r={s.r * 0.18} fill="rgba(255,255,255,0.6)" />
              </g>
            );
          })}
          <GroundSign gx={gx} gy={gy + 0.15} text={sign} bg="#2f3438" fg="#f5f1e8" />
        </g>
      );
    },
  },
  {
    id: "xwing",
    name: "X-shaped halls",
    note: "Low cross-shaped office buildings among fir trees, after a Redmond campus.",
    draw: ({ gx, gy, accent, sign }) => {
      const c = "#e9ecee", h = 34;
      const parts = [
        [1.1, 0.25, 1.9, 1.1],
        [0.25, 1.1, 1.1, 1.9],
        [1.1, 1.1, 1.9, 1.9],
        [1.9, 1.1, 2.75, 1.9],
        [1.1, 1.9, 1.9, 2.75],
      ];
      return (
        <g>
          {shadow(gx, gy)}
          <Tree x={gx + 0.4} y={gy + 0.4} s={1.1} />
          <Tree x={gx + 2.5} y={gy + 0.5} s={1.0} />
          {parts.map(([a, b, cc, d], i) => (
            <g key={i}>
              <Box x0={gx + a} y0={gy + b} x1={gx + cc} y1={gy + d} h={h} color={c} />
              {[6, 18].map((z) => (
                <g key={z}>
                  <FrontWindows x0={gx + a} x1={gx + cc} y={gy + d} z={z} h={7} n={3} fill="rgba(50,70,90,0.6)" />
                  <SideWindows y0={gy + b} y1={gy + d} x={gx + cc} z={z} h={7} n={3} fill="rgba(50,70,90,0.5)" />
                </g>
              ))}
            </g>
          ))}
          <Tree x={gx + 0.45} y={gy + 2.55} s={1.0} />
          <Tree x={gx + 2.6} y={gy + 2.4} s={1.1} />
          <FrontText x0={gx + 1.15} x1={gx + 1.85} y={gy + 2.75} z={27} text={sign} color={ink(accent)} size={6} />
        </g>
      );
    },
  },
  {
    id: "garage",
    name: "The garage",
    note: "A wooden one-car garage behind a house in Palo Alto, where two founders started out.",
    draw: ({ gx, gy, accent, sign }) => {
      const x0 = gx + 0.4, x1 = gx + 2.6, y0 = gy + 0.7, y1 = gy + 2.4, h = 30, hr = 22, ym = (y0 + y1) / 2;
      const door = (a: number, b: number) => pts([p(a, y1, 0), p(b, y1, 0), p(b, y1, 20), p(a, y1, 20)]);
      return (
        <g>
          {shadow(gx, gy, 0.3)}
          <polygon points={quad(gx + 0.6, y1, gx + 2.2, gy + 2.95)} fill="#cfc6b6" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#e8d9bd" />
          <polygon points={door(x0 + 0.35, x0 + 1.45)} fill="#d8c7a4" stroke="#a8946d" strokeWidth="0.8" />
          {[5, 10, 15].map((z) => (
            <line key={z} x1={p(x0 + 0.35, y1, z)[0]} y1={p(x0 + 0.35, y1, z)[1]} x2={p(x0 + 1.45, y1, z)[0]} y2={p(x0 + 1.45, y1, z)[1]} stroke="#a8946d" strokeWidth="0.8" />
          ))}
          <polygon points={pts([p(x0 + 1.75, y1, 8), p(x0 + 2.05, y1, 8), p(x0 + 2.05, y1, 18), p(x0 + 1.75, y1, 18)])} fill="#9fc6e0" />
          <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1, ym, h + hr)])} fill={shade("#e8d9bd", 0.8)} />
          <polygon points={pts([p(x0 - 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, ym, h + hr), p(x0 - 0.1, ym, h + hr)])} fill="#8c6a4f" />
          <polygon points={pts([p(x0 + 0.3, y1, 22), p(x0 + 1.5, y1, 22), p(x0 + 1.5, y1, 28), p(x0 + 0.3, y1, 28)])} fill="#fffaf0" stroke={accent} strokeWidth="0.8" />
          <FrontText x0={x0 + 0.35} x1={x0 + 1.45} y={y1} z={23.3} text={sign} color={ink(accent)} size={7} />
          <Tree x={gx + 2.75} y={gy + 0.5} />
        </g>
      );
    },
  },
];

const designIndex = (id: string) => HQ_DESIGNS.findIndex((d) => d.id === id);
/** The designs no story rival has, for the player and anyone else. */
export const SPARE_HQS = HQ_DESIGNS.flatMap((d, i) => (d.lab ? [] : [i]));

/** Which HQ each lab of a story game has: rivals their own real one; you the garage if you started with
 * nothing, otherwise one of the spares, picked by `seed`. */
export function storyDesigns(seed: number, bootstrap: boolean, rivals: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rivals) {
    const i = HQ_DESIGNS.findIndex((d) => d.lab === r);
    out[r] = i >= 0 ? i : SPARE_HQS[(seed >>> 3) % SPARE_HQS.length];
  }
  const spares = SPARE_HQS.filter((i) => i !== designIndex("garage"));
  out.you = bootstrap ? designIndex("garage") : spares[seed % spares.length];
  return out;
}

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
              HQ design {i + 1} of {n}{d.lab ? ` · ${labName(d.lab)}` : ""}
              {mine === i ? " · your lab's" : ""}
            </p>
            <h2 id="hq-browser-title">{d.name}</h2>
            <p className="muted small">{d.note}</p>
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
