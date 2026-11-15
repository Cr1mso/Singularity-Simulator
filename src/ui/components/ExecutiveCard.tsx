import { abilitiesOf, ELITE_BY_ID, eliteEquity, skillAt, STATS, type Stat } from "../../content/elites";
import { POSITION_BY_ID, POSITIONS } from "../../content/positions";
import { TASKS, type TaskId } from "../../content/tasks";
import { eliteName, eliteSalary, pctText, signingBonus, setEliteTask, setPosition, whyNotEliteTask, whyNotPosition, type GameState } from "../../engine/game";
import { money } from "../format";
import { Avatar } from "./Avatar";
import { useProfile } from "../profile";

/** A five-pointed star chart of an executive's stats, 0 to 10 on each spoke. */
export function StatStar({ stats, size = 220 }: { stats: Record<Stat, number>; size?: number }) {
  const c = size / 2;
  const r = size * 0.32;
  const at = (i: number, v: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / STATS.length;
    return [c + Math.cos(a) * r * (v / 10), c + Math.sin(a) * r * (v / 10)];
  };
  const ring = (v: number) => STATS.map((_, i) => at(i, v).join(",")).join(" ");
  const shape = STATS.map((s, i) => at(i, stats[s.id]).join(",")).join(" ");
  return (
    <svg className="stat-star" viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={STATS.map((s) => `${s.name} ${stats[s.id]}`).join(", ")}>
      {[2, 4, 6, 8, 10].map((v) => (
        <polygon key={v} points={ring(v)} className={`star-ring ${v === 10 ? "outer" : ""}`} />
      ))}
      {STATS.map((_, i) => {
        const [x, y] = at(i, 10);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} className="star-spoke" />;
      })}
      <polygon points={shape} className="star-shape" />
      {STATS.map((s, i) => {
        const [x, y] = at(i, stats[s.id]);
        return <circle key={s.id} cx={x} cy={y} r={3} className="star-dot" />;
      })}
      {STATS.map((s, i) => {
        const [x, y] = at(i, 13.2);
        return (
          <text key={s.id} x={x} y={y} className="star-label" textAnchor="middle" dominantBaseline="middle">
            <tspan x={x} dy="-0.45em">{s.name}</tspan>
            <tspan x={x} dy="1.15em" className="star-value">{stats[s.id]}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

/** What an executive is best at, best first. */
function bestAt(id: string): { task: TaskId; name: string; skill: number }[] {
  const e = ELITE_BY_ID[id];
  return TASKS.filter((t) => abilitiesOf(id).includes(t.id)).map((t) => ({ task: t.id, name: t.name, skill: skillAt(e, t.id) })).sort((a, b) => b.skill - a.skill);
}

/** An executive's card: who they are, their stats, and what they work on. Pass `update` for one of yours. */
export function ExecutiveCard({ id, game, update, onClose }: { id: string; game: GameState; update?: (fn: (g: GameState) => GameState) => void; onClose: () => void }) {
  const el = ELITE_BY_ID[id];
  const profile = useProfile();
  if (!el) return null;
  // you, the player (in Vanilla, only in your own lab: every AI lab's founder is "you" too)
  const isPlayer = id === "you" && (!game.arena || game.arena.self === "you");
  const mine = game.elites.includes(id);
  const pos = POSITION_BY_ID[game.positions[id] ?? ""];
  const skills = bestAt(id);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal exec-card" role="dialog" aria-modal="true" aria-labelledby="exec-title">
        <header className="modal-head">
          <div className="card-head">
            <Avatar id={id} size={72} look={isPlayer ? profile.look : undefined} />
            <div>
              <p className="eyebrow">{el.title} · {el.origin}</p>
              <h2 id="exec-title">{eliteName(game, id)}</h2>
              {pos && <span className="pos-badge">{pos.name}</span>}
            </div>
          </div>
          <button id="exec-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="elite-bio">{el.bio}</p>
        <span className="tag-row">
          {el.tags.map((tag) => <span key={tag} className="ctag">{tag}</span>)}
        </span>
        <div className="exec-body">
          <StatStar stats={el.stats} />
          <div className="exec-skills">
            <h4 className="sub-head">Abilities</h4>
            <p className="muted small">The only kinds of work {id === "you" ? "you" : "they"} can do.</p>
            <dl className="rate-list">
              {skills.map((s) => (
                <div key={s.task}>
                  <dt>{s.name}</dt>
                  <dd>{s.skill.toFixed(1)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        {el.perkText && <span className="elite-perk">{el.perkText}</span>}
        {mine && update && (
          <div className="exec-controls">
            <label className="small elite-task">
              Working on{" "}
              <select id={`task-of-${id}`} value={game.eliteTask[id] ?? ""} onChange={(ev) => update((g) => setEliteTask(g, id, (ev.target.value || null) as TaskId | null))}>
                <option value="">Nothing</option>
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
          </div>
        )}
        <p className="muted small">
          {id === "you" ? "Unpaid, and the founder's stake is yours" : <>{money(eliteSalary(game, id))}/mo ·{" "}
          {mine ? `owns ${pctText(game.owners.find((o) => o.id === `elite:${id}`)?.share ?? 0)} of the company` : `would take ${pctText(eliteEquity(id))} of the company and a ${money(signingBonus(game, id))} signing bonus`}</>}
        </p>
        <details className="small muted">
          <summary>What the stats do</summary>
          <dl className="rate-list stat-help">
            {STATS.map((s) => (
              <div key={s.id}>
                <dt>{s.name}</dt>
                <dd className="plain">{s.description}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>
    </div>
  );
}
