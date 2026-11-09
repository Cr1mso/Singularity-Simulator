import { useState } from "react";
import { BUILDINGS, BUILDING_ORDER, MAX_PLOTS } from "../../content/buildings";
import { TASK_BY_ID, TASKS, type TaskId } from "../../content/tasks";
import { DEFAULT_SPECIALTY, TIERS, tierName } from "../../content/aspects";
import {
  buildingUse,
  hireAt,
  whyNotHireAt,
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
import { flops, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onOpenWork: () => void;
}

export function HqView({ game, update, onOpenWork }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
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
            {game.land} of {MAX_PLOTS} plots owned · click a building to hire, click off it for the overview
          </span>
        </header>
        <div className="campus-frame" onClick={(e) => !(e.target as HTMLElement).closest(".cplot") && setSelected(null)}>
          <Campus cols={4} rows={3} plots={plots} selected={selected} onSelect={(i) => setSelected(i === selected ? null : i)} label={`${game.companyName} campus`} />
        </div>
      </div>

      <aside className="hq-side">
        {selected === null ? (
          <Overview game={game} costs={costs} onOpenWork={onOpenWork} />
        ) : (
          <>
            <button id="campus-overview" className="link-btn" onClick={() => setSelected(null)}>
              ← Campus overview
            </button>
            <Inspector plot={selected} game={game} update={update} onOpenWork={onOpenWork} />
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
        <dl className="rate-list">
          <div><dt>Desks in use</dt><dd>{buildingUse(game.staff, b.id).desks} / {def.desks}</dd></div>
          <div><dt>Security posts in use</dt><dd>{buildingUse(game.staff, b.id).posts} / {def.posts}</dd></div>
          <div><dt>Desks for</dt><dd className="plain">{def.roles === "any" ? "Any kind of work" : def.roles.map((t) => TASK_BY_ID[t].name).join(", ")}</dd></div>
          {def.upkeep > 0 && <div><dt>Upkeep</dt><dd>{money(def.upkeep)}/mo</dd></div>}
          {def.effect && <div><dt>Effect</dt><dd className="plain">{def.effect}</dd></div>}
        </dl>
        <HireForm buildingId={b.id} roles={def.roles === "any" ? TASKS.map((t) => t.id).filter((t) => t !== "security") : def.roles} game={game} update={update} />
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

/** Hire someone into this building: pick the work, then how experienced. */
function HireForm({ buildingId, roles, game, update }: { buildingId: number; roles: TaskId[]; game: GameState; update: Props["update"] }) {
  const options: TaskId[] = [...roles, "security"];
  const [pick, setPick] = useState<TaskId>(options[0]);
  const task = options.includes(pick) ? pick : options[0];
  return (
    <div className="hire-form">
      <h4 className="sub-head">Hire here</h4>
      <select id="hire-role" value={task} onChange={(e) => setPick(e.target.value as TaskId)} aria-label="Kind of work">
        {options.map((t) => (
          <option key={t} value={t}>{TASK_BY_ID[t].name}{t === "security" ? " (security post)" : ""}</option>
        ))}
      </select>
      <div className="btn-row">
        {TIERS.map((t) => {
          const why = whyNotHireAt(game, buildingId, task, t.level);
          return (
            <button key={t.level} id={`hire-${t.level}`} className="hq-btn ghost small-btn" style={{ borderColor: t.color }} disabled={!!why} title={why ?? `${money(t.salary)} a month.`} onClick={() => update((g) => hireAt(g, buildingId, task, t.level))}>
              {tierName(t.level, DEFAULT_SPECIALTY[task])} · {money(t.hireCost)}
            </button>
          );
        })}
      </div>
      {whyNotHireAt(game, buildingId, task, 1) && <span className="why small">{whyNotHireAt(game, buildingId, task, 1)}</span>}
    </div>
  );
}

/** The whole campus at a glance: people, desks, compute, research and costs. */
function Overview({ game, costs, onOpenWork }: { game: GameState; costs: ReturnType<typeof monthlyCosts>; onOpenWork: () => void }) {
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
        <button className="link-btn" onClick={onOpenWork}>Change who does what in Staff →</button>
      </section>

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
          <div><dt>Building upkeep</dt><dd>{money(costs.buildings)}</dd></div>
          {costs.farms > 0 && <div><dt>Data center upkeep</dt><dd>{money(costs.farms)}</dd></div>}
          {costs.research > 0 && <div><dt>Power for your AI employee</dt><dd>{money(costs.research)}</dd></div>}
          <div><dt>Rent, legal, other</dt><dd>{money(costs.overhead)}</dd></div>
          {costs.discount > 0 && <div><dt>Savings from perks</dt><dd>−{money(costs.discount)}</dd></div>}
          <div className="total"><dt>Total</dt><dd>{money(costs.total)}</dd></div>
        </dl>
      </section>
    </>
  );
}
