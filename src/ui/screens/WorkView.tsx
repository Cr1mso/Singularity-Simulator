import { ROLE_BY_TASK, TASK_ASPECTS, ASPECT_NAME } from "../../content/aspects";
import { ELITE_BY_ID } from "../../content/elites";
import { ROUNDS } from "../../content/funding";
import { POSITION_BY_ID } from "../../content/positions";
import { TASKS, type TaskId } from "../../content/tasks";
import { alignLevel, buildingBonus, deployBoost, effort, eliteContribution, mlLevel, rates, type GameState } from "../../engine/game";

interface Props {
  game: GameState;
  goTo: (view: "staff" | "research" | "models" | "funding") => void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function WorkView({ game, goTo }: Props) {
  const e = effort(game);
  const r = rates(game);
  const boost = deployBoost(game);

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">What everyone is doing</p>
          <h2>Work</h2>
        </div>
        <button className="hq-btn ghost" onClick={() => goTo("staff")}>Hire and assign staff →</button>
      </header>

      <div className="task-grid">
        {TASKS.map((t) => {
          const row = game.team[t.id];
          const contributors = game.elites.filter((id) => eliteContribution(game, id, t.id) > 0);
          const bonus = buildingBonus(game, t.id);
          return (
            <section key={t.id} className="side-card task-card" id={`task-${t.id}`}>
              <div className="task-head">
                <h3>{t.name}</h3>
                <span className="mono task-effort" title="Effort per day">{e[t.id].toFixed(1)}/day</span>
              </div>
              <p className="muted small">{t.description}</p>
              <p className="small muted">Uses {TASK_ASPECTS[t.id].map((a) => ASPECT_NAME[a]).join(" and ")}.</p>
              <p className="small">
                {row[0] + row[1] + row[2] === 0 ? (
                  <span className="muted">No {ROLE_BY_TASK[t.id].name.toLowerCase()}.</span>
                ) : (
                  <>
                    {row[0] + row[1] + row[2]} {ROLE_BY_TASK[t.id].name.toLowerCase()}{" "}
                    <span className="muted">({row[0]} basic, {row[1]} intermediate, {row[2]} advanced)</span>
                  </>
                )}
              </p>
              {contributors.length > 0 && (
                <div className="elite-chips left">
                  {contributors.map((id) => (
                    <span key={id} className="chip">
                      ★ {ELITE_BY_ID[id].name.replace(/^Dr\. /, "").split(" ")[0]} · {eliteContribution(game, id, t.id).toFixed(1)} · {POSITION_BY_ID[game.positions[id]!]?.name}
                    </span>
                  ))}
                </div>
              )}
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
          <button className="link-btn small" onClick={() => goTo("research")}>Research →</button>
        </p>
      );
    case "alignment":
      return (
        <p className="small task-detail">
          Alignment level {alignLevel(game)} · {(r.alignDiscovery * 100).toFixed(2)}% daily chance of a discovery{" "}
          <button className="link-btn small" onClick={() => goTo("research")}>Research →</button>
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
              Training <strong>{game.training.name}</strong> · {game.training.daysLeft} days left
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
          {(r.recruit * 100).toFixed(1)}% chance a day of finding elite staff.{" "}
          <button className="link-btn small" onClick={() => goTo("staff")}>Staff →</button>
        </p>
      );
  }
}
