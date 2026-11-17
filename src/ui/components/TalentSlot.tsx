import { useEffect, useRef } from "react";
import { abilitiesOf, TALENT_ON } from "../../content/elites";
import { TASK_BY_ID, type TaskId } from "../../content/tasks";
import { eliteName, lendElite, returnElite, taskSkill, type GameState } from "../../engine/game";

const lower = (t: string) => (/^[A-Z][A-Z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

/** Who of your talent is on one kind of work, and a way to put someone else on it, right in the window that needs them.
 * Talent put on it here is lent: once the operation is done they go back to what they were doing. */
export function TalentSlot(props: { game: GameState; update: (fn: (g: GameState) => GameState) => void; task: TaskId; label?: string; auto?: boolean }) {
  return TALENT_ON ? <Slot {...props} /> : null; // talent is switched off for now
}

function Slot({ game, update, task, label, auto }: { game: GameState; update: (fn: (g: GameState) => GameState) => void; task: TaskId; label?: string; auto?: boolean }) {
  const on = game.elites.filter((id) => game.eliteTask[id] === task);
  const can = game.elites.filter((id) => abilitiesOf(id).includes(task) && game.eliteTask[id] !== task);
  const name = label ?? lower(TASK_BY_ID[task].name);
  // with auto, when the window opens with nobody on this work, the best free talent who can do it is put on it
  const tried = useRef(false);
  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    if (!auto || on.length) return;
    const free = can.filter((id) => !game.eliteLoans?.[id]).sort((a, b) => taskSkill(game, b, task) - taskSkill(game, a, task))[0];
    if (free) update((g) => (g.elites.some((id) => g.eliteTask[id] === task) ? g : lendElite(g, free, task)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="talent-slot">
      <span className="small">
        Talent on {name}:{" "}
        {on.length ? (
          on.map((id) => (
            <span key={id} className="talent-chip">
              {eliteName(game, id)} <span className="muted mono">{taskSkill(game, id, task).toFixed(1)}</span>
              {game.eliteLoans?.[id] && <span className="muted"> (then back to {game.eliteLoans[id].from ? lower(TASK_BY_ID[game.eliteLoans[id].from!].name) : "nothing"})</span>}
              <button className="link-btn small" aria-label={`Take ${eliteName(game, id)} off ${name}`} onClick={() => update((g) => returnElite(g, id))}>
                ×
              </button>
            </span>
          ))
        ) : (
          <span className="muted">nobody</span>
        )}
      </span>
      {can.length > 0 ? (
        <select
          id={`talent-${task}`}
          className="assign-select"
          value=""
          aria-label={`Put talent on ${name}`}
          onChange={(e) => e.target.value && update((g) => lendElite(g, e.target.value, task))}
        >
          <option value="">Put talent on it…</option>
          {can.map((id) => (
            <option key={id} value={id}>
              {eliteName(game, id)} · skill {taskSkill(game, id, task).toFixed(1)}
              {game.eliteTask[id] ? ` · now on ${lower(TASK_BY_ID[game.eliteTask[id]!].name)}` : ""}
            </option>
          ))}
        </select>
      ) : (
        on.length === 0 && <span className="muted small">None of your talent can do this.</span>
      )}
    </div>
  );
}
