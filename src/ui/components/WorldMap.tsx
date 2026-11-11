import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { loadCountries, type Countries } from "../mapData";
import { useSettings } from "../settings";

/** Political-map colours for the full-colour theme. */
const COUNTRY_COLORS = ["#e9c46a", "#f4a261", "#8ab17d", "#e76f51", "#c39bd3", "#7fb3d5", "#f7dc6f", "#a3d9a5", "#f0b7a4", "#b8c480"];
function nameHash(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}


export interface Marker {
  id: string;
  lon: number;
  lat: number;
  label: string;
  kind: "player" | "rival" | "farm" | "place";
  labelBelow?: boolean; // label down and to the right, clear of neighbours above and to the left
  icon?: "fab"; // drawn as a little campus instead of a dot
  color?: string;
  onClick?: () => void;
}

interface Box { x: number; y: number; w: number; h: number }
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where each label goes, in screen pixels from its marker: the usual spot if it's free, otherwise the
 * first free spot nearby, stacking further down for crowded places like the Bay Area.
 */
function placeLabels(points: { m: Marker; x: number; y: number; w: number }[]): Map<string, { lx: number; ly: number }> {
  // labels keep off every marker's own dot (and Envy's campus)
  const placed: Box[] = points.map(({ m, x, y }) => (m.icon === "fab" ? { x: x - 19, y: y - 17, w: 38, h: 26 } : { x: x - 6, y: y - 6, w: 12, h: 12 }));
  const out = new Map<string, { lx: number; ly: number }>();
  const order = [...points].sort((a, b) => (a.m.kind === "player" ? -1 : b.m.kind === "player" ? 1 : 0));
  for (const { m, x, y, w } of order) {
    const left = -12 - w + 4;
    const usual = m.kind === "player" ? { lx: 12, ly: -12 } : m.labelBelow ? { lx: 12, ly: 26 } : { lx: left, ly: 14 };
    const tries = [usual, { lx: 12, ly: 14 }, { lx: left, ly: -8 }, { lx: 12, ly: -8 }];
    for (let n = 1; n <= 6; n++) tries.push({ lx: left, ly: 14 + 23 * n }, { lx: 12, ly: 14 + 23 * n }, { lx: left, ly: -8 - 23 * n });
    const box = (t: { lx: number; ly: number }): Box => ({ x: x + t.lx - 4, y: y + t.ly - 13, w, h: 20 });
    const pick = tries.find((t) => !placed.some((b) => overlaps(b, box(t)))) ?? usual;
    placed.push(box(pick));
    out.set(m.id, pick);
  }
  return out;
}

/** A chip maker's campus: a fab hall, an office block and a chip on the roof. */
function FabIcon() {
  return (
    <g className="marker-fab" transform="scale(1.7)">
      <rect className="fab-hall" x={-11} y={-5} width={14} height={9} />
      <rect className="fab-office" x={3} y={-10} width={8} height={14} />
      <path className="fab-roof" d="M-11 -5 L-7.5 -9 L-4 -5 L-0.5 -9 L3 -5" />
      <rect className="fab-chip" x={-6.5} y={-2.5} width={5} height={5} />
      <path className="fab-pins" d="M-7.5 -1 h1 M-7.5 1 h1 M-1.5 -1 h1 M-1.5 1 h1" />
      <path className="fab-windows" d="M5 -7 h4 M5 -4 h4 M5 -1 h4" />
    </g>
  );
}

export function WorldMap({ markers }: { markers: Marker[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 1200, h: 700 });
  const [countries, setCountries] = useState<Countries | null>(null);
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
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

  // Fill the screen: fit the globe to the width, or to the height on tall (phone) screens.
  const projection = useMemo(() => {
    const sphere = { type: "Sphere" } as const;
    const p = geoNaturalEarth1().fitWidth(size.w, sphere);
    const [[, y0], [, y1]] = geoPath(p).bounds(sphere);
    if (y1 - y0 < size.h) {
      p.fitHeight(size.h, sphere);
      const [[x0], [x1]] = geoPath(p).bounds(sphere);
      const [tx, ty] = p.translate();
      p.translate([tx + (size.w - (x1 - x0)) / 2 - x0, ty]);
    }
    return p;
  }, [size]);
  const path = useMemo(() => geoPath(projection), [projection]);
  const bounds = useMemo(() => path.bounds({ type: "Sphere" }), [path]);

  // Pan and zoom, starting centred on the first marker (the player's HQ).
  useEffect(() => {
    const svg = select(svgRef.current!);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12])
      .translateExtent([
        [Math.min(0, bounds[0][0]), Math.min(0, bounds[0][1])],
        [Math.max(size.w, bounds[1][0]), Math.max(size.h, bounds[1][1])],
      ])
      .on("zoom", (e) => setTransform(e.transform));
    svg.call(z);
    const hq = markers.find((m) => m.kind === "player") ?? markers[0];
    const pt = hq && projection([hq.lon, hq.lat]);
    if (pt) {
      const k = size.w < 700 ? 1.6 : 2.4;
      svg.call(z.transform, zoomIdentity.translate(size.w / 2 - pt[0] * k, size.h / 2 - pt[1] * k).scale(k));
    }
    return () => {
      svg.on(".zoom", null);
    };
    // Recentre only when the map size changes, not on every marker update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection, size]);

  const k = transform.k;
  const labels = useMemo(() => {
    const pts = markers.flatMap((m) => {
      const p = m.kind === "farm" ? null : projection([m.lon, m.lat]);
      return p ? [{ m, x: p[0] * k + transform.x, y: p[1] * k + transform.y, w: m.label.length * 7.4 + 12 }] : [];
    });
    return placeLabels(pts);
  }, [markers, projection, k, transform.x, transform.y]);

  return (
    <div className="map-wrap" ref={wrapRef}>
      <svg ref={svgRef} className="map" width={size.w} height={size.h} role="img" aria-label="World map">
        <g transform={transform.toString()}>
          <path className="map-sphere" d={path({ type: "Sphere" }) ?? undefined} />
          <path className="map-graticule" d={path(geoGraticule10()) ?? undefined} strokeWidth={0.5 / k} />
          {countries?.features.map((f, i) => (
            <path
              key={f.id ?? i}
              className={`map-country ${hovered === f.properties.name ? "is-hover" : ""}`}
              style={{ "--c": COUNTRY_COLORS[(nameHash(f.properties.name ?? "") + i) % COUNTRY_COLORS.length] } as React.CSSProperties}
              d={path(f) ?? undefined}
              strokeWidth={0.6 / k}
              onPointerEnter={() => setHovered(f.properties.name)}
              onPointerLeave={() => setHovered((h) => (h === f.properties.name ? null : h))}
            />
          ))}
          {markers.map((m) => {
            const p = projection([m.lon, m.lat]);
            if (!p) return null;
            const labelW = m.label.length * 7.4 + 12;
            // labels for rivals sit to the left; crowded ones move to the nearest free spot (placeLabels)
            const { lx, ly } = labels.get(m.id) ?? { lx: 12, ly: 14 };
            const far = Math.abs(ly) > 30 && !m.labelBelow;
            return (
              <g
                key={m.id}
                className={`marker marker-${m.kind} ${m.onClick ? "is-clickable" : ""}`}
                transform={`translate(${p[0]},${p[1]}) scale(${1 / k})`}
                style={m.color ? ({ "--marker": m.color } as React.CSSProperties) : undefined}
                role={m.onClick ? "button" : undefined}
                tabIndex={m.onClick ? 0 : undefined}
                aria-label={m.onClick ? `Visit ${m.label}` : m.label}
                onClick={m.onClick}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && m.onClick?.()}
              >
                {m.kind === "farm" ? (
                  <>
                    <title>{m.label}</title>
                    <rect className="marker-farm" x={-3.5} y={-3.5} width={7} height={7} />
                  </>
                ) : (
                  <>
                {m.kind === "player" && <circle className="marker-pulse" r={14} />}
                {far && <line className="marker-leader" x1={0} y1={0} x2={lx < 0 ? lx + labelW - 4 : lx - 4} y2={ly - 3} />}
                <circle className="marker-hit" r={16} />
                {m.icon === "fab" ? <FabIcon /> : <circle className="marker-dot" r={m.kind === "player" ? 5 : 4.5} />}
                <g className="marker-label" transform={`translate(${lx},${ly})`}>
                  <rect x={-4} y={-13} width={labelW} height={20} rx={2} />
                  <text x={2} y={2}>{m.label}</text>
                </g>
                  </>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-hover mono" aria-live="polite">{showNames ? hovered ?? "" : ""}</div>
      <div className="map-hint">Drag to pan · scroll or pinch to zoom</div>
    </div>
  );
}
