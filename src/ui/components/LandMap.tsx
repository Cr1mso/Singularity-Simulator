// The map: one stretch of country with every lab's campus at its own random spot, the landmarks,
// plots of land for sale, highways between them and woods, hamlets and a coast in between. Zoom
// out to see everything, zoom in to see a campus close up: people walking its streets and trucks
// bringing GPUs. Drag to pan, scroll or pinch to zoom.
import type React from "react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { CampusScene, CELLS, RING, sceneGeometry, type PlotState } from "./CampusScene";
import { House, LAND, p, Palm, pts, quad, Tree } from "./campusArt";
import { layoutMap, MAP_H, MAP_W, siteRect, truckRoute, type MapLayout, type SlotReq } from "../mapLayout";

export interface MapSite {
  slot: string; // which slot of the layout it stands on
  kind: "player" | "rival" | "place" | "sale";
  label: string;
  sub?: string; // a second line on its tag
  color: string;
  cols: number;
  rows: number;
  plots: PlotState[];
  seed: number;
  onClick?: () => void;
  gpuCount?: number;
  dropPlot?: number | null;
  truckFrom?: string; // the slot trucks come from (the chip maker)
}

interface Props {
  seed: number;
  slots: SlotReq[];
  sites: MapSite[];
  focus: string; // the slot to start on
}

/** Where the map was when you last left it, so coming back doesn't throw you somewhere else. */
let lastView: { focus: string; t: ZoomTransform } | null = null;

const Ground = memo(function Ground({ layout }: { layout: MapLayout }) {
  const lines: React.ReactElement[] = [];
  for (let i = 0; i <= MAP_W; i += 2) {
    const a = p(i, 0), b = p(i, MAP_H);
    lines.push(<line key={`x${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} vectorEffect="non-scaling-stroke" />);
  }
  for (let j = 0; j <= MAP_H; j += 2) {
    const a = p(0, j), b = p(MAP_W, j);
    lines.push(<line key={`y${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} vectorEffect="non-scaling-stroke" />);
  }
  const shore = [...layout.coast.map(([x, y]) => p(x, y)), p(-4, MAP_H), p(-4, 0)];
  const { highwaysX: hxs, highwayY: hy } = layout;
  return (
    <g>
      <polygon points={quad(-4, -4, MAP_W + 4, MAP_H + 4)} fill={LAND.sand} />
      <g stroke={LAND.grid} strokeWidth="1">{lines}</g>
      <polygon points={pts(shore)} fill={LAND.water} stroke={LAND.waterEdge} strokeWidth="6" />
      <g fill={LAND.road} stroke={LAND.roadEdge} strokeWidth="0.6">
        {hxs.map((hx) => (
          <polygon key={hx} points={quad(hx, -4, hx + 2, MAP_H + 4)} />
        ))}
        <polygon points={quad(hxs[0] + 2, hy, hxs[hxs.length - 1], hy + 2)} />
      </g>
      <g stroke={LAND.dash} strokeWidth="2" strokeDasharray="10 9">
        {hxs.map((hx) => {
          const a = p(hx + 1, -4), b = p(hx + 1, MAP_H + 4);
          return <line key={hx} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })}
        {(() => {
          const a = p(hxs[0] + 2, hy + 1), b = p(hxs[hxs.length - 1], hy + 1);
          return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
        })()}
      </g>
      {layout.decor.map((d, i) =>
        d.kind === "house" ? <House key={i} x={d.x} y={d.y} along={d.along} /> : d.kind === "palm" ? <Palm key={i} x={d.x} y={d.y} s={d.s} /> : <Tree key={i} x={d.x} y={d.y} s={d.s} />,
      )}
    </g>
  );
});

export function LandMap({ seed, slots, sites, focus }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: 1200, h: 700 });
  const slotKey = slots.map((s) => `${s.id}:${s.cols}x${s.rows}`).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layout = useMemo(() => layoutMap(seed, slots), [seed, slotKey]);
  const [view, setView] = useState<ZoomTransform>(() => (lastView?.focus === focus ? lastView.t : zoomIdentity));
  const viewRef = useRef(view);

  useEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the whole map in screen pixels (k = 1)
  const left = p(0, MAP_H)[0], right = p(MAP_W, 0)[0], top = p(0, 0)[1] - 120, bottom = p(MAP_W, MAP_H)[1];
  const fitAll = Math.min(size.w / (right - left), size.h / (bottom - top));

  useEffect(() => {
    const svg = select(svgRef.current!);
    const apply = (t: ZoomTransform) => {
      worldRef.current?.setAttribute("transform", t.toString());
      svgRef.current?.style.setProperty("--ik", String(1 / t.k));
      viewRef.current = t;
      lastView = { focus, t };
    };
    let timer = 0;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([fitAll * 0.9, 2.6])
      .translateExtent([
        [left - 200, top - 200],
        [right + 200, bottom + 200],
      ])
      .clickDistance(4)
      .on("zoom", (e) => {
        apply(e.transform);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setView(e.transform), 120);
      });
    svg.call(z);
    let start = lastView?.focus === focus ? lastView.t : null;
    if (!start) {
      const home = layout.sites.get(focus);
      if (home) {
        const { GW, GH } = sceneGeometry(home.cols, home.rows);
        const [cx, cy] = p(home.ox + GW / 2 + 2, home.oy + GH / 2, 30);
        const k = Math.min(1.1, (size.w * 0.75) / ((GW + GH + 4 * RING + 6) * 32));
        start = zoomIdentity.translate(size.w / 2 - cx * k, size.h / 2 - cy * k).scale(k);
      } else start = zoomIdentity.translate(size.w / 2 - ((left + right) / 2) * fitAll, size.h / 2 - ((top + bottom) / 2) * fitAll).scale(fitAll);
    }
    svg.call(z.transform, start);
    setView(start);
    return () => {
      window.clearTimeout(timer);
      svg.on(".zoom", null);
    };
    // recentre only when the map's size changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, layout]);

  // which campuses are on screen and close enough to see people walking
  const near = view.k >= 0.42;
  const onScreen = (ox: number, oy: number, cols: number, rows: number) => {
    const r = siteRect(ox, oy, cols, rows);
    const xs = [p(r.x0, r.y1)[0], p(r.x1, r.y0)[0]].map((x) => x * view.k + view.x);
    const ys = [p(r.x0, r.y0)[1] - 140, p(r.x1, r.y1)[1]].map((y) => y * view.k + view.y);
    return xs[1] > 0 && xs[0] < size.w && ys[1] > 0 && ys[0] < size.h;
  };

  const placed = sites
    .map((s) => ({ s, at: layout.sites.get(s.slot) }))
    .filter((x): x is { s: MapSite; at: NonNullable<typeof x.at> } => !!x.at)
    .sort((a, b) => a.at.ox + a.at.oy - (b.at.ox + b.at.oy));

  return (
    <div className="map-wrap land-wrap" ref={wrapRef}>
      <svg ref={svgRef} className="map land-map" width={size.w} height={size.h} role="img" aria-label="Map">
        <g ref={worldRef} transform={view.toString()}>
          <Ground layout={layout} />
          {placed.map(({ s, at }) => {
            const [tx, ty] = p(at.ox, at.oy);
            const stub = at.hx - (at.ox + at.cols * CELLS + 1 + RING);
            const from = s.truckFrom ? layout.sites.get(s.truckFrom) : undefined;
            const route = truckRoute(layout, from, at).map(([x, y]): [number, number] => [x - at.ox, y - at.oy]);
            return (
              <g
                key={s.slot}
                transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}
                className={`land-site land-${s.kind} ${s.onClick ? "is-clickable" : ""}`}
                onClick={s.onClick}
              >
                <title>{s.sub ? `${s.label}: ${s.sub}` : s.label}</title>
                <CampusScene
                  cols={s.cols}
                  rows={s.rows}
                  plots={s.plots}
                  seed={s.seed}
                  stub={stub}
                  accent={s.color}
                  animate={near && onScreen(at.ox, at.oy, at.cols, at.rows)}
                  gpuCount={s.gpuCount}
                  dropPlot={s.dropPlot ?? null}
                  approach={route}
                />
              </g>
            );
          })}
          {placed.map(({ s, at }) => {
            const { GW } = sceneGeometry(at.cols, at.rows);
            const [x, y] = p(at.ox + GW / 2 - RING, at.oy - RING - 1);
            const w = Math.max(s.label.length * 8.4, (s.sub ?? "").length * 6.1) + 30;
            const h = s.sub ? 36 : 22;
            return (
              <g key={`tag-${s.slot}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                <g
                  className={`land-tag land-tag-${s.kind} ${s.onClick ? "is-clickable" : ""}`}
                  style={{ "--tag": s.color } as React.CSSProperties}
                  onClick={s.onClick}
                  role={s.onClick ? "button" : undefined}
                  tabIndex={s.onClick ? 0 : undefined}
                  aria-label={s.label}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && s.onClick?.()}
                >
                  <rect x={-w / 2} y={-h - 8} width={w} height={h} rx={3} />
                  <circle cx={-w / 2 + 11} cy={-h - 8 + 11} r={4} className="land-tag-dot" />
                  <text x={-w / 2 + 20} y={-h - 8 + 15} className="land-tag-name">{s.label}</text>
                  {s.sub && <text x={-w / 2 + 20} y={-h - 8 + 30} className="land-tag-sub">{s.sub}</text>}
                  <path d={`M-5 -8 L0 0 L5 -8 Z`} className="land-tag-pin" />
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-hint">Drag to pan · scroll or pinch to zoom in on a campus</div>
    </div>
  );
}
