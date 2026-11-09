import { ELITE_BY_ID } from "../../content/elites";
import { TIERS } from "../../content/aspects";
import {
  gpusToServe,
  freeGpus,
  modelRevenue,
  modelServed,
  monthlyCosts,
  monthlyNet,
  runwayMonths,
  servingPower,
  setServing,
  type GameState,
} from "../../engine/game";
import { flops, money } from "../format";

type Tab = "hq" | "staff" | "models";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  goTo: (tab: Tab) => void;
  onClose: () => void;
}

/** Everything that makes or costs money each month, with ways to change it. */
export function MoneyPanel({ game, update, goTo, onClose }: Props) {
  const costs = monthlyCosts(game);
  const net = monthlyNet(game);
  const runway = runwayMonths(game);
  const released = game.models.filter((m) => m.released);
  const free = Math.max(0, freeGpus(game));
  const tierCount = TIERS.map((t, i) => ({ name: ["Entry-level", "Mid-level", "Senior"][i], salary: t.salary, n: game.staff.filter((p) => p.level === i + 1).length })).filter((t) => t.n > 0);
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
            Nothing yet. Release a model to start earning. <button className="link-btn" onClick={() => jump("models")}>AI models →</button>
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
                      <span className="muted small"> · {Math.round(modelServed(game, m)).toLocaleString()} users</span>
                    </span>
                    <span className="mono good">+{money(modelRevenue(game, m) * 30)}</span>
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
                      <button className="step-btn" aria-label="Fewer serving GPUs" disabled={m.serving === 0} onClick={() => update((g) => setServing(g, m.id, m.serving - step))}>−</button>
                      <button className="step-btn" aria-label="More serving GPUs" disabled={free === 0} onClick={() => update((g) => setServing(g, m.id, m.serving + step))}>+</button>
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
              <span>{t.n} {t.name.toLowerCase()} {t.n === 1 ? "employee" : "employees"} <span className="muted small">at {money(t.salary)}</span></span>
              <span className="mono bad">−{money(t.n * t.salary)}</span>
            </li>
          ))}
          {game.elites.map((id) => (
            <li key={id} className="money-row">
              <span>{ELITE_BY_ID[id]?.name ?? id} <span className="muted small">elite salary</span></span>
              <span className="mono bad">−{money(ELITE_BY_ID[id]?.salary ?? 0)}</span>
            </li>
          ))}
          {(tierCount.length > 0 || game.elites.length > 0) && (
            <li className="money-row sub">
              <span className="muted small">Hire, fire or reassign people in Staff.</span>
              <button className="link-btn" onClick={() => jump("staff")}>Staff →</button>
            </li>
          )}
          {costs.buildings > 0 && (
            <li className="money-row">
              <span>Building upkeep <button className="link-btn" onClick={() => jump("hq")}>Campus →</button></span>
              <span className="mono bad">−{money(costs.buildings)}</span>
            </li>
          )}
          {costs.farms > 0 && (
            <li className="money-row">
              <span>Server farm upkeep <button className="link-btn" onClick={() => jump("models")}>AI models →</button></span>
              <span className="mono bad">−{money(costs.farms)}</span>
            </li>
          )}
          {costs.research > 0 && (
            <li className="money-row">
              <span>Power for the model helping researchers <button className="link-btn" onClick={() => jump("models")}>AI models →</button></span>
              <span className="mono bad">−{money(costs.research)}</span>
            </li>
          )}
          {costs.rental > 0 && (
            <li className="money-row">
              <span>Renting a rival's model</span>
              <span className="mono bad">−{money(costs.rental)}</span>
            </li>
          )}
          <li className="money-row">
            <span>Rent, legal and other overhead</span>
            <span className="mono bad">−{money(costs.overhead)}</span>
          </li>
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
        <p className="muted small">Models earn every day. Salaries, upkeep and overhead are paid on the 1st of each month. Training runs are paid for when they start.</p>
        <button id="money-close" className="primary-btn" autoFocus onClick={onClose}>Close</button>
      </section>
    </div>
  );
}
