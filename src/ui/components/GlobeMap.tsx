// The world map, with every lab's campus at its own random spot on land (`globePlaces.ts`). From
// far out each lab is a dot with its name; zoom in on one (or click its dot) and the dot opens up
// into its campus, drawn like the Campus view: people walking its streets and trucks bringing GPUs.
// Plots of land for sale sit around the world too. Drag to pan, scroll or pinch to zoom.
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { loadCountries, type Countries } from "../mapData";
import { useSettings } from "../settings";
import { placeSlots, type SlotReq } from "../globePlaces";
import { CampusScene, RING, sceneGeometry, type PlotState } from "./CampusScene";
import { LAND, p, quad } from "./campusArt";

export interface MapSite {
  slot: string;
  kind: "player" | "rival" | "place" | "sale";
  label: string;
  sub?: string;
  color: string;
  cols: number;
  rows: number;
  plots: PlotState[];
  seed: number;
  onClick?: () => void;
  gpuCount?: number;
  dropPlot?: number | null;
}

interface Props {
  seed: number;
  slots: SlotReq[];
  sites: MapSite[];
  focus: string; // the slot to start on (your lab)
}

const COUNTRY_COLORS = ["#e9c46a", "#f4a261", "#8ab17d", "#e76f51", "#c39bd3", "#7fb3d5", "#f7dc6f", "#a3d9a5", "#f0b7a4", "#b8c480"];
function nameHash(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

const SCALE = 0.0022; // a campus's drawing units per map unit: a 4x3 campus is about 2.5 map units across
const MAX_K = 700;
const CLOSE_PX = 70; // a campus opens up once it would be this wide on screen
const NATIVE_W = 1150; // a 4x3 campus, roughly, in its own units
const STUB = 5; // the road out, on the map

/** Where the map was when you last left it. */
let lastView: { focus: string; t: ZoomTransform } | null = null;

export function GlobeMap({ seed, slots, sites, focus }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [size, setSize] = useState({ w: 1200, h: 700 });
  const [countries, setCountries] = useState<Countries | null>(null);
  const [view, setView] = useState<ZoomTransform>(() => (lastView?.focus === focus ? lastView.t : zoomIdentity));
  const [hovered, setHovered] = useState<string | null>(null);
  const showNames = useSettings().visual.countryNamesOnHover;

  useEffect(() => {
    loadCountries().then(setCountries);
  }, []);

  useEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // fill the screen: fit the globe to the width, or to the height on tall screens
  const projection = useMemo(() => {
    const sphere = { type: "Sphere" } as const;
    const pr = geoNaturalEarth1().fitWidth(size.w, sphere);
    const [[, y0], [, y1]] = geoPath(pr).bounds(sphere);
    if (y1 - y0 < size.h) {
      pr.fitHeight(size.h, sphere);
      const [[x0], [x1]] = geoPath(pr).bounds(sphere);
      const [tx, ty] = pr.translate();
      pr.translate([tx + (size.w - (x1 - x0)) / 2 - x0, ty]);
    }
    return pr;
  }, [size]);
  const path = useMemo(() => geoPath(projection), [projection]);
  const bounds = useMemo(() => path.bounds({ type: "Sphere" }), [path]);
  // campuses keep their size relative to the land whatever the window
  const unit = projection.scale() / 160;

  const slotKey = slots.map((s) => s.id).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const spots = useMemo(() => (countries ? placeSlots(seed, slots, countries) : null), [seed, slotKey, countries]);
  const at = (slot: string): [number, number] | null => {
    const ll = spots?.get(slot);
    return ll ? (projection(ll) as [number, number] | null) : null;
  };

  const focusOn = (slot: string, animate: boolean) => {
    const pt = at(slot);
    const svg = svgRef.current;
    if (!pt || !svg || !zoomRef.current) return;
    const k = Math.max(CLOSE_PX * 1.6, size.w * 0.55) / (NATIVE_W * SCALE * unit);
    const t = zoomIdentity.translate(size.w / 2 - pt[0] * k, size.h / 2 - pt[1] * k).scale(k);
    const sel = select(svg);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (animate) (sel as any).transition().duration(900).call(zoomRef.current.transform, t);
    else sel.call(zoomRef.current.transform, t);
  };

  useEffect(() => {
    const svg = select(svgRef.current!);
    const apply = (t: ZoomTransform) => {
      worldRef.current?.setAttribute("transform", t.toString());
      svgRef.current?.style.setProperty("--ik", String(1 / t.k));
      lastView = { focus, t };
    };
    let timer = 0;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_K])
      .translateExtent([
        [Math.min(0, bounds[0][0]), Math.min(0, bounds[0][1])],
        [Math.max(size.w, bounds[1][0]), Math.max(size.h, bounds[1][1])],
      ])
      .clickDistance(4)
      .on("zoom", (e) => {
        apply(e.transform);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setView(e.transform), 90);
      });
    zoomRef.current = z;
    svg.call(z);
    const kept = lastView?.focus === focus ? lastView.t : null;
    if (kept) svg.call(z.transform, kept);
    else {
      const pt = at(focus);
      const k = size.w < 700 ? 2.2 : 3.2;
      svg.call(z.transform, pt ? zoomIdentity.translate(size.w / 2 - pt[0] * k, size.h / 2 - pt[1] * k).scale(k) : zoomIdentity);
    }
    return () => {
      window.clearTimeout(timer);
      svg.on(".zoom", null);
    };
    // recentre only when the map's size changes or the labs first get their places
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection, !!spots]);

  const k = view.k;
  const campusPx = NATIVE_W * SCALE * unit * k; // how wide a campus is on screen now
  const close = campusPx >= CLOSE_PX;
  const onScreen = (x: number, y: number, pad: number) => {
    const sx = x * k + view.x, sy = y * k + view.y;
    return sx > -pad && sx < size.w + pad && sy > -pad && sy < size.h + pad;
  };

  const placed = sites
    .map((s) => ({ s, pt: at(s.slot) }))
    .filter((x): x is { s: MapSite; pt: [number, number] } => !!x.pt)
    .sort((a, b) => a.pt[1] - b.pt[1]);

  return (
    <div className="map-wrap globe-wrap" ref={wrapRef}>
      <svg ref={svgRef} className="map" width={size.w} height={size.h} role="img" aria-label="World map">
        <g ref={worldRef} transform={view.toString()}>
          <path className="map-sphere" d={path({ type: "Sphere" }) ?? undefined} />
          <path className="map-graticule" d={path(geoGraticule10()) ?? undefined} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          {countries?.features.map((f, i) => (
            <path
              key={f.id ?? i}
              className={`map-country ${hovered === f.properties.name ? "is-hover" : ""}`}
              style={{ "--c": COUNTRY_COLORS[(nameHash(f.properties.name ?? "") + i) % COUNTRY_COLORS.length] } as React.CSSProperties}
              d={path(f) ?? undefined}
              strokeWidth={0.6}
              vectorEffect="non-scaling-stroke"
              onPointerEnter={() => setHovered(f.properties.name)}
              onPointerLeave={() => setHovered((h) => (h === f.properties.name ? null : h))}
            />
          ))}

          {/* campuses, drawn only up close and on screen */}
          {close &&
            placed.map(({ s, pt }) => {
              const pad = campusPx * 1.2;
              if (!onScreen(pt[0], pt[1], pad)) return null;
              const { GW, GH } = sceneGeometry(s.cols, s.rows);
              const [cx, cy] = p(GW / 2, GH / 2);
              const e = RING + 1.4;
              return (
                <g key={s.slot} transform={`translate(${pt[0]} ${pt[1]}) scale(${SCALE * unit})`}>
                  <g transform={`translate(${-cx} ${-cy})`} className={`land-site land-${s.kind} ${s.onClick ? "is-clickable" : ""}`} onClick={s.onClick}>
                    <title>{s.sub ? `${s.label}: ${s.sub}` : s.label}</title>
                    <polygon points={quad(-e, -e, GW + e + STUB, GH + e)} className="globe-pad" />
                    <polygon points={quad(-e + 0.5, -e + 0.5, GW + e + STUB - 0.5, GH + e - 0.5)} fill={LAND.sand} />
                    <CampusScene
                      cols={s.cols}
                      rows={s.rows}
                      plots={s.plots}
                      seed={s.seed}
                      stub={STUB}
                      accent={s.color}
                      animate={campusPx > 160}
                      gpuCount={s.gpuCount}
                      dropPlot={s.dropPlot ?? null}
                    />
                  </g>
                </g>
              );
            })}

          {/* dots and name tags, the same size on screen at any zoom */}
          {[...placed].sort((a, b) => (a.s.kind === "player" ? 1 : 0) - (b.s.kind === "player" ? 1 : 0)).map(({ s, pt }) => {
            if (s.kind === "sale" && k < 6) return null;
            const { GW, GH } = sceneGeometry(s.cols, s.rows);
            const cy = p(GW / 2, GH / 2)[1];
            const top = (p(-RING, -RING)[1] - cy - 40) * SCALE * unit; // above the campus's far corner
            const w = Math.max(s.label.length * 8.4, (s.sub ?? "").length * 6.1) + 30;
            const h = s.sub ? 36 : 22;
            return (
              <g key={`m-${s.slot}`} transform={`translate(${pt[0]} ${pt[1] + (close ? top : 0)})`}>
                <g className={`globe-marker globe-${s.kind}`} style={{ "--tag": s.color } as React.CSSProperties}>
                  {!close && (
                    <g
                      className="globe-dot"
                      role="button"
                      tabIndex={0}
                      aria-label={`Zoom in on ${s.label}`}
                      onClick={() => focusOn(s.slot, true)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && focusOn(s.slot, true)}
                    >
                      <title>Zoom in on {s.label}</title>
                      {s.kind === "player" && <circle className="marker-pulse" r={14} />}
                      <circle r={14} fill="transparent" />
                      {s.kind === "sale" ? <rect x={-4} y={-4} width={8} height={8} className="globe-dot-sale" /> : <circle r={s.kind === "player" ? 5.5 : s.kind === "place" ? 4 : 5} className="globe-dot-fill" />}
                    </g>
                  )}
                  {(close || s.kind !== "sale") && (
                    <g transform={close ? undefined : `translate(0 ${(-6 / k).toFixed(3)})`}>
                    <g
                      className={`land-tag land-tag-${s.kind} ${s.onClick ? "is-clickable" : ""}`}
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
                      <path d="M-5 -8 L0 0 L5 -8 Z" className="land-tag-pin" />
                    </g>
                    </g>
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-hover mono" aria-live="polite">{showNames ? hovered ?? "" : ""}</div>
      <div className="map-hint">Drag to pan · scroll or pinch to zoom · click a lab's dot to fly in</div>
    </div>
  );
}
