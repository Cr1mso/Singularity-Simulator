import { ASPECTS, ROLES, TIERS, type Aspect } from "../../content/aspects";
import { ELITE_BY_ID } from "../../content/elites";
import { POSITION_BY_ID, POSITIONS } from "../../content/positions";
import {
  desks,
  effort,
  eliteAspect,
  eliteAspectProgress,
  fireEmployee,
  hireElite,
  hireEmployee,
  holder,
  passOnCandidate,
  rates,
  setPosition,
  totalStaff,
  whyNotHireElite,
  whyNotHireEmployee,
  whyNotPosition,
  type GameState,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function StaffView({ game, update }: Props) {
  const e = effort(game);
  const r = rates(game);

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
          <p className="muted small">Leadership positions cover several kinds of work at once. Change who holds them from each person's card below.</p>
        </section>

        <section className="side-card">
          <h3>Recruiter leads</h3>
          <p className="muted small">{(r.recruit * 100).toFixed(1)}% chance a day of finding someone. Recruiting effort comes from recruiters and whoever holds President.</p>
          {game.candidates.length > 0 && (
            <ul className="elite-list">
              {game.candidates.map((c) => {
                const el = ELITE_BY_ID[c.eliteId];
                const why = whyNotHireElite(game, el.id);
                return (
                  <li key={c.eliteId} className="elite is-lead">
                    <span className="elite-name">{el.name}</span>
                    <span className="elite-title">{el.title} · {el.origin}</span>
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
        </section>

        <section className="side-card pv-wide">
          <h3>Employees</h3>
          <p className="muted small">
            Each kind of employee does one kind of work at level 1, 2 or 3. Basic employees slowly earn promotions, up to advanced.
          </p>
          <table className="tbl hire-tbl">
            <thead>
              <tr>
                <th>Kind</th>
                <th title="Basic / intermediate / advanced">B / I / A</th>
                <th>Effort</th>
                <th>Hire</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ROLES.map((role) => {
                const row = game.team[role.task];
                return (
                  <tr key={role.task}>
                    <td>{role.name}</td>
                    <td className="mono">{row[0]} / {row[1]} / {row[2]}</td>
                    <td className="mono">{e[role.task].toFixed(1)}</td>
                    <td>
                      <div className="btn-row">
                        {TIERS.map((t) => {
                          const why = whyNotHireEmployee(game, role.task, t.level);
                          return (
                            <button
                              key={t.level}
                              id={`hire-${role.task}-${t.level}`}
                              className="hq-btn ghost small-btn"
                              disabled={!!why}
                              title={why ?? `Hire one ${t.name.toLowerCase()} ${role.singular}: ${money(t.hireCost)}, then ${money(t.salary)}/mo`}
                              onClick={() => update((g) => hireEmployee(g, role.task, t.level))}
                            >
                              {t.name[0]} · {money(t.hireCost)}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td>
                      <button className="hq-btn ghost small-btn" disabled={row[0] + row[1] + row[2] === 0} title="Let the least experienced one go" onClick={() => update((g) => fireEmployee(g, role.task))}>
                        Let go
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted small">
            Salaries: basic {money(TIERS[0].salary)}, intermediate {money(TIERS[1].salary)}, advanced {money(TIERS[2].salary)} a month.
          </p>
        </section>

        <section className="side-card pv-wide">
          <h3>Elite staff</h3>
          {game.elites.length === 0 && <p className="muted small">No elite staff yet. Recruiting finds them.</p>}
          <ul className="elite-grid">
            {game.elites.map((id) => {
              const el = ELITE_BY_ID[id];
              const pos = POSITION_BY_ID[game.positions[id] ?? ""];
              return (
                <li key={id} className="elite">
                  <span className="elite-name">
                    {el.name}
                    {pos && <span className="pos-badge">{pos.name}</span>}
                  </span>
                  <span className="elite-title">{el.title} · {el.origin}</span>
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
                    Position{" "}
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
                  <span className="muted small">{money(el.salary)}/mo · Aspects they use in their position level up with practice.</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
