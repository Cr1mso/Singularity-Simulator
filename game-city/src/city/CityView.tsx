// The city: an isometric town in daylight, after the real place it stands for, with your campus in
// the middle of it. The town is bright and busy: kids on swings, Main Street, a school. Your land is
// grey poured concrete behind chain link, and nothing on it moves. Plots you haven't bought are
// still somebody's street; the blocks next to your land can be bought out and bulldozed for data
// centers, and the campus spreads. Drag to pan, scroll or pinch to zoom.
import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { CAMPUS, hasWater, hash, lotAt, paletteOf, rng, SLOGANS, YARD_SIGNS, type Lot, type Palette } from "./terrain";
import { ART, type Art, type LabStyle } from "./art";
import { Box, p, pts, quad, TH, TW } from "./geo";
import { Block, Car, CAR_COLORS, Person, PersonBody, Tree } from "./parts";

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

/** A block of town someone clicked: where it is, what's on it, and whether it can be bought out. */
export interface BlockInfo {
  bx: number;
  by: number;
  lot: Lot;
  eligible: boolean; // right next to your land
}

interface Props {
  place: string; // seeds the town and picks its look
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
  unrest: number; // 0–1: how many people are protesting out front
  incidentDays?: number | null; // days since the lab's last public incident, for the sign at the gate
  owned?: OwnedBlock[];
  selectedBlock?: string | null; // "bx,by"
  onSelectBlock?: (b: BlockInfo) => void;
  buying?: boolean; // highlight the blocks you could buy out
  priceText?: string; // what one buyout costs
}

const M = 4; // blocks of town around the campus on each side
const key = (bx: number, by: number) => `${bx},${by}`;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/* ---------------- your land ---------------- */

/** Concrete over one block, reaching across the road to any neighbouring block that's yours too. */
function Pad({ bx, by, mine }: { bx: number; by: number; mine: Set<string> }) {
  const ox = bx * 4 + 1, oy = by * 4 + 1;
  const e = (dx: number, dy: number) => (mine.has(key(bx + dx, by + dy)) ? 1 : 0.15);
  const x0 = ox - e(-1, 0), y0 = oy - e(0, -1), x1 = ox + 3 + e(1, 0), y1 = oy + 3 + e(0, 1);
  const lines: ReactElement[] = [];
  for (let x = Math.ceil(x0); x < x1; x++) {
    const a = p(x, y0), b = p(x, y1);
    lines.push(<line key={`x${x}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }
  for (let y = Math.ceil(y0); y < y1; y++) {
    const a = p(x0, y), b = p(x1, y);
    lines.push(<line key={`y${y}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
  }
  return (
    <g>
      <polygon points={quad(x0, y0, x1, y1)} fill={CAMPUS.pad} />
      <g stroke={CAMPUS.padLine} strokeWidth="0.8">{lines}</g>
    </g>
  );
}

/** Chain link along the sides of your land that face the town; `front` picks the near or far sides. */
function Fence({ bx, by, mine, front }: { bx: number; by: number; mine: Set<string> }  & { front: boolean }) {
  const ox = bx * 4 + 1, oy = by * 4 + 1;
  const segs: [number, number, number, number][] = [];
  const o = 0.12;
  if (!front) {
    if (!mine.has(key(bx, by - 1))) segs.push([ox - o, oy - o, ox + 3 + o, oy - o]);
    if (!mine.has(key(bx - 1, by))) segs.push([ox - o, oy - o, ox - o, oy + 3 + o]);
  } else {
    if (!mine.has(key(bx, by + 1))) segs.push([ox - o, oy + 3 + o, ox + 3 + o, oy + 3 + o]);
    if (!mine.has(key(bx + 1, by))) segs.push([ox + 3 + o, oy - o, ox + 3 + o, oy + 3 + o]);
  }
  return (
    <g>
      {segs.map(([ax, ay, cx, cy], i) => {
        const a = p(ax, ay), b = p(cx, cy), a2 = p(ax, ay, 11), b2 = p(cx, cy, 11);
        const n = Math.round(Math.hypot(cx - ax, cy - ay) / 0.5);
        return (
          <g key={i}>
            <polygon points={pts([a, b, b2, a2])} fill="rgba(170,178,185,0.22)" stroke={CAMPUS.fence} strokeWidth="0.6" />
            <polygon points={pts([a, b, b2, a2])} fill="url(#chainlink)" />
            {Array.from({ length: n + 1 }, (_, k) => {
              const [x, y] = p(ax + ((cx - ax) * k) / n, ay + ((cy - ay) * k) / n);
              return <line key={k} x1={x} y1={y} x2={x} y2={y - 12} stroke="#7d848a" strokeWidth="1" />;
            })}
            <line x1={a2[0]} y1={a2[1]} x2={b2[0]} y2={b2[1]} stroke="#7d848a" strokeWidth="1" />
          </g>
        );
      })}
    </g>
  );
}

/** A potted tree that didn't make it, a bench nobody sits on, a camera on a pole. */
function CampusProps({ bx, by, seed, empty }: { bx: number; by: number; seed: number; empty: boolean }) {
  const r = rng(seed);
  const ox = bx * 4 + 1, oy = by * 4 + 1;
  const out: ReactElement[] = [];
  const corner = r() < 0.5 ? [ox + 0.2, oy + 2.8] : [ox + 2.8, oy + 0.2];
  const [cx, cy] = p(corner[0], corner[1]);
  out.push(
    <g key="cam" transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
      <line x1="0" y1="0" x2="0" y2="-26" stroke="#8a9096" strokeWidth="1.6" />
      <rect x="-1" y="-29" width="7" height="3.6" rx="1" fill="#e8eaec" stroke="#8a9096" strokeWidth="0.6" className="camera" />
      <circle cx="5.5" cy="-27.2" r="0.9" fill="#d33" className="blink" />
    </g>,
  );
  if (empty || r() < 0.4) {
    const [px, py] = p(ox + 0.35, oy + 0.35);
    out.push(
      <g key="pot" transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
        <rect x="-3.5" y="-5" width="7" height="5" fill="#9aa0a6" />
        <path d="M0 -5 V-15 M0 -11 L-3 -14 M0 -9 L3 -13" stroke="#8a7a62" strokeWidth="1" fill="none" />
      </g>,
    );
  }
  return <g>{out}</g>;
}

/** Land you bought out and haven't built on: a slab and a sign. */
function ClearedLot({ bx, by, owner }: { bx: number; by: number; owner: string }) {
  const ox = bx * 4 + 1, oy = by * 4 + 1;
  const [sx, sy] = p(ox + 1.5, oy + 2.6);
  return (
    <g>
      <polygon points={quad(ox + 0.3, oy + 0.3, ox + 2.7, oy + 2.7)} fill={CAMPUS.cleared} />
      {[0.7, 1.4, 2.1].map((t, i) => {
        const [rx, ry] = p(ox + t, oy + 0.6 + i * 0.5);
        return <polygon key={i} points={`${rx - 8},${ry} ${rx - 3},${ry - 5} ${rx + 6},${ry - 2} ${rx + 8},${ry}`} fill="#a39b8c" />;
      })}
      <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
        <line x1="-22" y1="0" x2="-22" y2="-12" stroke="#777" strokeWidth="1.4" />
        <line x1="22" y1="0" x2="22" y2="-12" stroke="#777" strokeWidth="1.4" />
        <rect x="-36" y="-34" width="72" height="22" fill="#fbfbf9" stroke="#9aa0a6" />
        <text x="0" y="-25" textAnchor="middle" className="lot-sign">COMING SOON: {owner.toUpperCase().slice(0, 14)}</text>
        <text x="0" y="-17" textAnchor="middle" className="lot-sign small">THANK YOU FOR YOUR PATIENCE</text>
      </g>
    </g>
  );
}

/* ---------------- the city ---------------- */

export function CityView(props: Props) {
  const { place, cols, rows, plots, selected, onSelect, onBackground, tool, label, style, owner, unrest, incidentDays = null, owned = [], selectedBlock = null, onSelectBlock, buying, priceText } = props;
  const { look, pal } = paletteOf(place);
  const water = hasWater(pal, place) ? rows + M - 1 : null;
  const X0 = -4 * M, Y0 = -4 * M, X1 = 4 * (cols + M) + 1, Y1 = 4 * (rows + M) + 1;
  const shoreY = water !== null ? 4 * water + 1 : Y1;
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const blockCb = useRef(onSelectBlock);
  blockCb.current = onSelectBlock;

  // which blocks are yours: the plots you own, and the land you bought out
  const plotMine = plots.map((pl) => pl.kind === "building" || pl.kind === "empty");
  const campusKeys = [...plots.flatMap((_, i) => (plotMine[i] ? [key(i % cols, Math.floor(i / cols))] : [])), ...owned.map((o) => key(o.bx, o.by))];
  const campusKey = campusKeys.join(";");
  const ownedKey = owned.map((o) => key(o.bx, o.by)).join(";");
  const hqPlot = Math.max(0, plots.findIndex((pl) => pl.kind === "building" && pl.art === "hq"));

  // Everything that doesn't change from day to day, made once (and again when your land changes).
  const town = useMemo(() => {
    const mine = new Set(campusKeys);
    const bought = new Set(ownedKey ? ownedKey.split(";") : []);
    const inGrid = (bx: number, by: number) => bx >= 0 && bx < cols && by >= 0 && by < rows;
    const lot = (bx: number, by: number) => lotAt(place, pal, bx, by, water);
    const inTown = (bx: number, by: number) => bx >= -M && bx < cols + M && by >= -M && by < rows + M && !inGrid(bx, by);
    const nextToMine = (bx: number, by: number) => N4.some(([dx, dy]) => mine.has(key(bx + dx, by + dy)));
    const eligible = (bx: number, by: number) => inTown(bx, by) && lot(bx, by) !== "water" && !bought.has(key(bx, by)) && nextToMine(bx, by);

    const ground = (
      <g>
        <polygon points={quad(X0 - 30, Y0 - 30, X1 + 30, Y1 + 30)} fill={pal.grass} />
        {Array.from({ length: 30 }, (_, i) => {
          const r = rng(hash(`${place}:patch:${i}`));
          const [cx, cy] = p(X0 - 10 + r() * (X1 - X0 + 20), Y0 - 10 + r() * (shoreY - Y0 + 10));
          return <ellipse key={i} cx={cx} cy={cy} rx={40 + r() * 70} ry={20 + r() * 35} fill={pal.grass2} opacity="0.7" />;
        })}
        {water !== null && (
          <g>
            <polygon points={quad(X0 - 30, shoreY, X1 + 30, Y1 + 30)} fill={pal.water} />
            <polygon points={quad(X0 - 30, shoreY - 0.3, X1 + 30, shoreY + 0.15)} fill={pal.snow ? "#e9eef2" : "#e6d7a8"} />
            {Array.from({ length: 22 }, (_, i) => {
              const r = rng(hash(`${place}:wave:${i}`));
              const x = X0 - 20 + r() * (X1 - X0 + 40), y = shoreY + 0.8 + r() * (Y1 - shoreY + 20);
              const a = p(x, y), b = p(x + 0.8, y);
              return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={pal.waterHi} strokeWidth="1.5" strokeLinecap="round" className="wave" style={{ animationDelay: `${-i * 0.7}s` }} />;
            })}
            {/* sailboats */}
            {Array.from({ length: 3 }, (_, i) => {
              const r = rng(hash(`${place}:boat:${i}`));
              const y = shoreY + 1.5 + i * 2.2;
              const a = p(X0 - 20, y), b = p(X1 + 20, y);
              return (
                <g key={i}>
                  <path d="M-8 0 L8 0 L5 3 L-5 3 Z" fill="#fff" />
                  <path d="M0 0 V-16 L9 -2 Z" fill="#fff" stroke="#ddd" strokeWidth="0.5" />
                  <animateMotion dur={`${90 + r() * 60}s`} begin={`${-r() * 90}s`} repeatCount="indefinite" path={i % 2 ? `M${a[0]},${a[1]} L${b[0]},${b[1]}` : `M${b[0]},${b[1]} L${a[0]},${a[1]}`} />
                </g>
              );
            })}
          </g>
        )}
      </g>
    );

    // roads with sidewalks and a dashed centre line
    const roads: ReactElement[] = [];
    const marks: ReactElement[] = [];
    const walks: ReactElement[] = [];
    for (let k = -M; k <= cols + M; k++) {
      const x = 4 * k;
      walks.push(<polygon key={`wv${k}`} points={quad(x - 0.14, Y0 - 30, x + 1.14, shoreY - 0.3)} />);
      roads.push(<polygon key={`v${k}`} points={quad(x, Y0 - 30, x + 1, shoreY - 0.3)} />);
      const a = p(x + 0.5, Y0 - 30), b = p(x + 0.5, shoreY - 0.3);
      marks.push(<line key={`mv${k}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    for (let j = -M; j <= rows + M; j++) {
      const y = 4 * j;
      if (y >= shoreY) continue;
      walks.push(<polygon key={`wh${j}`} points={quad(X0 - 30, y - 0.14, X1 + 30, y + 1.14)} />);
      roads.push(<polygon key={`h${j}`} points={quad(X0 - 30, y, X1 + 30, y + 1)} />);
      const a = p(X0 - 30, y + 0.5), b = p(X1 + 30, y + 0.5);
      marks.push(<line key={`mh${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />);
    }
    const pads = [...mine].map((k) => {
      const [bx, by] = k.split(",").map(Number);
      return <Pad key={k} bx={bx} by={by} mine={mine} />;
    });
    const streets = (
      <g>
        <g fill={pal.walk}>{walks}</g>
        <g fill={pal.road}>{roads}</g>
        <g stroke={pal.snow ? "#e8eef2" : "#f2d36b"} strokeWidth="1.2" strokeDasharray="8 10" opacity="0.8">{marks}</g>
        {pads}
      </g>
    );

    // cars on the town's roads (they don't drive through your campus)
    const cars: ReactElement[] = [];
    let n = 0;
    const blocked = (k: number, vertical: boolean) => [...mine].some((m) => {
      const [bx, by] = m.split(",").map(Number);
      return vertical ? bx === k || bx === k - 1 : by === k || by === k - 1;
    });
    for (let k = -M; k <= cols + M; k++) {
      if (blocked(k, true)) continue;
      const r = rng(hash(`${place}:carv:${k}`));
      for (let c = 0; c < 2; c++) {
        const lane = c ? 0.1 : 0.6;
        const a = p(4 * k + lane, Y0 - 6), b = p(4 * k + lane, shoreY - 1);
        cars.push(
          <g key={n++}>
            <Car x={0} y={0} along="y" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} />
            <animateMotion dur={`${36 + r() * 24}s`} begin={`${-r() * 40}s`} repeatCount="indefinite" path={c ? `M${b[0]},${b[1]} L${a[0]},${a[1]}` : `M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
          </g>,
        );
      }
    }
    for (let j = -M; j <= rows + M; j++) {
      if (blocked(j, false) || 4 * j >= shoreY) continue;
      const r = rng(hash(`${place}:carh:${j}`));
      for (let c = 0; c < 2; c++) {
        const lane = c ? 0.6 : 0.1;
        const a = p(X0 - 6, 4 * j + lane), b = p(X1 + 6, 4 * j + lane);
        cars.push(
          <g key={n++}>
            <Car x={0} y={0} along="x" color={CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]} />
            <animateMotion dur={`${38 + r() * 24}s`} begin={`${-r() * 40}s`} repeatCount="indefinite" path={c ? `M${b[0]},${b[1]} L${a[0]},${a[1]}` : `M${a[0]},${a[1]} L${b[0]},${b[1]}`} />
          </g>,
        );
      }
    }

    // people out walking on the sidewalks
    const walkers: ReactElement[] = [];
    for (let i = 0; i < 18; i++) {
      const r = rng(hash(`${place}:walk:${i}`));
      const vertical = r() < 0.5;
      const k = Math.floor(-M + r() * (vertical ? cols + 2 * M : rows + 2 * M));
      if (blocked(k, vertical) || (!vertical && 4 * k >= shoreY)) continue;
      const lane = 4 * k + (r() < 0.5 ? -0.07 : 1.07);
      const a = vertical ? p(lane, Y0) : p(X0, lane);
      const b = vertical ? p(lane, shoreY - 1) : p(X1, lane);
      walkers.push(
        <g key={`w${i}`}>
          <PersonBody shirt={["#e8504f", "#3d8bd9", "#f2c14e", "#57b26a", "#9b6bd1", "#f08a3c"][i % 6]} skin={["#f1c7a4", "#a8714f", "#d9a07a", "#7a4e33"][i % 4]} />
          <animateMotion dur={`${120 + r() * 80}s`} begin={`${-r() * 150}s`} repeatCount="indefinite" path={r() < 0.5 ? `M${a[0]},${a[1]} L${b[0]},${b[1]}` : `M${b[0]},${b[1]} L${a[0]},${a[1]}`} />
        </g>,
      );
    }

    // town blocks, grouped by how far back they sit (bx + by), so buildings overlap the right way
    const byDepth = new Map<number, ReactElement[]>();
    const buyable: { bx: number; by: number }[] = [];
    for (let by = -M; by < rows + M; by++)
      for (let bx = -M; bx < cols + M; bx++) {
        if (!inTown(bx, by)) continue;
        const l = lot(bx, by);
        if (l === "water" || bought.has(key(bx, by))) continue;
        const d = bx + by;
        if (!byDepth.has(d)) byDepth.set(d, []);
        const can = eligible(bx, by);
        if (can) buyable.push({ bx, by });
        const ox = bx * 4 + 1, oy = by * 4 + 1;
        byDepth.get(d)!.push(
          <g key={key(bx, by)} className={`townblock${can ? " is-buyable" : ""}`} onClick={() => blockCb.current?.({ bx, by, lot: l, eligible: can })}>
            <polygon className="townblock-hit" points={quad(ox - 0.05, oy - 0.05, ox + 3.05, oy + 3.05)} />
            <Block lot={l} ox={ox} oy={oy} pal={pal} seed={hash(`${place}:${bx}:${by}:lot`)} near={nextToMine(bx, by)} />
            {can && <polygon className="townblock-edge" points={quad(ox, oy, ox + 3, oy + 3)} />}
          </g>,
        );
      }
    // street trees beyond the blocks, so the town runs on past the edge
    const outskirts: ReactElement[] = [];
    for (let i = 0; i < 60; i++) {
      const r = rng(hash(`${place}:out:${i}`));
      const side = Math.floor(r() * 4);
      const t = r();
      const [x, y] = side === 0 ? [X0 - 2 - r() * 20, Y0 + t * (shoreY - Y0)] : side === 1 ? [X0 + t * (X1 - X0), Y0 - 2 - r() * 20] : side === 2 ? [X1 + 1 + r() * 20, Y0 + t * (shoreY - Y0)] : [X0 + t * (X1 - X0), shoreY + 1 + r() * 10];
      if (side === 3 && water !== null) continue;
      outskirts.push(<Tree key={i} x={x} y={y} kind={pal.trees[i % pal.trees.length]} snow={pal.snow} s={0.9 + r() * 0.4} r={r} />);
    }

    // fog rolling in off the bay, in San Francisco
    const fog =
      pal.weather === "fog"
        ? Array.from({ length: 6 }, (_, i) => {
            const r = rng(hash(`${place}:fog:${i}`));
            const y = Y0 + r() * (Y1 - Y0);
            const a = p(X0 - 10, y, 60), b = p(X1 + 10, y, 60);
            return (
              <g key={i} pointerEvents="none">
                <ellipse rx="160" ry="40" fill="#fff" opacity="0.32" />
                <ellipse cx="-80" cy="10" rx="110" ry="28" fill="#fff" opacity="0.28" />
                <animateMotion dur={`${180 + r() * 90}s`} begin={`${-r() * 200}s`} repeatCount="indefinite" path={`M${b[0]},${b[1]} L${a[0]},${a[1]}`} />
              </g>
            );
          })
        : null;

    return { ground, streets, cars, walkers, byDepth, buyable, outskirts, fog, mine };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, cols, rows, campusKey, ownedKey]);

  // zoom and pan, kept inside the town
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  useEffect(() => {
    const el = wrap.current!;
    const svg = select(svgRef.current!);
    const { width, height } = el.getBoundingClientRect();
    const [wx0] = p(X0, Y1), [wx1] = p(X1, Y0);
    const wy0 = p(X0, Y0)[1], wy1 = p(X1, Y1)[1];
    // keep the view inside the middle of the town, where it fills the screen edge to edge
    const mx = (wx0 + wx1) / 2, my = (wy0 + wy1) / 2, A = ((wx1 - wx0) / 2) * 0.62, B = ((wy1 - wy0) / 2) * 0.62;
    const kMin = Math.max(0.3, width / (2 * A), height / (2 * B + 120));
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([kMin, 3])
      .clickDistance(5)
      .translateExtent([
        [mx - A, my - B - 120],
        [mx + A, my + B],
      ])
      .on("zoom", (e) => setView(e.transform));
    zoomer.current = z;
    svg.call(z);
    const [cx, cy] = p(2 * cols + 0.5, 2 * rows + 0.5, 30);
    const campusW = (4 * cols + 4 * rows + 2) * TW;
    const campusH = (4 * cols + 4 * rows + 2) * TH + 160;
    const k = Math.max(kMin, Math.min(1.5, Math.min((width - 40) / campusW, (height - 180) / campusH)));
    svg.call(z.transform, zoomIdentity.translate(width / 2 - cx * k, height / 2 - cy * k + 10).scale(k));
    svg.on("dblclick.zoom", null);
    return () => {
      svg.on(".zoom", null);
    };
  }, [place, cols, rows]);

  const drawArgs = { pal, style, glow: `${uid}-acc` };

  // your plots and bought blocks, grouped by depth too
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
        bx={bx}
        by={by}
        place={place}
        pal={pal}
        mine={town.mine}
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
      <g key={`own${k}`} className={`cityplot cityplot-owned${selectedBlock === k ? " is-selected" : ""}`} onClick={() => onSelectBlock?.({ bx: o.bx, by: o.by, lot: "houses", eligible: false })} role="button" tabIndex={0} aria-label={o.farm && o.farm.kind === "building" ? o.farm.label : "Cleared land you own"}>
        <Fence bx={o.bx} by={o.by} mine={town.mine} front={false} />
        {o.farm && o.farm.kind === "building" ? ART[o.farm.art].draw({ gx: ox, gy: oy, tier: o.farm.tier, size: o.farm.size ?? 0, progress: o.farm.progress, ...drawArgs }) : <ClearedLot bx={o.bx} by={o.by} owner={owner} />}
        <CampusProps bx={o.bx} by={o.by} seed={hash(`${place}:prop:${k}`)} empty={!o.farm} />
        <Fence bx={o.bx} by={o.by} mine={town.mine} front />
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

  // the front of your land: a gate, a guard, and a sign counting the days since the last incident
  // it sits on the street in front of the lowest plot you own in the headquarters' column
  const hcol = hqPlot % cols;
  let hrow = Math.floor(hqPlot / cols);
  while (hrow + 1 < rows && plotMine[(hrow + 1) * cols + hcol]) hrow++;
  const hx = hcol * 4 + 1, hy = hrow * 4 + 1;
  const front = plotMine[hqPlot] ? (
    <g pointerEvents="none">
      <g transform={`translate(${p(hx + 0.2, hy + 3.35)[0].toFixed(1)} ${p(hx + 0.2, hy + 3.35)[1].toFixed(1)})`}>
        <line x1="-14" y1="0" x2="-14" y2="-12" stroke="#8a9096" strokeWidth="1.4" />
        <line x1="14" y1="0" x2="14" y2="-12" stroke="#8a9096" strokeWidth="1.4" />
        <rect x="-26" y="-34" width="52" height="22" fill="#f7f7f5" stroke="#9aa0a6" />
        <text x="0" y="-26.5" textAnchor="middle" className="lot-sign small">DAYS SINCE LAST INCIDENT</text>
        <text x="0" y="-15.5" textAnchor="middle" className="incident-days">{incidentDays === null ? "—" : Math.min(999, incidentDays)}</text>
      </g>
      <Box x0={hx + 2.4} y0={hy + 3.05} x1={hx + 2.8} y1={hy + 3.35} h={13} color="#dfe2e4" windows={1} glass="#9fb6c6" dash="4 2" />
      <g transform={`translate(${p(hx + 2.25, hy + 3.3)[0].toFixed(1)} ${p(hx + 2.25, hy + 3.3)[1].toFixed(1)})`}>
        <PersonBody shirt="#5d6873" skin="#d9a07a" pants="#2d3238" />
      </g>
    </g>
  ) : null;

  // people protesting out front, more of them the less the public likes you
  const crowd = Math.round(Math.max(0, Math.min(1, unrest)) * 14);
  const protest = Array.from({ length: crowd }, (_, i) => {
    const r = rng(hash(`${place}:crowd:${i}`));
    return <Person key={i} x={hx - 0.6 + r() * 4} y={hy + 3.55 + r() * 0.35} r={r} sign={i % 2 ? YARD_SIGNS[i % YARD_SIGNS.length] : undefined} className="protester" />;
  });

  // the welcome sign at the edge of town, with a population that only goes one way
  const pop = Math.max(12, 3000 + (hash(place) % 60000) - owned.length * 420 - plotMine.filter(Boolean).length * 180);
  const town0 = place.split(",")[0].toUpperCase();
  const [wx, wy] = p(-2.6, 4 * rows + 1.4);
  const welcome = (
    <g transform={`translate(${wx.toFixed(1)} ${wy.toFixed(1)})`} pointerEvents="none">
      <line x1="-24" y1="0" x2="-24" y2="-14" stroke="#6b4a32" strokeWidth="2" />
      <line x1="24" y1="0" x2="24" y2="-14" stroke="#6b4a32" strokeWidth="2" />
      <rect x="-40" y="-44" width="80" height="32" rx="4" fill="#2f6f4f" stroke="#fff" strokeWidth="1.5" />
      <text y="-32" textAnchor="middle" className="welcome-sign">WELCOME TO {town0.slice(0, 14)}</text>
      <text y="-19" textAnchor="middle" className="welcome-sign small">POP. {pop.toLocaleString("en-US")}</text>
    </g>
  );

  return (
    <div
      className={`cityview look-${look}${tool ? " is-placing" : ""}${buying ? " is-buying" : ""}`}
      ref={wrap}
      style={{ "--grass": pal.grass, "--accent": style.accent } as React.CSSProperties}
    >
      <svg ref={svgRef} className="city-svg" role="img" aria-label={label} onClick={(e) => !(e.target as Element).closest(".cityplot, .townblock") && onBackground()}>
        <defs>
          <radialGradient id={drawArgs.glow}>
            <stop offset="0" stopColor={style.accent} stopOpacity="0.25" />
            <stop offset="1" stopColor={style.accent} stopOpacity="0" />
          </radialGradient>
          <pattern id="chainlink" width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M0 0 L4 4 M4 0 L0 4" stroke="#8f969c" strokeWidth="0.35" />
          </pattern>
        </defs>
        <g transform={view.toString()}>
          {town.ground}
          {town.outskirts}
          {town.streets}
          {town.cars}
          {town.walkers}
          {depths.map((d) => (
            <g key={d}>
              {town.byDepth.get(d)}
              {dyn.get(d)}
            </g>
          ))}
          {ghost}
          {front}
          {protest}
          {welcome}
          {town.fog}
          {overlay}
          {prices}
        </g>
      </svg>
      {(pal.weather === "rain" || pal.weather === "snow") && <div className={`weather weather-${pal.weather}`} aria-hidden="true" />}
      <div className="city-zoom-btns">
        <button aria-label="Zoom in" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1.3)}>+</button>
        <button aria-label="Zoom out" onClick={() => zoomer.current && zoomer.current.scaleBy(select(svgRef.current!), 1 / 1.3)}>−</button>
      </div>
    </div>
  );
}

function PlotTile({ i, plot, bx, by, place, pal, mine, drawArgs, selected, hover, tool, why, onClick, onHover }: { i: number; plot: CityPlot; bx: number; by: number; place: string; pal: Palette; mine: Set<string>; drawArgs: { pal: Palette; style: LabStyle; glow: string }; selected: boolean; hover: boolean; tool: Tool | null; why: string | null; onClick: () => void; onHover: (on: boolean) => void }) {
  const gx = bx * 4 + 1, gy = by * 4 + 1;
  const diamond = quad(gx, gy, gx + 3, gy + 3);
  const [cx, cy] = p(gx + 1.5, gy + 1.5);
  const placing = !!tool && plot.kind === "empty";
  const yours = plot.kind === "building" || plot.kind === "empty";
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
      {yours ? (
        <g>
          <polygon className="plot-ground" points={diamond} fill={CAMPUS.pad} opacity="0" />
          <Fence bx={bx} by={by} mine={mine} front={false} />
          {plot.kind === "empty" && <polygon points={quad(gx + 0.2, gy + 0.2, gx + 2.8, gy + 2.8)} fill={CAMPUS.dead} opacity="0.55" />}
          {plot.kind === "empty" && !placing && (
            <g className="plot-plus" transform={`translate(${cx} ${cy})`}>
              <ellipse rx="18" ry="9" />
              <path d="M-6 0 H6 M0 -3.2 V3.2" />
            </g>
          )}
          {placing && <polygon className="plot-place" points={diamond} />}
          {plot.kind === "building" && ART[plot.art].draw({ gx, gy, tier: plot.tier, size: plot.size ?? 0, progress: plot.progress, ...drawArgs })}
          <CampusProps bx={bx} by={by} seed={hash(`${place}:prop:${bx},${by}`)} empty={plot.kind === "empty"} />
          <Fence bx={bx} by={by} mine={mine} front />
        </g>
      ) : (
        <g>
          {/* still somebody's street */}
          <polygon className="plot-ground" points={diamond} fill={pal.grass} />
          <Block lot={lotAt(place, pal, bx, by, null)} ox={gx} oy={gy} pal={pal} seed={hash(`${place}:${bx}:${by}:lot`)} near={false} />
          {plot.kind === "forsale" && (
            <g transform={`translate(${p(gx + 0.6, gy + 2.85)[0]} ${p(gx + 0.6, gy + 2.85)[1]})`}>
              <line x1="0" y1="0" x2="0" y2="-20" stroke="#6b4a32" strokeWidth="1.6" />
              <line x1="0" y1="-18" x2="16" y2="-18" stroke="#6b4a32" strokeWidth="1.4" />
              <rect x="2" y="-17" width="26" height="14" fill="#fff" stroke="#c0392b" strokeWidth="1.2" />
              <text x="15" y="-12" textAnchor="middle" className="tiny-sign red">FOR SALE</text>
              <text x="15" y="-6" textAnchor="middle" className="tiny-sign">{plot.price}</text>
            </g>
          )}
        </g>
      )}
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
        {badge.progress !== undefined && <rect x={-w / 2 + 6} y="6" width={Math.max(0, Math.min(1, badge.progress)) * (w - 12)} height="2" className="badge-bar" />}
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

export { SLOGANS };
