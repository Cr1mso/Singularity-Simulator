// An isometric campus: plots on a grid with roads between them, buildings drawn as 3D boxes,
// people walking the roads. Used for your HQ (clickable) and for rival HQs (look only).
import { useEffect, useRef, useState } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { ART_COLORS, Emblem, type ArtType } from "./BuildingArt";

export type PlotState =
  | { kind: "building"; type: ArtType; label: string; progress: number } // progress < 1 = under construction
  | { kind: "empty" } // owned, nothing built
  | { kind: "forsale"; price: string }
  | { kind: "locked" };

interface Props {
  cols: number;
  rows: number;
  plots: PlotState[];
  selected?: number | null;
  onSelect?: (plot: number) => void;
  label?: string; // accessible name
}

const TW = 32; // half tile width
const TH = 16; // half tile height
const CELLS = 4; // each plot is 3 cells plus a 1-cell road

const HEIGHT: Record<ArtType, number> = {
  apartment: 40,
  storage: 16,
  hq: 62,
  power_plant: 40,
  ml_lab: 54,
  alignment_center: 46,
  marketing_pod: 32,
  recruiting_office: 36,
  datacenter: 26,
  law_office: 44,
  server_farm: 22,
  office: 84,
};

function p(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}
const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** An isometric box on cells [x0,x1]×[y0,y1], `h` pixels tall. */
function Box({ x0, y0, x1, y1, h, color, windows = 0 }: { x0: number; y0: number; x1: number; y1: number; h: number; color: string; windows?: number }) {
  const N = p(x0, y0), E = p(x1, y0), S = p(x1, y1), W = p(x0, y1);
  const up = (q: [number, number], z: number): [number, number] => [q[0], q[1] - z];
  const floors = Math.max(0, Math.floor(windows));
  return (
    <g>
      <polygon points={pts([W, S, up(S, h), up(W, h)])} fill={color} />
      <polygon points={pts([S, E, up(E, h), up(S, h)])} fill={shade(color, 0.72)} />
      <polygon points={pts([up(N, h), up(E, h), up(S, h), up(W, h)])} fill={shade(color, 1.25)} />
      {Array.from({ length: floors }, (_, i) => {
        const z = (h * (i + 0.6)) / (floors + 0.4);
        return (
          <g key={i} stroke="rgba(230,245,255,0.6)" strokeWidth="4" strokeDasharray="6 5">
            <line x1={W[0] + 4} y1={W[1] - z + 2} x2={S[0] - 4} y2={S[1] - z - 2} />
            <line x1={S[0] + 4} y1={S[1] - z - 2} x2={E[0] - 4} y2={E[1] - z + 2} strokeOpacity="0.7" />
          </g>
        );
      })}
    </g>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  const [sx, sy] = p(x, y);
  return (
    <g transform={`translate(${sx} ${sy}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="9" ry="4" fill="rgba(0,0,0,0.25)" />
      <rect x="-1.5" y="-12" width="3" height="12" fill="#5a4630" />
      <circle cx="0" cy="-19" r="10" fill="#2f6b45" />
      <circle cx="-4" cy="-22" r="6" fill="#3d8456" />
    </g>
  );
}

function Building({ type, gx, gy, progress }: { type: ArtType; gx: number; gy: number; progress: number }) {
  const color = ART_COLORS[type];
  const full = HEIGHT[type];
  const inset = type === "datacenter" || type === "server_farm" ? 0.2 : type === "storage" ? 0.55 : type === "apartment" ? 0.75 : type === "office" ? 0.7 : 0.4;
  const x0 = gx + inset, y0 = gy + inset, x1 = gx + 3 - inset, y1 = gy + 3 - inset;
  if (progress < 1) {
    const h = Math.max(4, full * progress);
    const top = full + 10;
    const corners = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)];
    const crane = p(x1 - 0.2, y0 + 0.2);
    return (
      <g>
        <Box x0={x0} y0={y0} x1={x1} y1={y1} h={h} color={shade(color, 0.85)} />
        <g stroke="#c8a45a" strokeWidth="1.4" fill="none" opacity="0.9">
          {corners.map(([x, y], i) => (
            <line key={i} x1={x} y1={y} x2={x} y2={y - top} />
          ))}
          <polygon points={pts(corners.map(([x, y]) => [x, y - top]))} />
          <polygon points={pts(corners.map(([x, y]) => [x, y - top / 2]))} strokeDasharray="3 3" />
          <line x1={crane[0]} y1={crane[1] - top} x2={crane[0]} y2={crane[1] - top - 40} strokeWidth="2.4" />
          <line x1={crane[0] - 50} y1={crane[1] - top - 36} x2={crane[0] + 22} y2={crane[1] - top - 36} strokeWidth="2.4" />
          <line x1={crane[0] - 40} y1={crane[1] - top - 36} x2={crane[0] - 40} y2={crane[1] - top - 6} className="crane-cable" />
        </g>
      </g>
    );
  }
  const [rx, ry] = p((x0 + x1) / 2, (y0 + y1) / 2, full);
  const floors = type === "office" ? 6 : type === "datacenter" || type === "storage" || type === "server_farm" ? 0 : Math.round(full / 18);
  return (
    <g>
      <polygon points={pts([p(x0 - 0.15, y0 - 0.15), p(x1 + 0.15, y0 - 0.15), p(x1 + 0.15, y1 + 0.15), p(x0 - 0.15, y1 + 0.15)])} fill="rgba(0,0,0,0.25)" />
      <Box x0={x0} y0={y0} x1={x1} y1={y1} h={full} color={color} windows={floors} />
      {(type === "datacenter" || type === "server_farm") && (
        <g>
          {[0.6, 1.3, 2.0].map((t) => {
            const [fx, fy] = p(x0 + t, y0 + 0.9, full);
            return <ellipse key={t} cx={fx} cy={fy} rx="9" ry="4.5" fill="#3d4954" stroke="#7f8f9c" />;
          })}
        </g>
      )}
      {type === "power_plant" && (
        <g>
          {(() => {
            const [tx, ty] = p(x0 + 0.5, y0 + 0.6, full);
            return (
              <g transform={`translate(${tx} ${ty})`}>
                <path d="M-12 0 Q-8 -22 -10 -40 H10 Q8 -22 12 0 Z" fill="#d8d2c2" stroke="#9c9480" />
                <ellipse cx="0" cy="-40" rx="10" ry="3.5" fill="#6d675a" />
                <circle cx="2" cy="-52" r="7" fill="rgba(255,255,255,0.55)" className="steam" />
                <circle cx="-4" cy="-62" r="9" fill="rgba(255,255,255,0.35)" className="steam s2" />
              </g>
            );
          })()}
        </g>
      )}
      {type !== "datacenter" && type !== "office" && type !== "server_farm" && (
        <g transform={`translate(${rx} ${ry - 18})`}>
          <rect x="-16" y="-14" width="32" height="28" rx="3" fill="rgba(0,0,0,0.35)" />
          <line x1="-10" y1="14" x2="-10" y2="20" stroke="#3a3a3a" strokeWidth="2" />
          <line x1="10" y1="14" x2="10" y2="20" stroke="#3a3a3a" strokeWidth="2" />
          <g transform="translate(-60 -20)">
            <Emblem type={type} />
          </g>
        </g>
      )}
    </g>
  );
}

export function Campus({ cols, rows, plots, selected = null, onSelect, label }: Props) {
  const clickable = !!onSelect;
  const GW = cols * CELLS + 1;
  const GH = rows * CELLS + 1;
  const minX = p(0, GH)[0] - 30, maxX = p(GW, 0)[0] + 30;
  const minY = -130, maxY = p(GW, GH)[1] + 30;

  // roads every 4th cell
  const roads: JSX.Element[] = [];
  for (let i = 0; i <= cols; i++) {
    const x = i * CELLS;
    roads.push(<polygon key={`v${i}`} points={pts([p(x, 0), p(x + 1, 0), p(x + 1, GH), p(x, GH)])} />);
  }
  for (let j = 0; j <= rows; j++) {
    const y = j * CELLS;
    roads.push(<polygon key={`h${j}`} points={pts([p(0, y), p(GW, y), p(GW, y + 1), p(0, y + 1)])} />);
  }

  // plots, back to front so nearer buildings cover farther ones
  const order = plots.map((_, i) => i).sort((a, b) => (a % cols) + Math.floor(a / cols) - ((b % cols) + Math.floor(b / cols)));

  // walkers loop along a few roads
  const walkers = Array.from({ length: Math.min(8, cols + rows) }, (_, i) => {
    const vertical = i % 2 === 0;
    const k = (i * 7) % ((vertical ? cols : rows) + 1);
    const lane = k * CELLS + (i % 3 === 0 ? 0.3 : 0.7);
    const a = vertical ? p(lane, 0) : p(0, lane);
    const b = vertical ? p(lane, GH) : p(GW, lane);
    const path = i % 4 < 2 ? `M${a[0]},${a[1]} L${b[0]},${b[1]} L${a[0]},${a[1]}` : `M${b[0]},${b[1]} L${a[0]},${a[1]} L${b[0]},${b[1]}`;
    return { path, dur: 40 + ((i * 13) % 25), color: ["#e8d9b5", "#9fc3e6", "#e6a39f", "#b9e0b0"][i % 4], begin: -i * 5 };
  });

  // scroll or pinch to zoom, drag to pan, like the world map
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  useEffect(() => {
    const svg = select(svgRef.current!);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 4])
      .extent([
        [minX, minY],
        [maxX, maxY],
      ])
      .translateExtent([
        [minX, minY],
        [maxX, maxY],
      ])
      .on("zoom", (e) => setView(e.transform));
    svg.call(z);
    zoomRef.current = z;
    return () => {
      svg.on(".zoom", null);
    };
  }, [minX, minY, maxX, maxY]);
  const zoomBy = (k: number) => zoomRef.current && select(svgRef.current!).call(zoomRef.current.scaleBy, k);

  return (
    <div className="campus-zoom">
    <svg ref={svgRef} className="campus-svg" viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={label}>
      <g transform={view.toString()}>
      {/* ground */}
      <polygon points={pts([p(-1, -1), p(GW + 1, -1), p(GW + 1, GH + 1), p(-1, GH + 1)])} fill="#24402d" />
      <polygon points={pts([p(GW + 1, -1), p(GW + 1, GH + 1), p(GW + 1, GH + 1, -14), p(GW + 1, -1, -14)])} fill="#1a2c20" />
      <polygon points={pts([p(-1, GH + 1), p(GW + 1, GH + 1), p(GW + 1, GH + 1, -14), p(-1, GH + 1, -14)])} fill="#203628" />
      <g fill="#3a4246">{roads}</g>
      <g stroke="rgba(230,220,180,0.25)" strokeWidth="1" strokeDasharray="6 8">
        {Array.from({ length: cols + 1 }, (_, i) => {
          const a = p(i * CELLS + 0.5, 0), b = p(i * CELLS + 0.5, GH);
          return <line key={`mv${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
        {Array.from({ length: rows + 1 }, (_, j) => {
          const a = p(0, j * CELLS + 0.5), b = p(GW, j * CELLS + 0.5);
          return <line key={`mh${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
      </g>

      <g>
        {walkers.map((w, i) => (
          <g key={i}>
            <circle r="3.2" cy="-9" fill="#f0d2b0" />
            <rect x="-2.8" y="-6" width="5.6" height="8" rx="2" fill={w.color} />
            <animateMotion dur={`${w.dur}s`} repeatCount="indefinite" path={w.path} begin={`${w.begin}s`} />
          </g>
        ))}
      </g>

      {order.map((i) => {
        const plot = plots[i];
        const gx = (i % cols) * CELLS + 1;
        const gy = Math.floor(i / cols) * CELLS + 1;
        const diamond = pts([p(gx, gy), p(gx + 3, gy), p(gx + 3, gy + 3), p(gx, gy + 3)]);
        const [cx, cy] = p(gx + 1.5, gy + 1.5);
        const isSel = selected === i;
        return (
          <g
            key={i}
            className={`cplot cplot-${plot.kind} ${isSel ? "is-selected" : ""} ${clickable ? "is-clickable" : ""}`}
            onClick={clickable ? () => onSelect!(i) : undefined}
            role={clickable ? "button" : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-label={clickable ? plotName(plot, i) : undefined}
            onKeyDown={clickable ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect!(i)) : undefined}
          >
            <polygon className="cplot-ground" points={diamond} />
            {plot.kind === "empty" && (
              <g className="cplot-plus" transform={`translate(${cx} ${cy})`}>
                <ellipse rx="16" ry="8" />
                <path d="M-6 0 H6 M0 -3 V3" />
              </g>
            )}
            {plot.kind === "forsale" && (
              <g>
                <polygon points={diamond} fill="none" stroke="#a88a4e" strokeWidth="2" strokeDasharray="2 5" />
                <g transform={`translate(${cx} ${cy})`}>
                  <line x1="0" y1="0" x2="0" y2="-26" stroke="#7a6136" strokeWidth="3" />
                  <rect x="-30" y="-44" width="60" height="20" rx="2" fill="#c8a45a" />
                  <text x="0" y="-30" textAnchor="middle" className="csign">FOR SALE</text>
                  <text x="0" y="16" textAnchor="middle" className="cprice">{plot.price}</text>
                </g>
              </g>
            )}
            {plot.kind === "locked" && (i * 5) % 3 === 0 && <Tree x={gx + 1.2} y={gy + 1.6} s={0.9} />}
            {plot.kind === "locked" && (i * 7) % 4 === 1 && <Tree x={gx + 2.2} y={gy + 0.9} s={0.75} />}
            {plot.kind === "building" && (
              <>
                <title>{plot.label}</title>
                <Building type={plot.type} gx={gx} gy={gy} progress={plot.progress} />
              </>
            )}
            {isSel && <polygon points={diamond} fill="none" stroke="#e8c87a" strokeWidth="3" className="cplot-sel" />}
          </g>
        );
      })}

      {/* name tags on top of everything, only on your own campus */}
      {clickable &&
        plots.map((plot, i) => {
          if (plot.kind !== "building") return null;
          const [lx, ly] = p((i % cols) * CELLS + 4, Math.floor(i / cols) * CELLS + 4);
          return (
            <text key={i} x={lx} y={ly - 8} textAnchor="end" className="clabel">
              {plot.label}
            </text>
          );
        })}
      </g>
    </svg>
      <div className="campus-zoom-btns">
        <button className="clock-btn" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.5)}>+</button>
        <button className="clock-btn" aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(1 / 1.5)}>−</button>
      </div>
    </div>
  );
}

function plotName(plot: PlotState, i: number): string {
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
