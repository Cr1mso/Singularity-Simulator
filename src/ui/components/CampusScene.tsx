// One campus, drawn in its own cells: plots on a road grid, a ring of houses and trees around it,
// and a road running off to the east. Buildings, houses, trees, people and trucks are drawn back to
// front every frame, so nobody shows through a building they're walking behind. When the lab gets
// more GPUs, a truck drives in, stops by the plot they're for, and drives off again.
import { memo, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { ArtType } from "./BuildingArt";
import { BuildingArt, Cactus, ForSaleSign, LAND, PASTEL, Palm, Person, Pine, quad, rng, Tree, Truck, p } from "./campusArt";
import { TERRAIN, type Terrain } from "../../content/usMap";
import { EntranceSign, HQ_DESIGNS, LANDMARKS } from "./hqDesigns";

export type PlotState =
  | { kind: "building"; type: ArtType; label: string; progress: number; color?: string; sign?: string; design?: number } // a headquarters: its name and which of `HQ_DESIGNS` it is // progress < 1 = under construction
  | { kind: "empty" } // owned, nothing built
  | { kind: "forsale"; price: string }
  | { kind: "locked" };

export const CELLS = 4; // each plot is 3 cells plus a 1-cell road

/** Where a plot lies on the grid, in plots: column, row, and how many it spans each way (the headquarters spans 3×3). */
export type PlotRect = { c: number; r: number; w: number; h: number; apart?: boolean }; // apart: a plot standing on its own, off the campus roads (the main campus's expansion)
const rectOf = (rects: PlotRect[] | undefined, cols: number, i: number): PlotRect => rects?.[i] ?? { c: i % cols, r: Math.floor(i / cols), w: 1, h: 1 };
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
  still?: boolean; // people and trucks stay where they are (the map is being dragged or zoomed): nothing repaints
  labels?: boolean;
  gpuCount?: number; // a rise sends a truck
  dropPlot?: number | null; // where trucks unload; null = no trucks here
  approach?: [number, number][]; // where trucks come from, in this campus's cells, ending at the end of the road out
  stub?: number; // road out past the houses, in cells
  accent?: string; // the lab's colour, on its flag and trucks
  people?: number;
  terrain?: Terrain; // the state's land: ground colour and which trees grow round the campus
  landmark?: string; // one big building (`LANDMARKS`) fills the whole campus instead of plots
  sign?: string; // the landmark's name
  rects?: PlotRect[]; // where each plot lies, when some span more than one (the big headquarters); default: one each, row by row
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
  const { cols, rows, plots, seed, selected = null, onSelect, animate = true, still = false, labels = false, gpuCount = 0, dropPlot = null, approach, stub = STUB, accent = "#3f7cc4", people, landmark, sign, terrain = "farmland", rects } = props;
  const geo = sceneGeometry(cols, rows);
  const { GW, GH } = geo;
  const ay = geo.ay;
  // plots standing apart (the main campus: HQ and its expansion plot): bare ground round them, trees only along their edges
  const islands = !!rects && !landmark && rects.some((q) => q.apart);
  const clickable = !!onSelect;
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const plotKey = JSON.stringify(plots) + JSON.stringify(rects ?? null);

  /* ---------- what doesn't move ---------- */
  const { ground, sprites } = useMemo(() => {
    const r = rng(seed);
    const ground: ReactElement[] = [];
    const sprites: Sprite[] = [];
    const roadEnd = GW + RING + stub;

    // trees round the campus, the kind that grow in its state (no houses for now), broken where the road leaves
    const kind = TERRAIN[terrain].trees;
    const plant = (x: number, y: number, k: string, chance: number) => {
      const roll = r();
      if (roll > chance) return;
      const s = 0.85 + r() * 0.3;
      const el =
        kind === "pine" ? <Pine x={x} y={y} s={s} /> :
        kind === "palm" ? (terrain === "desert" && r() < 0.5 ? <Cactus x={x} y={y} s={s} /> : <Palm x={x} y={y} s={s} />) :
        <Tree x={x} y={y} s={s} />;
      sprites.push({ key: k, depth: x + y, el });
    };
    // roads, the road out, and the dashes down their middles
    const roads: ReactElement[] = [];
    const dashes: ReactElement[] = [];
    // plots that span several: a road round each plot, none through the middle of a big one
    if (rects && !landmark) {
      rects.forEach((q, i) => {
        const x0 = q.c * CELLS, y0 = q.r * CELLS, x1 = (q.c + q.w) * CELLS, y1 = (q.r + q.h) * CELLS;
        roads.push(<polygon key={`rn${i}`} points={quad(x0, y0, x1 + 1, y0 + 1)} />, <polygon key={`rs${i}`} points={quad(x0, y1, x1 + 1, y1 + 1)} />);
        roads.push(<polygon key={`rw${i}`} points={quad(x0, y0, x0 + 1, y1 + 1)} />, <polygon key={`re${i}`} points={quad(x1, y0, x1 + 1, y1 + 1)} />);
        for (const [k, a, b] of [["n", p(x0 + 0.5, y0 + 0.5), p(x1 + 0.5, y0 + 0.5)], ["s", p(x0 + 0.5, y1 + 0.5), p(x1 + 0.5, y1 + 0.5)], ["w", p(x0 + 0.5, y0 + 0.5), p(x0 + 0.5, y1 + 0.5)], ["e", p(x1 + 0.5, y0 + 0.5), p(x1 + 0.5, y1 + 0.5)]] as const)
          dashes.push(<line key={`d${k}${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
      });
      // the street the road out comes in on, from the nearest plot to the edge
      const reach = rects.reduce((m, q) => (q.r * CELLS <= ay && (q.r + q.h) * CELLS >= ay ? Math.max(m, (q.c + q.w) * CELLS) : m), 0);
      if (reach < GW - 1) roads.push(<polygon key="rin" points={quad(reach, ay, GW, ay + 1)} />);
      // trees on the ground no plot covers
      if (!islands) for (let c = 0; c < cols; c++)
        for (let rr = 0; rr < rows; rr++) {
          if (rects.some((q) => c >= q.c && c < q.c + q.w && rr >= q.r && rr < q.r + q.h)) continue;
          plant(c * CELLS + 1.6, rr * CELLS + 1.4, `g${c}-${rr}a`, 0.9);
          plant(c * CELLS + 2.8, rr * CELLS + 2.6, `g${c}-${rr}b`, 0.7);
        }
    }
    for (let i = 0; i <= cols; i++) {
      if (rects && !landmark) break;
      if (landmark && i > 0 && i < cols) continue; // a landmark covers the inner roads
      const x = i * CELLS;
      roads.push(<polygon key={`v${i}`} points={quad(x, 0, x + 1, GH)} />);
      const a = p(x + 0.5, 0.5), b = p(x + 0.5, GH - 0.5);
      dashes.push(<line key={`dv${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    for (let j = 0; j <= rows; j++) {
      if (rects && !landmark) break;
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
    if (islands)
      rects!.forEach((q, i) => ground.push(<polygon key={`land${i}`} points={quad(q.c * CELLS - 0.4, q.r * CELLS - 0.4, (q.c + q.w) * CELLS + 1.4, (q.r + q.h) * CELLS + 1.4)} fill={TERRAIN[terrain].pad} opacity="0.7" />));
    else ground.push(<polygon key="land" points={quad(-0.4, -0.4, GW + 0.4, GH + 0.4)} fill={TERRAIN[terrain].pad} opacity="0.7" />);
    ground.push(<g key="roads" fill={LAND.road} stroke={LAND.roadEdge} strokeWidth="0.6">{roads}</g>);
    ground.push(<g key="dashes" stroke={LAND.dash} strokeWidth="1.6" strokeDasharray="7 7">{dashes}</g>);

    const thick = kind === "few" ? 0.25 : kind === "pine" ? 0.75 : 0.45;
    const side = -RING / 2 - 0.3;
    if (islands) {
      // a row of trees round each plot, kept off the other plots and the road out
      const clearOf = (x: number, y: number) =>
        !rects!.some((q) => x > q.c * CELLS - 1 && x < (q.c + q.w) * CELLS + 2 && y > q.r * CELLS - 1 && y < (q.r + q.h) * CELLS + 2) && !(x > GW - 2 && Math.abs(y - (ay + 0.5)) < 1.7);
      rects!.forEach((q, i) => {
        const x0 = q.c * CELLS, y0 = q.r * CELLS, x1 = (q.c + q.w) * CELLS + 1, y1 = (q.r + q.h) * CELLS + 1;
        for (let x = x0 + 1.2, n = 0; x < x1 - 0.6; x += 2.4, n++) {
          if (clearOf(x, y0 + side)) plant(x, y0 + side, `i${i}n${n}`, thick);
          if (clearOf(x, y1 - side)) plant(x, y1 - side, `i${i}s${n}`, thick);
        }
        for (let y = y0 + 1.2, n = 0; y < y1 - 0.6; y += 2.4, n++) {
          if (clearOf(x0 + side, y)) plant(x0 + side, y, `i${i}w${n}`, thick);
          if (clearOf(x1 - side, y)) plant(x1 - side, y, `i${i}e${n}`, thick);
        }
      });
    } else for (let x = 1.2, n = 0; x < GW - 0.6; x += 2.4, n++) {
      plant(x, side, `n${n}`, thick);
      plant(x, GH - side, `s${n}`, thick);
    }
    if (!islands) for (let y = 1.2, n = 0; y < GH - 0.6; y += 2.4, n++) {
      plant(side, y, `w${n}`, thick);
      if (Math.abs(y - (ay + 0.5)) > 1.7) plant(GW - side, y, `e${n}`, thick);
    }
    // the big sign by the road in, with the lab's name
    if (sign) sprites.push({ key: "entrance", depth: GW + RING + ay - 0.6, el: <EntranceSign x0={GW + 1} x1={GW + 1 + Math.min(7, Math.max(4, sign.length * 0.42))} y={ay - 0.35} text={sign} color={accent} /> });

    // a landmark: one big building over the whole campus
    if (landmark && LANDMARKS[landmark]) {
      ground.push(<polygon key="lm-ground" points={quad(1, 1, GW - 1, GH - 1)} fill="#d9d2bf" />);
      sprites.push({ key: "landmark", depth: (GW + GH) / 2, el: LANDMARKS[landmark]({ x0: 1, y0: 1, x1: GW - 1, y1: GH - 1, accent, sign: sign ?? "" }) });
    }
    // the plots
    if (!landmark) plots.forEach((plot, i) => {
      const q = rectOf(rects, cols, i);
      const gx = q.c * CELLS + 1;
      const gy = q.r * CELLS + 1;
      const sw = q.w * CELLS - 1, sh = q.h * CELLS - 1; // its ground, in cells (3 for one plot)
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
          <polygon className="cplot-ground" points={quad(gx, gy, gx + sw, gy + sh)} />
          {(plot.kind === "empty" || plot.kind === "forsale") && <polygon className="cplot-dash" points={quad(gx + 0.45, gy + 0.45, gx + sw - 0.45, gy + sh - 0.45)} />}
          {plot.kind === "empty" && clickable && (
            <g className="cplot-plus" transform={`translate(${p(gx + sw / 2, gy + sh / 2).join(" ")})`}>
              <path d="M-6 0 H6 M0 -3.5 V3.5" />
            </g>
          )}
          {isSel && <polygon points={quad(gx - 0.1, gy - 0.1, gx + sw + 0.1, gy + sh + 0.1)} className="cplot-sel" />}
        </g>,
      );
      const centre = gx + gy + (sw + sh) / 2;
      const ox = (sw - 3) / 2, oy = (sh - 3) / 2; // a small building in a big plot stands in its middle
      if (plot.kind === "building") {
        sprites.push({
          key: `b${i}`,
          depth: centre,
          el: (
            <g className={`cplot cplot-art ${clickable ? "is-clickable" : ""}`} onClick={pick}>
              <title>{plot.label}</title>
              {plot.type === "hq" && plot.progress >= 1 ? (
                HQ_DESIGNS[(plot.design ?? 0) % HQ_DESIGNS.length].draw({ gx, gy, S: Math.min(sw, sh), color: plot.color ?? PASTEL.hq, accent, sign: plot.sign ?? plot.label })
              ) : (
                <BuildingArt type={plot.type} gx={gx + ox} gy={gy + oy} progress={plot.progress} color={plot.color} />
              )}
            </g>
          ),
        });
      } else if (plot.kind === "forsale") {
        sprites.push({ key: `sale${i}`, depth: centre, el: <g className="cplot is-clickable" onClick={pick}><ForSaleSign x={gx + sw / 2} y={gy + sh / 2} price={plot.price} /></g> });
      } else if (plot.kind === "locked") {
        if ((i * 5 + seed) % 3 === 0) sprites.push({ key: `lt${i}`, depth: gx + gy + 2.8, el: <Tree x={gx + 1.2} y={gy + 1.6} s={0.9} /> });
        if ((i * 7 + seed) % 4 === 1) sprites.push({ key: `lu${i}`, depth: gx + gy + 3.1, el: <Palm x={gx + 2.2} y={gy + 0.9} s={0.8} /> });
      }
    });
    sprites.sort((a, b) => a.depth - b.depth);
    return { ground, sprites };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotKey, cols, rows, seed, selected, clickable, stub, accent, GW, GH, ay, landmark, sign, terrain]);

  /* ---------- people ---------- */
  const built = plots.filter((pl) => pl.kind === "building").length;
  const walkers = useMemo(() => {
    const r = rng(seed ^ 0x9e3779b9);
    const n = people ?? Math.min(14, 3 + built * 2);
    return Array.from({ length: n }, () => {
      // round a landmark, people keep to the road around the outside
      const q = rects && !landmark ? rects[Math.floor(r() * rects.length)] : null; // with big plots, people walk round one
      const i0 = q ? q.c : landmark ? 0 : Math.floor(r() * cols), j0 = q ? q.r : landmark ? 0 : Math.floor(r() * rows);
      const i1 = q ? q.c + q.w : landmark ? cols : Math.min(cols, i0 + 1 + Math.floor(r() * 2)), j1 = q ? q.r + q.h : landmark ? rows : Math.min(rows, j0 + 1 + Math.floor(r() * 2));
      const o = r() < 0.5 ? 0.2 : 0.8;
      const X0 = i0 * CELLS + o, X1 = i1 * CELLS + o, Y0 = j0 * CELLS + o, Y1 = j1 * CELLS + o;
      const loop: [number, number][] = r() < 0.5 ? [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1], [X0, Y0]] : [[X0, Y0], [X0, Y1], [X1, Y1], [X1, Y0], [X0, Y0]];
      return { loop, len: pathLength(loop), phase: r() * 100, speed: SPEED * (0.75 + r() * 0.5), shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], skin: SKINS[Math.floor(r() * SKINS.length)] };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, cols, rows, built, people, landmark, plotKey]);

  /* ---------- trucks ---------- */
  const trucks = useRef<TruckRun[]>([]);
  const lastGpus = useRef(gpuCount);
  const nextTruck = useRef(1);
  const [, wake] = useState(0);
  useEffect(() => {
    if (gpuCount > lastGpus.current && dropPlot !== null && dropPlot !== undefined) {
      // no road reaches a plot standing apart: its GPUs are unloaded at the headquarters
      const q0 = rectOf(rects, cols, dropPlot);
      const q = q0.apart && rects ? rects[0] : q0;
      const lane = ay + 0.5;
      const roadX = (q.c + q.w) * CELLS + 0.5;
      const start: [number, number][] = approach && approach.length ? approach : [[GW + RING + stub, lane]];
      const path: [number, number][] = [...start, [GW + RING + stub, lane], [roadX, lane], [roadX, q.r * CELLS + (q.h * CELLS) / 2 + 0.5]];
      const clean = path.filter((q, k) => k === 0 || q[0] !== path[k - 1][0] || q[1] !== path[k - 1][1]);
      // one truck at a time is plenty; a second buy while one is on the road sends another behind it
      const t0 = performance.now() / 1000 + trucks.current.length * 2.5;
      const len = pathLength(clean);
      trucks.current = [...trucks.current, { id: nextTruck.current++, t0, path: clean, len, speed: Math.max(TRUCK_SPEED, len / 14) }].slice(-3);
      wake((n) => n + 1);
    }
    lastGpus.current = gpuCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gpuCount, dropPlot, cols, ay, GW, stub, approach]);

  /* ---------- the clock ---------- */
  const [now, setNow] = useState(() => performance.now() / 1000);
  const moving = !still && (animate || trucks.current.length > 0);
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
          const q = rectOf(rects, cols, i);
          const [lx, ly] = p((q.c + q.w) * CELLS, (q.r + q.h) * CELLS);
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
