import { useState } from "react";
import { ASPECTS, SPECIALTIES, SPECIALTY_BY_ASPECT, TIERS, tasksFor, type Aspect } from "../../content/aspects";
import { TASK_BY_ID, TASKS, type TaskId } from "../../content/tasks";
import { ELITE_BY_ID, eliteEquity } from "../../content/elites";
import { POSITION_BY_ID, POSITIONS } from "../../content/positions";
import {
  desks,
  eliteAspect,
  eliteAspectProgress,
  fireEmployee,
  assignEmployee,
  hireCandidate,
  hireEmployee,
  whyNotHireEmployee,
  holder,
  passOnCandidate,
  pctText,
  rates,
  setEliteTask,
  setPosition,
  whyNotEliteTask,
  totalStaff,
  whyNotHireCandidate,
  whyNotPosition,
  type GameState,
} from "../../engine/game";
import { longDate, money } from "../format";
import { Avatar } from "../components/Avatar";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function StaffView({ game, update }: Props) {
  const r = rates(game);
  const [hireAspect, setHireAspect] = useState<Aspect>("research");

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">
            {totalStaff(game)} of {desks(game)} desks used
          </p>
          <h2>Staff</h2>
        </div>
      </header>

      <div className="pv-grid">
        <section className="side-card">
          <h3>Leadership</h3>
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
                  <dd className="plain">{who ? ELITE_BY_ID[who].name : <span className="muted">Vacant</span>}</dd>
                </div>
              );
            })}
          </dl>
          <p className="muted small">A title makes its holder better at the work in its area, but everyone still works on one thing at a time. Change titles and work on each person's card below.</p>
        </section>

        <section className="side-card">
          <h3>Hire employees</h3>
          <p className="muted small">Hire as many people as you have desks for. Build more on your campus for more desks.</p>
          <div className="hire-form">
            <select id="hire-specialty" value={hireAspect} onChange={(e) => setHireAspect(e.target.value as Aspect)}>
              {SPECIALTIES.map((sp) => (
                <option key={sp.aspect} value={sp.aspect}>{sp.singular} ({tasksFor(sp.aspect).map((t) => TASK_BY_ID[t].name).join(", ")})</option>
              ))}
            </select>
            <div className="btn-row">
              {TIERS.map((t) => {
                const w = whyNotHireEmployee(game, t.level);
                return (
                  <button key={t.level} id={`hire-${t.level}`} className="hq-btn ghost small-btn" style={{ borderColor: t.color }} disabled={!!w} title={w ?? `Works at level ${t.level}. ${money(t.salary)} a month.`} onClick={() => update((g) => hireEmployee(g, hireAspect, t.level))}>
                    {t.name} · {money(t.hireCost)}
                  </button>
                );
              })}
            </div>
            <span className="muted small">Salaries: {TIERS.map((t) => `${t.name.toLowerCase()} ${money(t.salary)}/mo`).join(", ")}.</span>
          </div>

          <h3 className="sub-h3">Elite leads</h3>
          <p className="muted small">Recruiting only hunts for elites. This week: {(r.recruit * 100).toFixed(1)}% chance of a find. Put people with networking on recruiting, like Daniel; hype and public trust help. Objectives and poaching from rival labs are other ways to land an elite.</p>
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
                  const tier = TIERS[c.level - 1];
                  const sp = SPECIALTY_BY_ASPECT[c.aspect];
                  return (
                    <li key={c.id} className="elite is-lead" style={{ borderLeftColor: tier.color }}>
                      <span className="elite-name">
                        <span className="rarity" style={{ color: tier.color }}>{tier.name}</span> {sp.singular}
                      </span>
                      <span className="muted small">
                        Level {c.level} · can work on {tasksFor(c.aspect).map((t) => TASK_BY_ID[t].name).join(" or ")}
                      </span>
                      <span className="muted small">
                        {money(tier.hireCost)} to hire · {money(tier.salary)}/mo · lead goes cold {longDate(c.expires)}
                      </span>
                      {why && <span className="why small">{why}</span>}
                      {actions}
                    </li>
                  );
                }
                const el = ELITE_BY_ID[c.eliteId];
                return (
                  <li key={c.id} className="elite is-lead elite-card">
                    <div className="card-head">
                      <Avatar id={c.eliteId} size={56} />
                      <div>
                        <span className="elite-name"><span className="rarity elite-rarity">Elite</span> {el.name}</span>
                        <span className="elite-title">{el.title} · {el.origin}</span>
                      </div>
                    </div>
                    <p className="elite-bio">{el.bio}</p>
                    <span className="tag-row">
                      {el.tags.map((tag) => <span key={tag} className="ctag">{tag}</span>)}
                    </span>
                    <span className="tag-row">
                      {(Object.entries(el.aspects) as [Aspect, number][]).map(([a, lvl]) => (
                        <span key={a} className="skill">
                          {ASPECTS.find((x) => x.id === a)!.name} <strong>{lvl}</strong>
                        </span>
                      ))}
                    </span>
                    <span className="muted small">
                      {c.free ? "No signing bonus (objective reward)" : `${money(el.signingBonus)} signing bonus`} · {pctText(eliteEquity(el.id))} of the company · {money(el.salary)}/mo · lead goes cold {longDate(c.expires)}
                    </span>
                    {why && <span className="why small">{why}</span>}
                    {actions}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="side-card pv-wide">
          <h3>Employees</h3>
          <p className="muted small">
            Each employee has one specialty and works at level 1 (common), 2 (uncommon) or 3 (rare). Employees at work slowly earn promotions, up to rare.
            Assign them here or in Work.
          </p>
          {game.staff.length === 0 ? (
            <p className="muted small">No employees yet. Hire some above.</p>
          ) : (
            <table className="tbl hire-tbl">
              <thead>
                <tr>
                  <th>Specialty</th>
                  <th>Rarity</th>
                  <th>Working on</th>
                  <th>Salary</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...game.staff]
                  .sort((a, b) => a.aspect.localeCompare(b.aspect) || b.level - a.level)
                  .map((p) => {
                    const tier = TIERS[p.level - 1];
                    return (
                      <tr key={p.id}>
                        <td>{SPECIALTY_BY_ASPECT[p.aspect]?.singular ?? p.aspect}</td>
                        <td><span className="rarity" style={{ color: tier.color }}>{tier.name}</span></td>
                        <td>
                          <select id={`emp-${p.id}`} value={p.task ?? ""} onChange={(ev) => update((g) => assignEmployee(g, p.id, (ev.target.value || null) as typeof p.task))}>
                            <option value="">Idle</option>
                            {tasksFor(p.aspect).map((t) => (
                              <option key={t} value={t}>{TASK_BY_ID[t].name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="mono">{money(tier.salary)}/mo</td>
                        <td>
                          <button className="hq-btn ghost small-btn" onClick={() => update((g) => fireEmployee(g, p.id))}>Let go</button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          )}
        </section>

        <section className="side-card pv-wide">
          <h3>Elite staff</h3>
          {game.elites.length === 0 && <p className="muted small">No elite staff yet. Recruiting, objectives and poaching find them.</p>}
          <ul className="elite-grid">
            {game.elites.map((id) => {
              const el = ELITE_BY_ID[id];
              const pos = POSITION_BY_ID[game.positions[id] ?? ""];
              return (
                <li key={id} className="elite elite-card">
                  <div className="card-head">
                    <Avatar id={id} size={72} />
                    <div>
                      <span className="elite-name">
                        {el.name}
                        {pos && <span className="pos-badge">{pos.name}</span>}
                      </span>
                      <span className="elite-title">{el.title} · {el.origin}</span>
                    </div>
                  </div>
                  <p className="elite-bio">{el.bio}</p>
                  <span className="tag-row">
                    {el.tags.map((tag) => <span key={tag} className="ctag">{tag}</span>)}
                  </span>
                  <ul className="aspect-list">
                    {ASPECTS.filter((a) => game.eliteXp[id]?.[a.id] !== undefined).map((a) => (
                      <li key={a.id}>
                        <span>{a.name}</span>
                        <span className="aspect-bar"><span style={{ width: `${eliteAspectProgress(game, id, a.id) * 100}%`, background: a.color }} /></span>
                        <strong className="mono">{eliteAspect(game, id, a.id)}</strong>
                      </li>
                    ))}
                  </ul>
                  {el.perkText && <span className="elite-perk">{el.perkText}</span>}
                  <label className="small elite-task">
                    Working on{" "}
                    <select id={`task-of-${id}`} value={game.eliteTask[id] ?? ""} onChange={(ev) => update((g) => setEliteTask(g, id, (ev.target.value || null) as TaskId | null))}>
                      <option value="">Idle</option>
                      {TASKS.filter((t) => !whyNotEliteTask(game, id, t.id)).map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="small elite-task">
                    Title{" "}
                    <select id={`pos-${id}`} value={game.positions[id] ?? ""} onChange={(ev) => update((g) => setPosition(g, id, ev.target.value || null))}>
                      <option value="">None</option>
                      {POSITIONS.map((p) => {
                        const why = whyNotPosition(game, id, p.id);
                        if (why === "Doesn't have the skills for it.") return null;
                        return (
                          <option key={p.id} value={p.id} disabled={!!why}>
                            {p.name}
                            {why ? ` (${why})` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <span className="muted small">{money(el.salary)}/mo · owns {pctText(game.owners.find((o) => o.id === `elite:${id}`)?.share ?? 0)} of the company · Aspects they use in their work level up with practice.</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
