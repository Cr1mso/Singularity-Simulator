import { HoldButton } from "./HoldButton";
import { ELITE_BY_ID } from "../../content/elites";
import { ROLES } from "../../content/roles";
import {
  gpusToServe,
  freeGpus,
  modelRevenue,
  modelServed,
  revenuePerUser,
  monthlyCosts,
  monthlyNet,
  roleOf,
  runwayMonths,
  servingPower,
  setServing,
  setAutoServe,
  eliteName,
  type GameState,
  eliteSalary,
  roleSalary,
} from "../../engine/game";
import { flops, money } from "../format";

type Tab = "hq" | "ops";

/** A month of use: every user uses a model each day, so a month is 30 days of use. */
const USE_DAYS = 30;
const cents = (n: number) => (n < 1 ? `${(n * 100).toFixed(n < 0.1 ? 2 : 1)}¢` : money(n));

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  goTo: (tab: Tab) => void;
  onOpenModels: () => void; // every known model, yours and your rivals'
  onClose: () => void;
}

/** Everything that makes or costs money each month, with ways to change it. */
export function MoneyPanel({ game, update, goTo, onOpenModels, onClose }: Props) {
  const costs = monthlyCosts(game);
  const net = monthlyNet(game);
  const runway = runwayMonths(game);
  const released = game.models.filter((m) => m.released);
  const free = Math.max(0, freeGpus(game));
  const tierCount = ROLES.map((r) => ({ name: r.name, plural: r.plural, salary: roleSalary(game, r), n: game.staff.filter((p) => roleOf(p).id === r.id).length })).filter((t) => t.n > 0);
  const jump = (tab: Tab) => {
    goTo(tab);
    onClose();
  };

  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal money-panel" role="dialog" aria-modal="true" aria-labelledby="money-title">
        <h2 id="money-title">Money</h2>
        <p className={`money-net ${net < 0 ? "bad" : "good"}`}>
          {net < 0 ? "Losing" : "Making"} <strong className="mono">{money(Math.abs(net))}</strong> a month
          <span className="muted small"> · {runway === Infinity ? "cash is growing" : `${Math.max(0, runway).toFixed(0)} months of cash left`}</span>
        </p>

        <h4 className="sub-head">Coming in (per month)</h4>
        {released.length === 0 ? (
          <p className="muted small">
            Nothing yet. Release a model to start earning. <button className="link-btn" onClick={() => jump("ops")}>Operations →</button>
          </p>
        ) : (
          <ul className="money-list">
            {released.map((m) => {
              const need = gpusToServe(game, m);
              const step = Math.max(1, Math.round(Math.max(m.serving, need) / 10));
              return (
                <li key={m.id}>
                  <div className="money-row">
                    <span>
                      <strong>{m.name}</strong>
                      <button className="info-btn" aria-label={`${m.name} against every known model`} onClick={onOpenModels}>i</button>
                    </span>
                    <span className="money-earned" tabIndex={0}>
                      <span className="mono good">+{money(modelRevenue(game, m) * 30)}</span>
                      <span className="money-tip" role="tooltip">
                        <span className="mono">{Math.round(modelServed(game, m)).toLocaleString("en-US")}</span> users × <span className="mono">{USE_DAYS}</span> days of use ×{" "}
                        <span className="mono">{cents(revenuePerUser(game, m))}</span> a day of use = <span className="mono">{money(modelServed(game, m) * USE_DAYS * revenuePerUser(game, m))}</span>
                      </span>
                    </span>
                  </div>
                  <div className="money-row sub">
                    <span className="muted small">Power for its serving compute</span>
                    <span className="mono bad">−{money(servingPower(game, m) * 30)}</span>
                  </div>
                  <div className="money-row sub">
                    <span className="small">
                      Serving on <strong className="mono">{flops(m.serving)}</strong> <span className="muted">(needs {flops(need)} for all its users)</span>
                    </span>
                    <span className="stepper">
                      <button className="step-btn step-word" aria-label="No serving GPUs" disabled={m.serving === 0 || !!m.autoServe} onClick={() => update((g) => setServing(g, m.id, 0))}>0</button>
                      <HoldButton aria-label="Fewer serving GPUs" disabled={m.serving === 0 || !!m.autoServe} onStep={() => update((g) => setServing(g, m.id, (g.models.find((x) => x.id === m.id)?.serving ?? 0) - step))}>−</HoldButton>
                      <HoldButton aria-label="More serving GPUs" disabled={free === 0 || !!m.autoServe} onStep={() => update((g) => setServing(g, m.id, (g.models.find((x) => x.id === m.id)?.serving ?? 0) + step))}>+</HoldButton>
                      <button className="step-btn step-word" aria-label="All free GPUs" disabled={free === 0 || !!m.autoServe} onClick={() => update((g) => setServing(g, m.id, Infinity))}>Max</button>
                      <label className="small muted" title="Every day, give it exactly the compute its users need.">
                        <input type="checkbox" checked={!!m.autoServe} onChange={(e) => update((g) => setAutoServe(g, m.id, e.target.checked))} /> Auto
                      </label>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <h4 className="sub-head">Going out (per month)</h4>
        <ul className="money-list">
          {tierCount.map((t) => (
            <li key={t.name} className="money-row">
              <span>{t.n} {t.n === 1 ? t.name : t.plural} <span className="muted small">at {money(t.salary)}</span></span>
              <span className="mono bad">−{money(t.n * t.salary)}</span>
            </li>
          ))}
          {game.elites.filter((id) => eliteSalary(game, id) > 0).map((id) => (
            <li key={id} className="money-row">
              <span>{eliteName(game, id)} <span className="muted small">talent salary</span></span>
              <span className="mono bad">−{money(eliteSalary(game, id))}</span>
            </li>
          ))}
          {(tierCount.length > 0 || game.elites.length > 0) && (
            <li className="money-row sub">
              <span className="muted small">Hire or let people go in each building on your Campus.</span>
              <button className="link-btn" onClick={() => jump("hq")}>Campus →</button>
            </li>
          )}
          {costs.buildings > 0 && (
            <li className="money-row">
              <span>Rent <button className="link-btn" onClick={() => jump("hq")}>Campus →</button></span>
              <span className="mono bad">−{money(costs.buildings)}</span>
            </li>
          )}
          {costs.farms > 0 && (
            <li className="money-row">
              <span>Data center upkeep <button className="link-btn" onClick={() => jump("ops")}>Operations →</button></span>
              <span className="mono bad">−{money(costs.farms)}</span>
            </li>
          )}
          {costs.research > 0 && (
            <li className="money-row">
              <span>Power for the model helping researchers <button className="link-btn" onClick={() => jump("ops")}>Operations →</button></span>
              <span className="mono bad">−{money(costs.research)}</span>
            </li>
          )}
          {costs.rental > 0 && (
            <li className="money-row">
              <span>Renting a rival's model</span>
              <span className="mono bad">−{money(costs.rental)}</span>
            </li>
          )}
          {costs.marketing > 0 && (
            <li className="money-row">
              <span>Campaigns <button className="link-btn" onClick={() => jump("ops")}>Operations →</button></span>
              <span className="mono bad">−{money(costs.marketing)}</span>
            </li>
          )}
          {costs.overhead > 0 && (
            <li className="money-row">
              <span>Legal and other overhead</span>
              <span className="mono bad">−{money(costs.overhead)}</span>
            </li>
          )}
          {costs.discount > 0 && (
            <li className="money-row">
              <span>Savings from perks and your COO</span>
              <span className="mono good">+{money(costs.discount)}</span>
            </li>
          )}
        </ul>

        <div className="money-row total">
          <span>Net per month</span>
          <span className={`mono ${net < 0 ? "bad" : "good"}`}>{net < 0 ? "−" : "+"}{money(Math.abs(net))}</span>
        </div>
        <p className="muted small">Models earn every day, and every cost is paid a little each day too: salaries, upkeep, overhead, research compute, rentals and campaign budgets come out at a thirtieth of the monthly amount daily. Training runs are paid for when they start.</p>
        <button id="money-close" className="primary-btn" autoFocus onClick={onClose}>Close</button>
      </section>
    </div>
  );
}
