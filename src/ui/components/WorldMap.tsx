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
  color?: string;
  onClick?: () => void;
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
            // labels for rivals sit to the left, so nearby HQs don't cover each other
            const lx = m.kind === "player" || m.labelBelow ? 12 : -12 - labelW + 4;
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
                <circle className="marker-hit" r={16} />
                <circle className="marker-dot" r={m.kind === "player" ? 5 : 4.5} />
                <g className="marker-label" transform={`translate(${lx},${m.labelBelow ? 26 : m.kind === "player" ? -12 : 14})`}>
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
