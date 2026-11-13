// The window that opens when you click something in the city: a building with its people and the
// operations that run from it, a data center, an empty plot to build on, or land for sale.
import { BUILDINGS, isHq, TIERED } from "../../src/content/buildings";
import { FARM_BY_KIND } from "../../src/content/farms";
import { Emblem } from "../../src/ui/components/BuildingArt";
import { campusName, facility, plotContents, type GameState } from "../../src/engine/game";
import { Inspector, SitePanel } from "./panels/Facility";
import { fallbackNote, isHqPlace, opsAt, type OpProps, type Place, type Update } from "./ops";
import { artColor, type Art } from "./city/art";

interface Props {
  game: GameState;
  update: Update;
  campus: number;
  plot: number | null; // null for a data center on bought-out land (`farmId`)
  farmId?: number;
  tab: string | null; // an operation to open on, if any
  onTab: (tab: string) => void;
  onClose: () => void;
  openModels: () => void;
  openPlace: (place: Place) => void;
  readOnly: boolean;
}

export function BuildingPanel({ game, update, campus, plot, farmId, tab, onTab, onClose, openModels, openPlace, readOnly }: Props) {
  const { building: b, farm: f } = plot !== null ? plotContents(game, campus, plot) : { building: null, farm: game.farms.find((x) => x.id === farmId) ?? null };
  const place: Place | null = b ? { building: b.id } : f ? { farm: f.id } : null;
  const ops = place && (b ? b.daysLeft === 0 : f!.daysLeft === 0) ? opsAt(game, place) : [];
  const hq = place ? isHqPlace(game, place) : false;
  const firstTab = hq || ops.length === 0 ? "place" : ops[0].op.id;
  const current = tab && (tab === "place" || ops.some((o) => o.op.id === tab)) ? tab : firstTab;
  const active = ops.find((o) => o.op.id === current);
  const art: Art | null = b ? b.type : f ? "server_farm" : null;
  const name = b ? (isHq(b.type) ? game.companyName : facility(game, b.id)?.name ?? BUILDINGS[b.type].name) : f ? FARM_BY_KIND[f.kind].name : null;
  const where = campusName(game, campus).replace(" (main campus)", "");
  const eyebrow = b
    ? `${where} · ${b.daysLeft > 0 ? "Under construction" : isHq(b.type) ? BUILDINGS[b.type].name : TIERED.includes(b.type) ? `Tier ${b.tier}` : "Plot " + ((plot ?? 0) + 1)}`
    : f
      ? `${where} · ${f.daysLeft > 0 ? "Under construction" : plot === null ? "On bought-out land" : "Data center"}`
      : `${where} · Plot ${(plot ?? 0) + 1}`;
  const props: OpProps = { game, update, openModels, openPlace };

  return (
    <aside className={`bpanel${place ? " has-place" : ""}${readOnly ? " is-readonly" : ""}`} aria-label={name ?? "Plot"}>
      <header className="bpanel-head">
        {art && (
          <span className="bpanel-icon" style={{ background: artColor(art) }} aria-hidden="true">
            <svg viewBox="40 0 40 40" width="34" height="34">
              <Emblem type={art === "server_farm" ? "server_farm" : art} />
            </svg>
          </span>
        )}
        <div className="bpanel-title">
          <p className="eyebrow">{eyebrow}</p>
          <h2>{name ?? "Open land"}</h2>
        </div>
        <button id="bpanel-close" className="bpanel-x" aria-label="Close" onClick={onClose}>×</button>
      </header>
      {place && (ops.length > 0 || hq) && (
        <nav className="bpanel-tabs" aria-label="In this building">
          <button id="btab-place" className={`bpanel-tab${current === "place" ? " is-on" : ""}`} onClick={() => onTab("place")}>
            {hq ? "Talent" : "Building"}
          </button>
          {ops.map(({ op }) => (
            <button key={op.id} id={`btab-${op.id}`} className={`bpanel-tab${current === op.id ? " is-on" : ""}`} onClick={() => onTab(op.id)}>
              {op.label(game)}
            </button>
          ))}
        </nav>
      )}
      <div className="bpanel-body">
        {current === "place" || !active ? (
          <div className={place ? "bpanel-place" : ""}>
            {plot !== null ? (
              <Inspector campus={campus} plot={plot} game={game} update={update} onGo={() => onClose()} />
            ) : (
              f && <SitePanel id={-f.id} game={game} update={update} onGo={() => onClose()} eyebrow="Data center" />
            )}
          </div>
        ) : (
          <>
            {active.fallback && <p className="bpanel-note small">{fallbackNote(active.op)}</p>}
            {active.op.render(props)}
          </>
        )}
      </div>
    </aside>
  );
}
