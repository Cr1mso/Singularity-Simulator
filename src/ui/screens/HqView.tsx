import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, MAX_PLOTS, RACK_COST, RACK_SLOTS } from "../../content/buildings";
import { CHIP_GENS, chipGenAt } from "../../content/chips";
import { FARM_BY_KIND, FARM_SITES } from "../../content/farms";
import { TASK_BY_ID, TASKS } from "../../content/tasks";
import {
  buildingUse,
  buyGpus,
  buyRack,
  chipPrice,
  countAt,
  facility,
  fireRole,
  freeSlotsAt,
  gpusAt,
  hireRole,
  rolesAt,
  wagesAt,
  whyNotBuyGpus,
  whyNotBuyRack,
  whyNotHireRole,
  build,
  buyLand,
  desks,
  landPrice,
  monthlyCosts,
  posts,
  pointsPerDay,
  rates,
  chipCount,
  gpuSlots,
  whyNotBuild,
  whyNotBuyLand,
  type GameState,
} from "../../engine/game";
import { Campus, type PlotState } from "../components/Campus";
import { ComputeCard } from "./ModelsView";
import { flops, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onOpenWork: () => void;
}

export function HqView({ game, update, onOpenWork }: Props) {
  const [selected, setSelected] = useState<number | null>(null); // a plot
  const [site, setSite] = useState<number | null>(null); // a data center, by facility id
  const costs = monthlyCosts(game);

  const plots: PlotState[] = Array.from({ length: MAX_PLOTS }, (_, i) => {
    const b = game.buildings.find((x) => x.plot === i);
    if (b) {
      const def = BUILDINGS[b.type];
      return { kind: "building", type: b.type, label: b.type === "hq" ? game.companyName : def.name, progress: b.daysLeft > 0 ? 1 - b.daysLeft / def.buildDays : 1 };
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
            <p className="eyebrow">{game.hq.city} · Your campus</p>
            <h2>{game.companyName}</h2>
          </div>
          <span className="muted small">
            {game.land} of {MAX_PLOTS} plots owned · click a building to hire and buy GPUs, click off it for the overview
          </span>
        </header>
        <div className="campus-frame" onClick={(e) => !(e.target as HTMLElement).closest(".cplot") && (setSelected(null), setSite(null))}>
          <Campus cols={4} rows={3} plots={plots} selected={selected} onSelect={(i) => (setSite(null), setSelected(i === selected ? null : i))} label={`${game.companyName} campus`} />
        </div>
      </div>

      <aside className="hq-side">
        {selected === null && site === null ? (
          <Overview game={game} costs={costs} update={update} onOpenWork={onOpenWork} onOpenSite={setSite} />
        ) : (
          <>
            <button id="campus-overview" className="link-btn" onClick={() => (setSelected(null), setSite(null))}>
              ← Campus overview
            </button>
            {site !== null ? <SitePanel id={site} game={game} update={update} /> : <Inspector plot={selected!} game={game} update={update} onOpenWork={onOpenWork} />}
          </>
        )}
      </aside>
    </div>
  );
}

/** Details and actions for the selected plot. */
function Inspector({ plot, game, update, onOpenWork }: { plot: number; game: GameState; update: Props["update"]; onOpenWork: () => void }) {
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
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title}</p>
        <h3>{def.name}</h3>
        <p className="muted small">{def.description}</p>
        <FacilityBody id={b.id} game={game} update={update} />
        <button id="open-work" className="link-btn" onClick={onOpenWork}>
          See your staff →
        </button>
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
                    {money(def.cost)} · {def.buildDays} days · {def.desks} desks for {def.roles === "any" ? "anyone" : def.roles.map((t) => TASK_BY_ID[t].name.toLowerCase()).join(" and ")} · {def.posts} security posts{def.effect ? ` · ${def.effect.toLowerCase()}` : ""}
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

/** A data center away from campus. */
function SitePanel({ id, game, update }: { id: number; game: GameState; update: Props["update"] }) {
  const farm = game.farms.find((f) => f.id === -id);
  if (!farm) return null;
  const def = FARM_BY_KIND[farm.kind];
  return (
    <section className="side-card inspector">
      <p className="eyebrow">{farm.site !== null ? FARM_SITES[farm.site].city : "Data center"}</p>
      <h3>{def.name}</h3>
      <p className="muted small">{def.description}</p>
      {farm.daysLeft > 0 ? (
        <p className="muted small">{farm.daysLeft} days until it opens.</p>
      ) : (
        <FacilityBody id={id} game={game} update={update} />
      )}
    </section>
  );
}

/** What's in one place, who works there, hiring and letting go, and its racks and GPUs. */
function FacilityBody({ id, game, update }: { id: number; game: GameState; update: Props["update"] }) {
  const f = facility(game, id);
  if (!f) return null;
  const use = buildingUse(game.staff, id);
  const roles = rolesAt(f);
  const slots = f.racks * RACK_SLOTS;
  const here = gpusAt(game)[id] ?? 0;
  const room = freeSlotsAt(game, id);
  const chip = CHIP_GENS[chipGenAt(game.date)];
  const rackWhy = id > 0 ? whyNotBuyRack(game, id) : null;
  const buys = [...new Set([8, RACK_SLOTS, room].filter((n) => n > 0 && n <= room))].sort((x, y) => x - y);
  return (
    <>
      <dl className="rate-list">
        <div><dt>Desks in use</dt><dd>{use.desks} / {f.desks}</dd></div>
        <div><dt>Security posts in use</dt><dd>{use.posts} / {f.posts}</dd></div>
      </dl>

      <h4 className="sub-head">Who works here</h4>
      <dl className="rate-list">
        {roles.map((r) => (
          <div key={r.id}><dt>{r.plural}</dt><dd>{countAt(game, id, r.id)}</dd></div>
        ))}
        <div className="total"><dt>Upkeep (wages)</dt><dd>{money(wagesAt(game, id))}/mo</dd></div>
      </dl>

      <h4 className="sub-head">Hire or let go</h4>
      <table className="tbl hire-tbl">
        <thead>
          <tr><th>Role</th><th>Sign-on</th><th>Monthly</th><th /></tr>
        </thead>
        <tbody>
          {roles.map((r) => {
            const n = countAt(game, id, r.id);
            const why = whyNotHireRole(game, id, r.id);
            return (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td className="mono">{money(r.hireCost)}</td>
                <td className="mono">{money(r.salary)}</td>
                <td>
                  <span className="stepper">
                    <button className="step-btn" id={`fire-${r.id}`} aria-label={`Let one ${r.name} go`} disabled={n === 0} onClick={() => update((g) => fireRole(g, id, r.id))}>−</button>
                    <span className="mono step-n">{n}</span>
                    <button className="step-btn" id={`hire-${r.id}`} aria-label={`Hire one ${r.name}`} disabled={!!why} title={why ?? `Hire for ${money(r.hireCost)}`} onClick={() => update((g) => hireRole(g, id, r.id))}>+</button>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {(f.maxRacks > 0 || f.racks > 0) && (
        <>
          <h4 className="sub-head">Server racks and GPUs</h4>
          <dl className="rate-list">
            <div><dt>Server racks</dt><dd>{f.racks}{id > 0 ? ` / ${f.maxRacks}` : ""}</dd></div>
            <div><dt>GPUs here</dt><dd>{here.toLocaleString("en-US")} / {slots.toLocaleString("en-US")}</dd></div>
          </dl>
          {id > 0 && f.racks < f.maxRacks && (
            <button id="buy-rack" className="hq-btn ghost small-btn" disabled={!!rackWhy} title={rackWhy ?? `Room for ${RACK_SLOTS} more GPUs`} onClick={() => update((g) => buyRack(g, id))}>
              Buy a server rack · {money(RACK_COST)}
            </button>
          )}
          {f.racks > 0 && (
            <>
              <p className="small">
                <strong>{chip.name}</strong> · {money(chipPrice(game))} each
                <span className="muted"> · {Math.floor(game.chipsLeft).toLocaleString()} left on the market</span>
              </p>
              <div className="btn-row">
                {buys.map((n) => {
                  const w = whyNotBuyGpus(game, n, id);
                  return (
                    <button key={n} id={n === room ? "buy-gpus-fill" : `buy-gpus-${n}`} className="hq-btn ghost small-btn" disabled={!!w} title={w ?? undefined} onClick={() => update((g) => buyGpus(g, n, id))}>
                      {n === room ? "Fill: " : "+"}{n.toLocaleString()} GPUs · {money(n * chipPrice(game))}
                    </button>
                  );
                })}
                {room === 0 && <span className="muted small">Its racks are full.</span>}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

/** The whole campus at a glance: people, desks, compute, research and costs. */
function Overview({ game, costs, update, onOpenWork, onOpenSite }: { game: GameState; costs: ReturnType<typeof monthlyCosts>; update: Props["update"]; onOpenWork: () => void; onOpenSite: (id: number) => void }) {
  const pts = pointsPerDay(game);
  const r = rates(game);
  const byTask = TASKS.map((t) => ({ t, n: game.staff.filter((p) => p.task === t.id).length + game.elites.filter((id) => game.eliteTask[id] === t.id).length })).filter((x) => x.n > 0);
  const idle = game.staff.filter((p) => p.task === null).length;
  const fmt = (n: number) => (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));
  return (
    <>
      <section className="side-card" id="campus-stats">
        <h3>Campus overview</h3>
        <dl className="rate-list">
          <div><dt>Employees</dt><dd>{game.staff.length}{game.elites.length ? ` + ${game.elites.length} elite` : ""}</dd></div>
          <div><dt>Desks in use</dt><dd>{game.staff.filter((p) => p.task !== "security").length} / {desks(game)}</dd></div>
          <div><dt>Security posts in use</dt><dd>{game.staff.filter((p) => p.task === "security").length} / {posts(game)}</dd></div>
          <div><dt>Buildings</dt><dd>{game.buildings.filter((b) => b.daysLeft === 0).length}{game.buildings.some((b) => b.daysLeft > 0) ? ` (+${game.buildings.filter((b) => b.daysLeft > 0).length} going up)` : ""}</dd></div>
        </dl>
        <h4 className="sub-head">Who does what</h4>
        <dl className="rate-list">
          {byTask.map(({ t, n }) => (
            <div key={t.id}><dt>{t.name}</dt><dd>{n}</dd></div>
          ))}
          {idle > 0 && <div><dt>Idle</dt><dd>{idle}</dd></div>}
        </dl>
        <p className="muted small">Click a building to hire people, buy server racks and fill them with GPUs.</p>
        <button className="link-btn" onClick={onOpenWork}>See your staff →</button>
      </section>

      <ComputeCard game={game} update={update} onOpen={onOpenSite} />

      <section className="side-card">
        <h3>Output</h3>
        <dl className="rate-list">
          <div><dt>ML research</dt><dd>{fmt(pts.ml)} pts/day</dd></div>
          <div><dt>Alignment research</dt><dd>{fmt(pts.alignment)} pts/day</dd></div>
          <div><dt>Data research</dt><dd>{fmt(pts.data)} pts/day</dd></div>
          <div><dt>Security research</dt><dd>{fmt(pts.security)} pts/day</dd></div>
          <div><dt>Data gathered</dt><dd>{r.data.toFixed(1)} TB/day</dd></div>
          <div><dt>Compute</dt><dd>{flops(game.gpus)} ({chipCount(game).toLocaleString("en-US")} GPUs)</dd></div>
          <div><dt>GPU slots</dt><dd>{chipCount(game).toLocaleString("en-US")} / {gpuSlots(game).toLocaleString("en-US")}</dd></div>
        </dl>
      </section>

      <section className="side-card">
        <h3>Monthly costs</h3>
        <dl className="rate-list">
          <div><dt>Staff salaries</dt><dd>{money(costs.salaries)}</dd></div>
          <div><dt>Elite salaries</dt><dd>{money(costs.elites)}</dd></div>
          {costs.research > 0 && <div><dt>Power for your model doing research</dt><dd>{money(costs.research)}</dd></div>}
          <div><dt>Rent, legal, other</dt><dd>{money(costs.overhead)}</dd></div>
          {costs.discount > 0 && <div><dt>Savings from perks</dt><dd>−{money(costs.discount)}</dd></div>}
          <div className="total"><dt>Total</dt><dd>{money(costs.total)}</dd></div>
        </dl>
      </section>
    </>
  );
}
