// The city: an isometric town with your campus in the middle. Your plots sit on a grid of campus
// paths; around them the town goes on (houses, shops, parks, water), with cars on the roads and
// people on the paths. Drag to pan, scroll or pinch to zoom, click a building to open it.
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { climateOf, hasWater, lotAt, PALETTES, rng, hash, type Lot, type Palette } from "./terrain";
import { ART, type Art } from "./art";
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

interface Props {
  city: string; // seeds the town and picks its climate
  cols: number;
  rows: number;
  plots: CityPlot[];
  selected: number | null;
  onSelect: (plot: number) => void;
  onBackground: () => void;
  tool: Tool | null;
  label: string;
}

const M = 3; // blocks of town around the campus on each side

/* ---------------- trees and small things ---------------- */

function Tree({ x, y, kind, s = 1, snow }: { x: number; y: number; kind: Palette["tree"]; s?: number; snow?: boolean }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(${s})`}>
      <ellipse rx="8" ry="3.5" fill="rgba(0,0,0,0.22)" />
      {kind === "round" && (
        <>
          <rect x="-1.5" y="-11" width="3" height="11" fill="#6a4f33" />
          <circle cy="-18" r="9.5" fill="#3f8a4c" />
          <circle cx="-3.5" cy="-21" r="5.5" fill="#56a35d" />
        </>
      )}
      {kind === "pine" && (
        <>
          <rect x="-1.5" y="-6" width="3" height="6" fill="#5a4630" />
          <polygon points="0,-34 -9,-12 9,-12" fill="#2f6b4a" />
          <polygon points="0,-38 -6,-22 6,-22" fill="#367a54" />
          {snow && <polygon points="0,-38 -3.5,-29 3.5,-29" fill="#fbfdff" />}
          {snow && <polygon points="-9,-12 -5,-15 0,-13 5,-15 9,-12" fill="#f4f8fb" />}
        </>
      )}
      {kind === "palm" && (
        <>
          <path d="M0 0 Q3 -14 1 -26" stroke="#8a6a44" strokeWidth="2.6" fill="none" />
          {[-60, -20, 20, 60, 160, 200].map((a) => (
            <path key={a} d="M1 -26 q8 -4 14 2" transform={`rotate(${a} 1 -26)`} stroke="#3f9a52" strokeWidth="3" fill="none" strokeLinecap="round" />
          ))}
        </>
      )}
      {kind === "cactus" && (
        <g fill="#5f9a55">
          <rect x="-2.5" y="-18" width="5" height="18" rx="2.5" />
          <rect x="-8" y="-13" width="4" height="8" rx="2" />
          <rect x="4" y="-15" width="4" height="7" rx="2" />
          <rect x="-8" y="-7" width="8" height="3" />
          <rect x="1" y="-10" width="7" height="3" />
        </g>
      )}
    </g>
  );
}

/** A house with a pitched roof, ridge running along x. */
function House({ x0, y0, x1, y1, h, wall, roof }: { x0: number; y0: number; x1: number; y1: number; h: number; wall: string; roof: string }) {
  const ym = (y0 + y1) / 2;
  const r = 9;
  return (
    <g>
      <polygon points={quad(x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1)} fill="rgba(0,0,0,0.18)" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={wall} />
      <polygon points={pts([p(x0, y0, h), p(x1, y0, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={shade(roof, 0.8)} />
      <polygon points={pts([p(x1, y0, h), p(x1, y1, h), p(x1, ym, h + r)])} fill={shade(wall, 0.7)} />
      <polygon points={pts([p(x0, y1, h), p(x1, y1, h), p(x1, ym, h + r), p(x0, ym, h + r)])} fill={roof} />
      {(() => {
        const [dx, dy] = p((x0 + x1) / 2, y1, 0);
        return <rect x={dx - 2} y={dy - 8} width="4" height="7" fill={shade(wall, 0.45)} />;
      })()}
    </g>
  );
}

function Car({ x, y, along, color }: { x: number; y: number; along: "x" | "y"; color: string }) {
  const [a, b] = along === "x" ? [0.55, 0.3] : [0.3, 0.55];
  return (
    <g>
      <Box x0={x} y0={y} x1={x + a} y1={y + b} h={4} color={color} />
      <Box x0={x + (along === "x" ? 0.12 : 0.05)} y0={y + (along === "x" ? 0.05 : 0.12)} x1={x + a - (along === "x" ? 0.15 : 0.05)} y1={y + b - (along === "x" ? 0.05 : 0.15)} z0={4} h={3} color="#cfe3ef" />
    </g>
  );
}

const CAR_COLORS = ["#d64545", "#3b6fd1", "#f2f2f2", "#2c2c2c", "#e2b33c", "#4caf86", "#9a9fa5"];

/* ---------------- town blocks ---------------- */

function Block({ lot, bx, by, pal, seed, snow }: { lot: Lot; bx: number; by: number; pal: Palette; seed: number; snow: boolean }) {
  const r = rng(seed);
  const ox = bx * 4 + 1, oy = by * 4 + 1; // the block's corner cell; it is 3×3 cells
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const items: { d: number; el: ReactElement }[] = [];
  const add = (d: number, el: ReactElement) => items.push({ d, el });
  let ground: ReactElement | null = null;
  switch (lot) {
    case "water":
      return null; // drawn with the shore
    case "houses": {
      const spots: [number, number][] = [[0.15, 0.15], [1.65, 0.15], [0.15, 1.65], [1.65, 1.65]];
      spots.forEach(([sx, sy], i) => {
        if (r() < 0.12) {
          add(sx + sy + 1, <Tree key={i} x={ox + sx + 0.6} y={oy + sy + 0.6} kind={pal.tree} snow={snow} />);
          return;
        }
        const w = 0.95 + r() * 0.25;
        add(sx + sy, <House key={i} x0={ox + sx} y0={oy + sy} x1={ox + sx + w} y1={oy + sy + 1.05} h={11 + r() * 6} wall={pick(pal.walls)} roof={pick(pal.roofs)} />);
      });
      if (r() < 0.7) add(3.2, <Tree key="t" x={ox + 2.85} y={oy + 2.85} kind={pal.tree} s={0.7} snow={snow} />);
      break;
    }
    case "apartments": {
      const two = r() < 0.6;
      const boxes: [number, number, number, number][] = two ? [[0.2, 0.2, 1.4, 2.8], [1.7, 0.2, 2.8, 2.8]] : [[0.3, 0.3, 2.7, 2.7]];
      boxes.forEach(([x0, y0, x1, y1], i) => {
        const h = 26 + r() * 22;
        add(x0 + y0, (
          <g key={i}>
            <polygon points={quad(ox + x0 - 0.1, oy + y0 - 0.1, ox + x1 + 0.1, oy + y1 + 0.1)} fill="rgba(0,0,0,0.2)" />
            <Box x0={ox + x0} y0={oy + y0} x1={ox + x1} y1={oy + y1} h={h} color={pick(pal.walls)} windows={Math.round(h / 10)} glass="rgba(80,110,140,0.55)" />
            <Box x0={ox + x0 + 0.3} y0={oy + y0 + 0.3} x1={ox + x0 + 0.7} y1={oy + y0 + 0.7} z0={h} h={6} color="#9aa3aa" />
          </g>
        ));
      });
      break;
    }
    case "shops": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.walk} opacity="0.75" />;
      [0, 1, 2].forEach((i) => {
        const x0 = ox + 0.1 + i, y0 = oy + 1.4;
        const c = pick(["#e06a4f", "#3f7cc4", "#e2b33c", "#4caf86", "#8a6fb0", "#d65d8a"]);
        add(i + 1.4, (
          <g key={i}>
            <Box x0={x0} y0={y0} x1={x0 + 0.85} y1={oy + 2.7} h={13 + r() * 5} color={pick(pal.walls)} />
            <polygon points={pts([p(x0, oy + 2.7, 9), p(x0 + 0.85, oy + 2.7, 9), p(x0 + 0.85, oy + 2.95, 6), p(x0, oy + 2.95, 6)])} fill={c} />
          </g>
        ));
      });
      for (let i = 0; i < 3; i++) if (r() < 0.6) add(0.5 + i, <Car key={`c${i}`} x={ox + 0.2 + i * 0.95} y={oy + 0.35} along="y" color={pick(CAR_COLORS)} />);
      break;
    }
    case "tower": {
      const h = 70 + r() * 70;
      const c = pick(["#7f97ab", "#5d7389", "#9fb3c2", "#6b7d8c", "#b7c4cc"]);
      add(1, (
        <g key="tw">
          <polygon points={quad(ox + 0.3, oy + 0.3, ox + 2.9, oy + 2.9)} fill="rgba(0,0,0,0.22)" />
          <Box x0={ox + 0.5} y0={oy + 0.5} x1={ox + 2.5} y1={oy + 2.5} h={h} color={c} windows={Math.round(h / 9)} glass="rgba(220,240,255,0.7)" />
          <line x1={p(ox + 1.5, oy + 1.5, h)[0]} y1={p(ox + 1.5, oy + 1.5, h)[1]} x2={p(ox + 1.5, oy + 1.5, h + 18)[0]} y2={p(ox + 1.5, oy + 1.5, h + 18)[1]} stroke="#59636b" strokeWidth="2" />
          <circle cx={p(ox + 1.5, oy + 1.5, h + 18)[0]} cy={p(ox + 1.5, oy + 1.5, h + 18)[1]} r="2.2" fill="#ff5a4a" className="blink" />
        </g>
      ));
      break;
    }
    case "park": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={shade(pal.grass, 1.12)} />;
      const [cx, cy] = p(ox + 1.9, oy + 1.2);
      add(-1, <ellipse key="pond" cx={cx} cy={cy} rx="26" ry="12" fill={pal.water} stroke={shade(pal.water, 1.3)} strokeWidth="2" />);
      add(-1, <path key="path" d={`M${p(ox, oy + 2.4)[0]},${p(ox, oy + 2.4)[1]} Q${p(ox + 1.2, oy + 2)[0]},${p(ox + 1.2, oy + 2)[1]} ${p(ox + 3, oy + 2.8)[0]},${p(ox + 3, oy + 2.8)[1]}`} stroke={pal.walk} strokeWidth="5" fill="none" />);
      for (let i = 0; i < 5; i++) {
        const tx = 0.3 + r() * 2.4, ty = 0.3 + r() * 2.4;
        if (Math.abs(tx - 1.9) < 0.7 && Math.abs(ty - 1.2) < 0.6) continue;
        add(tx + ty, <Tree key={i} x={ox + tx} y={oy + ty} kind={pal.tree} s={0.8 + r() * 0.3} snow={snow} />);
      }
      break;
    }
    case "forest":
      for (let i = 0; i < 9; i++) {
        const tx = 0.2 + r() * 2.6, ty = 0.2 + r() * 2.6;
        add(tx + ty, <Tree key={i} x={ox + tx} y={oy + ty} kind={pal.tree === "cactus" ? "cactus" : pal.tree === "palm" ? "palm" : pal.tree} s={0.8 + r() * 0.4} snow={snow} />);
      }
      break;
    case "field": {
      const crops = pal.tree === "cactus" ? ["#c9ad74", "#bfa268"] : ["#a7c063", "#c7b860"];
      ground = (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <polygon key={i} points={quad(ox, oy + i * 0.5, ox + 3, oy + i * 0.5 + 0.5)} fill={crops[i % 2]} />
          ))}
        </g>
      );
      if (pal.tree === "cactus") for (let i = 0; i < 3; i++) add(i, <Tree key={i} x={ox + 0.4 + r() * 2.2} y={oy + 0.4 + r() * 2.2} kind="cactus" s={0.8} />);
      else {
        // a barn
        add(1, <House key="barn" x0={ox + 0.3} y0={oy + 0.3} x1={ox + 1.3} y1={oy + 1.1} h={14} wall="#a8473a" roof="#5b5f63" />);
      }
      break;
    }
    case "parking": {
      ground = (
        <g>
          <polygon points={quad(ox + 0.1, oy + 0.1, ox + 2.9, oy + 2.9)} fill="#70767b" />
          {[0.8, 1.5, 2.2].map((y) => {
            const a = p(ox + 0.3, oy + y), b = p(ox + 2.7, oy + y);
            return <line key={y} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#e8e8e8" strokeWidth="1" strokeDasharray="3 6" />;
          })}
        </g>
      );
      for (let i = 0; i < 7; i++) if (r() < 0.65) add(i * 0.4, <Car key={i} x={ox + 0.3 + (i % 4) * 0.62} y={oy + (i < 4 ? 0.4 : 1.7)} along="y" color={pick(CAR_COLORS)} />);
      break;
    }
    case "plaza": {
      ground = <polygon points={quad(ox, oy, ox + 3, oy + 3)} fill={pal.walk} />;
      const [fx, fy] = p(ox + 1.5, oy + 1.5);
      add(1.5, (
        <g key="fountain">
          <ellipse cx={fx} cy={fy} rx="22" ry="11" fill="#9aa4ab" />
          <ellipse cx={fx} cy={fy - 2} rx="18" ry="9" fill={pal.water} />
          <rect x={fx - 2} y={fy - 16} width="4" height="14" fill="#c0c7cc" />
          <circle cx={fx} cy={fy - 18} r="4" fill="rgba(220,240,255,0.8)" className="spray" />
        </g>
      ));
      add(0.4, <Tree key="a" x={ox + 0.4} y={oy + 0.4} kind={pal.tree} snow={snow} s={0.8} />);
      add(5, <Tree key="b" x={ox + 2.6} y={oy + 2.6} kind={pal.tree} snow={snow} s={0.8} />);
      break;
    }
  }
  items.sort((a, b) => a.d - b.d);
  return (
    <g className="town-block">
      {ground}
      {items.map((i) => i.el)}
    </g>
  );
}

/* ---------------- the city ---------------- */

export function CityView({ city, cols, rows, plots, selected, onSelect, onBackground, tool, label }: Props) {
  const climate = climateOf(city);
  const pal = PALETTES[climate];
  const snow = climate === "snow";
  const water = hasWater(climate, city) ? rows + M - 1 : null;
  const X0 = -4 * M, Y0 = -4 * M, X1 = 4 * (cols + M) + 1, Y1 = 4 * (rows + M) + 1;
  const shoreY = water !== null ? 4 * water + 1 : Y1;
  const [hover, setHover] = useState<number | null>(null);

  // Everything that never changes for this town, made once.
  const town = useMemo(() => {
    const ground = (
      <g>
        <polygon points={pts([p(X1, Y0), p(X1, Y1), p(X1, Y1, -26), p(X1, Y0, -26)])} fill={pal.edge} />
        <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, -26), p(X0, Y1, -26)])} fill={pal.edge2} />
        <polygon points={quad(X0, Y0, X1, Y1)} fill={pal.grass} />
        {/* soft patches */}
        {Array.from({ length: 14 }, (_, i) => {
          const r = rng(hash(`${city}:patch:${i}`));
          const [cx, cy] = p(X0 + r() * (X1 - X0), Y0 + r() * (shoreY - Y0));
          return <ellipse key={i} cx={cx} cy={cy} rx={40 + r() * 70} ry={20 + r() * 35} fill={pal.grass2} opacity="0.7" />;
        })}
        {water !== null && (
          <g>
            <polygon points={quad(X0, shoreY, X1, Y1)} fill={pal.water} />
            <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, -26), p(X0, Y1, -26)])} fill={shade(pal.water, 0.6)} />
            <polygon points={pts([p(X1, shoreY), p(X1, Y1), p(X1, Y1, -26), p(X1, shoreY, -26)])} fill={shade(pal.water, 0.7)} />
            <polygon points={quad(X0, shoreY - 0.25, X1, shoreY + 0.15)} fill={snow ? "#f4f8fa" : "#e7d7a8"} />
            {Array.from({ length: 10 }, (_, i) => {
              const r = rng(hash(`${city}:wave:${i}`));
              const x = X0 + 2 + r() * (X1 - X0 - 4), y = shoreY + 0.8 + r() * (Y1 - shoreY - 1.4);
              const a = p(x, y), b = p(x + 0.8, y);
              return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" strokeLinecap="round" className="wave" style={{ animationDelay: `${-i * 0.7}s` }} />;
            })}
            {(() => {
              const y = shoreY + (Y1 - shoreY) / 2;
              const a = p(X0, y), b = p(X1, y);
              return (
                <g>
                  <g>
                    <polygon points="-10,0 10,0 6,5 -6,5" fill="#f4f4f4" />
                    <rect x="-3" y="-6" width="7" height="6" fill="#d64545" />
                    <animateMotion dur="70s" repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
                  </g>
                </g>
              );
            })()}
          </g>
        )}
      </g>
    );

    // roads, with sidewalks and lane markings
    const roads: ReactElement[] = [];
    const marks: ReactElement[] = [];
    const walks: ReactElement[] = [];
    const inCampusX = (k: number) => k > 0 && k < cols;
    const inCampusY = (j: number) => j > 0 && j < rows;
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
    // inside the campus, the streets are paths
    const paths: ReactElement[] = [];
    for (let k = 1; k < cols; k++) paths.push(<polygon key={`pv${k}`} points={quad(4 * k - 0.12, 0.88, 4 * k + 1.12, 4 * rows + 0.12)} />);
    for (let j = 1; j < rows; j++) paths.push(<polygon key={`ph${j}`} points={quad(0.88, 4 * j - 0.12, 4 * cols + 0.12, 4 * j + 1.12)} />);
    void inCampusX;
    void inCampusY;

    const streets = (
      <g>
        <g fill={pal.walk}>{walks}</g>
        <g fill={pal.road}>{roads}</g>
        <g stroke="rgba(255,236,170,0.7)" strokeWidth="1.2" strokeDasharray="7 9">{marks}</g>
        {/* the campus grounds */}
        <polygon points={quad(0.6, 0.6, 4 * cols + 0.4, 4 * rows + 0.4)} fill={pal.lawn} />
        <g fill={shade(pal.walk, 1.05)}>{paths}</g>
        <polygon points={quad(0.62, 0.62, 4 * cols + 0.38, 4 * rows + 0.38)} fill="none" stroke={shade(pal.lawn, 0.62)} strokeWidth="3" strokeDasharray="1 5" strokeLinecap="round" />
      </g>
    );

    // cars driving off into the distance along the town's roads (not through campus)
    const cars: ReactElement[] = [];
    let n = 0;
    for (let k = -M; k <= cols + M; k++) {
      if (k > 0 && k < cols) continue;
      const r = rng(hash(`${city}:carv:${k}`));
      for (let c = 0; c < 2; c++) {
        const lane = c === 0 ? 0.2 : 0.55;
        const a = p(4 * k + lane, Y0), b = p(4 * k + lane, shoreY - 1);
        const [from, to] = c === 0 ? [a, b] : [b, a];
        cars.push(
          <g key={n++}>
            <Car x={0} y={0} along="y" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} />
            <animateMotion dur={`${22 + r() * 18}s`} begin={`${-r() * 30}s`} repeatCount="indefinite" path={`M${from[0]},${from[1]} L${to[0]},${to[1]}`} />
          </g>,
        );
      }
    }
    for (let j = -M; j <= rows + M; j++) {
      if ((j > 0 && j < rows) || 4 * j >= shoreY) continue;
      const r = rng(hash(`${city}:carh:${j}`));
      for (let c = 0; c < 2; c++) {
        const lane = c === 0 ? 0.55 : 0.2;
        const a = p(X0, 4 * j + lane), b = p(X1 - 1, 4 * j + lane);
        const [from, to] = c === 0 ? [a, b] : [b, a];
        cars.push(
          <g key={n++}>
            <Car x={0} y={0} along="x" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} />
            <animateMotion dur={`${24 + r() * 20}s`} begin={`${-r() * 30}s`} repeatCount="indefinite" path={`M${from[0]},${from[1]} L${to[0]},${to[1]}`} />
          </g>,
        );
      }
    }

    // people walking the campus paths
    const walkers = Array.from({ length: Math.min(10, cols + rows + 2) }, (_, i) => {
      const vertical = i % 2 === 0;
      const k = 1 + (i % Math.max(1, (vertical ? cols : rows) - 1));
      const lane = 4 * k + (i % 3 === 0 ? 0.25 : 0.75);
      const len = vertical ? 4 * rows + 1 : 4 * cols + 1;
      const a = vertical ? p(lane, 0.8) : p(0.8, lane);
      const b = vertical ? p(lane, len - 0.8) : p(len - 0.8, lane);
      const path = i % 4 < 2 ? `M${a[0]},${a[1]} L${b[0]},${b[1]} L${a[0]},${a[1]}` : `M${b[0]},${b[1]} L${a[0]},${a[1]} L${b[0]},${b[1]}`;
      return (
        <g key={`w${i}`}>
          <circle r="2.6" cy="-8" fill="#f0d2b0" />
          <rect x="-2.3" y="-5.5" width="4.6" height="6.5" rx="2" fill={["#e8d9b5", "#3f7cc4", "#e06a4f", "#4caf86", "#2c2c2c"][i % 5]} />
          <animateMotion dur={`${36 + ((i * 13) % 25)}s`} begin={`${-i * 5}s`} repeatCount="indefinite" path={path} />
        </g>
      );
    });

    // town blocks, grouped by how far back they sit (bx + by), so buildings overlap the right way
    const byDepth = new Map<number, ReactElement[]>();
    for (let by = -M; by < rows + M; by++)
      for (let bx = -M; bx < cols + M; bx++) {
        if (bx >= 0 && bx < cols && by >= 0 && by < rows) continue;
        const ring = Math.max(bx < 0 ? -bx : bx >= cols ? bx - cols + 1 : 0, by < 0 ? -by : by >= rows ? by - rows + 1 : 0);
        const lot = lotAt(city, climate, bx, by, ring, water);
        if (lot === "water") continue;
        const d = bx + by;
        if (!byDepth.has(d)) byDepth.set(d, []);
        byDepth.get(d)!.push(<Block key={`${bx},${by}`} lot={lot} bx={bx} by={by} pal={pal} seed={hash(`${city}:${bx}:${by}:lot`)} snow={snow} />);
      }

    // clouds drifting over
    const clouds = Array.from({ length: 4 }, (_, i) => {
      const r = rng(hash(`${city}:cloud:${i}`));
      const y = Y0 + r() * (Y1 - Y0);
      const a = p(X0 - 6, y, 160), b = p(X1 + 6, y, 160);
      return (
        <g key={i} className="cloud" opacity={0.75}>
          <ellipse rx="46" ry="16" fill="#fff" />
          <ellipse cx="-26" cy="4" rx="28" ry="11" fill="#fff" />
          <ellipse cx="28" cy="5" rx="30" ry="11" fill="#fff" />
          <ellipse cy="150" rx="60" ry="22" fill="rgba(0,0,0,0.07)" />
          <animateMotion dur={`${120 + r() * 80}s`} begin={`${-r() * 200}s`} repeatCount="indefinite" path={`M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
        </g>
      );
    });

    return { ground, streets, cars, walkers, byDepth, clouds };
  }, [city, cols, rows]);

  // zoom and pan
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  useEffect(() => {
    const el = wrap.current!;
    const svg = select(svgRef.current!);
    const [wx0] = p(X0, Y1), [wx1] = p(X1, Y0);
    const wy0 = p(X0, Y0)[1] - 220, wy1 = p(X1, Y1)[1] + 60;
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
    // start looking at the campus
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
  }, [city, cols, rows]);

  // plots, grouped by depth too
  const plotEls = new Map<number, ReactElement[]>();
  plots.forEach((plot, i) => {
    const bx = i % cols, by = Math.floor(i / cols);
    const gx = bx * 4 + 1, gy = by * 4 + 1;
    const why = tool ? tool.check(i) : null;
    const el = (
      <PlotTile
        key={`plot${i}`}
        i={i}
        plot={plot}
        gx={gx}
        gy={gy}
        pal={pal}
        selected={selected === i}
        hover={hover === i}
        tool={tool}
        why={why}
        onClick={() => onSelect(i)}
        onHover={(on) => setHover((h) => (on ? i : h === i ? null : h))}
      />
    );
    const d = bx + by;
    if (!plotEls.has(d)) plotEls.set(d, []);
    plotEls.get(d)!.push(el);
  });
  const depths = [...new Set([...town.byDepth.keys(), ...plotEls.keys()])].sort((a, b) => a - b);

  // floating badges and the hovered building's name, above everything
  const overlay = plots.map((plot, i) => {
    if (plot.kind !== "building") return null;
    const gx = (i % cols) * 4 + 1, gy = Math.floor(i / cols) * 4 + 1;
    const h = ART[plot.art].height(plot.tier, plot.size ?? 0) * (plot.progress < 1 ? 0.5 : 1);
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

  // a ghost of what you're about to build
  const ghost =
    tool && hover !== null && plots[hover]?.kind === "empty"
      ? (() => {
          const gx = (hover % cols) * 4 + 1, gy = Math.floor(hover / cols) * 4 + 1;
          const why = tool.check(hover);
          return (
            <g opacity={why ? 0.35 : 0.72} pointerEvents="none">
              {ART[tool.art].draw({ gx, gy, tier: 1, size: 0, pal })}
            </g>
          );
        })()
      : null;

  return (
    <div className={`cityview${tool ? " is-placing" : ""}`} ref={wrap} style={{ "--sky": climate === "snow" ? "#cfdde6" : climate === "desert" ? "#e9d9b8" : "#a9d3ea" } as React.CSSProperties}>
      <svg
        ref={svgRef}
        className="city-svg"
        role="img"
        aria-label={label}
        onClick={(e) => !(e.target as Element).closest(".cityplot") && onBackground()}
      >
        <g transform={view.toString()}>
          {town.ground}
          {town.streets}
          {town.cars}
          {town.walkers}
          {depths.map((d) => (
            <g key={d}>
              {town.byDepth.get(d)}
              {plotEls.get(d)}
            </g>
          ))}
          {ghost}
          {overlay}
          {town.clouds}
        </g>
      </svg>
      <div className="city-zoom-btns">
        <button aria-label="Zoom in" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1.3)}>+</button>
        <button aria-label="Zoom out" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1 / 1.3)}>−</button>
      </div>
    </div>
  );
}

function PlotTile({ i, plot, gx, gy, pal, selected, hover, tool, why, onClick, onHover }: { i: number; plot: CityPlot; gx: number; gy: number; pal: Palette; selected: boolean; hover: boolean; tool: Tool | null; why: string | null; onClick: () => void; onHover: (on: boolean) => void }) {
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
      <polygon className="plot-ground" points={diamond} fill={plot.kind === "locked" ? pal.grass2 : plot.kind === "forsale" ? shade(pal.grass, 1.08) : shade(pal.lawn, 0.94)} />
      {plot.kind === "empty" && !placing && (
        <g className="plot-plus" transform={`translate(${cx} ${cy})`}>
          <ellipse rx="18" ry="9" />
          <path d="M-6 0 H6 M0 -3.2 V3.2" />
        </g>
      )}
      {placing && <polygon className="plot-place" points={diamond} />}
      {plot.kind === "forsale" && (
        <g>
          <polygon points={diamond} fill="none" stroke="#b88a3a" strokeWidth="2" strokeDasharray="2 6" />
          <g transform={`translate(${cx} ${cy})`}>
            <line x1="0" y1="2" x2="0" y2="-24" stroke="#6d5330" strokeWidth="3" />
            <rect x="-30" y="-44" width="60" height="21" rx="3" fill="#f2c94c" stroke="#8a6a2a" />
            <text x="0" y="-29.5" textAnchor="middle" className="sign-text">FOR SALE</text>
            <text x="0" y="20" textAnchor="middle" className="price-text">{plot.price}</text>
          </g>
        </g>
      )}
      {plot.kind === "locked" && (
        <g>
          {(i * 5) % 3 === 0 && <Tree x={gx + 1.1} y={gy + 1.6} kind={pal.tree} s={0.9} snow={pal.tree === "pine"} />}
          {(i * 7) % 4 === 1 && <Tree x={gx + 2.2} y={gy + 0.9} kind={pal.tree} s={0.75} snow={pal.tree === "pine"} />}
          {(i * 3) % 5 === 2 && <Tree x={gx + 0.8} y={gy + 0.7} kind={pal.tree} s={0.8} snow={pal.tree === "pine"} />}
        </g>
      )}
      {plot.kind === "building" && ART[plot.art].draw({ gx, gy, tier: plot.tier, size: plot.size ?? 0, progress: plot.progress, pal })}
      {(selected || (hover && plot.kind !== "locked")) && <polygon points={diamond} className={selected ? "plot-sel" : "plot-hover"} />}
    </g>
  );
}

function BadgePill({ badge, y }: { badge: Badge; y: number }) {
  const w = Math.max(30, badge.text.length * 6.4 + 18);
  return (
    <g transform={`translate(0 ${y})`}>
    <g className={`badge badge-${badge.tone}`}>
      <rect x={-w / 2} y="-10" width={w} height="20" rx="10" />
      {badge.progress !== undefined && <rect x={-w / 2 + 3} y="6" width={Math.max(0, Math.min(1, badge.progress)) * (w - 6)} height="2.5" rx="1.2" className="badge-bar" />}
      <text x="0" y="4" textAnchor="middle">{badge.text}</text>
      <path d={`M-4 10 L0 15 L4 10`} />
    </g>
    </g>
  );
}

function NameTag({ text }: { text: string }) {
  const w = text.length * 7 + 20;
  return (
    <g className="nametag">
      <rect x={-w / 2} y="-12" width={w} height="22" rx="4" />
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

