import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, MAX_PLOTS, type BuildingType } from "../../content/buildings";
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
  type Building,
  type GameState,
} from "../../engine/game";
import { BuildingArt } from "../components/BuildingArt";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function HqView({ game, update }: Props) {
  const [choosingPlot, setChoosingPlot] = useState<number | null>(null);
  const costs = monthlyCosts(game);
  const r = rates(game);
  const landBlock = whyNotBuyLand(game);

  // Elites show up inside the first open building of their department.
  const eliteHome = new Map<number, string[]>();
  for (const id of game.elites) {
    const type = eliteBuildingType(id);
    const b = game.buildings.find((x) => x.type === type && x.daysLeft === 0) ?? game.buildings.find((x) => x.type === type);
    if (b) eliteHome.set(b.id, [...(eliteHome.get(b.id) ?? []), id]);
  }

  return (
    <div className="hq">
      <div className="hq-main">
        <header className="hq-head">
          <div>
            <p className="eyebrow">{game.hq.city} · Headquarters</p>
            <h2>{game.companyName}</h2>
          </div>
          <div className="hq-land">
            <span className="muted">
              {game.land} of {MAX_PLOTS} plots owned
            </span>
            <button id="buy-land" className="hq-btn" disabled={!!landBlock} title={landBlock ?? undefined} onClick={() => update(buyLand)}>
              Buy land · {money(landPrice(game))}
            </button>
          </div>
        </header>

        <div className="campus">
          {Array.from({ length: MAX_PLOTS }, (_, plot) => {
            const b = game.buildings.find((x) => x.plot === plot);
            if (b) return <BuildingPlot key={plot} b={b} game={game} update={update} elites={eliteHome.get(b.id) ?? []} />;
            if (plot < game.land)
              return (
                <EmptyPlot
                  key={plot}
                  plot={plot}
                  game={game}
                  choosing={choosingPlot === plot}
                  onChoose={(open) => setChoosingPlot(open ? plot : null)}
                  onBuild={(type) => {
                    update((g) => build(g, type, plot));
                    setChoosingPlot(null);
                  }}
                />
              );
            return (
              <div key={plot} className={`plot plot-forsale ${plot === game.land ? "is-next" : ""}`}>
                {plot === game.land ? (
                  <>
                    <span className="forsale-sign">For sale</span>
                    <span className="muted small">{money(landPrice(game))}</span>
                  </>
                ) : (
                  <span className="muted small">Not for sale yet</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <aside className="hq-side">
        <section className="side-card">
          <h3>Progress per day</h3>
          <dl className="rate-list">
            <div><dt>Capability</dt><dd>+{r.capability.toFixed(2)}</dd></div>
            <div><dt>Alignment</dt><dd>+{r.alignment.toFixed(2)}</dd></div>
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

function BuildingPlot({ b, game, update, elites }: { b: Building; game: GameState; update: Props["update"]; elites: string[] }) {
  const def = BUILDINGS[b.type];
  if (b.daysLeft > 0) {
    const progress = 1 - b.daysLeft / def.buildDays;
    return (
      <div className="plot plot-building is-constructing">
        <BuildingArt type={b.type} progress={progress} />
        <span className="plot-name">{def.name}</span>
        <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="muted small">Under construction · {b.daysLeft} days left</span>
      </div>
    );
  }
  const why = whyNotHire(game, b.id);
  return (
    <div className="plot plot-building">
      <BuildingArt type={b.type} />
      <span className="plot-name">{def.name}</span>
      <span className="plot-staff">
        <strong>{b.staff}</strong> / {def.capacity} {def.staffName}
      </span>
      {elites.length > 0 && (
        <span className="elite-chips">
          {elites.map((id) => (
            <span key={id} className="chip" title={ELITE_BY_ID[id].perkText}>
              ★ {ELITE_BY_ID[id].name}
            </span>
          ))}
        </span>
      )}
      <span className="staff-actions">
        <button className="hq-btn" disabled={!!why} title={why ?? `Hire one ${def.staffSingular} for ${money(def.hireCost)}`} onClick={() => update((g) => hire(g, b.id))}>
          + Hire · {money(def.hireCost)}
        </button>
        <button className="hq-btn ghost" disabled={b.staff === 0} title={`Let one ${def.staffSingular} go`} aria-label={`Let one ${def.staffSingular} go`} onClick={() => update((g) => fire(g, b.id))}>
          −
        </button>
      </span>
      <span className="muted small">{money(def.salary)}/mo each</span>
    </div>
  );
}

function EmptyPlot({
  plot,
  game,
  choosing,
  onChoose,
  onBuild,
}: {
  plot: number;
  game: GameState;
  choosing: boolean;
  onChoose: (open: boolean) => void;
  onBuild: (type: BuildingType) => void;
}) {
  if (!choosing)
    return (
      <div className="plot plot-empty">
        <span className="muted">Empty plot</span>
        <button id={`build-${plot}`} className="hq-btn" onClick={() => onChoose(true)}>
          Build…
        </button>
      </div>
    );
  return (
    <div className="plot plot-choose">
      <span className="plot-name">Build on this plot</span>
      <ul className="build-options">
        {BUILDING_ORDER.map((type) => {
          const def = BUILDINGS[type];
          const why = whyNotBuild(game, type, plot);
          return (
            <li key={type}>
              <button className="build-option" disabled={!!why} title={why ?? def.description} onClick={() => onBuild(type)}>
                <span>{def.name}</span>
                <span className="muted small">
                  {money(def.cost)} · {def.buildDays} days
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button className="link-btn small" onClick={() => onChoose(false)}>
        Cancel
      </button>
    </div>
  );
}
