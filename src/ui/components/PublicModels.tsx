import { HoldButton } from "./HoldButton";
import { RIVALS } from "../../content/rivals";
import { TASK_BY_ID } from "../../content/tasks";
import { AI_TASKS, setAiTask, iqText, knownModels, rentalCostPerDay, rentalEffort, rentModel, rentPricePerCopy, rivalModel, whyNotRent, type GameState } from "../../engine/game";
import { longDate, money } from "../format";
import { useState } from "react";
import { IntelligenceScale } from "./IntelligenceScale";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onClose: () => void;
}

const fmtUsers = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : `${Math.round(n)}`);

/** Every model you know of: public ones, your own unreleased ones and rivals' internal ones your spies have seen. Rent a rival's public model as AI employees here. */
export function PublicModels({ game, update, onClose }: Props) {
  const rows = knownModels(game);
  const rental = game.rental;
  const step = (copies: number) => Math.max(1, Math.round(copies / 4));
  const [scaleOpen, setScaleOpen] = useState(false);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal money-panel" role="dialog" aria-modal="true" aria-labelledby="pm-title">
        <h2 id="pm-title">Known models</h2>
        {scaleOpen && <IntelligenceScale />}
        <table className="tbl market">
          <thead>
            <tr><th>Model</th><th>Lab</th><th>
                Intelligence
                <button id="iq-scale-info" className="info-btn" aria-expanded={scaleOpen} aria-label="The intelligence scale" onClick={() => setScaleOpen((o) => !o)}>i</button>
              </th><th>Users a day</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const rival = row.status === "public" ? RIVALS.find((r) => r.id === row.key) : undefined;
              const why = rival ? whyNotRent(game, rival.id) : null;
              const renting = rival && rental?.rivalId === rival.id;
              return (
                <tr key={row.key} className={row.mine ? "is-mine" : ""}>
                  <td><span className="swatch" style={{ background: row.color || "var(--signal)" }} />{row.name}</td>
                  <td className="muted small">
                    {row.owner}
                    {row.status === "yours" && <span className="known-tag">unreleased</span>}
                    {row.status === "spied" && <span className="known-tag" title="Your spies saw it inside their lab. It may be smarter by now.">seen by spies {longDate(row.seen!)}</span>}
                  </td>
                  <td className="mono">{iqText(row.score)}</td>
                  <td className="mono">{row.status === "public" ? fmtUsers(row.users) : "—"}</td>
                  <td className="row-actions">
                    {rival && !renting && (
                      <button className="hq-btn ghost small-btn" disabled={!!why} title={why ?? `Run 10 copies as AI employees for ${money(10 * rentPricePerCopy(row.score))} a day, paid to ${row.owner}.`} onClick={() => update((g) => rentModel(g, rival.id, 10))}>
                        Rent · {money(rentPricePerCopy(row.score))}/copy/day
                      </button>
                    )}
                    {renting && <span className="small good">Renting</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rental && (
          <div className="rent-box">
            <p className="small">
              Renting <strong>{rental.copies.toLocaleString()}</strong> copies of {rivalModel(game, RIVALS.find((r) => r.id === rental.rivalId)!).name} from{" "}
              {RIVALS.find((r) => r.id === rental.rivalId)?.name}: +{rentalEffort(game).toFixed(1)} effort, {money(rentalCostPerDay(game) * 30)} a month paid to them.
            </p>
            <select className="assign-select" value={game.aiTask} aria-label="What AI employees work on" onChange={(e) => update((g) => setAiTask(g, e.target.value as typeof g.aiTask))}>
              {AI_TASKS.map((t) => (
                <option key={t} value={t}>{TASK_BY_ID[t].name}</option>
              ))}
            </select>
            <span className="stepper">
              <HoldButton aria-label="Fewer copies" onStep={() => update((g) => (g.rental ? rentModel(g, g.rental.rivalId, g.rental.copies - step(g.rental.copies)) : g))}>−</HoldButton>
              <HoldButton aria-label="More copies" onStep={() => update((g) => (g.rental ? rentModel(g, g.rental.rivalId, g.rental.copies + step(g.rental.copies)) : g))}>+</HoldButton>
            </span>
            <button className="link-btn" onClick={() => update((g) => rentModel(g, rental.rivalId, 0))}>Stop renting</button>
          </div>
        )}
        {Object.keys(game.paidTo).length > 0 && (
          <p className="muted small">
            Paid so far: {Object.entries(game.paidTo).map(([id, n]) => `${RIVALS.find((r) => r.id === id)?.name ?? id} ${money(n)}`).join(", ")}.
          </p>
        )}
        <button id="pm-close" className="primary-btn" autoFocus onClick={onClose}>Close</button>
      </section>
    </div>
  );
}
