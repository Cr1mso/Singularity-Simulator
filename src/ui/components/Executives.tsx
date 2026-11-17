import { useState } from "react";
import { ELITE_BY_ID, eliteEquity, TALENT_ON } from "../../content/elites";
import { POSITION_BY_ID } from "../../content/positions";
import { roleFor } from "../../content/roles";
import { tasksFor } from "../../content/aspects";
import { TASK_BY_ID } from "../../content/tasks";
import { eliteName, eliteSalary, hireCandidate, roleHireCost, roleSalary, signingBonus, passOnCandidate, pctText, rates, whyNotHireCandidate, type GameState } from "../../engine/game";
import { longDate, money } from "../format";
import { ExecutiveCard, StatStar } from "./ExecutiveCard";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

/** Headquarters: your talent (click one for their card). */
export function Executives({ game, update }: Props) {
  const [card, setCard] = useState<string | null>(null);
  return (
    <>
      {card && <ExecutiveCard id={card} game={game} update={game.elites.includes(card) ? update : undefined} onClose={() => setCard(null)} />}
      <h4 className="sub-head">Talent</h4>
      {game.elites.length === 0 ? (
        <p className="muted small">Just you. Only talent works at Headquarters; recruiting, objectives and poaching find them.</p>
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

      <p className="muted small">Click someone to see their abilities and change their work.</p>
    </>
  );
}

/** People your recruiters have found, waiting for a yes or a no. */
export function Leads({ game, update }: Props) {
  const [card, setCard] = useState<string | null>(null);
  const r = rates(game);
  if (!TALENT_ON && !game.candidates.length) return null; // with talent off, leads are only rare employees from poaching
  return (
    <section className="side-card leads-card">
      {card && <ExecutiveCard id={card} game={game} update={game.elites.includes(card) ? update : undefined} onClose={() => setCard(null)} />}
      <h3 id="leads">Leads{game.candidates.length ? ` (${game.candidates.length})` : ""}</h3>
      {TALENT_ON && <p className="muted small">
        Recruiting hunts for talent: this week, a {(r.recruit * 100).toFixed(1)}% chance of a find. Objectives and poaching from rival labs are other ways to land one.
      </p>}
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
    </section>
  );
}
