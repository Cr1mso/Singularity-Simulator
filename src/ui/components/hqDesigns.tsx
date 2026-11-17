// Looks for a lab's headquarters, each after a real one: every story rival has its own (`storyDesigns`),
// the rest go to you; Vanilla labs share them all out (`labHqDesigns`). The debug menu shows them all
// (`HqDesignBrowser`). Every design fills a square S cells a side whose north corner is (gx, gy): the
// headquarters block of a campus, 3×3 plots (S = 11), and puts the lab's name somewhere on the front.
import { useEffect, useState, type ReactElement } from "react";
import { Box, p, Palm, pts, quad, shade, TH, TW } from "./campusArt";
import { RIVALS } from "../../content/rivals";

const labName = (id: string) => RIVALS.find((r) => r.id === id)?.name ?? id;

interface Args {
  gx: number;
  gy: number;
  S?: number; // the footprint, in cells a side (3 for one plot; the headquarters block is 11)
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

/** A low sign standing at the front of the ground with the name on it, for buildings with no flat front. */
function GroundSign({ gx, gy, S = 3, text, bg, fg, at = 0.5 }: { gx: number; gy: number; S?: number; text: string; bg: string; fg: string; at?: number }) {
  const w = Math.min(S * 0.42, 5), x0 = gx + S * at - w / 2, x1 = x0 + w, y0 = gy + S - 0.45, y1 = gy + S - 0.25;
  const big = S > 4;
  return (
    <g>
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={big ? 22 : 14} color={bg} />
      <FrontText x0={x0 + 0.1} x1={x1 - 0.1} y={y1} z={big ? 5 : 3} text={text} color={fg} size={big ? 20 : 13} />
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

/** The headquarters block's side, in cells: 3×3 plots of 3 cells with the roads between them. */
export const HQ_SPAN = 11;

const shadow = (gx: number, gy: number, S = 3, a = 0.1) => <polygon points={quad(gx + a, gy + a, gx + S - a, gy + S - a)} fill="rgba(120,95,60,0.18)" />;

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

/** Paving or lawn over part of the ground. */
const Ground = ({ x0, y0, x1, y1, fill }: { x0: number; y0: number; x1: number; y1: number; fill: string }) => <polygon points={quad(x0, y0, x1, y1)} fill={fill} />;

/** A fixed scatter of points in [0,1)², the same every time for the same seed. */
function scatter(n: number, seed: number): [number, number][] {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: n }, () => [r(), r()] as [number, number]).sort((u, v) => u[0] + u[1] - (v[0] + v[1]));
}

/** A dark pointed fir, for the Redmond campus. */
function Fir({ x, y, z = 0, s = 1 }: { x: number; y: number; z?: number; s?: number }) {
  const [a, b] = p(x, y, z);
  return (
    <g>
      <line x1={a} y1={b} x2={a} y2={b - 5 * s} stroke="#6b5440" strokeWidth={1.6 * s} />
      <polygon points={`${a - 7 * s},${b - 4 * s} ${a + 7 * s},${b - 4 * s} ${a},${b - 26 * s}`} fill="#4f7a55" />
      <polygon points={`${a - 5 * s},${b - 13 * s} ${a + 5 * s},${b - 13 * s} ${a},${b - 30 * s}`} fill="#5f8c63" />
    </g>
  );
}

/** A parked car seen from above-ish, along x at (x, y). */
function Car({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <Box x0={x} y0={y} x1={x + 0.55} y1={y + 0.3} h={4} color={color} />
      <Box x0={x + 0.12} y0={y + 0.04} x1={x + 0.4} y1={y + 0.26} h={3} z0={4} color={shade(color, 1.2)} />
    </g>
  );
}

// Every design is after a real headquarters; `lab` is the rival that has it in the story.
export const HQ_DESIGNS: HqDesign[] = [
  {
    id: "canopy",
    name: "Canopy campus",
    lab: "infini",
    note: "Two long glass halls under rows of peaked tent roofs covered in solar scales, among lawns and ponds, after a Mountain View campus.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const hall = (y0: number, y1: number, n: number, key: string) => {
        const x0 = X(0.06), x1 = X(0.94), h = 14 * k;
        return (
          <g key={key}>
            <Box x0={x0} y0={Y(y0)} x1={x1} y1={Y(y1)} h={h} color="#dfe9ee" />
            <FrontWindows x0={x0} x1={x1} y={Y(y1)} z={2} h={h - 4} n={Math.round(9 * k * k)} fill="rgba(90,140,170,0.5)" />
            <SideWindows y0={Y(y0)} y1={Y(y1)} x={x1} z={2} h={h - 4} n={Math.round(3 * k)} fill="rgba(90,140,170,0.45)" />
            {Array.from({ length: n }, (_, i) => {
              const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
              return <Tent key={i} x0={a} y0={Y(y0) - 0.1} x1={b} y1={Y(y1) + 0.1} z={h} h={26 * k} color="#9fb4c4" />;
            })}
          </g>
        );
      };
      const pond = p(X(0.78), Y(0.9));
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.98)} fill="#bcd9a5" />
          {scatter(5, 11).map(([a], i) => <Tree key={`b${i}`} x={X(0.08 + a * 0.84)} y={Y(0.04)} s={0.9 * k} />)}
          {hall(0.1, 0.42, S > 4 ? 4 : 3, "back")}
          <Ground x0={X(0.06)} y0={Y(0.46)} x1={X(0.94)} y1={Y(0.5)} fill="#e6dfcc" />
          {hall(0.52, 0.8, S > 4 ? 4 : 3, "front")}
          <ellipse cx={pond[0]} cy={pond[1]} rx={1.0 * TW * k} ry={0.5 * TH * k} fill="#9fc9dc" />
          {scatter(6, 23).map(([a], i) => <Tree key={`f${i}`} x={X(0.05 + a * 0.6)} y={Y(0.9 + (i % 2) * 0.05)} s={0.9 * k} />)}
          <GroundSign gx={gx} gy={gy} S={S} at={0.38} text={sign} bg="#f6f7f4" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "pioneer",
    name: "Old trunk factory",
    lab: "openintel",
    note: "A three-storey brick factory from the 1920s in San Francisco's Mission, with tall arched windows, a saw-tooth roof and a water tower.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const x0 = X(0.06), x1 = X(0.94), y0 = Y(0.08), y1 = Y(0.84), h = 64 * k, wall = "#d9b99b", trim = "#ede1cc";
      const floors = [6, 26, 46].map((z) => z * k);
      const teeth = Math.round(4 * k);
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.86)} x1={X(0.98)} y1={Y(0.98)} fill="#cfc7b8" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
          {floors.map((z) => (
            <g key={z}>
              <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={12 * k} n={Math.round(6 * k * k)} arch fill="rgba(60,80,95,0.6)" />
              <SideWindows y0={y0} y1={y1} x={x1} z={z} h={14 * k} n={Math.round(5 * k * k)} fill="rgba(60,80,95,0.5)" />
            </g>
          ))}
          <Box x0={x0 - 0.08} y0={y0 - 0.08} x1={x1 + 0.08} y1={y1 + 0.08} h={6} z0={h} color={trim} />
          {Array.from({ length: teeth }, (_, i) => {
            const a = y0 + 0.3 + ((y1 - y0 - 0.6) * i) / teeth, b = a + (y1 - y0 - 0.6) / teeth;
            const A = p(x0 + 0.4, b, h + 6), B = p(x1 - 0.4, b, h + 6), C = p(x1 - 0.4, a + 0.15, h + 6 + 16 * k), D = p(x0 + 0.4, a + 0.15, h + 6 + 16 * k);
            return (
              <g key={i}>
                <polygon points={pts([A, B, C, D])} fill={shade("#8f7d6b", 1.05)} />
                <polygon points={pts([B, p(x1 - 0.4, a + 0.15, h + 6), C])} fill="#6f8796" />
              </g>
            );
          })}
          <polygon points={pts([p(x0, y1, h - 9 * k), p(x1, y1, h - 9 * k), p(x1, y1, h - 1), p(x0, y1, h - 1)])} fill={trim} />
          <FrontText x0={x0 + S * 0.15} x1={x1 - S * 0.15} y={y1} z={h - 8 * k} text={sign} color="#3b3a36" size={7 * k} />
          <Cyl cx={X(0.2)} cy={Y(0.22)} r={0.35 * k} z0={h + 6} h={22 * k} color="#9a7a58" top="#7d6247" />
          {[0.25, 0.45, 0.65].map((t, i) => <Car key={t} x={X(t)} y={Y(0.9)} color={["#c0504d", "#4f6d8f", "#d9d4c7"][i]} />)}
          <Box x0={x1 - S * 0.18} y0={y1} x1={x1 - S * 0.06} y1={y1 + 0.35} h={14 * k} color="#7a6655" />
        </g>
      );
    },
  },
  {
    id: "greenroof",
    name: "Park on the roof",
    lab: "helix",
    note: "One huge low hall with a nine-acre park on its roof, trees and walking paths, and a giant thumbs-up sign out front, after a Menlo Park building.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const x0 = X(0.04), x1 = X(0.96), y0 = Y(0.08), y1 = Y(0.8), h = 26 * k;
      const path: [number, number][] = [[0.1, 0.72], [0.3, 0.2], [0.55, 0.62], [0.72, 0.18], [0.9, 0.5]].map(([a, b]) => [X(a), Y(b)]);
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.82)} x1={X(0.98)} y1={Y(0.98)} fill="#d6d0c1" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#d9dde0" />
          <FrontWindows x0={x0} x1={x1} y={y1} z={4} h={h - 9} n={Math.round(10 * k * k)} fill="rgba(80,110,130,0.55)" />
          <SideWindows y0={y0} y1={y1} x={x1} z={4} h={h - 9} n={Math.round(7 * k * k)} />
          <polygon points={quad(x0, y0, x1, y1, h)} fill="#9cc98a" />
          <polyline points={pts(path.map(([x, y]) => p(x, y, h)))} fill="none" stroke="#efe6cf" strokeWidth={3 * k} strokeLinejoin="round" />
          {scatter(Math.round(8 * k * k), 7).map(([a, b], i) => (
            <Tree key={i} x={x0 + 0.3 + a * (x1 - x0 - 0.6)} y={y0 + 0.3 + b * (y1 - y0 - 0.6)} z={h} s={(0.7 + (i % 3) * 0.12) * k * 0.8} />
          ))}
          <FrontText x0={x0 + S * 0.2} x1={x1 - S * 0.2} y={y1} z={h - 6 * k} text={sign} color={ink(accent)} size={8 * k} />
          {/* the thumbs-up sign by the road */}
          <Box x0={X(0.78)} y0={Y(0.9)} x1={X(0.94)} y1={Y(0.94)} h={10 * k} color="#f4f4f2" />
          <Box x0={X(0.8)} y0={Y(0.9)} x1={X(0.92)} y1={Y(0.94)} h={18 * k} z0={10 * k} color={accent} />
          <Box x0={X(0.82)} y0={Y(0.9)} x1={X(0.86)} y1={Y(0.94)} h={12 * k} z0={28 * k} color={accent} />
        </g>
      );
    },
  },
  {
    id: "colossus",
    name: "Supercomputer plant",
    lab: "vantage",
    note: "An old appliance factory in Memphis filled with GPUs in months, its roof packed with chillers, a row of gas turbines and a substation outside.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const x0 = X(0.04), x1 = X(0.96), y0 = Y(0.05), y1 = Y(0.66), h = 30 * k;
      const nx = Math.round(5 * k), ny = Math.round(3 * k);
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.68)} x1={X(0.98)} y1={Y(0.98)} fill="#c9c6bf" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#eef0f1" />
          {Array.from({ length: ny }).flatMap((_, j) =>
            Array.from({ length: nx }, (_, i) => {
              const a = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / nx, b = y0 + 0.3 + ((y1 - y0 - 0.6) * j) / ny;
              return <Box key={`${i}-${j}`} x0={a} y0={b} x1={a + 0.6} y1={b + 0.6} h={7 * k} z0={h} color="#9aa3aa" />;
            }),
          )}
          <FrontText x0={x0 + S * 0.1} x1={x1 - S * 0.1} y={y1} z={8 * k} text={sign} color="#1d2124" size={22 * k} />
          {Array.from({ length: Math.round(4 * k) }, (_, i) => (
            <Cyl key={i} cx={X(0.1) + (i * S * 0.56) / Math.round(4 * k)} cy={Y(0.8)} r={0.17 * k} z0={0} h={18 * k} color="#cfd4d8" top="#9aa3aa" />
          ))}
          {/* the substation */}
          <Box x0={X(0.74)} y0={Y(0.72)} x1={X(0.94)} y1={Y(0.94)} h={2} color="#a7a39a" />
          {[0.77, 0.83, 0.89].map((t) => <Box key={t} x0={X(t)} y0={Y(0.76)} x1={X(t) + 0.3} y1={Y(0.9)} h={14 * k} color="#8c949b" />)}
        </g>
      );
    },
  },
  {
    id: "townhouse",
    name: "Paris townhouse",
    lab: "meridian",
    note: "A cream stone Haussmann block with iron balconies, a grey zinc mansard roof full of dormers and plane trees along the boulevard, in central Paris.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const stone = "#eadcc0", zinc = "#7f8c96";
      const wing = (x0: number, y0: number, x1: number, y1: number, key: string) => {
        const h = 62 * k, m = 0.35 * k, H = 20 * k;
        const floors = [4, 20, 33, 46].map((z) => z * k);
        return (
          <g key={key}>
            <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={stone} />
            {floors.map((z, i) => (
              <g key={z}>
                <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={(i === 0 ? 12 : 9) * k} n={Math.max(2, Math.round((x1 - x0) * 1.6))} fill="rgba(55,70,85,0.6)" />
                <SideWindows y0={y0} y1={y1} x={x1} z={z} h={9 * k} n={Math.max(2, Math.round((y1 - y0) * 1.6))} fill="rgba(55,70,85,0.5)" />
                {i > 0 && <line x1={p(x0, y1, z - 1)[0]} y1={p(x0, y1, z - 1)[1]} x2={p(x1, y1, z - 1)[0]} y2={p(x1, y1, z - 1)[1]} stroke="#2e2a26" strokeWidth={1.6 * k} />}
              </g>
            ))}
            <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1 - m, y1 - m, h + H), p(x0 + m, y1 - m, h + H)])} fill={zinc} />
            <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1 - m, y0 + m, h + H), p(x1 - m, y1 - m, h + H)])} fill={shade(zinc, 0.8)} />
            <polygon points={quad(x0 + m, y0 + m, x1 - m, y1 - m, h + H)} fill={shade(zinc, 1.15)} />
            {Array.from({ length: Math.max(2, Math.round((x1 - x0) * 0.8)) }, (_, i) => {
              const xx = x0 + ((x1 - x0) * (i + 0.5)) / Math.max(2, Math.round((x1 - x0) * 0.8));
              return <Box key={i} x0={xx - 0.15} y0={y1 - 0.3} x1={xx + 0.15} y1={y1 - 0.12} h={11 * k} z0={h + 3} color="#f3ead6" />;
            })}
          </g>
        );
      };
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.8)} x1={X(0.98)} y1={Y(0.98)} fill="#d8cfbd" />
          {wing(X(0.06), Y(0.06), X(0.94), Y(0.3), "back")}
          {wing(X(0.06), Y(0.3), X(0.3), Y(0.76), "left")}
          {wing(X(0.62), Y(0.3), X(0.94), Y(0.76), "right")}
          {wing(X(0.3), Y(0.52), X(0.62), Y(0.76), "front")}
          <FrontText x0={X(0.33)} x1={X(0.59)} y={Y(0.76)} z={2} text={sign} color="#6b5a3a" size={7 * k} />
          <Box x0={X(0.3)} y0={Y(0.76) - 0.02} x1={X(0.62)} y1={Y(0.76) + 0.02} h={1.5} color={accent} />
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => <Tree key={t} x={X(t)} y={Y(0.9)} s={1.1 * k} />)}
        </g>
      );
    },
  },
  {
    id: "painted",
    name: "Painted ladies",
    lab: "zephyr",
    note: "A row of six Victorian houses in pastel colours below a sloping park, shared by whoever is hacking that week.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const n = S > 4 ? 6 : 3, y0 = Y(0.5), y1 = Y(0.84), h = 44 * k, hr = 22 * k;
      const colors = ["#f3c9c2", "#c8dfe3", "#f1e2a7", "#d9c8e6", "#c9e3c4", "#f2d2b0"];
      const w = (S * 0.9) / n;
      return (
        <g>
          {shadow(gx, gy, S)}
          {/* Alamo Square behind them */}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.46)} fill="#a9cf8e" />
          <polyline points={pts([[0.1, 0.4], [0.35, 0.15], [0.6, 0.35], [0.9, 0.08]].map(([a, b]) => p(X(a), Y(b))))} fill="none" stroke="#efe6cf" strokeWidth={3 * k} />
          {scatter(Math.round(5 * k * k), 3).map(([a, b], i) => <Tree key={i} x={X(0.06 + a * 0.88)} y={Y(0.05 + b * 0.36)} s={0.9 * k} />)}
          {Array.from({ length: n }, (_, i) => {
            const a = X(0.05) + i * w, b = a + w * 0.94, mid = (a + b) / 2, c = colors[i % colors.length];
            return (
              <g key={i}>
                <Box x0={a} y0={y0} x1={b} y1={y1} h={h} color={c} />
                <polygon points={pts([p(a + w * 0.15, y1, 6 * k), p(a + w * 0.45, y1, 6 * k), p(a + w * 0.45, y1, 24 * k), p(a + w * 0.15, y1, 24 * k)])} fill="rgba(60,80,95,0.55)" />
                <FrontWindows x0={a + w * 0.5} x1={b} y={y1} z={8 * k} h={12 * k} n={1} fill="rgba(60,80,95,0.55)" />
                <FrontWindows x0={a} x1={b} y={y1} z={28 * k} h={10 * k} n={2} fill="rgba(60,80,95,0.55)" />
                <polygon points={pts([p(a, y1, h), p(b, y1, h), p(mid, y1, h + hr)])} fill={shade(c, 1.08)} stroke="#fffaf2" strokeWidth="1" />
                <polygon points={pts([p(mid, y1, h + hr), p(b, y1, h), p(b, y0, h), p(mid, y0, h + hr)])} fill="#8a6f73" />
                <Box x0={a + w * 0.55} y0={y1} x1={a + w * 0.85} y1={y1 + 0.4} h={4 * k} color="#e9e1d2" />
              </g>
            );
          })}
          <Ground x0={X(0.02)} y0={Y(0.86)} x1={X(0.98)} y1={Y(0.98)} fill="#cfc6b6" />
          <GroundSign gx={gx} gy={gy} S={S} at={0.7} text={sign} bg="#fffaf2" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "whitecity",
    name: "White City block",
    lab: "bastion",
    note: "White Bauhaus blocks on stilts with long ribbon balconies and a rounded stair tower, round a garden, after Tel Aviv's White City.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3), white = "#f7f6f2";
      const block = (x0: number, y0: number, x1: number, y1: number, key: string) => {
        const z0 = 12 * k, h = 56 * k;
        return (
          <g key={key}>
            {Array.from({ length: Math.max(3, Math.round((x1 - x0) * 0.8)) }, (_, i) => {
              const t = x0 + 0.2 + ((x1 - x0 - 0.5) * i) / (Math.max(3, Math.round((x1 - x0) * 0.8)) - 1);
              return <Box key={i} x0={t} y0={y1 - 0.3} x1={t + 0.15} y1={y1 - 0.15} h={z0} color="#d9d7d0" />;
            })}
            <Box x0={x0 + (x1 - x0) * 0.3} y0={y0 + 0.3} x1={x1 - (x1 - x0) * 0.3} y1={y1 - 0.5} h={z0} color="#9fb2bd" />
            <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={z0} color={white} />
            {[4, 18, 32, 46].map((z) => z0 + z * k).map((z) => (
              <g key={z}>
                <FrontWindows x0={x0} x1={x1} y={y1} z={z} h={8 * k} n={Math.round((x1 - x0) * 1.8)} fill="rgba(70,90,105,0.55)" />
                <Box x0={x0 - 0.05} y0={y1} x1={x1 + 0.2} y1={y1 + 0.25} h={3 * k} z0={z - 3 * k} color={white} />
              </g>
            ))}
            <SideWindows y0={y0} y1={y1} x={x1} z={z0 + 6 * k} h={44 * k} n={Math.max(3, Math.round(y1 - y0))} fill="rgba(70,90,105,0.35)" />
          </g>
        );
      };
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.98)} fill="#cfdcb4" />
          {block(X(0.06), Y(0.06), X(0.58), Y(0.32), "back")}
          <Cyl cx={X(0.75)} cy={Y(0.2)} r={0.9 * k} z0={0} h={80 * k} color={white} top="#e9e7e0" />
          {[20, 40, 60].map((z) => {
            const [a, b] = p(X(0.75), Y(0.2), z * k), rx = 0.9 * k * TW * R2, ry = 0.9 * k * TH * R2;
            return <path key={z} d={`M${a - rx} ${b} A${rx} ${ry} 0 0 0 ${a + rx} ${b}`} fill="none" stroke="rgba(70,90,105,0.5)" strokeWidth={4 * k} />;
          })}
          {scatter(Math.round(4 * k * k), 5).map(([a, b], i) => <Palm key={i} x={X(0.1 + a * 0.8)} y={Y(0.4 + b * 0.12)} s={k} />)}
          {block(X(0.12), Y(0.56), X(0.94), Y(0.82), "front")}
          <FrontText x0={X(0.2)} x1={X(0.86)} y={Y(0.82) + 0.25} z={12 * k + 51 * k} text={sign} color={ink(accent)} size={10 * k} />
        </g>
      );
    },
  },
  {
    id: "howard",
    name: "Glass on Howard Street",
    lab: "humane",
    note: "A warm glass tower in downtown San Francisco, its facade cut into slanted panes, over a planted plaza.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const x0 = X(0.28), x1 = X(0.72), y0 = Y(0.18), y1 = Y(0.62), h = 125 * k, glass = "#e7d7c6";
      const fins: ReactElement[] = [];
      const nf = Math.round(8 * k), ns = Math.round(6 * k);
      for (let i = 1; i < nf; i++) {
        const t = i / nf;
        const a = p(x0 + (x1 - x0) * t, y1, 16 * k), b = p(x0 + (x1 - x0) * (t - 0.06), y1, h - 4);
        fins.push(<line key={`f${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
      }
      for (let i = 1; i < ns; i++) {
        const t = i / ns;
        const a = p(x1, y1 - (y1 - y0) * t, 16 * k), b = p(x1, y1 - (y1 - y0) * (t - 0.08), h - 4);
        fins.push(<line key={`s${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
      }
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.04)} y0={Y(0.04)} x1={X(0.96)} y1={Y(0.96)} fill="#ddd3c3" />
          {scatter(4, 9).map(([a], i) => <Tree key={`b${i}`} x={X(0.08 + a * 0.84)} y={Y(0.08)} s={k} />)}
          <Box x0={X(0.12)} y0={Y(0.12)} x1={X(0.88)} y1={Y(0.7)} h={16 * k} color="#d8c4ae" />
          <FrontWindows x0={X(0.12)} x1={X(0.88)} y={Y(0.7)} z={3} h={10 * k} n={Math.round(8 * k)} fill="rgba(110,85,60,0.4)" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={16 * k} color={glass} />
          <Bands x0={x0} y0={y0} x1={x1} y1={y1} z0={16 * k} h={h} step={12} glass="rgba(255,250,240,0.45)" />
          <g stroke="rgba(120,90,60,0.35)" strokeWidth="1">{fins}</g>
          <Box x0={x0 + 0.3} y0={y0 + 0.3} x1={x1 - 0.3} y1={y1 - 0.3} h={10 * k} z0={16 * k + h} color={shade(glass, 0.85)} />
          {[0.1, 0.3, 0.7, 0.9].map((t) => <Tree key={t} x={X(t)} y={Y(0.82)} s={k} />)}
          <GroundSign gx={gx} gy={gy} S={S} at={0.5} text={sign} bg="#efe4d4" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "hangzhou",
    name: "Hangzhou tower",
    lab: "farseek",
    note: "Two slim blue-green office towers over a long podium and a water garden, in Hangzhou's business district.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3), glass = "#a9cfd0", pod = 22 * k;
      const tower = (x0: number, y0: number, x1: number, y1: number, h: number, key: string) => (
        <g key={key}>
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} z0={pod} color={glass} />
          <g stroke="rgba(255,255,255,0.5)" strokeWidth="1">
            {[0.2, 0.4, 0.6, 0.8].map((t) => {
              const a = p(x0 + (x1 - x0) * t, y1, pod), b = p(x0 + (x1 - x0) * t, y1, pod + h);
              const c = p(x1, y1 - (y1 - y0) * t, pod), d = p(x1, y1 - (y1 - y0) * t, pod + h);
              return (
                <g key={t}>
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  <line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />
                </g>
              );
            })}
          </g>
          <Box x0={x0 + 0.2} y0={y0 + 0.2} x1={x1 - 0.2} y1={y1 - 0.2} h={14 * k} z0={pod + h} color={shade(glass, 0.85)} />
        </g>
      );
      return (
        <g>
          {shadow(gx, gy, S, 0.2)}
          <Ground x0={X(0.04)} y0={Y(0.78)} x1={X(0.96)} y1={Y(0.96)} fill="#cfd8d4" />
          <polygon points={quad(X(0.1), Y(0.82), X(0.6), Y(0.92))} fill="#9fc9dc" />
          <Box x0={X(0.06)} y0={Y(0.08)} x1={X(0.94)} y1={Y(0.76)} h={pod} color="#e4e1da" />
          <FrontText x0={X(0.15)} x1={X(0.85)} y={Y(0.76)} z={6 * k} text={sign} color={ink(accent)} size={14 * k} />
          {tower(X(0.14), Y(0.14), X(0.4), Y(0.4), 150 * k, "back")}
          {tower(X(0.55), Y(0.38), X(0.8), Y(0.64), 120 * k, "front")}
        </g>
      );
    },
  },
  {
    id: "ring",
    name: "The ring",
    note: "A huge ring of curved glass round a wooded courtyard with a pond, its roof covered in solar panels, after a Cupertino campus.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const cx = X(0.5), cy = Y(0.47), R = S * 0.42, r = S * 0.28, h = 24 * k;
      const [x, y] = p(cx, cy, h);
      const ell = (rad: number, z: number, fill: string, key: string) => {
        const [a, b] = p(cx, cy, z);
        return <ellipse key={key} cx={a} cy={b} rx={rad * TW * R2} ry={rad * TH * R2} fill={fill} />;
      };
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.98)} fill="#b9d6a0" />
          <Cyl cx={cx} cy={cy} r={R} z0={0} h={h} color="#eef1f3" top="#cfd6dc" />
          {[7, 15].map((z) => {
            const [a, b] = p(cx, cy, z * k);
            return <path key={z} d={`M${a - R * TW * R2} ${b} A${R * TW * R2} ${R * TH * R2} 0 0 0 ${a + R * TW * R2} ${b}`} fill="none" stroke="rgba(70,110,140,0.55)" strokeWidth={3 * k} />;
          })}
          {ell(r, h, "#e9edf0", "inner-wall")}
          {ell(r, 0, "#9cc98a", "court")}
          <g transform={`translate(0 ${-h * 0})`}>
            <ellipse cx={x} cy={y + h} rx={r * TW * R2} ry={r * TH * R2} fill="#9cc98a" />
            {(() => {
              const [a, b] = p(cx + r * 0.2, cy + r * 0.1, 0);
              return <ellipse cx={a} cy={b} rx={r * 0.35 * TW * R2} ry={r * 0.35 * TH * R2} fill="#9fc9dc" />;
            })()}
          </g>
          {scatter(Math.round(6 * k * k), 13).map(([a, b], i) => {
            const ang = a * Math.PI * 2, d = Math.sqrt(b) * r * 0.85;
            const tx = cx + Math.cos(ang) * d, ty = cy + Math.sin(ang) * d;
            return ty - cy + (tx - cx) < 0 ? <Tree key={i} x={tx} y={ty} s={0.8 * k} /> : null;
          })}
          {/* the near side of the ring, in front of the courtyard */}
          <path
            d={(() => {
              const [a, b] = p(cx, cy, h), rx = R * TW * R2, ry = R * TH * R2, irx = r * TW * R2, iry = r * TH * R2;
              return `M${a - rx} ${b} A${rx} ${ry} 0 0 0 ${a + rx} ${b} L${a + irx} ${b} A${irx} ${iry} 0 0 1 ${a - irx} ${b} Z`;
            })()}
            fill="#cfd6dc"
          />
          {scatter(Math.round(6 * k * k), 17).map(([a, b], i) => {
            const ang = a * Math.PI * 2, d = Math.sqrt(b) * r * 0.85;
            const tx = cx + Math.cos(ang) * d, ty = cy + Math.sin(ang) * d;
            return ty - cy + (tx - cx) >= 0 && ty - cy + (tx - cx) < r * 0.6 ? <Tree key={`n${i}`} x={tx} y={ty} z={0} s={0.6 * k} /> : null;
          })}
          <GroundSign gx={gx} gy={gy} S={S} at={0.82} text={sign} bg={accent} fg="#fffaf2" />
        </g>
      );
    },
  },
  {
    id: "spheres",
    name: "The spheres",
    note: "Three glass domes full of rainforest plants at the foot of two office towers, after a Seattle campus.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      const balls: { x: number; y: number; r: number }[] = [
        { x: 0.38, y: 0.62, r: 34 },
        { x: 0.62, y: 0.5, r: 42 },
        { x: 0.6, y: 0.78, r: 30 },
      ];
      return (
        <g>
          {shadow(gx, gy, S)}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.98)} fill="#d9d6cc" />
          <Box x0={X(0.06)} y0={Y(0.06)} x1={X(0.32)} y1={Y(0.3)} h={190 * k} color="#c9d3d9" />
          <Bands x0={X(0.06)} y0={Y(0.06)} x1={X(0.32)} y1={Y(0.3)} z0={0} h={190 * k} step={10} />
          <Box x0={X(0.68)} y0={Y(0.06)} x1={X(0.92)} y1={Y(0.26)} h={150 * k} color="#bfcad1" />
          <Bands x0={X(0.68)} y0={Y(0.06)} x1={X(0.92)} y1={Y(0.26)} z0={0} h={150 * k} step={10} />
          {balls.map((s, i) => {
            const [bx, by] = p(X(s.x), Y(s.y), 0);
            const rad = s.r * k * 1.3, cy = by - rad * 0.85;
            return (
              <g key={i}>
                <circle cx={bx} cy={cy} r={rad} fill="#cfe3e6" stroke="#8fa9b0" strokeWidth="1.2" />
                <circle cx={bx + 4} cy={cy + 8} r={rad * 0.6} fill="#a8cf8e" opacity="0.6" />
                <g fill="none" stroke="#8fa9b0" strokeWidth="0.8">
                  {[0.35, 0.7].map((q) => (
                    <ellipse key={q} cx={bx} cy={cy} rx={rad * q} ry={rad} />
                  ))}
                  {[-0.5, 0, 0.5].map((q) => (
                    <ellipse key={`h${q}`} cx={bx} cy={cy + rad * q} rx={rad * Math.sqrt(1 - q * q)} ry={rad * 0.25 * Math.sqrt(1 - q * q)} />
                  ))}
                </g>
                <circle cx={bx - rad * 0.35} cy={cy - rad * 0.4} r={rad * 0.18} fill="rgba(255,255,255,0.6)" />
              </g>
            );
          })}
          <GroundSign gx={gx} gy={gy} S={S} at={0.25} text={sign} bg="#2f3438" fg="#f5f1e8" />
        </g>
      );
    },
  },
  {
    id: "xwing",
    name: "X-shaped halls",
    note: "Four low cross-shaped office buildings among tall fir trees, after a Redmond campus.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const k = Math.sqrt(S / 3), c = "#e9ecee", h = 34 * k;
      const big = S > 4;
      const spots: [number, number][] = big ? [[0.04, 0.04], [0.52, 0.04], [0.04, 0.52], [0.52, 0.52]] : [[0, 0]];
      const size = big ? S * 0.44 : S;
      const cross = (ox: number, oy: number, key: string) => {
        const u = size / 3;
        const parts = [
          [1.1, 0.25, 1.9, 1.1],
          [0.25, 1.1, 1.1, 1.9],
          [1.1, 1.1, 1.9, 1.9],
          [1.9, 1.1, 2.75, 1.9],
          [1.1, 1.9, 1.9, 2.75],
        ];
        return (
          <g key={key}>
            {parts.map(([a, b, cc, d], i) => (
              <g key={i}>
                <Box x0={ox + a * u} y0={oy + b * u} x1={ox + cc * u} y1={oy + d * u} h={h} color={c} />
                {[6, 18].map((z) => (
                  <g key={z}>
                    <FrontWindows x0={ox + a * u} x1={ox + cc * u} y={oy + d * u} z={z * k} h={7 * k} n={3} fill="rgba(50,70,90,0.6)" />
                    <SideWindows y0={oy + b * u} y1={oy + d * u} x={ox + cc * u} z={z * k} h={7 * k} n={3} fill="rgba(50,70,90,0.5)" />
                  </g>
                ))}
              </g>
            ))}
          </g>
        );
      };
      const firs = scatter(big ? 14 : 4, 21).map(([a, b]) => [gx + a * S, gy + b * S] as [number, number]);
      const all: { d: number; el: ReactElement }[] = [
        ...spots.map(([a, b], i) => ({ d: gx + a * S + gy + b * S + size, el: cross(gx + a * S, gy + b * S, `x${i}`) })),
        ...firs
          .filter(([x, y]) => !spots.some(([a, b]) => x > gx + a * S + size * 0.2 && x < gx + a * S + size * 0.95 && y > gy + b * S + size * 0.2 && y < gy + b * S + size * 0.95))
          .map(([x, y], i) => ({ d: x + y, el: <Fir key={`f${i}`} x={x} y={y} s={0.9 * k} /> })),
      ].sort((u, v) => u.d - v.d);
      return (
        <g>
          {shadow(gx, gy, S)}
          <polygon points={quad(gx + 0.05, gy + 0.05, gx + S - 0.05, gy + S - 0.05)} fill="#b7cf9f" />
          {all.map((x, i) => <g key={i}>{x.el}</g>)}
          <GroundSign gx={gx} gy={gy} S={S} at={0.5} text={sign} bg="#f2f4f5" fg={ink(accent)} />
        </g>
      );
    },
  },
  {
    id: "garage",
    name: "The garage",
    note: "A house on a quiet Palo Alto street with the wooden one-car garage out back where two founders started out, a driveway and a big lawn.",
    draw: ({ gx, gy, S = 3, accent, sign }) => {
      const X = (t: number) => gx + t * S, Y = (t: number) => gy + t * S, k = Math.sqrt(S / 3);
      // the house
      const hx0 = X(0.08), hx1 = X(0.55), hy0 = Y(0.1), hy1 = Y(0.45), hh = 46 * k, hr = 26 * k, hm = (hy0 + hy1) / 2;
      // the garage
      const x0 = X(0.6), x1 = X(0.9), y0 = Y(0.45), y1 = Y(0.72), h = 30 * k, gr = 20 * k, ym = (y0 + y1) / 2;
      const door = (a: number, b: number) => pts([p(a, y1, 0), p(b, y1, 0), p(b, y1, 20 * k), p(a, y1, 20 * k)]);
      return (
        <g>
          {shadow(gx, gy, S, 0.3)}
          <Ground x0={X(0.02)} y0={Y(0.02)} x1={X(0.98)} y1={Y(0.98)} fill="#b9d6a0" />
          <polygon points={quad(X(0.64), y1, X(0.86), Y(0.98))} fill="#cfc6b6" />
          <Tree x={X(0.12)} y={Y(0.05)} s={1.2 * k} />
          <Tree x={X(0.7)} y={Y(0.1)} s={1.1 * k} />
          <Box x0={hx0} y0={hy0} x1={hx1} y1={hy1} h={hh} color="#e9e0cf" />
          <FrontWindows x0={hx0} x1={hx1} y={hy1} z={8 * k} h={12 * k} n={4} fill="rgba(70,95,115,0.55)" />
          <FrontWindows x0={hx0} x1={hx1} y={hy1} z={28 * k} h={10 * k} n={4} fill="rgba(70,95,115,0.55)" />
          <polygon points={pts([p(hx1, hy1, hh), p(hx1, hy0, hh), p(hx1, hm, hh + hr)])} fill={shade("#e9e0cf", 0.8)} />
          <polygon points={pts([p(hx0 - 0.15, hy1 + 0.15, hh - 2), p(hx1 + 0.15, hy1 + 0.15, hh - 2), p(hx1 + 0.15, hm, hh + hr), p(hx0 - 0.15, hm, hh + hr)])} fill="#7d6a5a" />
          <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color="#e8d9bd" />
          <polygon points={door(x0 + 0.3 * k, x0 + (x1 - x0) * 0.62)} fill="#d8c7a4" stroke="#a8946d" strokeWidth="0.8" />
          {[5, 10, 15].map((z) => (
            <line key={z} x1={p(x0 + 0.3 * k, y1, z * k)[0]} y1={p(x0 + 0.3 * k, y1, z * k)[1]} x2={p(x0 + (x1 - x0) * 0.62, y1, z * k)[0]} y2={p(x0 + (x1 - x0) * 0.62, y1, z * k)[1]} stroke="#a8946d" strokeWidth="0.8" />
          ))}
          <polygon points={pts([p(x1, y1, h), p(x1, y0, h), p(x1, ym, h + gr)])} fill={shade("#e8d9bd", 0.8)} />
          <polygon points={pts([p(x0 - 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, y1 + 0.1, h - 2), p(x1 + 0.1, ym, h + gr), p(x0 - 0.1, ym, h + gr)])} fill="#8c6a4f" />
          <polygon points={pts([p(x0 + 0.2, y1, 21 * k), p(x1 - 0.2, y1, 21 * k), p(x1 - 0.2, y1, 27 * k), p(x0 + 0.2, y1, 27 * k)])} fill="#fffaf0" stroke={accent} strokeWidth="0.8" />
          <FrontText x0={x0 + 0.25} x1={x1 - 0.25} y={y1} z={22 * k} text={sign} color={ink(accent)} size={7 * k} />
          {/* a white picket fence along the street */}
          <polygon points={pts([p(X(0.04), Y(0.95), 0), p(X(0.6), Y(0.95), 0), p(X(0.6), Y(0.95), 7 * k), p(X(0.04), Y(0.95), 7 * k)])} fill="#fbf8f1" stroke="#d9d1c0" strokeWidth="0.6" />
          <Tree x={X(0.3)} y={Y(0.75)} s={1.2 * k} />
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
        <svg className="hq-browser-art" viewBox="-400 -440 800 820" role="img" aria-label={`${d.name} headquarters`}>
          <polygon points={quad(-1, -1, HQ_SPAN + 1, HQ_SPAN + 1)} fill="#9aa0a6" />
          <polygon points={quad(-0.6, -0.6, HQ_SPAN + 0.6, HQ_SPAN + 0.6)} fill="#e6dcc2" />
          {d.draw({ gx: 0, gy: 0, S: HQ_SPAN, color: "#bcdcf3", accent, sign: name })}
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
