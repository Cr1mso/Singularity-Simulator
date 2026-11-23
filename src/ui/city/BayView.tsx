// The Bay Area tab: the paper map of the ten Bay Area counties ("areas"). San Francisco and Santa Clara open
// into pixel-art city sections; the others say "Not built yet". Display and navigation only.
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState } from "../../engine/game";
import { createBayMap, type BayMapHandle } from "./bayMap";
import type { BayArea } from "../../content/city/bayAreas";
import { sanFrancisco } from "../../content/city/sanFrancisco";
import { santaClara } from "../../content/city/santaClara";
import type { CitySpec } from "../../content/city/types";
import { CityScene } from "./CityScene";
import { bayMarks, cityOccupants, occupancyKey } from "./occupants";

export const CITY_SPECS: Record<string, CitySpec> = { sf: sanFrancisco, "santa-clara": santaClara };

export function BayView({ game, city, onCity, onOpenCampus, onOpenRival, hidden = false }: {
  game: GameState;
  /** another tab is showing: kept mounted (so coming back is instant), nothing is drawn */
  hidden?: boolean;
  /** the open city section, or null for the Bay Area map (kept by GameScreen so it survives tab switches) */
  city: string | null;
  onCity: (id: string | null) => void;
  onOpenCampus: () => void;
  onOpenRival: (id: string) => void;
}) {
  const spec = city ? CITY_SPECS[city] : null;
  // Only recompute who is where when it can have changed (your names, or which rival labs exist), not every game day.
  const key = occupancyKey(game);
  const occupants = useMemo(() => (city ? cityOccupants(game, city) : new Map()), [city, key]); // eslint-disable-line react-hooks/exhaustive-deps
  // the county map stays mounted under an open city, so going back to it is instant too
  return (
    <>
      <BayMapView game={game} onEnter={(id) => onCity(id)} marksKey={key} hidden={hidden || !!spec} />
      {spec && <CityScene spec={spec} occupants={occupants} onBack={() => onCity(null)} onOpenCampus={onOpenCampus} onOpenRival={onOpenRival} hidden={hidden} />}
    </>
  );
}

function BayMapView({ game, onEnter, marksKey, hidden }: { game: GameState; onEnter: (city: string) => void; marksKey: string; hidden: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const handle = useRef<BayMapHandle | null>(null);
  const [hover, setHover] = useState<BayArea | null>(null);
  const [area, setArea] = useState<BayArea | null>(null);
  const enter = useRef(onEnter);
  enter.current = onEnter;
  useEffect(() => {
    const h = createBayMap({ svg: svg.current!, onHover: setHover, onSelect: setArea, onEnter: (a) => a.cityId && enter.current(a.cityId), marks: bayMarks(game) });
    handle.current = h;
    return () => h.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // labs appear, are taken over or renamed: update the markers in place (keeps your zoom)
  const firstMarks = useRef(true);
  useEffect(() => {
    if (firstMarks.current) { firstMarks.current = false; return; }
    handle.current?.setMarks(bayMarks(game));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marksKey]);
  return (
    <section className="bay-view" aria-label="The Bay Area" hidden={hidden}>
      <svg ref={svg} id="bay-map" role="group" aria-label="Map of the Bay Area. Click San Francisco or Santa Clara to open the city. Drag to pan, scroll to zoom." />
      <header className="city-head">
        <div className="city-title"><strong>The Bay Area</strong><span>10 areas · 2 open · click San Francisco or Santa Clara</span></div>
      </header>
      {hover && <div className="bay-hover"><strong>{hover.name}</strong> · {hover.nickname}{hover.status === "open" ? <em> · click to enter</em> : null}</div>}
      {area && (
        <aside className="city-card bay-card" aria-labelledby="bay-card-title">
          <button className="city-card-close" aria-label="Close area details" onClick={() => handle.current?.select(null)}>×</button>
          <div className="city-card-kind">{area.nickname.toUpperCase()}</div>
          <h2 id="bay-card-title">{area.name}</h2>
          <p className="city-card-desc">{area.blurb}</p>
          <p className="city-card-note">{area.status === "open" ? "City section open." : "Not built yet. This area has no city section so far."}</p>
          {area.status === "open" && area.cityId && <button id="bay-enter" className="primary-btn city-card-btn" onClick={() => onEnter(area.cityId!)}>Enter {area.name}</button>}
        </aside>
      )}
      <footer className="city-tools bay-tools">
        <span className="bay-legend"><span className="legend-open" />Open city section<span className="legend-later" />Not built yet</span>
        <span className="city-tool-row">
          <button className="city-chip square" aria-label="Zoom out" onClick={() => handle.current?.zoomBy(1 / 1.35)}>−</button>
          <button className="city-chip square" aria-label="Zoom in" onClick={() => handle.current?.zoomBy(1.35)}>+</button>
          <button id="bay-fit" className="city-chip" onClick={() => handle.current?.reset()}>Whole bay</button>
        </span>
      </footer>
      <span className="city-credit">Map data © OpenStreetMap contributors, US Census</span>
    </section>
  );
}
