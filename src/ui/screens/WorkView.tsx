import { TASK_ASPECTS, ASPECT_NAME, TIERS } from "../../content/aspects";
import { ELITE_BY_ID } from "../../content/elites";
import { ROUNDS } from "../../content/funding";
import { POSITION_BY_ID } from "../../content/positions";
import { TASKS, type TaskId } from "../../content/tasks";
import {
  addWorker,
  alignLevel,
  buildingBonus,
  canWorkOn,
  deployBoost,
  effort,
  eliteContribution,
  mlLevel,
  rates,
  removeWorker,
  setEliteTask,
  whyNotEliteTask,
  type GameState,
} from "../../engine/game";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  goTo: (view: "staff" | "research" | "models" | "funding") => void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const firstName = (id: string) => ELITE_BY_ID[id].name.replace(/^Dr\. /, "").split(" ")[0];

export function WorkView({ game, update, goTo }: Props) {
  const e = effort(game);
  const r = rates(game);
  const boost = deployBoost(game);
  const idle = game.staff.filter((p) => p.task === null).length;

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">
            {game.staff.length} employees · {idle} idle
          </p>
          <h2>Work</h2>
        </div>
        <button className="hq-btn ghost" onClick={() => goTo("staff")}>Hire people →</button>
      </header>
      <p className="muted small work-intro">
        Put people on work to make it go faster. Each employee adds their level (common 1, uncommon 2, rare 3) to the effort on a task, and only on tasks
        their specialty fits. Elite staff add their skill. Everyone works on one thing at a time. Every task also earns experience and levels up.
      </p>

      <div className="task-grid">
        {TASKS.map((t) => {
          const workers = game.staff.filter((p) => p.task === t.id);
          const canHelp = game.staff.filter((p) => p.task === null && canWorkOn(p, t.id)).length;
          const contributors = game.elites.filter((id) => eliteContribution(game, id, t.id) > 0);
          const assignable = game.elites.filter((id) => game.eliteTask[id] !== t.id && !whyNotEliteTask(game, id, t.id));
          const bonus = buildingBonus(game, t.id);
          const byTier = TIERS.map((tier) => workers.filter((p) => p.level === tier.level).length);
          return (
            <section key={t.id} className="side-card task-card" id={`task-${t.id}`}>
              <div className="task-head">
                <h3>{t.name}</h3>
                <span className="mono task-effort" title="Effort per day">{e[t.id].toFixed(1)}/day</span>
              </div>
              <p className="muted small">{t.description}</p>
              <p className="small muted">Uses {TASK_ASPECTS[t.id].map((a) => ASPECT_NAME[a]).join(" and ")}.</p>

              {t.id === "recruiting" ? (
                <p className="small muted">Only elite staff with networking can recruit.</p>
              ) : (
                <div className="stepper workers">
                  <span className="small">
                    <strong className="mono">{workers.length}</strong> worker{workers.length === 1 ? "" : "s"}
                    {workers.length > 0 && (
                      <span className="muted">
                        {" "}
                        ({TIERS.map((tier, i) => (byTier[i] ? `${byTier[i]} ${tier.name.toLowerCase()}` : null)).filter(Boolean).join(", ")})
                      </span>
                    )}
                    <br />
                    <span className="muted">{canHelp} idle can help</span>
                  </span>
                  <button id={`work-${t.id}-remove`} className="clock-btn" disabled={workers.length === 0} aria-label={`Take a worker off ${t.name}`} onClick={() => update((g) => removeWorker(g, t.id))}>
                    −
                  </button>
                  <button
                    id={`work-${t.id}-add`}
                    className="clock-btn"
                    disabled={canHelp === 0}
                    aria-label={`Put a worker on ${t.name}`}
                    title={canHelp === 0 ? "No idle employee has a specialty for this. Take someone off other work, or recruit." : undefined}
                    onClick={() => update((g) => addWorker(g, t.id))}
                  >
                    +
                  </button>
                </div>
              )}

              <div className="elite-chips left">
                {contributors.map((id) => {
                  const pos = POSITION_BY_ID[game.positions[id] ?? ""];
                  return (
                    <span key={id} className="chip">
                      ★ {firstName(id)} · {eliteContribution(game, id, t.id).toFixed(1)}
                      {pos && ` · ${pos.name}`}
                      <button className="chip-x" aria-label={`Take ${firstName(id)} off ${t.name}`} onClick={() => update((g) => setEliteTask(g, id, null))}>
                        ×
                      </button>
                    </span>
                  );
                })}
                {assignable.length > 0 && (
                  <select
                    id={`assign-${t.id}`}
                    className="assign-select"
                    value=""
                    onChange={(ev) => ev.target.value && update((g) => setEliteTask(g, ev.target.value, t.id))}
                  >
                    <option value="">+ Assign elite…</option>
                    {assignable.map((id) => {
                      const cur = game.eliteTask[id];
                      return (
                        <option key={id} value={id}>
                          {ELITE_BY_ID[id].name}
                          {cur ? ` (leaves ${TASKS.find((x) => x.id === cur)!.name})` : " (idle)"}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>
              {bonus > 1 && <p className="small good">Buildings: +{pct(bonus - 1)} effort</p>}
              {boost > 1 && (t.id === "ml" || t.id === "alignment" || t.id === "data") && <p className="small good">Your deployed model: +{pct(boost - 1)} effort</p>}
              <TaskDetail task={t.id} game={game} r={r} goTo={goTo} />
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TaskDetail({ task, game, r, goTo }: { task: TaskId; game: GameState; r: ReturnType<typeof rates>; goTo: Props["goTo"] }) {
  switch (task) {
    case "ml":
      return (
        <p className="small task-detail">
          ML level {mlLevel(game)} · {(r.mlDiscovery * 100).toFixed(2)}% daily chance of a discovery{" "}
          <button className="link-btn small" onClick={() => goTo("research")}>Levels →</button>
        </p>
      );
    case "alignment":
      return (
        <p className="small task-detail">
          Alignment level {alignLevel(game)} · {(r.alignDiscovery * 100).toFixed(2)}% daily chance of a discovery{" "}
          <button className="link-btn small" onClick={() => goTo("research")}>Levels →</button>
        </p>
      );
    case "data":
      return <p className="small task-detail">{game.data.toFixed(0)} TB of training data · +{r.data.toFixed(1)} TB/day</p>;
    case "pr":
      return (
        <p className="small task-detail">
          Hype {Math.round(game.hype)} · {r.hype >= 0 ? "+" : ""}
          {r.hype.toFixed(2)}/day
        </p>
      );
    case "training":
      return (
        <p className="small task-detail">
          {game.training ? (
            <>
              Training <strong>{game.training.name}</strong> · {Math.ceil(game.training.daysLeft)} days left
              {effort(game).training <= 0 && <span className="why"> · paused, nobody is on it</span>}
            </>
          ) : (
            <>No run in progress.</>
          )}{" "}
          <button className="link-btn small" onClick={() => goTo("models")}>AI models →</button>
        </p>
      );
    case "fundraising":
      return (
        <p className="small task-detail">
          {game.raising ? <>Closing the {ROUNDS[game.raising.round].name} · {Math.ceil(game.raising.daysLeft)} days left.</> : <>Needed to sign a term sheet.</>}{" "}
          <button className="link-btn small" onClick={() => goTo("funding")}>Investors →</button>
        </p>
      );
    case "recruiting":
      return (
        <p className="small task-detail">
          {(r.recruit * 100).toFixed(1)}% chance a day of finding someone.{" "}
          <button className="link-btn small" onClick={() => goTo("staff")}>Staff →</button>
        </p>
      );
  }
}
