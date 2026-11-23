// A city section (San Francisco or Santa Clara) as a React component: the canvas from CityRenderer, the district
// buttons, the details card for the building you click, the overview box and the map tools.
// Labs sit in real buildings (src/content/city/labSites.ts via occupants.ts); their cards link to your campus or
// to the rival's page. That is navigation only: no rules run here.
import { useEffect, useMemo, useRef, useState } from "react";
import type { CitySpec } from "../../content/city/types";
import type { CityWorld, CityLocation } from "./cityGen";
import { CityRenderer, type LabelOverride } from "./CityRenderer";
import type { Occupant } from "./occupants";

declare global {
  interface Window { __cityQA?: { renderer: CityRenderer; world: () => CityWorld | null } }
}

export function CityScene({ spec, occupants, onBack, onOpenCampus, onOpenRival, hidden = false }: {
  spec: CitySpec;
  hidden?: boolean; // another tab is showing: kept mounted, but nothing is drawn
  occupants: Map<string, Occupant>;
  onBack: () => void;
  onOpenCampus?: () => void;
  onOpenRival?: (id: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLElement>(null);
  const [renderer, setRenderer] = useState<CityRenderer | null>(null);
  const [world, setWorld] = useState<CityWorld | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [district, setDistrict] = useState("all");
  const [labels, setLabels] = useState(false);
  const [variety, setVariety] = useState(true);
  const [paused, setPaused] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [find, setFind] = useState("");
  const selRef = useRef<string | null>(null);
  selRef.current = selected;

  useEffect(() => {
    const r: CityRenderer = new CityRenderer(canvas.current!, mini.current, {
      onHover: (id, at) => setHover(id && at ? { id, x: at.x, y: at.y } : null),
      onSelect: (id) => setSelected(id),
      onReady: (w) => (setWorld(w), setError(null)),
      onError: (e) => (setError(e), console.error(e)),
      onZoom: setZoom,
      insets: (): { top: number; right: number; bottom: number; left: number } => {
        const narrow: boolean = r.camera.width <= 760;
        // On narrow screens the details card sits across the top: keep the selected building below it.
        let top = narrow ? 96 : 92;
        if (narrow && selRef.current && card.current && canvas.current) top = Math.max(top, card.current.getBoundingClientRect().bottom - canvas.current.getBoundingClientRect().top + 12);
        return { top, right: !narrow && selRef.current ? 350 : 20, bottom: narrow ? 120 : 76, left: 20 };
      },
    });
    setRenderer(r);
    if (new URLSearchParams(location.search).has("qa")) window.__cityQA = { renderer: r, world: () => r.world };
    return () => r.destroy();
  }, []);
  useEffect(() => {
    if (!renderer) return;
    setWorld(null);
    setSelected(null);
    setDistrict("all");
    void renderer.open(spec);
  }, [renderer, spec]);
  // Lab names on their buildings.
  useEffect(() => {
    if (!renderer) return;
    renderer.overrides = new Map<string, LabelOverride>([...occupants].map(([id, o]) => [id, { name: o.name, important: true, mine: o.mine }]));
    renderer.refreshOverrides();
  }, [renderer, occupants, world]);
  useEffect(() => { if (renderer) { renderer.labels = labels; renderer.invalidate(); } }, [renderer, labels]);
  useEffect(() => { renderer?.setPaused(paused); }, [renderer, paused]);
  useEffect(() => { renderer?.setHidden(hidden); }, [renderer, hidden]);
  useEffect(() => { if (renderer && renderer.variety !== variety) void renderer.setVariety(variety); }, [renderer, variety]);
  useEffect(() => { renderer?.select(selected); }, [renderer, selected]);

  const byId = useMemo(() => new Map((world?.locations ?? []).map((l) => [l.id, l])), [world]);
  const loc = selected ? byId.get(selected) : undefined;
  const occ = selected ? occupants.get(selected) : undefined;
  const districtName = (id: string) => world?.districts.find((d) => d.id === id)?.name ?? "";
  const nameOf = (l: CityLocation) => occupants.get(l.id)?.name ?? l.name;
  const groups = useMemo(
    () => (world?.districts ?? []).map((d) => ({ d, list: world!.locations.filter((l) => l.district === d.id).sort((a, b) => +(!!occupants.get(b.id)) - +(!!occupants.get(a.id)) || +b.important - +a.important || nameOf(a).localeCompare(nameOf(b))) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [world, occupants],
  );
  const inspect = (id: string) => { if (!id || !renderer) return; setSelected(id); renderer.keepInView(id, true); };
  const missing = error && /Missing (sprite|manifest)/.test(error.message);

  return (
    <section className="city-scene" aria-label={`${spec.name} city section`} hidden={hidden}>
      <canvas ref={canvas} className="city-canvas" tabIndex={0}
        aria-label={`${spec.name}. Drag to pan, scroll to zoom, click any building. Arrow keys pan, Home fits the section, Escape goes back to the Bay Area.`}
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); if (selected) setSelected(null); else onBack(); } }} />
      <header className="city-head">
        <button id="city-back" className="city-chip" onClick={onBack}>← Bay Area</button>
        <div className="city-title"><strong>{spec.name}</strong><span>{spec.subtitle}{world ? ` · ${world.buildings.length} addresses` : ""}</span></div>
        <nav className="city-districts" aria-label="Districts">
          <button className="city-chip" aria-pressed={district === "all"} onClick={() => (setDistrict("all"), setSelected(null), renderer?.fit())}>Whole section</button>
          {world?.districts.map((d) => (
            <button key={d.id} id={`district-${d.id}`} className="city-chip" aria-pressed={district === d.id} title={d.caption} onClick={() => (setDistrict(d.id), setSelected(null), renderer?.focusDistrict(d.id))}>{d.name}</button>
          ))}
        </nav>
      </header>
      {!world && !error && <div className="city-status" role="status">Opening {spec.name}…</div>}
      {error && (
        <div className="city-status has-error" role="alert">
          {missing ? (
            <>
              <strong>City art is not installed.</strong> The American Blocks sprites are a purchased pack and are kept out of git. Run <code>npm run setup:assets</code> (see docs/MAP_GUIDE.md), then reload.
            </>
          ) : (
            <>The city could not load: {error.message}</>
          )}
        </div>
      )}
      {hover && !selected && <div className="city-tip" style={{ left: Math.max(10, hover.x + 16), top: Math.max(60, hover.y - 40) }}>{occupants.get(hover.id)?.name ?? byId.get(hover.id)?.name}</div>}
      {loc && (
        <aside ref={card} className="city-card" aria-labelledby="city-card-title">
          <button className="city-card-close" aria-label="Close details" onClick={() => setSelected(null)}>×</button>
          <div className="city-card-kind">{occ?.kind ?? loc.kind}</div>
          <h2 id="city-card-title">{occ?.name ?? loc.name}</h2>
          <p className="city-card-address">{loc.address}</p>
          <p className="city-card-desc">{occ?.description ?? loc.description}</p>
          <dl>
            <div><dt>District</dt><dd>{districtName(loc.district)}</dd></div>
            <div><dt>Access</dt><dd>{loc.access}</dd></div>
            {occ && occ.name !== loc.name && <div><dt>Building</dt><dd>{loc.name}</dd></div>}
          </dl>
          {occ?.mine && onOpenCampus && <button id="city-open-campus" className="primary-btn city-card-btn" onClick={onOpenCampus}>Open your campus</button>}
          {occ?.rivalId && onOpenRival && <button id="city-open-rival" className="city-card-btn" onClick={() => onOpenRival(occ.rivalId!)}>Visit {occ.name}</button>}
          {!occ && <p className="city-card-note">{loc.note}</p>}
        </aside>
      )}
      <div className="city-mini" hidden={!!selected}>
        <span>Section overview</span>
        <canvas ref={mini} width={190} height={125} onPointerDown={(e) => renderer?.miniRecenter(e.clientX, e.clientY)} aria-label="Section overview: click to recentre" />
      </div>
      <footer className="city-tools">
        <label className="city-find">
          <span>Find an address</span>
          <select id="city-find" value={find} disabled={!world} onChange={(e) => (setFind(e.target.value), inspect(e.target.value))}>
            <option value="">Choose…</option>
            {groups.map(({ d, list }) => (
              <optgroup key={d.id} label={d.name}>
                {list.map((l) => <option key={l.id} value={l.id}>{nameOf(l)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <span className="city-tool-row">
          <button id="city-pause" className="city-chip" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? "Resume city" : "Pause city"}</button>
          <button id="city-names" className="city-chip" aria-pressed={labels} onClick={() => setLabels((l) => !l)}>Names</button>
          <button id="city-variety" className="city-chip" aria-pressed={variety} title="Colour variants of repeated buildings" onClick={() => setVariety((v) => !v)}>Variety</button>
          <button className="city-chip square" aria-label="Zoom out" disabled={zoom <= 0.121} onClick={() => renderer?.zoomBy(0.8)}>−</button>
          <output className="city-zoom">{Math.round(zoom * 100)}%</output>
          <button className="city-chip square" aria-label="Zoom in" disabled={zoom >= 3.99} onClick={() => renderer?.zoomBy(1.25)}>+</button>
          <button id="city-fit" className="city-chip" onClick={() => (setSelected(null), setDistrict("all"), renderer?.fit())}>Fit</button>
        </span>
      </footer>
      <a className="city-credit" href="https://thet1me.itch.io/american-blocks" target="_blank" rel="noopener noreferrer">Art: American Blocks by THET1ME</a>
    </section>
  );
}
