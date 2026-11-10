import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, isHq, MAX_PLOTS, RACK_SLOTS } from "../../content/buildings";
import { CHIP_GENS, chipGenAt } from "../../content/chips";
import { FARM_BY_KIND, FARM_SITES } from "../../content/farms";
import { TASK_BY_ID, TASKS } from "../../content/tasks";
import { ELITE_BY_ID } from "../../content/elites";
import { ROLE_BY_ID } from "../../content/roles";
import {
  buildingUse,
  buyGpus,
  buyRack,
  chipPrice,
  countAt,
  facility,
  fireMany,
  hireMany,
  maxHire,
  freeSlotsAt,
  gpusAt,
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
  hqBuilding,
  moveHq,
  nextHq,
  rackCost,
  whyNotMoveHq,
  type GameState,
  roleHireCost,
  roleSalary,
} from "../../engine/game";
import { Campus, type PlotState } from "../components/Campus";
import { Executives } from "../components/Executives";
import { ComputeCard } from "./ModelsView";
import { flops, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function HqView({ game, update }: Props) {
  const [selected, setSelected] = useState<number | null>(null); // a plot
  const [site, setSite] = useState<number | null>(null); // a data center, by facility id
  const costs = monthlyCosts(game);

  const plots: PlotState[] = Array.from({ length: MAX_PLOTS }, (_, i) => {
    const b = game.buildings.find((x) => x.plot === i);
    if (b) {
      const def = BUILDINGS[b.type];
      return { kind: "building", type: b.type, label: isHq(b.type) ? game.companyName : def.name, progress: b.daysLeft > 0 ? 1 - b.daysLeft / def.buildDays : 1 };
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
          <Overview game={game} costs={costs} update={update} onOpenSite={setSite} onOpenHq={() => setSelected(hqBuilding(game).plot)} />
        ) : (
          <>
            <button id="campus-overview" className="link-btn" onClick={() => (setSelected(null), setSite(null))}>
              ← Campus overview
            </button>
            {site !== null ? <SitePanel id={site} game={game} update={update} /> : <Inspector plot={selected!} game={game} update={update} />}
          </>
        )}
      </aside>
    </div>
  );
}

/** Details and actions for the selected plot. */
function Inspector({ plot, game, update }: { plot: number; game: GameState; update: Props["update"] }) {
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
      </section>
    );
  }

  if (plot < game.land)
    return (
      <section className="side-card inspector">
        <p className="eyebrow">{title} · Empty</p>
        <h3>Build here</h3>
        {hqBuilding(game).type !== "hq" && <p className="why small">Move into a real headquarters before you build a campus.</p>}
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

/** Hire or let go several people of one role at once. */
function HireFirePopup({ facilityId, roleId, game, update, onClose }: { facilityId: number; roleId: string; game: GameState; update: Props["update"]; onClose: () => void }) {
  const role = ROLE_BY_ID[roleId];
  const [n, setN] = useState(1);
  const have = countAt(game, facilityId, roleId);
  const canHire = maxHire(game, facilityId, roleId);
  const hireWhy = n > canHire ? whyNotHireRole(game, facilityId, roleId) ?? (n > 1 ? `Room and cash for ${canHire} more.` : null) : null;
  const fireWhy = n > have ? (have === 0 ? "Nobody to let go." : `Only ${have} here.`) : null;
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal hire-popup" role="dialog" aria-modal="true" aria-labelledby="hire-title">
        <p className="eyebrow">{facility(game, facilityId)?.name}</p>
        <h2 id="hire-title">{role.plural}</h2>
        <dl className="rate-list">
          <div><dt>Working here</dt><dd>{have}</dd></div>
          <div><dt>Sign-on cost</dt><dd>{money(roleHireCost(game, role))} each</dd></div>
          <div><dt>Wages</dt><dd>{money(roleSalary(game, role))}/mo each</dd></div>
          <div><dt>Room for</dt><dd>{canHire} more</dd></div>
        </dl>
        <div className="stepper hire-count">
          <span className="small">How many</span>
          <button className="step-btn" id="hf-less" aria-label="Fewer" disabled={n <= 1} onClick={() => setN(n - 1)}>−</button>
          <span className="mono step-n">{n}</span>
          <button className="step-btn" id="hf-more" aria-label="More" disabled={n >= Math.max(canHire, have, 1)} onClick={() => setN(n + 1)}>+</button>
        </div>
        {hireWhy && <span className="why small">{hireWhy}</span>}
        <div className="modal-actions">
          <button className="link-btn" onClick={onClose}>Cancel</button>
          <button id="hf-fire" className="secondary-btn" disabled={!!fireWhy} title={fireWhy ?? undefined} onClick={() => (update((g) => fireMany(g, facilityId, roleId, n)), onClose())}>
            Fire {n}
          </button>
          <button id="hf-hire" className="primary-btn" disabled={!!hireWhy || canHire === 0} onClick={() => (update((g) => hireMany(g, facilityId, roleId, n)), onClose())}>
            Hire {n} · {money(n * roleHireCost(game, role))}
          </button>
        </div>
      </section>
    </div>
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
  const [pick, setPick] = useState<string | null>(null);
  const f = facility(game, id);
  if (!f) return null;
  const use = buildingUse(game.staff, id);
  const roles = rolesAt(f);
  const slots = f.racks * RACK_SLOTS;
  const here = gpusAt(game)[id] ?? 0;
  const room = freeSlotsAt(game, id);
  const chip = CHIP_GENS[chipGenAt(game.date)];
  const rackWhy = id > 0 ? whyNotBuyRack(game, id) : null;
  const few = game.cash < 8 * chipPrice(game) ? [1, 2, 4] : []; // when money is tight, buy them a few at a time
  const buys = [...new Set([...few, 8, RACK_SLOTS, room].filter((n) => n > 0 && n <= room))].sort((x, y) => x - y);
  const atHq = hqBuilding(game).id === id;
  const next = atHq ? nextHq(game) : null;
  const moveWhy = whyNotMoveHq(game);
  return (
    <>
      {next && (
        <div className="move-hq">
          <h4 className="sub-head">Move somewhere bigger</h4>
          <p className="small">
            <strong>{BUILDINGS[next].name}</strong> · {money(BUILDINGS[next].cost)} to move in
            {BUILDINGS[next].upkeep ? ` · ${money(BUILDINGS[next].upkeep)}/mo rent` : " · no rent"}
          </p>
          <p className="muted small">
            {BUILDINGS[next].description} Room for {BUILDINGS[next].maxRacks} server {BUILDINGS[next].maxRacks === 1 ? "rack" : "racks"}
            {next === "hq" ? ", and you can buy land and build a campus around it" : ""}. Your racks and GPUs come with you.
          </p>
          <button id="move-hq" className="hq-btn" disabled={!!moveWhy} onClick={() => update(moveHq)}>
            Move in · {money(BUILDINGS[next].cost)}
          </button>
          {moveWhy && <span className="why small">{moveWhy}</span>}
        </div>
      )}
      {atHq ? (
        <>
          <dl className="rate-list">
            <div><dt>Desks in use</dt><dd>{game.elites.length} / {f.desks}</dd></div>
          </dl>
          <Executives game={game} update={update} />
          {!next && <p className="muted small">Regular employees work in the other buildings: click one to hire.</p>}
        </>
      ) : (
        <>
          <dl className="rate-list">
            <div><dt>Desks in use</dt><dd>{use.desks} / {f.desks}</dd></div>
            <div><dt>Security posts in use</dt><dd>{use.posts} / {f.posts}</dd></div>
          </dl>
          <h4 className="sub-head">Who works here</h4>
          <ul className="role-rows">
            {roles.map((r) => (
              <li key={r.id}>
                <span>
                  {r.plural}
                  <br />
                  <span className="muted small">{money(roleHireCost(game, r))} to hire · {money(roleSalary(game, r))}/mo</span>
                </span>
                <span className="mono">{countAt(game, id, r.id)}</span>
                <button id={`hirefire-${r.id}`} className="hq-btn ghost small-btn" onClick={() => setPick(r.id)}>Hire/fire</button>
              </li>
            ))}
          </ul>
          <dl className="rate-list">
            <div className="total"><dt>Upkeep (wages)</dt><dd>{money(wagesAt(game, id))}/mo</dd></div>
          </dl>
        </>
      )}
      {pick && <HireFirePopup facilityId={id} roleId={pick} game={game} update={update} onClose={() => setPick(null)} />}

      {(f.maxRacks > 0 || f.racks > 0) && (
        <>
          <h4 className="sub-head">Server racks and GPUs</h4>
          <dl className="rate-list">
            <div><dt>Server racks</dt><dd>{f.racks}{id > 0 ? ` / ${f.maxRacks}` : ""}</dd></div>
            <div><dt>GPUs here</dt><dd>{here.toLocaleString("en-US")} / {slots.toLocaleString("en-US")}</dd></div>
          </dl>
          {id > 0 && f.racks < f.maxRacks && (
            <button id="buy-rack" className="hq-btn ghost small-btn" disabled={!!rackWhy} title={rackWhy ?? `Room for ${RACK_SLOTS} more GPUs`} onClick={() => update((g) => buyRack(g, id))}>
              Buy a server rack · {money(rackCost(game, id))}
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
                      {n === room ? "Fill: " : "+"}{n.toLocaleString()} {n === 1 ? "GPU" : "GPUs"} · {money(n * chipPrice(game))}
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
function Overview({ game, costs, update, onOpenSite, onOpenHq }: { game: GameState; costs: ReturnType<typeof monthlyCosts>; update: Props["update"]; onOpenSite: (id: number) => void; onOpenHq: () => void }) {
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
          <div><dt>Employees</dt><dd>{game.staff.length}</dd></div>
          <div><dt>Executives</dt><dd>{game.elites.length}</dd></div>
          <div><dt>Desks in use</dt><dd>{game.staff.filter((p) => p.task !== "security").length + game.elites.length} / {desks(game)}</dd></div>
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
        <button id="open-hq" className="link-btn" onClick={onOpenHq}>
          Executives{game.candidates.length ? ` and ${game.candidates.length} ${game.candidates.length === 1 ? "lead" : "leads"}` : ""} at Headquarters →
        </button>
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
          <div><dt>Executive salaries</dt><dd>{money(costs.elites)}</dd></div>
          {costs.research > 0 && <div><dt>Power for your model doing research</dt><dd>{money(costs.research)}</dd></div>}
          <div><dt>Rent, legal, other</dt><dd>{money(costs.overhead)}</dd></div>
          {costs.discount > 0 && <div><dt>Savings from perks</dt><dd>−{money(costs.discount)}</dd></div>}
          <div className="total"><dt>Total</dt><dd>{money(costs.total)}</dd></div>
        </dl>
      </section>
    </>
  );
}
