// One campus, drawn in its own cells: plots on a road grid, a ring of houses and trees around it,
// and a road running off to the east. Buildings, houses, trees, people and trucks are drawn back to
// front every frame, so nobody shows through a building they're walking behind. When the lab gets
// more GPUs, a truck drives in, stops by the plot they're for, and drives off again.
import { memo, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { ArtType } from "./BuildingArt";
import { BuildingArt, Flag, ForSaleSign, House, LAND, PASTEL, Palm, Person, quad, rng, Tree, Truck, p } from "./campusArt";
import { HQ_DESIGNS, LANDMARKS } from "./hqDesigns";

export type PlotState =
  | { kind: "building"; type: ArtType; label: string; progress: number; color?: string; sign?: string; design?: number } // a headquarters: its name and which of `HQ_DESIGNS` it is // progress < 1 = under construction
  | { kind: "empty" } // owned, nothing built
  | { kind: "forsale"; price: string }
  | { kind: "locked" };

export const CELLS = 4; // each plot is 3 cells plus a 1-cell road
export const RING = 3; // the band of houses around a campus
export const STUB = 12; // how far the road out runs past the houses in the Campus view

/** A campus's size in cells and where its road out leaves it. */
export function sceneGeometry(cols: number, rows: number) {
  const GW = cols * CELLS + 1;
  const GH = rows * CELLS + 1;
  const ay = Math.floor(rows / 2) * CELLS; // the road out follows this street east
  return { GW, GH, ay, exitX: GW + RING };
}

interface Props {
  cols: number;
  rows: number;
  plots: PlotState[];
  seed: number;
  selected?: number | null;
  onSelect?: (plot: number) => void;
  animate?: boolean; // people walk (always on in the Campus view; on the map only up close)
  labels?: boolean;
  gpuCount?: number; // a rise sends a truck
  dropPlot?: number | null; // where trucks unload; null = no trucks here
  approach?: [number, number][]; // where trucks come from, in this campus's cells, ending at the end of the road out
  stub?: number; // road out past the houses, in cells
  accent?: string; // the lab's colour, on its flag and trucks
  people?: number;
  landmark?: string; // one big building (`LANDMARKS`) fills the whole campus instead of plots
  sign?: string; // the landmark's name
}

type Sprite = { key: string; depth: number; el: ReactElement };
type TruckRun = { id: number; t0: number; path: [number, number][]; len: number; speed: number };

const SPEED = 0.85; // cells a second, walking
const TRUCK_SPEED = 7;
const PAUSE = 3.5; // seconds unloading
const SHIRTS = ["#3b3b3b", "#5a63c9", "#d2694a", "#3f8f84", "#2e2e2e", "#8a5fb0", "#c9a13b"];
const SKINS = ["#e8c2a0", "#c99772", "#8d5b3c", "#f1d3b6", "#a87553"];

function pathLength(path: [number, number][]): number {
  let n = 0;
  for (let i = 1; i < path.length; i++) n += Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]);
  return n;
}

/** Where along a path of straight x/y segments you are after `s` cells, and which way you're heading. */
function along(path: [number, number][], s: number): { x: number; y: number; dx: number; dy: number } {
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    const l = Math.abs(bx - ax) + Math.abs(by - ay);
    if (s <= l || i === path.length - 1) {
      const f = l > 0 ? Math.min(1, s / l) : 1;
      return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, dx: Math.sign(bx - ax), dy: Math.sign(by - ay) };
    }
    s -= l;
  }
  const [x, y] = path[path.length - 1];
  return { x, y, dx: 1, dy: 0 };
}

export const CampusScene = memo(function CampusScene(props: Props) {
  const { cols, rows, plots, seed, selected = null, onSelect, animate = true, labels = false, gpuCount = 0, dropPlot = null, approach, stub = STUB, accent = "#3f7cc4", people, landmark, sign } = props;
  const { GW, GH, ay } = sceneGeometry(cols, rows);
  const clickable = !!onSelect;
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const plotKey = JSON.stringify(plots);

  /* ---------- what doesn't move ---------- */
  const { ground, sprites } = useMemo(() => {
    const r = rng(seed);
    const ground: ReactElement[] = [];
    const sprites: Sprite[] = [];
    const roadEnd = GW + RING + stub;

    // roads, the road out, and the dashes down their middles
    const roads: ReactElement[] = [];
    const dashes: ReactElement[] = [];
    for (let i = 0; i <= cols; i++) {
      if (landmark && i > 0 && i < cols) continue; // a landmark covers the inner roads
      const x = i * CELLS;
      roads.push(<polygon key={`v${i}`} points={quad(x, 0, x + 1, GH)} />);
      const a = p(x + 0.5, 0.5), b = p(x + 0.5, GH - 0.5);
      dashes.push(<line key={`dv${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    for (let j = 0; j <= rows; j++) {
      if (landmark && j > 0 && j < rows) continue;
      const y = j * CELLS;
      roads.push(<polygon key={`h${j}`} points={quad(0, y, GW, y + 1)} />);
      const a = p(0.5, y + 0.5), b = p(GW - 0.5, y + 0.5);
      dashes.push(<line key={`dh${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    roads.push(<polygon key="out" points={quad(GW, ay, roadEnd, ay + 1)} />);
    {
      const a = p(GW, ay + 0.5), b = p(roadEnd, ay + 0.5);
      dashes.push(<line key="dout" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    ground.push(<polygon key="land" points={quad(-0.4, -0.4, GW + 0.4, GH + 0.4)} fill={LAND.pad} opacity="0.55" />);
    ground.push(<g key="roads" fill={LAND.road} stroke={LAND.roadEdge} strokeWidth="0.6">{roads}</g>);
    ground.push(<g key="dashes" stroke={LAND.dash} strokeWidth="1.6" strokeDasharray="7 7">{dashes}</g>);

    // the ring of houses and trees, broken where the road leaves
    const ringSpot = (x: number, y: number, alongX: boolean, k: string) => {
      const roll = r();
      if (roll < 0.58) sprites.push({ key: k, depth: x + y, el: <House x={x} y={y} along={alongX ? "x" : "y"} /> });
      else if (roll < 0.8) sprites.push({ key: k, depth: x + y, el: <Tree x={x} y={y} s={0.9 + r() * 0.25} /> });
      else sprites.push({ key: k, depth: x + y, el: <Palm x={x} y={y} s={0.9 + r() * 0.2} /> });
    };
    const side = -RING / 2 - 0.3;
    for (let x = 1.2, n = 0; x < GW - 0.6; x += 2.4, n++) {
      ringSpot(x, side, true, `n${n}`);
      ringSpot(x, GH - side, true, `s${n}`);
    }
    for (let y = 1.2, n = 0; y < GH - 0.6; y += 2.4, n++) {
      ringSpot(side, y, false, `w${n}`);
      if (Math.abs(y - (ay + 0.5)) > 1.7) ringSpot(GW - side, y, false, `e${n}`);
    }
    sprites.push({ key: "c1", depth: 2 * side, el: <Tree x={side} y={side} /> });
    sprites.push({ key: "c2", depth: GW + GH, el: <Tree x={GW - side} y={GH - side} /> });
    // a few houses along the road out
    for (let x = GW + RING + 1, n = 0; x < roadEnd - 0.5; x += 2.6, n++) {
      if (r() < 0.5) sprites.push({ key: `rn${n}`, depth: x + ay - 1.3, el: <House x={x} y={ay - 1.3} along="x" /> });
      else if (r() < 0.5) sprites.push({ key: `rn${n}`, depth: x + ay - 1.2, el: <Tree x={x} y={ay - 1.2} /> });
      if (r() < 0.45) sprites.push({ key: `rs${n}`, depth: x + ay + 2.3, el: <House x={x} y={ay + 2.3} along="x" /> });
      else if (r() < 0.4) sprites.push({ key: `rs${n}`, depth: x + ay + 2.2, el: <Palm x={x} y={ay + 2.2} /> });
    }
    sprites.push({ key: "flag", depth: GW + 0.6 + ay - 0.7, el: <Flag x={GW + 0.6} y={ay - 0.7} color={accent} /> });

    if (landmark && LANDMARKS[landmark]) {
      ground.push(<polygon key="lm-ground" points={quad(1, 1, GW - 1, GH - 1)} fill="#d9d2bf" />);
      sprites.push({ key: "landmark", depth: (GW + GH) / 2, el: LANDMARKS[landmark]({ x0: 1, y0: 1, x1: GW - 1, y1: GH - 1, accent, sign: sign ?? "" }) });
    }
    // the plots
    if (!landmark) plots.forEach((plot, i) => {
      const gx = (i % cols) * CELLS + 1;
      const gy = Math.floor(i / cols) * CELLS + 1;
      const isSel = selected === i;
      const pick = clickable ? () => selectRef.current?.(i) : undefined;
      ground.push(
        <g
          key={`plot${i}`}
          className={`cplot cplot-${plot.kind} ${isSel ? "is-selected" : ""} ${clickable ? "is-clickable" : ""}`}
          onClick={pick}
          role={clickable ? "button" : undefined}
          tabIndex={clickable ? 0 : undefined}
          aria-label={clickable ? plotName(plot, i) : undefined}
          onKeyDown={clickable ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick!()) : undefined}
        >
          <polygon className="cplot-ground" points={quad(gx, gy, gx + 3, gy + 3)} />
          {(plot.kind === "empty" || plot.kind === "forsale") && <polygon className="cplot-dash" points={quad(gx + 0.45, gy + 0.45, gx + 2.55, gy + 2.55)} />}
          {plot.kind === "empty" && clickable && (
            <g className="cplot-plus" transform={`translate(${p(gx + 1.5, gy + 1.5).join(" ")})`}>
              <path d="M-6 0 H6 M0 -3.5 V3.5" />
            </g>
          )}
          {isSel && <polygon points={quad(gx - 0.1, gy - 0.1, gx + 3.1, gy + 3.1)} className="cplot-sel" />}
        </g>,
      );
      const centre = gx + gy + 3;
      if (plot.kind === "building") {
        sprites.push({
          key: `b${i}`,
          depth: centre,
          el: (
            <g className={`cplot cplot-art ${clickable ? "is-clickable" : ""}`} onClick={pick}>
              <title>{plot.label}</title>
              {plot.type === "hq" && plot.progress >= 1 ? (
                HQ_DESIGNS[(plot.design ?? 0) % HQ_DESIGNS.length].draw({ gx, gy, color: plot.color ?? PASTEL.hq, accent, sign: plot.sign ?? plot.label })
              ) : (
                <BuildingArt type={plot.type} gx={gx} gy={gy} progress={plot.progress} color={plot.color} />
              )}
            </g>
          ),
        });
      } else if (plot.kind === "forsale") {
        sprites.push({ key: `sale${i}`, depth: centre, el: <g className="cplot is-clickable" onClick={pick}><ForSaleSign x={gx + 1.5} y={gy + 1.5} price={plot.price} /></g> });
      } else if (plot.kind === "locked") {
        if ((i * 5 + seed) % 3 === 0) sprites.push({ key: `lt${i}`, depth: gx + gy + 2.8, el: <Tree x={gx + 1.2} y={gy + 1.6} s={0.9} /> });
        if ((i * 7 + seed) % 4 === 1) sprites.push({ key: `lu${i}`, depth: gx + gy + 3.1, el: <Palm x={gx + 2.2} y={gy + 0.9} s={0.8} /> });
      }
    });
    sprites.sort((a, b) => a.depth - b.depth);
    return { ground, sprites };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotKey, cols, rows, seed, selected, clickable, stub, accent, GW, GH, ay, landmark, sign]);

  /* ---------- people ---------- */
  const built = plots.filter((pl) => pl.kind === "building").length;
  const walkers = useMemo(() => {
    const r = rng(seed ^ 0x9e3779b9);
    const n = people ?? Math.min(14, 3 + built * 2);
    return Array.from({ length: n }, () => {
      // round a landmark, people keep to the road around the outside
      const i0 = landmark ? 0 : Math.floor(r() * cols), j0 = landmark ? 0 : Math.floor(r() * rows);
      const i1 = landmark ? cols : Math.min(cols, i0 + 1 + Math.floor(r() * 2)), j1 = landmark ? rows : Math.min(rows, j0 + 1 + Math.floor(r() * 2));
      const o = r() < 0.5 ? 0.2 : 0.8;
      const X0 = i0 * CELLS + o, X1 = i1 * CELLS + o, Y0 = j0 * CELLS + o, Y1 = j1 * CELLS + o;
      const loop: [number, number][] = r() < 0.5 ? [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1], [X0, Y0]] : [[X0, Y0], [X0, Y1], [X1, Y1], [X1, Y0], [X0, Y0]];
      return { loop, len: pathLength(loop), phase: r() * 100, speed: SPEED * (0.75 + r() * 0.5), shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], skin: SKINS[Math.floor(r() * SKINS.length)] };
    });
  }, [seed, cols, rows, built, people, landmark]);

  /* ---------- trucks ---------- */
  const trucks = useRef<TruckRun[]>([]);
  const lastGpus = useRef(gpuCount);
  const nextTruck = useRef(1);
  const [, wake] = useState(0);
  useEffect(() => {
    if (gpuCount > lastGpus.current && dropPlot !== null && dropPlot !== undefined) {
      const c = dropPlot % cols, rr = Math.floor(dropPlot / cols);
      const lane = ay + 0.5;
      const roadX = (c + 1) * CELLS + 0.5;
      const start: [number, number][] = approach && approach.length ? approach : [[GW + RING + stub, lane]];
      const path: [number, number][] = [...start, [GW + RING + stub, lane], [roadX, lane], [roadX, rr * CELLS + 2.5]];
      const clean = path.filter((q, k) => k === 0 || q[0] !== path[k - 1][0] || q[1] !== path[k - 1][1]);
      // one truck at a time is plenty; a second buy while one is on the road sends another behind it
      const t0 = performance.now() / 1000 + trucks.current.length * 2.5;
      const len = pathLength(clean);
      trucks.current = [...trucks.current, { id: nextTruck.current++, t0, path: clean, len, speed: Math.max(TRUCK_SPEED, len / 14) }].slice(-3);
      wake((n) => n + 1);
    }
    lastGpus.current = gpuCount;
  }, [gpuCount, dropPlot, cols, ay, GW, stub, approach]);

  /* ---------- the clock ---------- */
  const [now, setNow] = useState(() => performance.now() / 1000);
  const moving = animate || trucks.current.length > 0;
  useEffect(() => {
    if (!moving) return;
    let raf = 0;
    let last = 0;
    const loop = (ms: number) => {
      if (ms - last > 33) {
        last = ms;
        const t = ms / 1000;
        trucks.current = trucks.current.filter((tr) => t - tr.t0 < (2 * tr.len) / tr.speed + PAUSE + 0.5);
        setNow(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [moving]);

  /* ---------- this frame ---------- */
  const live: Sprite[] = [];
  if (animate) {
    walkers.forEach((w, i) => {
      const s = ((now * w.speed + w.phase) % w.len + w.len) % w.len;
      const at = along(w.loop, s);
      live.push({ key: `p${i}`, depth: at.x + at.y, el: <Person x={at.x} y={at.y} color={w.shirt} skin={w.skin} step={s * 2} /> });
    });
  }
  for (const tr of trucks.current) {
    const dt = now - tr.t0;
    if (dt < 0) continue;
    const s = dt * tr.speed;
    let at: { x: number; y: number; dx: number; dy: number };
    if (s <= tr.len) at = along(tr.path, s);
    else if (dt <= tr.len / tr.speed + PAUSE) at = along(tr.path, tr.len);
    else {
      const s2 = s - tr.len - PAUSE * tr.speed;
      if (s2 > tr.len) continue;
      at = along([...tr.path].reverse(), s2);
    }
    const alongX = at.dx !== 0 || (at.dx === 0 && at.dy === 0);
    const reverse = alongX ? at.dx < 0 : at.dy < 0;
    live.push({ key: `t${tr.id}`, depth: at.x + at.y + 0.2, el: <Truck x={at.x} y={at.y} along={alongX ? "x" : "y"} back={reverse} cab={accent} /> });
  }
  live.sort((a, b) => a.depth - b.depth);
  // merge the moving things in among the still ones
  const drawn: Sprite[] = [];
  let k = 0;
  for (const s of sprites) {
    while (k < live.length && live[k].depth < s.depth) drawn.push(live[k++]);
    drawn.push(s);
  }
  while (k < live.length) drawn.push(live[k++]);

  return (
    <g>
      {ground}
      {drawn.map((s) => (
        <g key={s.key}>{s.el}</g>
      ))}
      {labels &&
        plots.map((plot, i) => {
          if (plot.kind !== "building") return null;
          const [lx, ly] = p((i % cols) * CELLS + 4, Math.floor(i / cols) * CELLS + 4);
          return (
            <text key={`l${i}`} x={lx} y={ly - 8} textAnchor="end" className="clabel">
              {plot.label}
            </text>
          );
        })}
    </g>
  );
});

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
