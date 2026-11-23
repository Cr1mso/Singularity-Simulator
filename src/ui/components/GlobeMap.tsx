// The world map, drawn like a paper road map: sand-coloured land, pale sea, dashed borders, the US
// states with their names, towns and the interstates between them. Every lab has its own campus in
// its own US state (`globePlaces.ts`), drawn right on the map as a little isometric town with its
// name on a pill underneath. Click a campus to fly in; up close it's the full Campus drawing, people
// walking and GPU trucks driving in. Labs off screen get a pill at the top right that flies you there.
import type React from "react";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoCentroid, geoDistance, geoNaturalEarth1, geoPath } from "d3-geo";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import { loadCountries, loadNation, loadStates, type Countries } from "../mapData";
import { useSettings } from "../settings";
import { placeSlots, stateCapacity, type Placed, type SlotReq } from "../globePlaces";
import { countryTerrain, STATE_TERRAIN, TERRAIN } from "../../content/usMap";
import { CampusScene, RING, sceneGeometry, type PlotRect, type PlotState } from "./CampusScene";
import { p } from "./campusArt";

export interface MapSite {
  slot: string;
  kind: "player" | "rival" | "place" | "sale";
  label: string;
  sub?: string;
  color: string;
  cols: number;
  rows: number;
  plots: PlotState[];
  rects?: PlotRect[]; // plots that span more than one (the big headquarters)
  seed: number;
  onClick?: () => void;
  gpuCount?: number;
  dropPlot?: number | null;
  campus?: number; // one of your campuses: its id
  onPlot?: (plot: number) => void; // click a building or plot up close
  selected?: number | null;
  landmark?: string; // a landmark drawn as one big building (`LANDMARKS`)
}

interface Props {
  seed: number;
  slots: SlotReq[];
  sites: MapSite[];
  focus: string; // the slot to start on (your lab)
  fly?: { slot: string; n: number } | null; // fly to this slot whenever n changes
  panelOpen?: boolean; // the campus panel covers the right of the map
  hidden?: boolean; // kept mounted on another tab: not shown, nothing moves
  onState?: (state: string, mine: MapSite | null, room: { count: number; capacity: number }) => void; // a click on a US state: your campus there, if any, and how full it is
  onPlaced?: (spots: Map<string, Placed>) => void; // where every slot landed, once the states load
}

const CAMPUS_SHARE = 0.0055; // a 4x3 campus is this share of the globe's width
const FOOT: [number, number] = [360 * CAMPUS_SHARE * 1.1, 360 * CAMPUS_SHARE * 0.6]; // its rough size in degrees, lon and lat
const NATIVE_W = 1150; // a 4x3 campus, roughly, in its own units
const MAX_K = 160;
const STUB = 3; // the campus's road out, before it joins the map's roads
const CLOSE_PX = 300; // a campus this wide on screen opens when clicked; smaller, you fly in first
const OCEANS: { name: string; at: [number, number] }[] = [
  { name: "Pacific Ocean", at: [-131, 33] },
  { name: "Atlantic Ocean", at: [-64, 33] },
  { name: "Gulf of Mexico", at: [-90, 25.6] },
];
const NEIGHBOURS: { name: string; at: [number, number] }[] = [
  { name: "Canada", at: [-100, 52.5] },
  { name: "Mexico", at: [-103, 25] },
];
const USA = "840";
const PANEL_W = 420; // the campus panel's width (styles.css, .map-side)
const MILES = 3958.8;
const SETTLE_MS = 250; // during a drag or zoom, at most one redraw this often, and only when the picture needs it
const STILL_MS = 180; // walkers and trucks start moving again this long after a drag or zoom ends

/** Where the map was when you last left it. */
let lastView: { focus: string; t: ZoomTransform; w: number; h: number } | null = null;

/** How far below a campus's centre its name pill goes, in the campus's own units. */
function pillDrop(cols: number, rows: number): number {
  const { GW, GH } = sceneGeometry(cols, rows);
  return p(GW + RING, GH + RING)[1] - p(GW / 2, GH / 2)[1] + 8;
}

export function GlobeMap({ seed, slots, sites, focus, fly, panelOpen, onState, onPlaced, hidden = false }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<SVGSVGElement>(null);
  const topRef = useRef<SVGSVGElement>(null);
  const worldRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const liveRef = useRef<ZoomTransform>(zoomIdentity); // where the map is this instant (React's `view` catches up after a pause)
  const [size, setSize] = useState({ w: 1200, h: 700 });
  const [countries, setCountries] = useState<Countries | null>(null);
  const [states, setStates] = useState<Countries | null>(null);
  const [usa, setUsa] = useState<Countries | null>(null);
  const [view, setView] = useState<ZoomTransform>(() => (lastView?.focus === focus ? lastView.t : zoomIdentity));
  const [hovered, setHovered] = useState<string | null>(null);
  // While you drag or zoom, people and trucks on the campuses stand still: the layers then only slide as pictures
  // instead of being repainted every frame (measured: campus drags went from 10 to ~60 FPS; docs/PERFORMANCE.md).
  const [interacting, setInteracting] = useState(false);
  const { countryNamesOnHover: showNames, labLabels, labGuides, mapColors } = useSettings().visual;

  useEffect(() => {
    loadCountries().then(setCountries);
    loadStates().then(setStates);
    loadNation().then(setUsa);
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
  const campusW = (bounds[1][0] - bounds[0][0]) * CAMPUS_SHARE; // map units
  const scale = campusW / NATIVE_W;

  const slotKey = slots.map((s) => s.id).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const spots = useMemo(() => (states ? placeSlots(seed, slots, states, FOOT) : null), [seed, slotKey, states]);
  useEffect(() => {
    if (spots) onPlaced?.(spots);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots]);
  const at = (slot: string): [number, number] | null => {
    const ll = spots?.get(slot)?.at;
    return ll ? (projection(ll) as [number, number] | null) : null;
  };

  // the paper map: the states (everything that doesn't move)
  const base = useMemo(() => {
    const stateShapes = (states?.features ?? []).map((f) => {
      const [[x0, y0], [x1, y1]] = path.bounds(f);
      return { f, d: path(f) ?? "", w: Math.min(x1 - x0, (y1 - y0) * 1.6) };
    });
    return { stateShapes };
  }, [projection, path, states]);

  // every outline on the paper map as a path string, worked out once per window size
  const land = useMemo<LandShapes>(() => {
    const sphere = path({ type: "Sphere" }) ?? "";
    const others = (countries?.features ?? [])
      .filter((f) => String(f.id) !== USA)
      .map((f, i) => ({ key: String(f.id ?? i), name: f.properties.name, d: path(f) ?? "", fill: TERRAIN[countryTerrain(f.properties.name, geoCentroid(f)[1])].fill }));
    const us = base.stateShapes.map(({ f, d }, i) => ({ key: `s${i}`, name: f.properties.name, d, fill: TERRAIN[STATE_TERRAIN[f.properties.name] ?? "farmland"].fill }));
    const coast = (usa?.features ?? []).map((f) => path(f) ?? "");
    return { sphere, others, us, coast };
  }, [path, countries, usa, base]);

  const flyTo = (pt: [number, number], k: number) => {
    const svg = wrapRef.current;
    if (!svg || !zoomRef.current) return;
    const kk = Math.min(MAX_K, k);
    const cxScreen = panelOpen ? (size.w - Math.min(PANEL_W, size.w * 0.92)) / 2 : size.w / 2; // the part of the map the panel doesn't cover
    const t = zoomIdentity.translate(cxScreen - pt[0] * kk, size.h / 2 - pt[1] * kk).scale(kk);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (select(svg) as any).transition().duration(900).call(zoomRef.current.transform, t);
  };

  // the land layer is drawn at `view`; while the map moves, slide and stretch that picture to where the map is now
  const viewRef = useRef(view);
  viewRef.current = view;
  const slideBase = () => {
    const t = liveRef.current, v = viewRef.current;
    const r = t.k / v.k;
    const same = Math.abs(r - 1) < 1e-6 && Math.abs(t.x - v.x) < 0.01 && Math.abs(t.y - v.y) < 0.01;
    const css = same ? "" : `translate(${t.x - r * v.x}px, ${t.y - r * v.y}px) scale(${r})`;
    if (baseRef.current) baseRef.current.style.transform = css;
    if (topRef.current) topRef.current.style.transform = css;
  };
  // Names, waves and pills keep their size on screen at any zoom through --ik (1 / zoom). It is set on just those
  // elements: setting it on the wrapper made the browser restyle every campus element on every zoom step.
  const scaledRef = useRef<HTMLElement[]>([]);
  const ikRef = useRef(0);
  const setIk = (k: number, force = false) => {
    if (!force && k === ikRef.current) return; // a drag doesn't change the zoom: touch nothing
    ikRef.current = k;
    const v = String(1 / k);
    for (const el of scaledRef.current) el.style.setProperty("--ik", v);
  };
  useLayoutEffect(() => {
    slideBase();
    scaledRef.current = wrapRef.current ? [...wrapRef.current.querySelectorAll<HTMLElement>(".pm-name, .pm-wave, .pm-city, .pm-pill")] : [];
    setIk(liveRef.current.k, true);
  });

  // the + and − buttons: zoom about the middle of the part of the map you can see
  const zoomBy = (f: number) => {
    const el = wrapRef.current;
    if (!el || !zoomRef.current) return;
    const cx = panelOpen ? (size.w - Math.min(PANEL_W, size.w * 0.92)) / 2 : size.w / 2;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (select(el) as any).transition().duration(300).call(zoomRef.current.scaleBy, f, [cx, size.h / 2]);
  };

  useEffect(() => {
    const svg = select(wrapRef.current!);
    const ready = !!spots;
    // Panning and zooming move the campus layer directly and slide the land layer as a picture
    // (a composited layer, so no repainting); React catches up a moment after the map stops,
    // and at least every SETTLE_MS during a long drag, when the land is redrawn sharp.
    let settled = 0;
    const apply = (t: ZoomTransform) => {
      liveRef.current = t;
      setIk(t.k);
      slideBase();
      if (ready) lastView = { focus, t, w: size.w, h: size.h };
    };
    let timer = 0, still = 0, moving = false;
    const z = zoom<HTMLDivElement, unknown>()
      .scaleExtent([1, MAX_K])
      .translateExtent([
        [Math.min(0, bounds[0][0]), Math.min(0, bounds[0][1])],
        [Math.max(size.w, bounds[1][0]), Math.max(size.h, bounds[1][1])],
      ])
      .clickDistance(4)
      .filter((e: Event) => {
        const me = e as MouseEvent;
        if ((me.ctrlKey && e.type !== "wheel") || me.button) return false;
        return !(e.target as Element | null)?.closest?.("button, .pm-away, .pm-zoom-btns"); // the guides and zoom buttons are buttons, not map
      })
      // While the map moves, nothing on it is hit-tested or hovered: hover effects (a filter, a fill) on whatever slid
      // under the cursor repainted a whole layer on every frame. The class goes straight on the element (no React render).
      // (only once it really moves: a plain click must still reach the building under the cursor)
      .on("end", () => { if (!moving) return; window.clearTimeout(still); still = window.setTimeout(() => { moving = false; wrapRef.current?.classList.remove("is-moving"); setInteracting(false); }, STILL_MS); })
      .on("zoom", (e) => {
        window.clearTimeout(still);
        if (!moving) { moving = true; wrapRef.current?.classList.add("is-moving"); setInteracting(true); }
        apply(e.transform);
        window.clearTimeout(timer);
        // Redrawing the map at the new view re-rasterises its whole (very large) layers: measured as the main cost of
        // a drag. So while it moves, redraw only when the picture has slid near the edge of its margin or been
        // stretched too far by zooming; otherwise once, just after it stops.
        const t = e.transform as ZoomTransform, v = viewRef.current, r = t.k / v.k;
        const slidX = Math.abs(t.x - r * v.x), slidY = Math.abs(t.y - r * v.y);
        const needed = slidX > margin * 0.7 || slidY > margin * 0.7 || r > 2 || r < 0.5;
        const now = performance.now();
        if (needed && now - settled > SETTLE_MS) {
          settled = now;
          setView(t);
        } else timer = window.setTimeout(() => ((settled = performance.now()), setView(t)), 90);
      });
    zoomRef.current = z;
    svg.call(z);
    // a kept view only fits the window size it was made at; otherwise start fresh on your campus
    const kept = lastView?.focus === focus && lastView.w === size.w && lastView.h === size.h ? lastView.t : null;
    if (kept) svg.call(z.transform, kept);
    else {
      // start zoomed in on your own campus, as close as flying to it (big enough to click its buildings)
      const pt = at(focus);
      const k = Math.min(MAX_K, Math.min(CLOSE_PX * 1.6, size.w * 0.8, size.h * 0.9) / campusW);
      const cx = panelOpen ? (size.w - Math.min(PANEL_W, size.w * 0.92)) / 2 : size.w / 2;
      svg.call(z.transform, pt ? zoomIdentity.translate(cx - pt[0] * k, size.h / 2 - pt[1] * k).scale(k) : zoomIdentity);
    }
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(still);
      wrapRef.current?.classList.remove("is-moving");
      svg.on(".zoom", null);
    };
    // recentre only when the map's size changes or the labs first get their places
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection, !!spots]);

  // fly to a slot when asked (a campus picked in the panel, a campus just bought)
  useEffect(() => {
    if (!fly) return;
    const pt = at(fly.slot);
    if (pt) flyTo(pt, Math.max(view.k, (CLOSE_PX * 1.6) / campusW));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fly?.n, !!spots]);

  // a click on a state: whose campus is there, if anyone's
  const clickStateRef = useRef<(name: string) => void>(() => {});
  const clickState = (name: string) => {
    if (!onState || !spots || !states) return;
    const f = states.features.find((x) => x.properties.name === name);
    let count = 0;
    let mine: MapSite | null = null;
    for (const [slot, pl] of spots) {
      if (pl.state !== name) continue;
      count++;
      const site = sites.find((x) => x.slot === slot);
      if (site?.kind === "player" && site.campus !== undefined) mine = mine ?? site;
    }
    onState(name, mine, { count, capacity: f ? stateCapacity(f, FOOT) : 1 });
  };

  clickStateRef.current = clickState;
  const k = view.k;
  const campusPx = campusW * k;
  const margin = Math.round(Math.max(size.w, size.h) * 0.6);
  const toScreen = (x: number, y: number): [number, number] => [x * k + view.x, y * k + view.y];
  const onScreen = (x: number, y: number, pad: number) => {
    const [sx, sy] = toScreen(x, y);
    return sx > -pad && sx < size.w + pad && sy > -pad && sy < size.h + pad;
  };

  const placed = sites
    .map((s) => ({ s, pt: at(s.slot) }))
    .filter((x): x is { s: MapSite; pt: [number, number] } => !!x.pt)
    .filter((x) => x.s.kind !== "sale" || campusPx > 40)
    .sort((a, b) => a.pt[1] - b.pt[1]);

  // labs you can't see right now: pills at the top right that fly you to them
  const centre = projection.invert?.([(size.w / 2 - view.x) / k, (size.h / 2 - view.y) / k]) ?? null;
  const away = placed
    .filter(({ s, pt }) => (s.slot.startsWith("lab:") || s.slot.startsWith("rival:")) && !onScreen(pt[0], pt[1], -30)) // main campuses (with the HQ) only
    .map(({ s, pt }) => {
      const ll = spots?.get(s.slot);
      const miles = centre && ll ? geoDistance(centre, ll.at) * MILES : 0;
      const [sx, sy] = toScreen(pt[0], pt[1]);
      const angle = (Math.atan2(sy - size.h / 2, sx - size.w / 2) * 180) / Math.PI + 90;
      return { s, pt, miles, angle, state: ll?.state };
    })
    .sort((a, b) => (a.s.kind === "player" ? -1 : b.s.kind === "player" ? 1 : a.miles - b.miles))
    .slice(0, 4);

  return (
    <div className={`map-wrap paper-map${panelOpen ? " has-panel" : ""}`} ref={wrapRef} style={hidden ? { display: "none" } : undefined}>
      {/* the land: its own layer, drawn once per projection and slid about as a picture while the map moves,
          so walkers and trucks never make it repaint (a margin round it covers a drag until it's redrawn) */}
      <svg
        ref={baseRef}
        className="map pm-base"
        width={size.w + 2 * margin}
        height={size.h + 2 * margin}
        style={{ left: -margin, top: -margin, transformOrigin: `${margin}px ${margin}px` }}
        aria-hidden="true"
      >
        <g transform={`translate(${margin} ${margin}) ${view.toString()}`}>
          <PaperBase shapes={land} hovered={hovered} mapColors={mapColors} clickable={!!onState} onState={clickStateRef} onHover={setHovered} />
        </g>
      </svg>
      {/* the campuses: a layer of their own too, so walkers only repaint the campuses */}
      <svg
        ref={topRef}
        className="map pm-top"
        width={size.w + 2 * margin}
        height={size.h + 2 * margin}
        style={{ left: -margin, top: -margin, transformOrigin: `${margin}px ${margin}px` }}
        role="img"
        aria-label="World map"
      >
        <g ref={worldRef} transform={`translate(${margin} ${margin}) ${view.toString()}`}>

          {/* names of seas and neighbours, the same size at any zoom */}
          {k > 1.6 &&
            [...OCEANS, ...NEIGHBOURS].map((o) => {
              const xy = projection(o.at);
              if (!xy) return null;
              const sea = OCEANS.includes(o);
              return (
                <g key={o.name} transform={`translate(${xy[0]} ${xy[1]})`}>
                  <text className={`pm-name ${sea ? "pm-sea-name" : "pm-country-name"}`}>{o.name.toUpperCase()}</text>
                </g>
              );
            })}
          {k > 3 &&
            OCEANS.flatMap((o) =>
              [-1, 1].map((side) => {
                const xy = projection([o.at[0] + side * 2.2, o.at[1] + (side > 0 ? -3.5 : 3)]);
                return xy ? (
                  <g key={`${o.name}${side}`} transform={`translate(${xy[0]} ${xy[1]})`}>
                    <path className="pm-wave" d="M-30 0 q7.5 -5 15 0 t15 0 t15 0 t15 0" />
                  </g>
                ) : null;
              }),
            )}

          {/* the campuses */}
          {placed.map(({ s, pt }) => {
            // drawn a screen's width beyond the edge, as React's view lags a drag; only those really in view move
            if (!onScreen(pt[0], pt[1], campusPx * 1.3 + 40 + margin)) return null;
            const inView = onScreen(pt[0], pt[1], campusPx * 0.7);
            const small = campusPx < 18;
            const { GW, GH } = sceneGeometry(s.cols, s.rows);
            const [cx, cy] = p(GW / 2, GH / 2);
            const big = campusPx >= CLOSE_PX;
            // far off, a click flies in; up close it opens another lab or landmark (your own campus opens building by building,
            // and its overview comes from clicking its state)
            const open = () => (big && s.kind !== "player" ? s.onClick?.() : flyTo(pt, Math.max(k, (CLOSE_PX * 1.6) / campusW)));
            const picking = big && !!s.onPlot;
            return (
              <g key={s.slot} transform={`translate(${pt[0]} ${pt[1]})`}>
                {small ? (
                  <g transform={`scale(${1 / k})`}>
                    <g className="pm-dot" onClick={open} role="button" aria-label={`Zoom in on ${s.label}`} style={{ "--tag": s.color } as React.CSSProperties}>
                      <circle r={10} fill="transparent" />
                      <rect x={-4} y={-4} width={8} height={8} transform="rotate(45)" />
                    </g>
                  </g>
                ) : (
                  <g transform={`scale(${scale})`}>
                    <g transform={`translate(${-cx} ${-cy})`} className={`land-site land-${s.kind}`} onClick={picking ? undefined : open}>
                      {!picking && <title>{big ? `Open ${s.label}` : `Zoom in on ${s.label}`}</title>}
                      <CampusScene
                        cols={s.cols}
                        rows={s.rows}
                        plots={s.plots}
                        rects={s.rects}
                        seed={s.seed}
                        stub={STUB}
                        accent={s.color}
                        animate={campusPx > 150 && inView && !hidden}
                        still={interacting}
                        gpuCount={s.gpuCount}
                        dropPlot={s.dropPlot ?? null}
                        selected={picking ? s.selected ?? null : null}
                        onSelect={picking ? s.onPlot : undefined}
                        labels={picking && campusPx > 520}
                        landmark={s.landmark}
                        terrain={STATE_TERRAIN[spots?.get(s.slot)?.state ?? ""] ?? "farmland"}
                        sign={s.label}
                      />
                    </g>
                  </g>
                )}
              </g>
            );
          })}

          {/* name pills under each campus (Settings can hide them) */}
          {labLabels && [...placed]
            .sort((a, b) => (a.s.kind === "player" ? 1 : 0) - (b.s.kind === "player" ? 1 : 0))
            .map(({ s, pt }) => {
              if (!onScreen(pt[0], pt[1], 200 + margin)) return null;
              if ((s.kind === "place" || s.kind === "sale") && campusPx < 30) return null;
              if (campusPx < 18 && s.kind !== "player") return null; // far out, only yours is named
              const below = campusPx < 18 ? 9 / k : pillDrop(s.cols, s.rows) * scale;
              const sub = s.kind === "player" ? "You" : s.sub ?? "";
              const w = s.label.length * 7.4 + (sub ? sub.length * 6.2 + 8 : 0) + 40;
              return (
                <g key={`pill-${s.slot}`} transform={`translate(${pt[0]} ${pt[1] + below})`}>
                  <g
                    className={`pm-pill pm-pill-${s.kind} ${s.onClick ? "is-clickable" : ""}`}
                    style={{ "--tag": s.color } as React.CSSProperties}
                    onClick={s.kind === "player" ? () => flyTo(pt, Math.max(k, (CLOSE_PX * 1.6) / campusW)) : s.onClick}
                    role={s.onClick ? "button" : undefined}
                    tabIndex={s.onClick ? 0 : undefined}
                    aria-label={`${s.label}${sub ? `, ${sub}` : ""}`}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (s.kind === "player" ? flyTo(pt, Math.max(k, (CLOSE_PX * 1.6) / campusW)) : s.onClick?.())}
                  >
                    <rect className="pm-pill-shadow" x={-w / 2} y={1.5} width={w} height={28} rx={14} />
                    <rect x={-w / 2} y={0} width={w} height={28} rx={14} />
                    <circle cx={-w / 2 + 16} cy={14} r={5} className="pm-pill-dot" />
                    <text x={-w / 2 + 29} y={18.5}>
                      <tspan className="pm-pill-name">{s.label}</tspan>
                      {sub && (
                        <tspan className="pm-pill-sub" dx={8}>
                          {sub}
                        </tspan>
                      )}
                    </text>
                  </g>
                </g>
              );
            })}
        </g>
      </svg>
      {labGuides && away.length > 0 && (
        <div className="pm-away">
          {away.map(({ s, pt, miles, angle, state }) => (
            <button key={s.slot} className="pm-away-pill" onClick={() => flyTo(pt, Math.max(k, (CLOSE_PX * 1.6) / campusW))} title={`Fly to ${s.label}'s headquarters`}>
              <span className="pm-away-dot" style={{ background: s.color }} aria-hidden="true" />
              <strong>{s.label}</strong>
              {state && <span className="pm-away-muted">{state}</span>}
              {miles > 0 && <span className="pm-away-muted">{Math.round(miles).toLocaleString("en-US")} mi</span>}
              <span className="pm-away-arrow" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true">
                ↑
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="pm-zoom-btns">
        <button aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.5)}>+</button>
        <button aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(1 / 1.5)}>−</button>
      </div>
      <div className="map-hover mono" aria-live="polite">{showNames ? hovered ?? "" : ""}</div>
      <div className="map-hint pm-hint">Drag to pan · click a campus to zoom in · click an empty state to buy land</div>
    </div>
  );
}

interface LandShape {
  key: string;
  name: string;
  d: string;
  fill: string;
}
interface LandShapes {
  sphere: string;
  others: LandShape[];
  us: LandShape[];
  coast: string[];
}

/** The sea, the countries, the US states and the US coast. Memoised: panning, zooming and the game's
 * clock don't touch it, only a hover or a change of setting does. */
const PaperBase = memo(function PaperBase({ shapes, hovered, mapColors, clickable, onState, onHover }: { shapes: LandShapes; hovered: string | null; mapColors: boolean; clickable: boolean; onState: { current: (name: string) => void }; onHover: (fn: (h: string | null) => string | null) => void }) {
  const enter = (name: string) => () => onHover(() => name);
  const leave = (name: string) => () => onHover((h) => (h === name ? null : h));
  return (
    <g>
      <path className="pm-sea" d={shapes.sphere} />
      {shapes.others.map((c) => (
        <path key={c.key} className={`pm-land ${hovered === c.name ? "is-hover" : ""}`} style={mapColors ? { fill: c.fill } : undefined} d={c.d} vectorEffect="non-scaling-stroke" onPointerEnter={enter(c.name)} onPointerLeave={leave(c.name)} />
      ))}
      {shapes.us.map((c) => (
        <path
          key={c.key}
          className={`pm-state ${hovered === c.name ? "is-hover" : ""} ${clickable ? "is-clickable" : ""}`}
          style={mapColors ? { fill: c.fill } : undefined}
          d={c.d}
          onClick={() => onState.current(c.name)}
          vectorEffect="non-scaling-stroke"
          onPointerEnter={enter(c.name)}
          onPointerLeave={leave(c.name)}
        />
      ))}
      {shapes.coast.map((d, i) => (
        <path key={`us${i}`} className="pm-coast" d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
});
