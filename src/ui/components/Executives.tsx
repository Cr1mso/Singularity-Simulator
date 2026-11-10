import { useState } from "react";
import { ELITE_BY_ID, eliteEquity } from "../../content/elites";
import { POSITION_BY_ID, POSITIONS } from "../../content/positions";
import { roleFor } from "../../content/roles";
import { tasksFor } from "../../content/aspects";
import { TASK_BY_ID } from "../../content/tasks";
import { eliteName, eliteSalary, hireCandidate, roleHireCost, roleSalary, signingBonus, holder, passOnCandidate, pctText, rates, whyNotHireCandidate, type GameState } from "../../engine/game";
import { longDate, money } from "../format";
import { ExecutiveCard, StatStar } from "./ExecutiveCard";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

/** Headquarters: your executives (click one for their card), leadership titles and leads from recruiting. */
export function Executives({ game, update }: Props) {
  const [card, setCard] = useState<string | null>(null);
  const r = rates(game);
  return (
    <>
      {card && <ExecutiveCard id={card} game={game} update={game.elites.includes(card) ? update : undefined} onClose={() => setCard(null)} />}
      <h4 className="sub-head">Executives</h4>
      {game.elites.length === 0 ? (
        <p className="muted small">Just you. Only executives work at Headquarters; recruiting, objectives and poaching find them.</p>
      ) : (
        <ul className="exec-list">
          {game.elites.map((id) => {
            const el = ELITE_BY_ID[id];
            const pos = POSITION_BY_ID[game.positions[id] ?? ""];
            const task = game.eliteTask[id];
            return (
              <li key={id}>
                <button id={`exec-${id}`} className="exec-name" onClick={() => setCard(id)}>
                  {eliteName(game, id)}
                </button>
                <span className="muted small">
                  {pos ? `${pos.name} · ` : ""}
                  {task ? TASK_BY_ID[task].name : "Not working on anything"}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <h4 className="sub-head">Leadership</h4>
      <dl className="rate-list leadership">
        <div>
          <dt>CEO</dt>
          <dd className="plain">{game.founderName} <span className="muted">(you)</span></dd>
        </div>
        {POSITIONS.filter((p) => p.unique).map((p) => {
          const who = holder(game, p.id);
          return (
            <div key={p.id} title={p.description}>
              <dt>{p.name}</dt>
              <dd className="plain">{who ? eliteName(game, who) : <span className="muted">Vacant</span>}</dd>
            </div>
          );
        })}
      </dl>
      <p className="muted small">Click an executive to change their work or title. A title makes its holder better at the work in its area.</p>

      <h4 className="sub-head" id="leads">Leads{game.candidates.length ? ` (${game.candidates.length})` : ""}</h4>
      <p className="muted small">
        Recruiting hunts for executives: this week, a {(r.recruit * 100).toFixed(1)}% chance of a find. Objectives and poaching from rival labs are other ways to land one.
      </p>
      {game.candidates.length === 0 && <p className="muted small">No leads right now.</p>}
      {game.candidates.length > 0 && (
        <ul className="elite-list">
          {game.candidates.map((c) => {
            const why = whyNotHireCandidate(game, c.id);
            const actions = (
              <span className="lead-actions">
                <button id={`hire-lead-${c.id}`} className="hq-btn" disabled={!!why} onClick={() => update((g) => hireCandidate(g, c.id))}>Hire</button>
                <button className="hq-btn ghost" onClick={() => update((g) => passOnCandidate(g, c.id))}>Pass</button>
              </span>
            );
            if (c.kind === "employee") {
              const role = roleFor(tasksFor(c.aspect)[0] ?? null, c.level);
              return (
                <li key={c.id} className="elite is-lead">
                  <span className="elite-name">{role.name}</span>
                  <span className="muted small">
                    Works on {TASK_BY_ID[role.task].name.toLowerCase()} · {money(roleHireCost(game, role))} to hire · {money(roleSalary(game, role))}/mo · goes cold {longDate(c.expires)}
                  </span>
                  {why && <span className="why small">{why}</span>}
                  {actions}
                </li>
              );
            }
            const el = ELITE_BY_ID[c.eliteId];
            return (
              <li key={c.id} className="elite is-lead">
                <button className="exec-name" onClick={() => setCard(c.eliteId)}>{el.name}</button>
                <span className="elite-title">{el.title}</span>
                <StatStar stats={el.stats} size={150} />
                <span className="muted small">
                  {c.free ? "No signing bonus" : `${money(signingBonus(game, el.id))} signing bonus`} · {pctText(eliteEquity(el.id))} of the company · {money(eliteSalary(game, el.id))}/mo · goes cold {longDate(c.expires)}
                </span>
                {why && <span className="why small">{why}</span>}
                {actions}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
