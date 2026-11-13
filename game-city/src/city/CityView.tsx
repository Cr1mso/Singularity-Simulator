// The city: an isometric town at night with your walled campus in the middle. Around it the town
// goes on (tenements, shacks, ruins, industry, billboards), and the homes next to your wall can be
// bought out and bulldozed for data centers. Something in the smog above watches, and opens its
// eye wider the smarter the world's AI gets. Drag to pan, scroll or pinch to zoom.
import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { hasWater, hash, lotAt, paletteOf, RESIDENTIAL, rng, SLOGANS, type Lot, type Palette } from "./terrain";
import { ART, type Art, type LabStyle } from "./art";
import { Box, p, pts, quad, shade, TH, TW } from "./geo";

export type Badge = { text: string; tone: "busy" | "alert" | "info" | "good"; progress?: number };

export type CityPlot =
  | { kind: "building"; art: Art; tier: number; label: string; progress: number; size?: number; badges?: Badge[] }
  | { kind: "empty" }
  | { kind: "forsale"; price: string }
  | { kind: "locked" };

export interface Tool {
  art: Art;
  name: string;
  check: (plot: number) => string | null; // why it can't go here, or null
}

/** A block of town you own: bulldozed, or with a data center on it. */
export interface OwnedBlock {
  bx: number;
  by: number;
  farm: CityPlot | null;
}

/** A block of town someone clicked: where it is, and whether it can be bought out. */
export interface BlockInfo {
  bx: number;
  by: number;
  lot: Lot;
  eligible: boolean; // homes right next to your land
  dense: boolean; // a block of flats rather than houses
}

interface Props {
  place: string; // seeds the town and picks its setting
  cols: number;
  rows: number;
  plots: CityPlot[];
  selected: number | null;
  onSelect: (plot: number) => void;
  onBackground: () => void;
  tool: Tool | null;
  label: string;
  style: LabStyle;
  owner: string; // whose land this is, for the signs
  unrest: number; // 0–1: how many people are at the gate
  awareness: number; // 0–1: how far the eye in the sky is open
  owned?: OwnedBlock[];
  selectedBlock?: string | null; // "bx,by"
  onSelectBlock?: (b: BlockInfo) => void;
  buying?: boolean; // highlight the homes you could buy out
  priceText?: string; // what one buyout costs
}

const M = 3; // blocks of town around the campus on each side

const key = (bx: number, by: number) => `${bx},${by}`;

/* ---------------- small things ---------------- */

function Tree({ x, y, kind, s = 1 }: { x: number; y: number; kind: Palette["tree"]; s?: number }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${s})`}>
      <ellipse rx="7" ry="3" fill="rgba(0,0,0,0.35)" />
      {kind === "dead" && (
        <g stroke="#2a221c" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M0 0 V-20 M0 -12 L-7 -19 M0 -16 L6 -24 M-7 -19 L-9 -24 M6 -24 L9 -27 M0 -20 L-2 -27" />
        </g>
      )}
      {kind === "stump" && (
        <g>
          <rect x="-3" y="-6" width="6" height="6" fill="#2b231c" />
          <ellipse cy="-6" rx="3" ry="1.4" fill="#4a3c2e" />
        </g>
      )}
      {kind === "pine" && (
        <>
          <rect x="-1.2" y="-6" width="2.4" height="6" fill="#1c1712" />
          <polygon points="0,-34 -8,-11 8,-11" fill="#131c18" />
          <polygon points="0,-38 -5.5,-22 5.5,-22" fill="#18241f" />
        </>
      )}
      {kind === "swamp" && (
        <g>
          <path d="M-3 0 Q-1 -12 0 -22 Q2 -12 3 0 Z" fill="#241f18" />
          <path d="M0 -20 Q-10 -24 -12 -14 M0 -18 Q9 -24 11 -12" stroke="#241f18" strokeWidth="1.6" fill="none" />
          <path d="M-12 -14 v6 M-9 -19 v8 M11 -12 v7 M7 -17 v9" stroke="#55603a" strokeWidth="1" opacity="0.8" />
        </g>
      )}
    </g>
  );
}

/** A small house: walls, a dark pitched roof, one window lit if anyone's home. */
function House({ x0, y0, x1, y1, h, wall, roof, lit, boarded }: { x0: number; y0: number; x1: number; y1: number; h: number; wall: string; roof: string; lit: boolean; boarded?: boolean }) {
  const ym = (y0 + y1) / 2;
  const r = 8;
  const [dx, dy] = p((x0 + x1) / 2, y1, 0);
  return (
    <g>
      <polygon points={quad(x0 - 0.1, y0 - 0.1, x1 + 0.15, y1 + 0.15)} fill="rgba(0,0,0,0.35)" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
      <polygon points={pts([p(x0, y0, h), p(x1, y0, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={shade(roof, 0.8)} />
      <polygon points={pts([p(x1, y0, h), p(x1, y1, h), p(x1, ym, h + r)])} fill={shade(wall, 0.7)} />
      <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={roof} />
      {boarded ? (
        <g stroke="#6b5a44" strokeWidth="1.4">
          <line x1={dx - 6} y1={dy - 9} x2={dx + 2} y2={dy - 4} />
          <line x1={dx - 6} y1={dy - 4} x2={dx + 2} y2={dy - 9} />
        </g>
      ) : (
        <rect x={dx - 5} y={dy - 10} width="4" height="4" fill={lit ? "#ffb347" : "#0d0f11"} className={lit ? "flicker" : undefined} />
      )}
    </g>
  );
}

function Car({ x, y, along, color, lights }: { x: number; y: number; along: "x" | "y"; color: string; lights?: boolean }) {
  const [a, b] = along === "x" ? [0.55, 0.3] : [0.3, 0.55];
  const [hx, hy] = along === "x" ? p(x + a, y + b / 2, 3) : p(x + a / 2, y + b, 3);
  return (
    <g>
      <Box x0={x} y0={y} x1={x + a} y1={y + b} h={4} color={color} />
      <Box x0={x + (along === "x" ? 0.12 : 0.05)} y0={y + (along === "x" ? 0.05 : 0.12)} x1={x + a - (along === "x" ? 0.15 : 0.05)} y1={y + b - (along === "x" ? 0.05 : 0.15)} z0={4} h={3} color="#0e1114" />
      {lights && <ellipse cx={hx + (along === "x" ? 10 : -10)} cy={hy + 5} rx="12" ry="5" fill="#fff2c0" opacity="0.2" />}
    </g>
  );
}

function Fire({ x, y }: { x: number; y: number }) {
  const [fx, fy] = p(x, y);
  return (
    <g transform={`translate(${fx} ${fy})`}>
      <ellipse rx="16" ry="8" fill="#ff7a1a" opacity="0.18" className="flame-glow" />
      <rect x="-3" y="-8" width="6" height="8" fill="#2a2a2a" />
      <path d="M-3 -8 Q0 -18 3 -8 Z" fill="#ff9a2a" className="flame" />
    </g>
  );
}

const CAR_COLORS = ["#2a2d31", "#3a2a2a", "#22282e", "#30302a", "#1b1d20", "#4a3b2a"];

function Billboard({ x, y, text, color }: { x: number; y: number; text: string; color: string }) {
  const a = p(x, y + 1.6, 26), b = p(x + 2.4, y + 1.6, 26);
  const h = 24;
  const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const slope = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3;
  return (
    <g>
      <line x1={a[0] + 14} y1={a[1]} x2={a[0] + 14} y2={a[1] + 26} stroke="#111" strokeWidth="3" />
      <line x1={b[0] - 14} y1={b[1]} x2={b[0] - 14} y2={b[1] + 26} stroke="#111" strokeWidth="3" />
      <polygon points={pts([a, b, [b[0], b[1] - h], [a[0], a[1] - h]])} fill="#0b0b0d" stroke={color} strokeWidth="1.5" className="screen" />
      <text x={cx} y={cy - h / 2 + 4} textAnchor="middle" className="billboard-text" fill={color} transform={`rotate(${slope} ${cx} ${cy - h / 2})`}>
        {text}
      </text>
    </g>
  );
}

/* ---------------- town blocks ---------------- */

function Block({ lot, bx, by, pal, seed, setting }: { lot: Lot; bx: number; by: number; pal: Palette; seed: number; setting: string }) {
  const r = rng(seed);
  const ox = bx * 4 + 1, oy = by * 4 + 1; // the block's corner cell; it is 3×3 cells
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const items: { d: number; el: ReactElement }[] = [];
  const add = (d: number, el: ReactElement) => items.push({ d, el });
  let ground: ReactElement | null = null;
  switch (lot) {
    case "water":
      return null;
    case "shacks": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.ground, 0.9)} />;
      const spots: [number, number][] = [[0.1, 0.1], [1.15, 0.2], [2.1, 0.1], [0.2, 1.4], [1.6, 1.6], [0.3, 2.3]];
      spots.forEach(([sx, sy], i) => {
        if (r() < 0.2) return;
        const w = 0.7 + r() * 0.2;
        add(sx + sy, <House key={i} x0={ox + sx} y0={oy + sy} x1={ox + sx + w} y1={oy + sy + 0.75} h={7 + r() * 4} wall={pick(pal.walls)} roof={pick(pal.roofs)} lit={r() < 0.45} boarded={r() < 0.25} />);
      });
      if (r() < 0.7) add(2.6, <Fire key="f" x={ox + 2.4} y={oy + 2.5} />);
      if (r() < 0.5) add(3, <Tree key="t" x={ox + 2.8} y={oy + 0.9} kind={pal.tree} s={0.8} />);
      break;
    }
    case "tenements": {
      const two = r() < 0.6;
      const boxes: [number, number, number, number][] = two ? [[0.2, 0.2, 1.4, 2.8], [1.7, 0.2, 2.8, 2.8]] : [[0.3, 0.3, 2.7, 2.7]];
      boxes.forEach(([x0, y0, x1, y1], i) => {
        const h = 32 + r() * 30;
        add(x0 + y0, (
          <g key={i}>
            <polygon points={quad(ox + x0 - 0.1, oy + y0 - 0.1, ox + x1 + 0.15, oy + y1 + 0.15)} fill="rgba(0,0,0,0.4)" />
            <Box x0={ox + x0} y0={oy + y0} x1={ox + x1} y1={oy + y1} h={h} color={pick(pal.walls)} windows={Math.round(h / 8)} glass="rgba(255,176,80,0.75)" dash={pick(["2 13 3 21", "3 17 2 9", "2 24 2 11"])} winClass={r() < 0.4 ? "flicker" : undefined} />
            <Box x0={ox + x0 + 0.3} y0={oy + y0 + 0.3} x1={ox + x0 + 0.65} y1={oy + y0 + 0.65} z0={h} h={8} color="#2b2620" />
            {r() < 0.5 && (
              <g transform={`translate(${p(ox + x1 - 0.3, oy + y1 - 0.3, h)[0]} ${p(ox + x1 - 0.3, oy + y1 - 0.3, h)[1]})`}>
                <ellipse cx="0" cy="-6" rx="5" ry="3" fill="#3a3f45" transform="rotate(-25 0 -6)" />
              </g>
            )}
          </g>
        ));
      });
      break;
    }
    case "ruins": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.ground, 1.1)} />;
      add(0.6, (
        <g key="r1">
          <Box x0={ox + 0.3} y0={oy + 0.3} x1={ox + 1.6} y1={oy + 1.4} h={18 + r() * 14} color={shade(pick(pal.walls), 0.8)} windows={2} glass="rgba(0,0,0,0.85)" dash="4 4" />
          <polygon points={pts([p(ox + 0.3, oy + 1.4, 30), p(ox + 1.0, oy + 1.4, 14), p(ox + 1.6, oy + 1.4, 26), p(ox + 1.6, oy + 1.4, 34)])} fill={pal.ground} />
        </g>
      ));
      for (let i = 0; i < 6; i++) {
        const [rx, ry] = p(ox + 0.4 + r() * 2.2, oy + 1.4 + r() * 1.4);
        add(2 + i * 0.1, <polygon key={`d${i}`} points={`${rx - 7},${ry} ${rx - 2},${ry - 6} ${rx + 6},${ry - 2} ${rx + 8},${ry}`} fill={shade(pick(pal.walls), 0.6)} />);
      }
      if (r() < 0.6) add(3, <Car key="burnt" x={ox + 2} y={oy + 0.4} along="x" color="#1a1716" />);
      if (r() < 0.5) add(3.2, <Fire key="f" x={ox + 2.5} y={oy + 2.4} />);
      break;
    }
    case "junkyard": {
      ground = <polygon points={quad(ox + 0.05, oy + 0.05, ox + 2.95, oy + 2.95)} fill="#24201b" stroke="#3a3530" strokeDasharray="2 3" />;
      for (let i = 0; i < 9; i++) {
        const cx = 0.3 + (i % 3) * 0.9, cy = 0.3 + Math.floor(i / 3) * 0.9;
        add(cx + cy, (
          <g key={i}>
            <Car x={ox + cx} y={oy + cy} along={i % 2 ? "x" : "y"} color={pick(["#3a2a22", "#2b2e32", "#4a3020", "#262321"])} />
            {r() < 0.4 && <g transform="translate(0 -7)"><Car x={ox + cx} y={oy + cy} along="x" color={pick(["#3a2a22", "#2b2e32"])} /></g>}
          </g>
        ));
      }
      break;
    }
    case "billboard": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.ground, 0.85)} />;
      add(0.5, <Tree key="t" x={ox + 0.5} y={oy + 0.5} kind={pal.tree} />);
      add(2, <Billboard key="b" x={ox + 0.3} y={oy} text={pick(SLOGANS)} color={pick(["#ff2b4e", "#26d9ff", "#ffb020", "#b44dff"])} />);
      if (r() < 0.6) add(3, <Car key="c" x={ox + 1.8} y={oy + 2.3} along="x" color="#1d1b1a" />);
      break;
    }
    case "tower": {
      const h = 90 + r() * 90;
      const c = pick(["#1c2228", "#22262c", "#171b20", "#262a30"]);
      const neon = pick(["#ff2b4e", "#26d9ff", "#b44dff", "#ff8a1a"]);
      const top = p(ox + 1.5, oy + 1.5, h);
      add(1, (
        <g key="tw">
          <polygon points={quad(ox + 0.3, oy + 0.3, ox + 2.9, oy + 2.9)} fill="rgba(0,0,0,0.45)" />
          <Box x0={ox + 0.5} y0={oy + 0.5} x1={ox + 2.5} y1={oy + 2.5} h={h} color={c} windows={Math.round(h / 7)} glass="rgba(180,220,255,0.55)" dash={pick(["1 9 2 14", "2 18 1 6", "3 11"])} />
          <line x1={p(ox + 0.5, oy + 2.5, 0)[0] + 2} y1={p(ox + 0.5, oy + 2.5, 0)[1]} x2={p(ox + 0.5, oy + 2.5, h)[0] + 2} y2={p(ox + 0.5, oy + 2.5, h)[1]} stroke={neon} strokeWidth="2" className="neon" />
          <line x1={top[0]} y1={top[1]} x2={top[0]} y2={top[1] - 22} stroke="#0d0f12" strokeWidth="2" />
          <circle cx={top[0]} cy={top[1] - 22} r="2.4" fill="#ff2020" className="blink" />
        </g>
      ));
      break;
    }
    case "industry": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.ground, 0.8)} />;
      if (pal.extra === "pumpjacks") {
        for (let i = 0; i < 3; i++) {
          const [jx, jy] = p(ox + 0.6 + i * 0.9, oy + 0.6 + (i % 2) * 1.4);
          add(i + 1, (
            <g key={i} transform={`translate(${jx} ${jy})`}>
              <polygon points="-8,0 0,-16 8,0" fill="none" stroke="#1a1714" strokeWidth="2" />
              <g className="pumpjack" style={{ animationDelay: `${-i * 0.8}s` }}>
                <rect x="-16" y="-19" width="30" height="4" fill="#2b2622" />
                <path d="M12 -21 Q20 -17 14 -11" fill="#2b2622" />
              </g>
            </g>
          ));
        }
      } else if (pal.extra === "silos") {
        for (let i = 0; i < 3; i++) {
          const [sx, sy] = p(ox + 0.7 + i * 0.8, oy + 1.2);
          add(i + 1, (
            <g key={i} transform={`translate(${sx} ${sy})`}>
              <rect x="-10" y="-50" width="20" height="50" fill="#3a3a36" />
              <rect x="-10" y="-50" width="8" height="50" fill="#454540" />
              <ellipse cy="-50" rx="10" ry="4" fill="#2a2a27" />
              <ellipse cy="0" rx="10" ry="4" fill="#3a3a36" />
            </g>
          ));
        }
      } else if (pal.extra === "pylons") {
        const a = p(ox + 0.6, oy + 1.5), b = p(ox + 2.4, oy + 1.5);
        add(1, (
          <g key="py">
            {[a, b].map(([x, y], i) => (
              <g key={i} stroke="#15191a" strokeWidth="1.6" fill="none">
                <path d={`M${x - 8} ${y} L${x} ${y - 60} L${x + 8} ${y} M${x - 14} ${y - 46} H${x + 14} M${x - 10} ${y - 36} H${x + 10}`} />
              </g>
            ))}
            <path d={`M${a[0] - 14} ${a[1] - 46} Q${(a[0] + b[0]) / 2} ${a[1] - 30} ${b[0] - 14} ${b[1] - 46}`} stroke="#111" fill="none" />
            <path d={`M${a[0] + 14} ${a[1] - 46} Q${(a[0] + b[0]) / 2} ${a[1] - 30} ${b[0] + 14} ${b[1] - 46}`} stroke="#111" fill="none" />
          </g>
        ));
      } else {
        add(1, (
          <g key="fac">
            <Box x0={ox + 0.3} y0={oy + 0.8} x1={ox + 2.7} y1={oy + 2.6} h={22} color={shade(pick(pal.walls), 0.85)} windows={1} glass="rgba(255,140,40,0.6)" dash="5 7" />
            {[0.6, 1.4].map((t, i) => (
              <g key={i}>
                <Box x0={ox + t} y0={oy + 0.3} x1={ox + t + 0.3} y1={oy + 0.6} h={60 + i * 10} color="#2e2a26" />
                <g transform={`translate(${p(ox + t + 0.15, oy + 0.45, 70 + i * 10)[0]} ${p(ox + t + 0.15, oy + 0.45, 70 + i * 10)[1]})`}>
                  <circle cx="2" cy="-10" r="9" fill="rgba(70,62,55,0.75)" className="steam" />
                  <circle cx="-5" cy="-26" r="13" fill="rgba(60,54,48,0.5)" className="steam s2" />
                  <circle cx="4" cy="-44" r="17" fill="rgba(55,50,45,0.3)" className="steam s3" />
                </g>
              </g>
            ))}
          </g>
        ));
      }
      break;
    }
    case "deadpark": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.ground2, 0.95)} />;
      const [cx, cy] = p(ox + 1.9, oy + 1.2);
      add(-1, <ellipse key="pond" cx={cx} cy={cy} rx="26" ry="12" fill={shade(pal.ground, 0.7)} stroke={shade(pal.ground, 0.5)} strokeDasharray="3 2" />);
      for (let i = 0; i < 5; i++) {
        const tx = 0.3 + r() * 2.4, ty = 0.3 + r() * 2.4;
        if (Math.abs(tx - 1.9) < 0.7 && Math.abs(ty - 1.2) < 0.6) continue;
        add(tx + ty, <Tree key={i} x={ox + tx} y={oy + ty} kind={pal.tree} s={0.8 + r() * 0.4} />);
      }
      break;
    }
  }
  items.sort((a, b) => a.d - b.d);
  void setting;
  return (
    <g>
      {ground}
      {items.map((i) => i.el)}
    </g>
  );
}

/** Land you bought out: bulldozed, fenced and signed. */
function ClearedLot({ bx, by, owner, accent }: { bx: number; by: number; owner: string; accent: string }) {
  const ox = bx * 4 + 1, oy = by * 4 + 1;
  const [sx, sy] = p(ox + 1.5, oy + 2.9);
  return (
    <g>
      <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill="#2a2520" />
      {[0.5, 1.2, 2.1].map((t, i) => {
        const [rx, ry] = p(ox + t + 0.2, oy + 0.4 + i * 0.7);
        return <polygon key={i} points={`${rx - 10},${ry} ${rx - 3},${ry - 7} ${rx + 7},${ry - 3} ${rx + 10},${ry}`} fill="#3d352d" />;
      })}
      <polygon points={quad(ox + 0.05, oy + 0.05, ox + 2.95, oy + 2.95)} fill="none" stroke="#6b6b6b" strokeWidth="1.2" strokeDasharray="1 3" />
      <g transform={`translate(${sx} ${sy})`}>
        <line x1="0" y1="0" x2="0" y2="-16" stroke="#111" strokeWidth="2" />
        <rect x="-34" y="-30" width="68" height="16" fill="#0c0d0f" stroke={accent} strokeWidth="1" />
        <text x="0" y="-19" textAnchor="middle" className="lot-sign">PROPERTY OF {owner.toUpperCase().slice(0, 16)}</text>
      </g>
    </g>
  );
}

/* ---------------- the eye ---------------- */

/** It was always there, in the smog. It opens as the machines get smarter, and it follows you. */
function AbyssEye({ open, wrap }: { open: number; wrap: React.RefObject<HTMLDivElement> }) {
  const pupil = useRef<SVGGElement>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.15;
      pupil.current?.setAttribute("transform", `translate(${(dx * 60).toFixed(1)} ${(Math.max(-0.2, Math.min(1, dy)) * 18).toFixed(1)})`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, [wrap]);
  const o = Math.max(0.04, Math.min(1, open));
  const lid = 70 * o; // how far the lids part
  const red = open >= 1;
  return (
    <svg className={`abyss-eye${red ? " is-awake" : ""}`} viewBox="-260 -110 520 220" aria-hidden="true" style={{ opacity: 0.1 + 0.32 * o }}>
      <defs>
        <radialGradient id="abyss-iris">
          <stop offset="0" stopColor={red ? "#ff2a2a" : "#ff6a3a"} />
          <stop offset="0.55" stopColor={red ? "#8a0010" : "#5a1a10"} />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id="abyss-lids">
          <path d={`M-240 0 Q0 ${-lid * 1.6} 240 0 Q0 ${lid * 1.6} -240 0 Z`} className="abyss-lidpath" />
        </clipPath>
      </defs>
      <g className="abyss-blink">
        <path d={`M-240 0 Q0 ${-lid * 1.6} 240 0 Q0 ${lid * 1.6} -240 0 Z`} fill="#000" stroke={red ? "#ff2a2a" : "#7a3020"} strokeWidth="2" />
        <g clipPath="url(#abyss-lids)">
          <g ref={pupil}>
            <circle r="78" fill="url(#abyss-iris)" />
            <ellipse rx="12" ry={50} fill="#000" />
          </g>
        </g>
      </g>
    </svg>
  );
}

/* ---------------- the city ---------------- */

export function CityView(props: Props) {
  const { place, cols, rows, plots, selected, onSelect, onBackground, tool, label, style, owner, unrest, awareness, owned = [], selectedBlock = null, onSelectBlock, buying, priceText } = props;
  const { setting, pal } = paletteOf(place);
  const water = hasWater(setting, place) ? rows + M - 1 : null;
  const X0 = -4 * M, Y0 = -4 * M, X1 = 4 * (cols + M) + 1, Y1 = 4 * (rows + M) + 1;
  const shoreY = water !== null ? 4 * water + 1 : Y1;
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const glowAcc = `${uid}-acc`, glowLamp = `${uid}-lamp`;
  const ownedKey = owned.map((o) => key(o.bx, o.by)).join(";");
  const blockCb = useRef(onSelectBlock);
  blockCb.current = onSelectBlock;

  // Everything that never changes for this town, made once (and again when you buy a block).
  const town = useMemo(() => {
    const mine = new Set(ownedKey ? ownedKey.split(";") : []);
    const ringOf = (bx: number, by: number) => Math.max(bx < 0 ? -bx : bx >= cols ? bx - cols + 1 : 0, by < 0 ? -by : by >= rows ? by - rows + 1 : 0);
    const lot = (bx: number, by: number) => lotAt(place, setting, bx, by, ringOf(bx, by), water);
    const inTown = (bx: number, by: number) => bx >= -M && bx < cols + M && by >= -M && by < rows + M && !(bx >= 0 && bx < cols && by >= 0 && by < rows);
    const eligible = (bx: number, by: number) =>
      RESIDENTIAL.includes(lot(bx, by)) && !mine.has(key(bx, by)) && (ringOf(bx, by) === 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => mine.has(key(bx + dx, by + dy))));

    const ground = (
      <g>
        <polygon points={pts([p(X1, Y0), p(X1, Y1), p(X1, Y1, -26), p(X1, Y0, -26)])} fill={pal.edge} />
        <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, -26), p(X0, Y1, -26)])} fill={pal.edge2} />
        <polygon points={quad(X0, Y0, X1, Y1)} fill={pal.ground} />
        {Array.from({ length: 16 }, (_, i) => {
          const r = rng(hash(`${place}:patch:${i}`));
          const [cx, cy] = p(X0 + r() * (X1 - X0), Y0 + r() * (shoreY - Y0));
          return <ellipse key={i} cx={cx} cy={cy} rx={40 + r() * 70} ry={20 + r() * 35} fill={pal.ground2} opacity="0.8" />;
        })}
        {water !== null && (
          <g>
            <polygon points={quad(X0, shoreY, X1, Y1)} fill={pal.water} />
            <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, -26), p(X0, Y1, -26)])} fill={shade(pal.water, 0.6)} />
            <polygon points={pts([p(X1, shoreY), p(X1, Y1), p(X1, Y1, -26), p(X1, shoreY, -26)])} fill={shade(pal.water, 0.7)} />
            <polygon points={quad(X0, shoreY - 0.25, X1, shoreY + 0.15)} fill={shade(pal.ground, 0.7)} />
            {Array.from({ length: 12 }, (_, i) => {
              const r = rng(hash(`${place}:wave:${i}`));
              const x = X0 + 2 + r() * (X1 - X0 - 4), y = shoreY + 0.8 + r() * (Y1 - shoreY - 1.4);
              const a = p(x, y), b = p(x + 0.8, y);
              return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={pal.waterHi} strokeWidth="1.5" strokeLinecap="round" className="wave" style={{ animationDelay: `${-i * 0.7}s` }} />;
            })}
            {/* an oil sheen, and a drum floating by */}
            {(() => {
              const [cx, cy] = p((X0 + X1) / 2, shoreY + (Y1 - shoreY) / 2);
              const y = shoreY + (Y1 - shoreY) / 2;
              const a = p(X0, y), b = p(X1, y);
              return (
                <g>
                  <ellipse cx={cx} cy={cy} rx="90" ry="20" fill="url(#sheen)" opacity="0.25" />
                  <g>
                    <rect x="-4" y="-8" width="8" height="9" fill="#5a3a1a" />
                    <ellipse cy="-8" rx="4" ry="1.6" fill="#7a5a2a" />
                    <animateMotion dur="160s" repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
                  </g>
                </g>
              );
            })()}
          </g>
        )}
      </g>
    );

    // roads, with sidewalks, faded lines and street lights
    const roads: ReactElement[] = [];
    const marks: ReactElement[] = [];
    const walks: ReactElement[] = [];
    for (let k = -M; k <= cols + M; k++) {
      const x = 4 * k;
      walks.push(<polygon key={`wv${k}`} points={quad(x - 0.12, Y0, x + 1.12, shoreY - 0.25)} />);
      roads.push(<polygon key={`v${k}`} points={quad(x, Y0, x + 1, shoreY - 0.25)} />);
      const a = p(x + 0.5, Y0), b = p(x + 0.5, shoreY - 0.25);
      marks.push(<line key={`mv${k}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    for (let j = -M; j <= rows + M; j++) {
      const y = 4 * j;
      if (y >= shoreY) continue;
      walks.push(<polygon key={`wh${j}`} points={quad(X0, y - 0.12, X1, y + 1.12)} />);
      roads.push(<polygon key={`h${j}`} points={quad(X0, y, X1, y + 1)} />);
      const a = p(X0, y + 0.5), b = p(X1, y + 0.5);
      marks.push(<line key={`mh${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    const lamps: ReactElement[] = [];
    for (let k = -M; k <= cols + M; k++)
      for (let j = -M; j <= rows + M; j++) {
        if (4 * j >= shoreY) continue;
        const r = rng(hash(`${place}:lamp:${k}:${j}`))();
        if (r < 0.3) continue; // the city stopped fixing these
        const [lx, ly] = p(4 * k + 1.1, 4 * j + 1.1);
        lamps.push(
          <g key={`l${k},${j}`}>
            <ellipse cx={lx} cy={ly} rx="34" ry="17" fill={`url(#${glowLamp})`} className={r < 0.4 ? "lamp-dying" : undefined} />
            <line x1={lx} y1={ly} x2={lx} y2={ly - 22} stroke="#0d0e10" strokeWidth="1.6" />
            <circle cx={lx} cy={ly - 22} r="2" fill={pal.lamp} className={r < 0.4 ? "lamp-dying" : undefined} />
          </g>,
        );
      }

    // inside the wall: poured concrete with a grid, and paths between the plots
    const paths: ReactElement[] = [];
    for (let k = 1; k < cols; k++) paths.push(<polygon key={`pv${k}`} points={quad(4 * k - 0.05, 0.9, 4 * k + 1.05, 4 * rows + 0.1)} />);
    for (let j = 1; j < rows; j++) paths.push(<polygon key={`ph${j}`} points={quad(0.9, 4 * j - 0.05, 4 * cols + 0.1, 4 * j + 1.05)} />);
    const grid: ReactElement[] = [];
    for (let x = 1; x < 4 * cols; x += 1) {
      const a = p(x, 0.9), b = p(x, 4 * rows + 0.1);
      grid.push(<line key={`gx${x}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    for (let y = 1; y < 4 * rows; y += 1) {
      const a = p(0.9, y), b = p(4 * cols + 0.1, y);
      grid.push(<line key={`gy${y}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }

    const streets = (
      <g>
        <g fill={pal.walk}>{walks}</g>
        <g fill={pal.road}>{roads}</g>
        <g stroke="rgba(200,190,150,0.18)" strokeWidth="1.2" strokeDasharray="7 13">{marks}</g>
        <polygon points={quad(0.9, 0.9, 4 * cols + 0.1, 4 * rows + 0.1)} fill={pal.pad} />
        <g stroke={pal.padLine} strokeWidth="0.8">{grid}</g>
        <g fill={shade(pal.pad, 0.75)}>{paths}</g>
        {/* lights set into the paths, in the lab's colour */}
        <g fill={style.accent} opacity="0.6">
          {Array.from({ length: (cols - 1) * (4 * rows) }, (_, i) => {
            const k = 1 + (i % (cols - 1 || 1)), y = 1 + Math.floor(i / (cols - 1 || 1));
            if (y % 2) return null;
            const [lx, ly] = p(4 * k + 0.5, y);
            return <circle key={i} cx={lx} cy={ly} r="1.2" />;
          })}
        </g>
      </g>
    );

    // the wall: concrete, razor wire, towers at the corners with searchlights
    const wallH = 14;
    const wx0 = 0.9, wy0 = 0.9, wx1 = 4 * cols + 0.1, wy1 = 4 * rows + 0.1;
    const wire = (a: [number, number], b: [number, number]) => {
      const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
      const ptsList: string[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        ptsList.push(`${(a[0] + (b[0] - a[0]) * t).toFixed(1)},${(a[1] + (b[1] - a[1]) * t - (i % 2 ? 4 : 0)).toFixed(1)}`);
      }
      return <polyline points={ptsList.join(" ")} fill="none" stroke="#5a5d60" strokeWidth="0.8" />;
    };
    const wallSeg = (ax: number, ay: number, bx: number, by: number, k: string) => (
      <g key={k}>
        <Box x0={Math.min(ax, bx)} y0={Math.min(ay, by)} x1={Math.max(ax, bx) + (ax === bx ? 0.12 : 0)} y1={Math.max(ay, by) + (ay === by ? 0.12 : 0)} h={wallH} color="#2b2e32" />
        {wire(p(ax, ay, wallH + 2), p(bx, by, wallH + 2))}
      </g>
    );
    const gateL = 2 * cols - 0.6, gateR = 2 * cols + 1.6;
    const backWall = (
      <g>
        {wallSeg(wx0, wy0, wx1, wy0, "n")}
        {wallSeg(wx0, wy0, wx0, wy1, "w")}
      </g>
    );
    const tower = (x: number, y: number, k: string, phase: number) => {
      const [tx, ty] = p(x, y, 34);
      return (
        <g key={k}>
          <Box x0={x - 0.25} y0={y - 0.25} x1={x + 0.25} y1={y + 0.25} h={30} color="#25282c" />
          <Box x0={x - 0.35} y0={y - 0.35} x1={x + 0.35} y1={y + 0.35} z0={30} h={7} color="#1b1d20" windows={1} glass="rgba(255,240,180,0.7)" dash="3 2" />
          <path d={`M${tx} ${ty} L${tx - 120} ${ty + 150} L${tx - 60} ${ty + 170} Z`} fill="#fff5d0" opacity="0.07">
            <animateTransform attributeName="transform" type="rotate" values={`${-40 + phase} ${tx} ${ty};${40 + phase} ${tx} ${ty};${-40 + phase} ${tx} ${ty}`} dur={`${9 + phase / 10}s`} repeatCount="indefinite" />
          </path>
          <circle cx={tx} cy={ty - 6} r="2" fill="#ff2020" className="blink" />
        </g>
      );
    };
    const frontWall = (
      <g>
        {wallSeg(wx1, wy0, wx1, wy1, "e")}
        {wallSeg(wx0, wy1, gateL, wy1, "s1")}
        {wallSeg(gateR, wy1, wx1, wy1, "s2")}
        {/* the gate: a barrier and a booth */}
        <Box x0={gateR - 0.5} y0={wy1 - 0.1} x1={gateR - 0.1} y1={wy1 + 0.3} h={16} color="#1f2226" windows={1} glass="rgba(255,240,180,0.7)" dash="4 2" />
        <line x1={p(gateL, wy1 + 0.1, 8)[0]} y1={p(gateL, wy1 + 0.1, 8)[1]} x2={p(gateR - 0.5, wy1 + 0.1, 8)[0]} y2={p(gateR - 0.5, wy1 + 0.1, 8)[1]} stroke="#d0a020" strokeWidth="2.5" strokeDasharray="5 4" />
        {tower(wx0, wy1, "t1", 10)}
        {tower(wx1, wy1, "t2", -20)}
        {tower(wx1, wy0, "t3", 30)}
      </g>
    );
    const backTower = tower(wx0, wy0, "t0", 0);

    // cars, headlights on, along the town's roads
    const cars: ReactElement[] = [];
    let n = 0;
    for (let k = -M; k <= cols + M; k += 2) {
      if (k > 0 && k < cols) continue;
      const r = rng(hash(`${place}:carv:${k}`));
      const lane = 0.55;
      const a = p(4 * k + lane, Y0), b = p(4 * k + lane, shoreY - 1);
      cars.push(
        <g key={n++}>
          <Car x={0} y={0} along="y" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} lights />
          <animateMotion dur={`${30 + r() * 18}s`} begin={`${-r() * 30}s`} repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
        </g>,
      );
    }
    for (let j = -M; j <= rows + M; j += 2) {
      if ((j > 0 && j < rows) || 4 * j >= shoreY) continue;
      const r = rng(hash(`${place}:carh:${j}`));
      const a = p(X0, 4 * j + 0.2), b = p(X1 - 1, 4 * j + 0.2);
      cars.push(
        <g key={n++}>
          <Car x={0} y={0} along="x" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} lights />
          <animateMotion dur={`${32 + r() * 20}s`} begin={`${-r() * 30}s`} repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
        </g>,
      );
    }

    // staff walking the paths, heads down
    const walkers = Array.from({ length: Math.min(10, cols + rows + 2) }, (_, i) => {
      const vertical = i % 2 === 0;
      const k = 1 + (i % Math.max(1, (vertical ? cols : rows) - 1));
      const lane = 4 * k + (i % 3 === 0 ? 0.25 : 0.75);
      const len = vertical ? 4 * rows + 1 : 4 * cols + 1;
      const a = vertical ? p(lane, 1) : p(1, lane);
      const b = vertical ? p(lane, len - 1) : p(len - 1, lane);
      const path = i % 4 < 2 ? `M${a[0]},${a[1]} L${b[0]},${b[1]} L${a[0]},${a[1]}` : `M${b[0]},${b[1]} L${a[0]},${a[1]} L${b[0]},${b[1]}`;
      return (
        <g key={`w${i}`}>
          <circle r="2.4" cy="-8" fill="#8a8580" />
          <rect x="-2.2" y="-5.5" width="4.4" height="6.5" rx="1.5" fill="#15171a" />
          <circle r="1" cx="1.5" cy="-3" fill={style.accent} />
          <animateMotion dur={`${44 + ((i * 13) % 25)}s`} begin={`${-i * 5}s`} repeatCount="indefinite" path={path} />
        </g>
      );
    });

    // drones circling the campus
    const [ccx, ccy] = p(2 * cols + 0.5, 2 * rows + 0.5, 150);
    const drones = Array.from({ length: 3 }, (_, i) => {
      const rx = 120 + i * 60, ry = 50 + i * 26;
      return (
        <g key={`d${i}`}>
          <rect x="-6" y="-1.5" width="12" height="3" fill="#0c0d0f" />
          <line x1="-8" y1="-3" x2="-3" y2="-3" stroke="#333" strokeWidth="1" />
          <line x1="3" y1="-3" x2="8" y2="-3" stroke="#333" strokeWidth="1" />
          <circle r="1.6" cy="1.5" fill="#ff2020" className="blink" />
          <ellipse cy="150" rx="8" ry="3" fill="rgba(0,0,0,0.3)" />
          <animateMotion dur={`${40 + i * 17}s`} repeatCount="indefinite" path={`M${ccx - rx},${ccy} a${rx},${ry} 0 1,${i % 2} ${rx * 2},0 a${rx},${ry} 0 1,${i % 2} ${-rx * 2},0`} />
        </g>
      );
    });

    // town blocks, grouped by how far back they sit (bx + by), so buildings overlap the right way
    const byDepth = new Map<number, ReactElement[]>();
    const buyable: { bx: number; by: number }[] = [];
    for (let by = -M; by < rows + M; by++)
      for (let bx = -M; bx < cols + M; bx++) {
        if (!inTown(bx, by)) continue;
        const l = lot(bx, by);
        if (l === "water" || mine.has(key(bx, by))) continue;
        const d = bx + by;
        if (!byDepth.has(d)) byDepth.set(d, []);
        const can = eligible(bx, by);
        if (can) buyable.push({ bx, by });
        const ox = bx * 4 + 1, oy = by * 4 + 1;
        const homes = RESIDENTIAL.includes(l);
        byDepth.get(d)!.push(
          <g
            key={key(bx, by)}
            className={`townblock${homes ? " is-homes" : ""}${can ? " is-buyable" : ""}`}
            onClick={homes ? () => blockCb.current?.({ bx, by, lot: l, eligible: can, dense: l === "tenements" }) : undefined}
          >
            {homes && <polygon className="townblock-hit" points={quad(ox - 0.05, oy - 0.05, ox + 3.05, oy + 3.05)} />}
            <Block lot={l} bx={bx} by={by} pal={pal} seed={hash(`${place}:${bx}:${by}:lot`)} setting={setting} />
            {can && <polygon className="townblock-edge" points={quad(ox, oy, ox + 3, oy + 3)} />}
          </g>,
        );
      }

    // smog banks drifting through
    const smog = Array.from({ length: 5 }, (_, i) => {
      const r = rng(hash(`${place}:smog:${i}`));
      const y = Y0 + r() * (Y1 - Y0);
      const a = p(X0 - 6, y, 120), b = p(X1 + 6, y, 120);
      return (
        <g key={i} className="smog">
          <ellipse rx="120" ry="34" fill={pal.skyLow} opacity="0.35" />
          <ellipse cx="-60" cy="8" rx="80" ry="22" fill={pal.skyLow} opacity="0.3" />
          <animateMotion dur={`${160 + r() * 90}s`} begin={`${-r() * 200}s`} repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
        </g>
      );
    });

    return { ground, streets, lamps, cars, walkers, drones, byDepth, smog, backWall, frontWall, backTower, buyable };
  }, [place, cols, rows, ownedKey, style.accent]);

  // zoom and pan
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  useEffect(() => {
    const el = wrap.current!;
    const svg = select(svgRef.current!);
    const [wx0] = p(X0, Y1), [wx1] = p(X1, Y0);
    const wy0 = p(X0, Y0)[1] - 260, wy1 = p(X1, Y1)[1] + 60;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .clickDistance(5)
      .translateExtent([
        [wx0 - 200, wy0 - 100],
        [wx1 + 200, wy1 + 200],
      ])
      .on("zoom", (e) => setView(e.transform));
    zoomer.current = z;
    svg.call(z);
    const { width, height } = el.getBoundingClientRect();
    const [cx, cy] = p(2 * cols + 0.5, 2 * rows + 0.5, 30);
    const campusW = (4 * cols + 4 * rows + 2) * TW;
    const campusH = (4 * cols + 4 * rows + 2) * TH + 160;
    const k = Math.max(0.45, Math.min(1.5, Math.min((width - 40) / campusW, (height - 180) / campusH)));
    svg.call(z.transform, zoomIdentity.translate(width / 2 - cx * k, height / 2 - cy * k + 10).scale(k));
    svg.on("dblclick.zoom", null);
    return () => {
      svg.on(".zoom", null);
    };
  }, [place, cols, rows]);

  const glow = glowAcc;
  const drawArgs = { pal, style, glow };

  // plots and bought blocks, grouped by depth too
  const dyn = new Map<number, ReactElement[]>();
  const push = (d: number, el: ReactElement) => {
    if (!dyn.has(d)) dyn.set(d, []);
    dyn.get(d)!.push(el);
  };
  plots.forEach((plot, i) => {
    const bx = i % cols, by = Math.floor(i / cols);
    const why = tool ? tool.check(i) : null;
    push(
      bx + by,
      <PlotTile
        key={`plot${i}`}
        i={i}
        plot={plot}
        gx={bx * 4 + 1}
        gy={by * 4 + 1}
        pal={pal}
        drawArgs={drawArgs}
        selected={selected === i}
        hover={hover === i}
        tool={tool}
        why={why}
        onClick={() => onSelect(i)}
        onHover={(on) => setHover((h) => (on ? i : h === i ? null : h))}
      />,
    );
  });
  owned.forEach((o) => {
    const k = key(o.bx, o.by);
    const ox = o.bx * 4 + 1, oy = o.by * 4 + 1;
    push(
      o.bx + o.by,
      <g key={`own${k}`} className={`cityplot cityplot-owned${selectedBlock === k ? " is-selected" : ""}`} onClick={() => onSelectBlock?.({ bx: o.bx, by: o.by, lot: "shacks", eligible: false, dense: false })} role="button" tabIndex={0} aria-label={o.farm && o.farm.kind === "building" ? o.farm.label : "Cleared land you own"}>
        <ClearedLot bx={o.bx} by={o.by} owner={owner} accent={style.accent} />
        {o.farm && o.farm.kind === "building" && ART[o.farm.art].draw({ gx: ox, gy: oy, tier: o.farm.tier, size: o.farm.size ?? 0, progress: o.farm.progress, ...drawArgs })}
        {selectedBlock === k && <polygon points={quad(ox, oy, ox + 3, oy + 3)} className="plot-sel" />}
      </g>,
    );
  });
  const depths = [...new Set([...town.byDepth.keys(), ...dyn.keys()])].sort((a, b) => a - b);

  // floating badges and the hovered building's name, above everything
  const overlay = plots.map((plot, i) => {
    if (plot.kind !== "building") return null;
    const gx = (i % cols) * 4 + 1, gy = Math.floor(i / cols) * 4 + 1;
    const h = ART[plot.art].height(plot.tier, plot.size ?? 0, style.form) * (plot.progress < 1 ? 0.5 : 1);
    const [x, y] = p(gx + 1.5, gy + 1.5, h + 34);
    const show = hover === i || selected === i;
    return (
      <g key={`o${i}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} pointerEvents="none">
        {(plot.badges ?? []).map((b, j) => (
          <BadgePill key={j} badge={b} y={-j * 22 - (show ? 24 : 0)} />
        ))}
        {show && <NameTag text={plot.label} />}
      </g>
    );
  });
  owned.forEach((o) => {
    if (!o.farm || o.farm.kind !== "building") return;
    const h = ART.server_farm.height(1, o.farm.size ?? 0, style.form);
    const [x, y] = p(o.bx * 4 + 2.5, o.by * 4 + 2.5, h + 34);
    overlay.push(
      <g key={`ob${o.bx},${o.by}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} pointerEvents="none">
        {(o.farm.badges ?? []).map((b, j) => (
          <BadgePill key={j} badge={b} y={-j * 22} />
        ))}
      </g>,
    );
  });
  const prices = buying
    ? town.buyable.map(({ bx, by }) => {
        const [x, y] = p(bx * 4 + 2.5, by * 4 + 2.5, 70);
        return (
          <g key={`pr${bx},${by}`} transform={`translate(${x} ${y})`} pointerEvents="none" className="buy-tag">
            <rect x="-34" y="-11" width="68" height="20" rx="3" />
            <text y="4" textAnchor="middle">{priceText}</text>
          </g>
        );
      })
    : null;

  // a ghost of what you're about to build
  const ghost =
    tool && hover !== null && plots[hover]?.kind === "empty"
      ? (() => {
          const gx = (hover % cols) * 4 + 1, gy = Math.floor(hover / cols) * 4 + 1;
          const why = tool.check(hover);
          return (
            <g opacity={why ? 0.3 : 0.7} pointerEvents="none">
              {ART[tool.art].draw({ gx, gy, tier: 1, size: 0, ...drawArgs })}
            </g>
          );
        })()
      : null;

  // people at the gate, more of them the less they like you
  const crowd = Math.round(Math.max(0, Math.min(1, unrest)) * 16);
  const protest = Array.from({ length: crowd }, (_, i) => {
    const r = rng(hash(`${place}:crowd:${i}`));
    const [x, y] = p(2 * cols - 1.8 + r() * 4.6, 4 * rows + 0.25 + r() * 0.6);
    return (
      <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="protester" style={{ animationDelay: `${-r() * 2}s` }}>
        <circle r="2.4" cy="-8" fill="#7a746c" />
        <rect x="-2.2" y="-5.5" width="4.4" height="6.5" rx="1.5" fill="#2a2724" />
        {i % 3 === 2 ? (
          <g>
            <line x1="2" y1="-6" x2="4" y2="-14" stroke="#5a4630" strokeWidth="1" />
            <circle cx="4" cy="-15.5" r="2.2" fill="#ff8a2a" className="flame" />
          </g>
        ) : (
          <g>
            <line x1="2" y1="-6" x2="2" y2="-18" stroke="#5a4630" strokeWidth="1" />
            <rect x="-4" y="-25" width="12" height="8" fill="#d8d2c4" />
          </g>
        )}
      </g>
    );
  });

  return (
    <div
      className={`cityview setting-${setting}${tool ? " is-placing" : ""}${buying ? " is-buying" : ""}`}
      ref={wrap}
      style={{ "--sky-top": pal.skyTop, "--sky-low": pal.skyLow, "--haze": pal.haze, "--accent": style.accent } as React.CSSProperties}
    >
      <AbyssEye open={awareness} wrap={wrap} />
      <svg ref={svgRef} className="city-svg" role="img" aria-label={label} onClick={(e) => !(e.target as Element).closest(".cityplot, .townblock.is-homes") && onBackground()}>
        <defs>
          <radialGradient id={glowAcc}>
            <stop offset="0" stopColor={style.accent} stopOpacity="0.55" />
            <stop offset="1" stopColor={style.accent} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={glowLamp}>
            <stop offset="0" stopColor={pal.lamp} stopOpacity="0.32" />
            <stop offset="1" stopColor={pal.lamp} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sheen" x1="0" x2="1">
            <stop offset="0" stopColor="#ff00aa" />
            <stop offset="0.5" stopColor="#00ffcc" />
            <stop offset="1" stopColor="#ffcc00" />
          </linearGradient>
        </defs>
        <g transform={view.toString()}>
          {town.ground}
          {town.streets}
          {town.lamps}
          {town.cars}
          {town.backWall}
          {town.backTower}
          {town.walkers}
          {depths.map((d) => (
            <g key={d}>
              {town.byDepth.get(d)}
              {dyn.get(d)}
            </g>
          ))}
          {ghost}
          {town.frontWall}
          {protest}
          {town.drones}
          {town.smog}
          {overlay}
          {prices}
        </g>
      </svg>
      <div className={`weather weather-${pal.weather}`} aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <div className="city-zoom-btns">
        <button aria-label="Zoom in" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1.3)}>+</button>
        <button aria-label="Zoom out" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1 / 1.3)}>−</button>
      </div>
    </div>
  );
}

function PlotTile({ i, plot, gx, gy, pal, drawArgs, selected, hover, tool, why, onClick, onHover }: { i: number; plot: CityPlot; gx: number; gy: number; pal: Palette; drawArgs: { pal: Palette; style: LabStyle; glow: string }; selected: boolean; hover: boolean; tool: Tool | null; why: string | null; onClick: () => void; onHover: (on: boolean) => void }) {
  const diamond = quad(gx, gy, gx + 3, gy + 3);
  const [cx, cy] = p(gx + 1.5, gy + 1.5);
  const placing = !!tool && plot.kind === "empty";
  return (
    <g
      className={`cityplot cityplot-${plot.kind}${selected ? " is-selected" : ""}${placing ? (why ? " is-blocked" : " is-ok") : ""}`}
      onClick={onClick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      role="button"
      tabIndex={0}
      aria-label={plotName(plot, i)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onClick())}
    >
      <title>{placing && why ? why : plotName(plot, i)}</title>
      <polygon className="plot-ground" points={diamond} fill={plot.kind === "locked" || plot.kind === "forsale" ? shade(pal.ground, 0.9) : shade(pal.pad, 1.08)} />
      {plot.kind === "empty" && !placing && (
        <g className="plot-plus" transform={`translate(${cx} ${cy})`}>
          <ellipse rx="18" ry="9" />
          <path d="M-6 0 H6 M0 -3.2 V3.2" />
        </g>
      )}
      {placing && <polygon className="plot-place" points={diamond} />}
      {plot.kind === "forsale" && (
        <g>
          <polygon points={diamond} fill="none" stroke="#8a6a2a" strokeWidth="1.5" strokeDasharray="2 6" />
          <g transform={`translate(${cx} ${cy})`}>
            <line x1="0" y1="2" x2="0" y2="-24" stroke="#1a1714" strokeWidth="3" />
            <rect x="-30" y="-44" width="60" height="21" rx="2" fill="#2a2214" stroke="#d0a020" />
            <text x="0" y="-29.5" textAnchor="middle" className="sign-text">FOR SALE</text>
            <text x="0" y="20" textAnchor="middle" className="price-text">{plot.price}</text>
          </g>
        </g>
      )}
      {plot.kind === "locked" && (
        <g>
          {/* concrete barriers where the lab will be */}
          {[0.6, 1.5, 2.4].map((t) =>
            (i + Math.round(t * 10)) % 3 ? null : <Box key={t} x0={gx + t - 0.25} y0={gy + 2.6} x1={gx + t + 0.25} y1={gy + 2.8} h={5} color="#55575a" />,
          )}
          {(i * 5) % 3 === 0 && <Tree x={gx + 1.1} y={gy + 1.4} kind={pal.tree} s={0.9} />}
        </g>
      )}
      {plot.kind === "building" && ART[plot.art].draw({ gx, gy, tier: plot.tier, size: plot.size ?? 0, progress: plot.progress, ...drawArgs })}
      {(selected || (hover && plot.kind !== "locked")) && <polygon points={diamond} className={selected ? "plot-sel" : "plot-hover"} />}
    </g>
  );
}

function BadgePill({ badge, y }: { badge: Badge; y: number }) {
  const w = Math.max(30, badge.text.length * 6.4 + 18);
  return (
    <g transform={`translate(0 ${y})`}>
      <g className={`badge badge-${badge.tone}`}>
        <rect x={-w / 2} y="-10" width={w} height="20" rx="2" />
        {badge.progress !== undefined && <rect x={-w / 2 + 3} y="6" width={Math.max(0, Math.min(1, badge.progress)) * (w - 6)} height="2" className="badge-bar" />}
        <text x="0" y="4" textAnchor="middle">{badge.text}</text>
        <path d="M-4 10 L0 15 L4 10" />
      </g>
    </g>
  );
}

function NameTag({ text }: { text: string }) {
  const w = text.length * 7 + 20;
  return (
    <g className="nametag">
      <rect x={-w / 2} y="-12" width={w} height="22" rx="2" />
      <text x="0" y="3.5" textAnchor="middle">{text}</text>
    </g>
  );
}

function plotName(plot: CityPlot, i: number): string {
  switch (plot.kind) {
    case "building":
      return `Plot ${i + 1}: ${plot.label}`;
    case "empty":
      return `Plot ${i + 1}: empty, build here`;
    case "forsale":
      return `Plot ${i + 1}: for sale, ${plot.price}`;
    case "locked":
      return `Plot ${i + 1}: not for sale yet`;
  }
}
