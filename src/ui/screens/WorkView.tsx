import { HIRE_COST, SALARY } from "../../content/buildings";
import { ELITE_BY_ID } from "../../content/elites";
import { RESEARCH_KINDS } from "../../content/algorithms";
import { ROUNDS } from "../../content/funding";
import { TASK_BY_ID, TASKS, type TaskId } from "../../content/tasks";
import {
  assignStaff,
  buildingBonus,
  canDo,
  desks,
  effort,
  estimateChance,
  fireStaff,
  hireElite,
  hireStaff,
  passOnCandidate,
  rates,
  setEliteTask,
  startResearch,
  successChance,
  totalStaff,
  unassigned,
  whyNotHireElite,
  whyNotHireStaff,
  whyNotResearch,
  type GameState,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onOpenModels: () => void;
  onOpenFunding: () => void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function WorkView({ game, update, onOpenModels, onOpenFunding }: Props) {
  const e = effort(game);
  const r = rates(game);
  const idle = unassigned(game);
  const idleElites = game.elites.filter((id) => !game.eliteTask[id]);

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Headquarters</p>
          <h2>Team and work</h2>
        </div>
      </header>

      <section className="side-card people-bar">
        <div className="people-stats">
          <span><strong className="mono">{totalStaff(game)}</strong> / {desks(game)} desks used</span>
          <span><strong className="mono">{game.staff}</strong> employees, <strong className="mono">{idle}</strong> unassigned</span>
          <span><strong className="mono">{game.elites.length}</strong> elite staff{idleElites.length > 0 && <>, <span className="warn">{idleElites.length} idle</span></>}</span>
        </div>
        <div className="btn-row">
          {[1, 5].map((n) => {
            const why = whyNotHireStaff(game, n);
            return (
              <button key={n} id={`hire-${n}`} className="hq-btn" disabled={!!why} title={why ?? `${money(HIRE_COST * n)} to hire, then ${money(SALARY)}/mo each`} onClick={() => update((g) => hireStaff(g, n))}>
                Hire {n} · {money(HIRE_COST * n)}
              </button>
            );
          })}
          <button className="hq-btn ghost" disabled={game.staff === 0} onClick={() => update(fireStaff)}>
            Let one go
          </button>
        </div>
        <p className="muted small">Employees are generalists and can do any work. Each costs {money(SALARY)} a month. Elite staff can only do work in their skill set, but count for much more.</p>
      </section>

      <div className="task-grid">
        {TASKS.map((t) => {
          const bonus = buildingBonus(game, t.id);
          const able = game.elites.filter((id) => canDo(id, t.id));
          return (
            <section key={t.id} className="side-card task-card" id={`task-${t.id}`}>
              <div className="task-head">
                <h3>{t.name}</h3>
                <span className="mono task-effort" title="Effort per day">{e[t.id].toFixed(1)}/day</span>
              </div>
              <p className="muted small">{t.description}</p>
              <div className="stepper">
                <span className="small">Employees</span>
                <button className="step-btn" aria-label={`Take one employee off ${t.name}`} disabled={game.assign[t.id] === 0} onClick={() => update((g) => assignStaff(g, t.id, -1))}>−</button>
                <span className="mono step-n">{game.assign[t.id]}</span>
                <button className="step-btn" aria-label={`Put one employee on ${t.name}`} disabled={idle === 0} onClick={() => update((g) => assignStaff(g, t.id, 1))}>+</button>
              </div>
              {able.length > 0 && (
                <div className="elite-chips left">
                  {able.map((id) => {
                    const el = ELITE_BY_ID[id];
                    const here = game.eliteTask[id] === t.id;
                    const elsewhere = game.eliteTask[id] && !here ? TASK_BY_ID[game.eliteTask[id]!].name : null;
                    return (
                      <button
                        key={id}
                        className={`chip chip-btn ${here ? "is-on" : ""}`}
                        aria-pressed={here}
                        title={here ? `Take ${el.name} off this` : elsewhere ? `Move ${el.name} here from ${elsewhere}` : `Put ${el.name} on this`}
                        onClick={() => update((g) => setEliteTask(g, id, here ? null : t.id))}
                      >
                        ★ {el.name.replace(/^Dr\. /, "").split(" ")[0]} · {el.skills[t.id]}
                        {elsewhere && <span className="chip-note"> ({elsewhere})</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {bonus > 1 && <p className="small good">Buildings: +{pct(bonus - 1)} effort</p>}
              <TaskDetail task={t.id} game={game} update={update} r={r} onOpenModels={onOpenModels} onOpenFunding={onOpenFunding} />
            </section>
          );
        })}
      </div>

      <section className="side-card">
        <h3>Elite staff</h3>
        {game.elites.length === 0 && <p className="muted small">No elite staff yet. Put people on recruiting to find some.</p>}
        <ul className="elite-list">
          {game.elites.map((id) => {
            const el = ELITE_BY_ID[id];
            return (
              <li key={id} className="elite">
                <span className="elite-name">{el.name}</span>
                <span className="elite-title">{el.title}</span>
                <EliteTags id={id} />
                <label className="small elite-task">
                  Working on{" "}
                  <select value={game.eliteTask[id] ?? ""} onChange={(ev) => update((g) => setEliteTask(g, id, (ev.target.value || null) as TaskId | null))}>
                    <option value="">Nothing</option>
                    {(Object.keys(el.skills) as TaskId[]).map((tid) => (
                      <option key={tid} value={tid}>
                        {TASK_BY_ID[tid].name} ({el.skills[tid]})
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function EliteTags({ id }: { id: string }) {
  const el = ELITE_BY_ID[id];
  return (
    <>
      <span className="tag-row">
        {el.tags.map((tag) => (
          <span key={tag} className="ctag">{tag}</span>
        ))}
      </span>
      <span className="tag-row">
        {(Object.entries(el.skills) as [TaskId, number][]).map(([tid, lvl]) => (
          <span key={tid} className="skill">
            {TASK_BY_ID[tid].name} <strong>{lvl}</strong>
          </span>
        ))}
      </span>
      {el.perkText && <span className="elite-perk">{el.perkText}</span>}
    </>
  );
}

function TaskDetail({
  task,
  game,
  update,
  r,
  onOpenModels,
  onOpenFunding,
}: {
  task: TaskId;
  game: GameState;
  update: Props["update"];
  r: ReturnType<typeof rates>;
  onOpenModels: () => void;
  onOpenFunding: () => void;
}) {
  switch (task) {
    case "ml": {
      const p = game.research;
      if (p) {
        const kind = RESEARCH_KINDS.find((k) => k.id === p.kind)!;
        return (
          <div className="task-detail">
            <p className="small">
              <strong>{kind.name}</strong> · {p.daysLeft} days left · success chance so far {pct(successChance(kind, p.effort))}, about {pct(estimateChance(game, p.kind))} by the end
            </p>
            <div className="progress"><div style={{ width: `${(1 - p.daysLeft / kind.days) * 100}%` }} /></div>
          </div>
        );
      }
      const why = whyNotResearch(game);
      return (
        <div className="task-detail">
          <div className="btn-row">
            {RESEARCH_KINDS.map((k) => (
              <button key={k.id} id={`research-${k.id}`} className="build-option" disabled={!!why} onClick={() => update((g) => startResearch(g, k.id))}>
                <span>{k.name}</span>
                <span className="muted small">
                  {k.days} days · ~{pct(estimateChance(game, k.id))} success · {k.id === "moonshot" ? "rarer finds" : "mostly common finds"}
                </span>
              </button>
            ))}
          </div>
          {why && <span className="why small">{why}</span>}
          <p className="muted small">{game.algorithms.length} algorithms discovered so far.</p>
        </div>
      );
    }
    case "data":
      return <p className="small task-detail">{game.data.toFixed(0)} TB of training data · +{r.data.toFixed(1)} TB/day</p>;
    case "alignment":
      return <p className="small task-detail">{game.alignment.toFixed(1)} alignment research · +{r.alignment.toFixed(2)}/day</p>;
    case "pr":
      return (
        <p className="small task-detail">
          Hype {Math.round(game.hype)} · {r.hype >= 0 ? "+" : ""}
          {r.hype.toFixed(2)}/day
        </p>
      );
    case "training":
      return (
        <div className="small task-detail">
          {game.training ? (
            <>
              Training <strong>{game.training.name}</strong> · {game.training.daysLeft} days left
              {effort(game).training <= 0 && <span className="why"> · paused, nobody is on it</span>}
            </>
          ) : (
            <>No run in progress. </>
          )}{" "}
          <button className="link-btn small" onClick={onOpenModels}>AI models →</button>
        </div>
      );
    case "fundraising":
      return (
        <div className="small task-detail">
          {game.raising ? (
            <>
              Closing the {ROUNDS[game.raising.round].name} · {Math.ceil(game.raising.daysLeft)} days left.{" "}
            </>
          ) : (
            <>Needed to sign a term sheet. </>
          )}
          <button className="link-btn small" onClick={onOpenFunding}>Investors →</button>
        </div>
      );
    case "recruiting":
      return (
        <div className="task-detail">
          <p className="small">{(r.recruit * 100).toFixed(1)}% chance a day of finding someone.</p>
          {game.candidates.length > 0 && (
            <ul className="elite-list">
              {game.candidates.map((c) => {
                const el = ELITE_BY_ID[c.eliteId];
                const why = whyNotHireElite(game, el.id);
                return (
                  <li key={c.eliteId} className="elite is-lead">
                    <span className="elite-name">{el.name}</span>
                    <span className="elite-title">{el.title}</span>
                    <EliteTags id={el.id} />
                    <span className="muted small">
                      {money(el.signingBonus)} signing bonus · {money(el.salary)}/mo · lead goes cold {longDate(c.expires)}
                    </span>
                    {why && <span className="why small">{why}</span>}
                    <span className="lead-actions">
                      <button className="hq-btn" disabled={!!why} onClick={() => update((g) => hireElite(g, el.id))}>Hire</button>
                      <button className="hq-btn ghost" onClick={() => update((g) => passOnCandidate(g, el.id))}>Pass</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      );
  }
}
