import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, MAX_PLOTS } from "../../content/buildings";
import { ELITE_BY_ID } from "../../content/elites";
import {
  build,
  buyLand,
  eliteBuildingType,
  fire,
  hire,
  hireElite,
  landPrice,
  monthlyCosts,
  passOnCandidate,
  rates,
  whyNotBuild,
  whyNotBuyLand,
  whyNotHire,
  whyNotHireElite,
  type GameState,
} from "../../engine/game";
import { Campus, type PlotState } from "../components/Campus";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function HqView({ game, update }: Props) {
  const [selected, setSelected] = useState<number>(0);
  const costs = monthlyCosts(game);
  const r = rates(game);

  // Elites work in the first open building of their department.
  const eliteHome = new Map<number, string[]>();
  for (const id of game.elites) {
    const type = eliteBuildingType(id);
    const b = game.buildings.find((x) => x.type === type && x.daysLeft === 0) ?? game.buildings.find((x) => x.type === type);
    if (b) eliteHome.set(b.id, [...(eliteHome.get(b.id) ?? []), id]);
  }

  const plots: PlotState[] = Array.from({ length: MAX_PLOTS }, (_, i) => {
    const b = game.buildings.find((x) => x.plot === i);
    if (b) {
      const def = BUILDINGS[b.type];
      return { kind: "building", type: b.type, label: def.name, progress: b.daysLeft > 0 ? 1 - b.daysLeft / def.buildDays : 1 };
    }
    if (i < game.land) return { kind: "empty" };
    if (i === game.land) return { kind: "forsale", price: money(landPrice(game)) };
    return { kind: "locked" };
  });

  return (
    <div className="hq">
      <div className="hq-main">
        <header className="hq-head">
          <div>
            <p className="eyebrow">{game.hq.city} · Headquarters campus</p>
            <h2>{game.companyName}</h2>
          </div>
          <span className="muted small">
            {game.land} of {MAX_PLOTS} plots owned · click a plot to manage it
          </span>
        </header>
        <div className="campus-frame">
          <Campus cols={4} rows={3} plots={plots} selected={selected} onSelect={setSelected} label={`${game.companyName} campus`} />
        </div>
      </div>

      <aside className="hq-side">
        <Inspector plot={selected} game={game} update={update} elites={eliteHome} />

        <section className="side-card">
          <h3>Progress per day</h3>
          <dl className="rate-list">
            <div><dt>ML research</dt><dd>+{r.capability.toFixed(2)}</dd></div>
            <div><dt>Alignment research</dt><dd>+{r.alignment.toFixed(2)}</dd></div>
            <div><dt>Hype</dt><dd>{r.hype >= 0 ? "+" : ""}{r.hype.toFixed(2)}</dd></div>
            <div><dt>Chance to find an elite</dt><dd>{(r.recruit * 100).toFixed(1)}%</dd></div>
          </dl>
        </section>

        <section className="side-card">
          <h3>Elite staff</h3>
          {game.elites.length === 0 && <p className="muted small">No elite staff yet. Build a Recruiting Office and hire recruiters to find some.</p>}
          <ul className="elite-list">
            {game.elites.map((id) => {
              const e = ELITE_BY_ID[id];
              return (
                <li key={id} className="elite">
                  <span className="elite-name">{e.name}</span>
                  <span className="elite-title">{e.title}</span>
                  <span className="elite-perk">{e.perkText}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="side-card">
          <h3>Recruiter leads</h3>
          {game.candidates.length === 0 && (
            <p className="muted small">
              {r.recruit > 0 ? "Your recruiters are searching." : "You have no recruiters. Build a Recruiting Office to start finding elite staff."}
            </p>
          )}
          <ul className="elite-list">
            {game.candidates.map((c) => {
              const e = ELITE_BY_ID[c.eliteId];
              const why = whyNotHireElite(game, e.id);
              return (
                <li key={c.eliteId} className="elite is-lead">
                  <span className="elite-name">{e.name}</span>
                  <span className="elite-title">{e.title}</span>
                  <span className="elite-perk">{e.perkText}</span>
                  <span className="muted small">
                    {money(e.signingBonus)} signing bonus · {money(e.salary)}/mo · lead goes cold {longDate(c.expires)}
                  </span>
                  {why && <span className="why small">{why}</span>}
                  <span className="lead-actions">
                    <button className="hq-btn" disabled={!!why} onClick={() => update((g) => hireElite(g, e.id))}>
                      Hire
                    </button>
                    <button className="hq-btn ghost" onClick={() => update((g) => passOnCandidate(g, e.id))}>
                      Pass
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="side-card">
          <h3>Monthly costs</h3>
          <dl className="rate-list">
            <div><dt>Staff salaries</dt><dd>{money(costs.salaries)}</dd></div>
            <div><dt>Elite salaries</dt><dd>{money(costs.elites)}</dd></div>
            <div><dt>Building upkeep</dt><dd>{money(costs.upkeep)}</dd></div>
            <div><dt>Rent, legal, other</dt><dd>{money(costs.overhead)}</dd></div>
            {costs.discount > 0 && <div><dt>Savings from perks</dt><dd>−{money(costs.discount)}</dd></div>}
            <div className="total"><dt>Total</dt><dd>{money(costs.total)}</dd></div>
          </dl>
        </section>
      </aside>
    </div>
  );
}

/** Details and actions for the selected plot. */
function Inspector({ plot, game, update, elites }: { plot: number; game: GameState; update: Props["update"]; elites: Map<number, string[]> }) {
  const b = game.buildings.find((x) => x.plot === plot);
  const title = `Plot ${plot + 1}`;

  if (b) {
    const def = BUILDINGS[b.type];
    if (b.daysLeft > 0) {
      const progress = 1 - b.daysLeft / def.buildDays;
      return (
        <section className="side-card inspector">
          <p className="eyebrow">{title} · Under construction</p>
          <h3>{def.name}</h3>
          <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="muted small">{b.daysLeft} days until it opens.</p>
        </section>
      );
    }
    const why = whyNotHire(game, b.id);
    const here = elites.get(b.id) ?? [];
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title}</p>
        <h3>{def.name}</h3>
        <p className="muted small">{def.description}</p>
        <p className="plot-staff">
          <strong>{b.staff}</strong> / {def.capacity} {def.staffName}
        </p>
        {here.length > 0 && (
          <span className="elite-chips">
            {here.map((id) => (
              <span key={id} className="chip" title={ELITE_BY_ID[id].perkText}>
                ★ {ELITE_BY_ID[id].name}
              </span>
            ))}
          </span>
        )}
        <span className="staff-actions">
          <button id="hire-one" className="hq-btn" disabled={!!why} title={why ?? undefined} onClick={() => update((g) => hire(g, b.id))}>
            + Hire · {money(def.hireCost)}
          </button>
          <button className="hq-btn ghost" disabled={b.staff === 0} aria-label={`Let one ${def.staffSingular} go`} onClick={() => update((g) => fire(g, b.id))}>
            − Let go
          </button>
        </span>
        {why && b.staff < def.capacity && <span className="why small">{why}</span>}
        <p className="muted small">
          {money(def.salary)}/mo per {def.staffSingular} · {money(def.upkeep)}/mo upkeep
        </p>
      </section>
    );
  }

  if (plot < game.land)
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title} · Empty</p>
        <h3>Build here</h3>
        <ul className="build-options">
          {BUILDING_ORDER.map((type) => {
            const def = BUILDINGS[type];
            const why = whyNotBuild(game, type, plot);
            return (
              <li key={type}>
                <button id={`build-${type}`} className="build-option" disabled={!!why} title={why ?? def.description} onClick={() => update((g) => build(g, type, plot))}>
                  <span>{def.name}</span>
                  <span className="muted small">
                    {money(def.cost)} · {def.buildDays} days · {def.capacity} {def.staffName}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  if (plot === game.land) {
    const why = whyNotBuyLand(game);
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title} · For sale</p>
        <h3>Buy this plot</h3>
        <p className="muted small">More land means more buildings. Each plot costs more than the last.</p>
        <button id="buy-land" className="hq-btn" disabled={!!why} title={why ?? undefined} onClick={() => update(buyLand)}>
          Buy land · {money(landPrice(game))}
        </button>
        {why && <span className="why small">{why}</span>}
      </section>
    );
  }

  return (
    <section className="side-card inspector">
      <p className="eyebrow">{title}</p>
      <h3>Not for sale yet</h3>
      <p className="muted small">Buy the plots next to your campus first.</p>
    </section>
  );
}
