// Windows for land: buying a campus in a state of your choosing, and the blocks of town around a
// campus (buying people out of their homes, and putting a data center on what's left).
import { CAMPUS_SIZES, RACK_SLOTS, type CampusSize } from "../../src/content/buildings";
import { FARM_BY_KIND } from "../../src/content/farms";
import { campusName, farmCost, type GameState } from "../../src/engine/game";
import { longDate, money } from "../../src/ui/format";
import { buildSiteFarm, buyout, buyoutApproval, buyoutCost, buyoutsOf, buyCampusIn, US_STATES, whyNotBuyCampusIn, whyNotBuyout, whyNotSiteFarm } from "./rules";
import type { BlockInfo } from "./city/CityView";
import type { Update } from "./ops";

const SETTING_NAMES = { sprawl: "Dead downtown", rustbelt: "Rust belt", wasteland: "Desert", frozen: "Frozen north", bayou: "Bayou", plains: "Plains", rainforest: "Rain country" };

/** Land for a campus in one state: small, medium or large. */
export function BuyCampusInWindow({ game, update, state, onClose, onBought }: { game: GameState; update: Update; state: string; onClose: () => void; onBought: (id: number) => void }) {
  const s = US_STATES.find((x) => x.state === state)!;
  const nextId = game.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1;
  const first = whyNotBuyCampusIn(game, "small", state);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal city-modal" role="dialog" aria-modal="true" aria-labelledby="campus-buy-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">{s.state} · {SETTING_NAMES[s.setting]}</p>
            <h2 id="campus-buy-title">Land outside {s.city}</h2>
          </div>
          <button id="campus-buy-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="city-pitch">“{s.pitch}”</p>
        <p className="muted small">You own every plot of a new campus at once. Build anything there except a second headquarters; talent still sits at headquarters.</p>
        <ul className="build-options">
          {(Object.keys(CAMPUS_SIZES) as CampusSize[]).map((size) => {
            const def = CAMPUS_SIZES[size];
            const why = whyNotBuyCampusIn(game, size, state);
            return (
              <li key={size}>
                <button id={`buy-campus-${size}`} className="build-option" disabled={!!why} title={why ?? undefined} onClick={() => (update((g) => buyCampusIn(g, size, state)), onBought(nextId))}>
                  <span>{def.name}</span>
                  <span className="muted small">{def.cols * def.rows} plots · {money(def.cost)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {first && <span className="why small">{first}</span>}
      </section>
    </div>
  );
}

/** A block of town by one of your campuses: homes you could buy out, or land you already cleared. */
export function BlockPanel({ game, update, campus, block, place, onClose, readOnly }: { game: GameState; update: Update; campus: number; block: BlockInfo; place: string; onClose: () => void; readOnly: boolean }) {
  const i = buyoutsOf(game).findIndex((b) => b.campus === campus && b.bx === block.bx && b.by === block.by);
  const mine = i >= 0 ? buyoutsOf(game)[i] : null;
  const where = campusName(game, campus).replace(" (main campus)", "");
  const cost = buyoutCost(game);
  const why = whyNotBuyout(game, campus, block.bx, block.by, block.eligible);
  const farmWhy = mine ? whyNotSiteFarm(game, i) : null;
  const small = FARM_BY_KIND.small;
  return (
    <aside className={`bpanel block-panel${readOnly ? " is-readonly" : ""}`} aria-label={mine ? "Cleared land" : "Homes"}>
      <header className="bpanel-head">
        <span className="bpanel-icon block-icon" aria-hidden="true">{mine ? "▦" : block.dense ? "▥" : "⌂"}</span>
        <div className="bpanel-title">
          <p className="eyebrow">{where} · {mine ? `Bought out ${longDate(mine.date)}` : block.dense ? "Tenements" : "Shacks"}</p>
          <h2>{mine ? "Cleared lots" : block.dense ? "A block of flats" : "A street of homes"}</h2>
        </div>
        <button id="bpanel-close" className="bpanel-x" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="bpanel-body">
        {mine ? (
          <section className="side-card inspector">
            <p className="muted small">Rubble and a chain-link fence with your name on it. The people who lived here are somebody else's problem now.</p>
            <button id="site-farm" className="hq-btn" disabled={!!farmWhy || readOnly} title={farmWhy ?? small.description} onClick={() => update((g) => buildSiteFarm(g, i))}>
              Build a {small.name.toLowerCase()} · {money(farmCost(game, "small"))}
            </button>
            <p className="muted small">
              {small.days} days · {small.racks} server racks ({(small.racks * RACK_SLOTS).toLocaleString()} GPUs) · grows to bigger sizes like any other data center.
            </p>
            {farmWhy && <span className="why small">{farmWhy}</span>}
          </section>
        ) : (
          <section className="side-card inspector">
            <p className="muted small">
              {block.dense
                ? `About ${150 + ((block.bx * 7 + block.by * 13) & 63) * 3} people live in these flats in ${place}. Most of them have nowhere else to go.`
                : `A few dozen families in ${place}, in houses their parents built. They'll take the money. They won't forget.`}
            </p>
            <dl className="stat-grid compact">
              <div><dt>Price</dt><dd>{money(cost)}</dd></div>
              <div><dt>Approval</dt><dd className="bad">{buyoutApproval(block.dense)}</dd></div>
            </dl>
            <button id="buyout" className="hq-btn danger" disabled={!!why || readOnly} title={why ?? undefined} onClick={() => update((g) => buyout(g, campus, block.bx, block.by, block.dense, place, block.eligible))}>
              Buy them out and bulldoze it · {money(cost)}
            </button>
            {why && <span className="why small">{why}</span>}
            <p className="muted small">Each buyout costs more than the last as word gets around. The cleared land holds one data center.</p>
          </section>
        )}
      </div>
    </aside>
  );
}
