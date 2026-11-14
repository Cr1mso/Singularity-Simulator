// Windows for land: buying a campus in a state of your choosing, and the blocks of town around a
// campus (buying people out of their homes, and putting a data center on what's left).
import { CAMPUS_SIZES, RACK_SLOTS, type CampusSize } from "../../src/content/buildings";
import { FARM_BY_KIND } from "../../src/content/farms";
import { campusName, farmCost, type GameState } from "../../src/engine/game";
import { longDate, money } from "../../src/ui/format";
import { buildSiteFarm, buyout, buyoutCost, buyoutsOf, buyCampusIn, LOOK_NAMES, LOT_INFO, US_STATES, whyNotBuyCampusIn, whyNotBuyout, whyNotSiteFarm, type LotKind } from "./rules";
import type { BlockInfo } from "./city/CityView";
import type { Update } from "./ops";

/** Land for a campus in one state: small, medium or large. */
export function BuyCampusInWindow({ game, update, state, homes, onClose, onBought }: { game: GameState; update: Update; state: string; homes: string[]; onClose: () => void; onBought: (id: number) => void }) {
  const s = US_STATES.find((x) => x.state === state)!;
  const nextId = game.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1;
  const first = whyNotBuyCampusIn(game, "small", state, homes);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal city-modal" role="dialog" aria-modal="true" aria-labelledby="campus-buy-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">{s.state} · {LOOK_NAMES[s.look]}</p>
            <h2 id="campus-buy-title">Land outside {s.city}</h2>
          </div>
          <button id="campus-buy-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="city-pitch">“{s.pitch}”</p>
        <p className="muted small">You own every plot of a new campus at once. Build anything there except a second headquarters; talent still sits at headquarters.</p>
        <ul className="build-options">
          {(Object.keys(CAMPUS_SIZES) as CampusSize[]).map((size) => {
            const def = CAMPUS_SIZES[size];
            const why = whyNotBuyCampusIn(game, size, state, homes);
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

/** What each kind of block is like before you buy it, for the window. */
const LOT_BLURB: Record<LotKind, (place: string, n: number) => string> = {
  houses: (place, n) => `${n} families on a nice street in ${place}. Kids' bikes on the lawns. Somebody just repainted.`,
  apartments: (place, n) => `About ${n * 6} people live in this building in ${place}. The rent is reasonable. It's close to everything.`,
  shops: (place) => `Main Street, ${place}: a diner, a hardware store, an ice cream place that's been there since 1962.`,
  park: (place) => `The only park in this part of ${place}. Swings, a duck pond, a bench with a plaque for someone's mom.`,
  school: (place, n) => `${n * 12} kids go to this elementary school in ${place}. The bake sale is next week.`,
  church: (place) => `A little white church in ${place}, with a graveyard out back. Weddings most Saturdays.`,
  field: (place) => `Little league plays here every evening in summer. Half of ${place} comes to watch.`,
  farm: (place) => `A family farm outside ${place}, fourth generation. The tractor still runs.`,
};

/** A block of town by one of your campuses: somewhere you could buy out, or land you already cleared. */
export function BlockPanel({ game, update, campus, block, place, onClose, readOnly }: { game: GameState; update: Update; campus: number; block: BlockInfo; place: string; onClose: () => void; readOnly: boolean }) {
  const i = buyoutsOf(game).findIndex((b) => b.campus === campus && b.bx === block.bx && b.by === block.by);
  const mine = i >= 0 ? buyoutsOf(game)[i] : null;
  const where = campusName(game, campus).replace(" (main campus)", "");
  const cost = buyoutCost(game);
  const kind: LotKind = block.lot === "water" ? "houses" : block.lot;
  const info = LOT_INFO[kind];
  const why = whyNotBuyout(game, campus, block.bx, block.by, block.eligible);
  const farmWhy = mine ? whyNotSiteFarm(game, i) : null;
  const small = FARM_BY_KIND.small;
  const n = 4 + ((block.bx * 7 + block.by * 13) & 15);
  const town = place.split(",")[0];
  return (
    <aside className={`bpanel block-panel${readOnly ? " is-readonly" : ""}`} aria-label={mine ? "Cleared land" : info.name}>
      <header className="bpanel-head">
        <span className="bpanel-icon block-icon" aria-hidden="true">{mine ? "▦" : "⌂"}</span>
        <div className="bpanel-title">
          <p className="eyebrow">{where} · {mine ? `Bought out ${longDate(mine.date)}` : block.eligible ? "Next to your land" : "In town"}</p>
          <h2>{mine ? "Cleared land" : info.name}</h2>
        </div>
        <button id="bpanel-close" className="bpanel-x" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="bpanel-body">
        {mine ? (
          <section className="side-card inspector">
            <p className="muted small">A slab, a fence and a sign that says thank you for your patience. Nobody is being patient.</p>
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
            <p className="muted small">{LOT_BLURB[kind](town, n)}</p>
            <dl className="stat-grid compact">
              <div><dt>Price</dt><dd>{money(cost)}</dd></div>
              <div><dt>Approval</dt><dd className="bad">{info.approval}</dd></div>
            </dl>
            <button id="buyout" className="hq-btn" disabled={!!why || readOnly} title={why ?? undefined} onClick={() => update((g) => buyout(g, campus, block.bx, block.by, kind, place, block.eligible))}>
              Buy it and bulldoze it · {money(cost)}
            </button>
            {why && <span className="why small">{why}</span>}
            <p className="muted small">Each buyout costs more than the last as word gets around. The cleared land holds one data center.</p>
          </section>
        )}
      </div>
    </aside>
  );
}
