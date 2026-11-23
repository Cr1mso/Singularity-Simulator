// The Bay Area overview: a paper road map in SVG, in the style of the world map (GlobeMap.tsx).
// Areas are counties. Clicking an open area (San Francisco, Santa Clara) flies in and enters its city section.
// Ported from the Singulator map prototype (src/bay-map.js). BayView.tsx wraps it for React.
import { bayGeometry as G } from "../../content/city/bayData";
import { bayAreas, type BayArea } from "../../content/city/bayAreas";

const NS = "http://www.w3.org/2000/svg";
const el = (tag: string, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.append(n);
  return n;
};
const meta = new Map(bayAreas.map((a) => [a.id, a]));
const geo = new Map(G.areas.map((a) => [a.id, a]));
// Where the "enter" pills sit: on the real city rather than the county centroid.
const PILL_TOWN: Record<string, string> = { "san-francisco": "San Francisco", "santa-clara": "Santa Clara" };

export interface BayMapHandle {
  select: (id: string | null) => void;
  setMarks: (marks: { area: string; label: string; mine?: boolean }[]) => void;
  activate: (id: string) => void;
  zoomBy: (f: number) => void;
  reset: () => void;
  destroy: () => void;
  state: { hover: string | null; selected: string | null };
  areas: BayArea[];
}

export function createBayMap({ svg, onHover, onSelect, onEnter, marks }: {
  svg: SVGSVGElement;
  onHover?: (a: BayArea | null) => void;
  onSelect?: (a: BayArea | null) => void;
  onEnter?: (a: BayArea) => void;
  /** Small markers on the map (your lab, rival labs) at an area's pill town, drawn under the pill. */
  marks?: { area: string; label: string; mine?: boolean }[];
}): BayMapHandle {
  const view = { x: 0, y: 0, k: 1 }, state = { hover: null as string | null, selected: null as string | null, drag: null as null | { x: number; y: number; vx: number; vy: number; moved: boolean; id: number }, anim: 0 };
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${G.width} ${G.height}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const defs = el("defs", {}, svg);
  el("path", { d: G.land }, el("clipPath", { id: "bay-land-clip" }, defs));
  const hatch = el("pattern", { id: "bay-sea-lines", width: 22, height: 22, patternUnits: "userSpaceOnUse" }, defs);
  el("path", { d: "M0 11 q5.5 -3 11 0 t11 0", fill: "none", stroke: "#b6cdd0", "stroke-width": 0.8, opacity: 0.55 }, hatch);
  el("rect", { x: -4000, y: -4000, width: 9600, height: 9300, fill: "#d3e4e4" }, svg);
  const world = el("g", { class: "bay-world" }, svg);
  el("rect", { x: -4000, y: -4000, width: 9600, height: 9300, fill: "url(#bay-sea-lines)" }, world);
  // A soft shallow-water halo along the coast, then the land.
  el("path", { d: G.land, fill: "none", stroke: "#c3dadb", "stroke-width": 14, "stroke-linejoin": "round" }, world);
  el("path", { d: G.land, fill: "#e9e3cb" }, world);
  const landGroup = el("g", { "clip-path": "url(#bay-land-clip)" }, world);
  for (const c of G.context) el("path", { d: c.d, fill: "#e9e3cb", stroke: "#e9e3cb", "stroke-width": 10 }, landGroup);
  for (const c of G.context) el("path", { d: c.d, fill: "none", stroke: "#c9bc9a", "stroke-width": 0.9, "stroke-dasharray": "5 4" }, landGroup);
  const areaEls = new Map<string, Element>();
  // Thick same-colour strokes first so each county also fills the coast its coarse outline misses.
  for (const a of G.areas) el("path", { d: a.d, fill: meta.get(a.id)!.fill, stroke: meta.get(a.id)!.fill, "stroke-width": 16, "stroke-linejoin": "round" }, landGroup);
  for (const a of G.areas) {
    const m = meta.get(a.id)!;
    const p = el("path", { d: a.d, fill: m.fill, class: "bay-area" + (m.status === "open" ? " is-open" : ""), "data-area": a.id, tabindex: 0, role: "button", "aria-label": `${m.name}${m.status === "open" ? ", open the city" : ", not built yet"}` }, landGroup);
    areaEls.set(a.id, p);
  }
  for (const a of G.areas) el("path", { d: a.d, fill: "none", stroke: "#a18e68", "stroke-width": 1.1, "stroke-dasharray": "7 5", "pointer-events": "none" }, landGroup);
  const hl = el("path", { d: "", fill: "none", stroke: "#5b4a2c", "stroke-width": 2.4, "pointer-events": "none", "stroke-linejoin": "round" }, landGroup);
  el("path", { d: G.land, fill: "none", stroke: "#8fa9aa", "stroke-width": 1.3, "pointer-events": "none" }, world);
  // Roads.
  const roads = el("g", { "pointer-events": "none" }, world);
  const poly = (pts: [number, number][]) => "M" + pts.map((p) => p.join(" ")).join("L");
  for (const h of G.highways) el("path", { d: poly(h.points), fill: "none", stroke: "#fbf6e8", "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" }, roads);
  for (const h of G.highways) el("path", { d: poly(h.points), fill: "none", stroke: "#d8894c", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, roads);
  for (const b of G.bridges) {
    el("path", { d: poly(b.points), fill: "none", stroke: "#f8f2e2", "stroke-width": 6, "stroke-linecap": "round" }, roads);
    el("path", { d: poly(b.points), fill: "none", stroke: b.red ? "#c4533d" : "#7f8a8c", "stroke-width": 3, "stroke-linecap": "round" }, roads);
  }
  const shields = el("g", { "pointer-events": "none" }, world) as SVGGElement;
  for (const h of G.highways) {
    const p = h.points[Math.floor(h.points.length * 0.45)], g = el("g", { transform: `translate(${p[0]} ${p[1]})`, class: "bay-shield" }, shields);
    el("rect", { x: -11, y: -8, width: 22, height: 16, rx: 4 }, g);
    el("text", { y: 4.5 }, g).textContent = h.name;
  }
  // Water names, towns, area names.
  const labels = el("g", { "pointer-events": "none" }, world);
  for (const w of G.water) el("text", { x: w.at[0], y: w.at[1], class: "bay-water", "font-size": w.size }, labels).textContent = w.name;
  const townEls: { t: (typeof G.towns)[number]; g: SVGGElement }[] = [];
  for (const t of G.towns) {
    if (Object.values(PILL_TOWN).includes(t.name)) continue;
    const g = el("g", { transform: `translate(${t.at[0]} ${t.at[1]})`, class: "bay-town rank-" + t.rank }, labels) as SVGGElement;
    el("circle", { r: t.rank === 3 ? 4.5 : t.rank === 2 ? 3.4 : 2.6 }, g);
    el("text", { x: 6, y: -5 }, g).textContent = t.name;
    townEls.push({ t, g });
  }
  const areaLabels = el("g", { "pointer-events": "none" }, world) as SVGGElement;
  const LABEL_NUDGE: Record<string, [number, number]> = { "san-francisco": [-10, -62], "san-mateo": [-8, 10], "santa-clara": [30, 40], "contra-costa": [-30, -10], alameda: [30, 10], marin: [-20, 10], solano: [-30, -20] };
  for (const a of G.areas) {
    if (a.id === "san-francisco") continue;
    const n = LABEL_NUDGE[a.id] || [0, 0];
    el("text", { x: a.center[0] + n[0], y: a.center[1] + n[1], class: "bay-area-name" }, areaLabels).textContent = meta.get(a.id)!.name.toUpperCase();
  }
  // Compass rose in the ocean.
  const rose = el("g", { transform: "translate(250 1010)", class: "bay-rose", "pointer-events": "none" }, world);
  el("circle", { r: 46, fill: "none", stroke: "#9ab4b5", "stroke-width": 1.2 }, rose);
  el("circle", { r: 38, fill: "none", stroke: "#9ab4b5", "stroke-width": 0.6 }, rose);
  el("path", { d: "M0 -58 L7 0 L0 8 L-7 0Z", fill: "#5f7f80" }, rose);
  el("path", { d: "M0 58 L7 0 L0 -8 L-7 0Z", fill: "#b7cccc" }, rose);
  el("path", { d: "M-58 0 L0 -6 L8 0 L0 6Z", fill: "#b7cccc" }, rose);
  el("path", { d: "M58 0 L0 -6 L-8 0 L0 6Z", fill: "#b7cccc" }, rose);
  el("text", { y: -64, class: "bay-rose-n" }, rose).textContent = "N";
  // Lab markers: a dot and a short line of text under each open area's pill. setMarks swaps them in place.
  let markEls: { g: SVGGElement; at: [number, number]; dy: number }[] = [];
  const markGroup = el("g", { "pointer-events": "none" }, world);
  function setMarks(list: NonNullable<typeof marks>) {
    markGroup.replaceChildren();
    markEls = [];
    const byArea = new Map<string, NonNullable<typeof marks>>();
    for (const m of list) byArea.set(m.area, [...(byArea.get(m.area) ?? []), m]);
    for (const [id, items] of byArea) {
      const t = G.towns.find((x) => x.name === PILL_TOWN[id]);
      if (!t) continue;
      items.forEach((m, i) => {
        const g = el("g", { class: "bay-mark" + (m.mine ? " is-mine" : "") }, markGroup) as SVGGElement;
        el("circle", { r: 4.5, cx: -6 }, g);
        el("text", { x: 2, y: 4 }, g).textContent = m.label;
        markEls.push({ g, at: t.at, dy: (id === "san-francisco" ? -34 : 28) + (id === "san-francisco" ? -24 - i * 16 : 24 + i * 16) });
      });
    }
  }
  setMarks(marks ?? []);
  const pills = el("g", {}, world), pillEls: { g: SVGGElement; at: [number, number]; id: string; dy: number }[] = [];
  for (const [id, town] of Object.entries(PILL_TOWN)) {
    const t = G.towns.find((x) => x.name === town)!, m = meta.get(id)!;
    const g = el("g", { class: "bay-pill", "data-area": id, role: "button", tabindex: 0, "aria-label": `Enter ${m.name}` }, pills) as SVGGElement;
    const label = `${m.name}  ▸`, w = label.length * 7.4 + 26;
    el("rect", { x: -w / 2, y: -15, width: w, height: 30, rx: 15 }, g);
    el("text", { y: 5 }, g).textContent = label;
    pillEls.push({ g, at: t.at, id, dy: id === "san-francisco" ? -34 : 28 });
  }
  // (measured on the parent: while sliding, the svg itself carries a CSS transform)
  const size = () => { const r = (svg.parentElement ?? svg).getBoundingClientRect(), s = Math.min(r.width / G.width, r.height / G.height) || 1; return { r, s, ox: (r.width - G.width * s) / 2, oy: (r.height - G.height * s) / 2 }; };
  // While you drag or zoom, the drawn map only slides and scales as a composited picture (cheap); the SVG is redrawn at
  // the new view when you stop (measured: Bay Area drags were 37 FPS with 300 ms stalls; docs/PERFORMANCE.md).
  const drawn = { x: view.x, y: view.y, k: view.k };
  let commitTimer = 0;
  function slide() {
    const { s, ox, oy } = size(), r = view.k / drawn.k;
    const tx = ox + s * view.x - r * (ox + s * drawn.x), ty = oy + s * view.y - r * (oy + s * drawn.y);
    svg.style.transform = Math.abs(r - 1) < 1e-6 && Math.abs(tx) < 0.01 && Math.abs(ty) < 0.01 ? "" : `translate(${tx}px, ${ty}px) scale(${r})`;
  }
  function commitSoon(ms = 140) { window.clearTimeout(commitTimer); commitTimer = window.setTimeout(apply, ms); }
  function apply() {
    window.clearTimeout(commitTimer);
    drawn.x = view.x; drawn.y = view.y; drawn.k = view.k;
    svg.style.transform = "";
    world.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    // Pills, towns and names keep a readable size on screen, also on a phone.
    const screen = Math.max(0.05, size().s), inv = Math.min(3, 0.69 / screen) / view.k;
    for (const { g, at, dy } of pillEls) g.setAttribute("transform", `translate(${at[0]} ${at[1] + dy * inv}) scale(${inv})`);
    for (const { g, at, dy } of markEls) g.setAttribute("transform", `translate(${at[0]} ${at[1] + dy * inv}) scale(${inv})`);
    for (const { t, g } of townEls) { g.setAttribute("transform", `translate(${t.at[0]} ${t.at[1]}) scale(${Math.min(Math.min(3, 0.69 / screen), inv * 1.15)})`); g.style.display = t.rank === 1 && view.k < 1.25 ? "none" : ""; }
    areaLabels.style.fontSize = 17 * Math.min(3, 0.69 / screen) * Math.min(1, 1.3 / view.k) + "px";
    shields.style.display = view.k < 0.9 ? "none" : "";
  }
  const toMap = (cx: number, cy: number) => { const { r, s, ox, oy } = size(); return { x: ((cx - r.left - ox) / s - view.x) / view.k, y: ((cy - r.top - oy) / s - view.y) / view.k }; };
  function clamp() { const m = G.width * 0.35; view.x = Math.min(m, Math.max(G.width - G.width * view.k - m, view.x)); view.y = Math.min(m, Math.max(G.height - G.height * view.k - m, view.y)); }
  function zoomAt(cx: number, cy: number, f: number) {
    const before = toMap(cx, cy);
    view.k = Math.max(0.8, Math.min(9, view.k * f));
    const { r, s, ox, oy } = size();
    view.x = (cx - r.left - ox) / s - before.x * view.k;
    view.y = (cy - r.top - oy) / s - before.y * view.k;
    clamp();
    slide();
    commitSoon();
  }
  function setHover(id: string | null) {
    if (state.hover === id) return;
    state.hover = id;
    for (const [k, p] of areaEls) p.classList.toggle("is-hover", k === id);
    hl.setAttribute("d", id ? geo.get(id)!.d : state.selected ? geo.get(state.selected)!.d : "");
    onHover?.(id ? meta.get(id)! : null);
  }
  function select(id: string | null) {
    state.selected = id;
    for (const [k, p] of areaEls) p.classList.toggle("is-selected", k === id);
    hl.setAttribute("d", id ? geo.get(id)!.d : "");
    onSelect?.(id ? meta.get(id)! : null);
  }
  // Fly towards an area, then hand over to the city.
  function flyTo(id: string, then?: () => void) {
    const a = geo.get(id)!, t = G.towns.find((x) => x.name === PILL_TOWN[id]), target = t ? t.at : a.center, k1 = 5.2, start = { ...view };
    const end = { k: k1, x: G.width / 2 - target[0] * k1, y: G.height / 2 - target[1] * k1 }, t0 = performance.now(), D = 650;
    cancelAnimationFrame(state.anim);
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / D), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      view.k = start.k + (end.k - start.k) * e; view.x = start.x + (end.x - start.x) * e; view.y = start.y + (end.y - start.y) * e;
      apply();
      if (u < 1) state.anim = requestAnimationFrame(step);
      else then?.();
    };
    state.anim = requestAnimationFrame(step);
  }
  function activate(id: string) { const m = meta.get(id); if (!m) return; select(id); if (m.status === "open") flyTo(id, () => onEnter?.(m)); }
  const disposers: (() => void)[] = [];
  const on = <K extends keyof SVGElementEventMap>(type: K, fn: (e: SVGElementEventMap[K]) => void, opts?: AddEventListenerOptions) => { svg.addEventListener(type, fn as EventListener, opts); disposers.push(() => svg.removeEventListener(type, fn as EventListener)); };
  const areaOf = (t: EventTarget | null) => (t instanceof Element ? (t.closest("[data-area]") as HTMLElement | SVGElement | null) : null);
  on("pointerdown", (e) => { if (e.button !== 0) return; state.drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, id: e.pointerId }; svg.setPointerCapture(e.pointerId); });
  on("pointermove", (e) => {
    const d = state.drag;
    if (d && d.id === e.pointerId) {
      const { s } = size(), dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 5) d.moved = true;
      if (d.moved) { view.x = d.vx + dx / s; view.y = d.vy + dy / s; clamp(); slide(); svg.classList.add("is-dragging"); }
      return;
    }
    setHover(areaOf(e.target)?.dataset.area ?? null);
  });
  on("pointerup", (e) => {
    const d = state.drag;
    if (!d || d.id !== e.pointerId) return;
    state.drag = null;
    svg.classList.remove("is-dragging");
    if (d.moved) apply(); // redraw sharp at the new place
    if (!d.moved) { const target = areaOf(document.elementFromPoint(e.clientX, e.clientY)); if (target?.dataset.area) activate(target.dataset.area); else select(null); }
  });
  on("pointercancel", () => { if (state.drag?.moved) apply(); state.drag = null; svg.classList.remove("is-dragging"); });
  on("pointerleave", () => { if (!state.drag) setHover(null); });
  on("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0022)); }, { passive: false });
  on("keydown", (e) => { const t = areaOf(e.target); if (t?.dataset.area && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); activate(t.dataset.area); } });
  on("focusin", (e) => { const t = areaOf(e.target); if (t?.dataset.area) setHover(t.dataset.area); });
  // Narrow screens get a closer start on the Peninsula, where both open areas are.
  function reset() {
    cancelAnimationFrame(state.anim);
    const { r } = size();
    if (r.width < 700) { const k = 1.9, c = [700, 560]; view.k = k; view.x = G.width / 2 - c[0] * k; view.y = G.height / 2 - c[1] * k; clamp(); }
    else { view.x = 0; view.y = 0; view.k = 1; }
    apply();
  }
  reset();
  const ro = new ResizeObserver(() => apply());
  ro.observe(svg);
  disposers.push(() => ro.disconnect(), () => cancelAnimationFrame(state.anim), () => window.clearTimeout(commitTimer));
  return {
    reset, select, activate, state, areas: bayAreas,
    setMarks: (list) => { setMarks(list); apply(); },
    zoomBy: (f) => { const r = svg.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f); },
    destroy: () => disposers.forEach((d) => d()),
  };
}
