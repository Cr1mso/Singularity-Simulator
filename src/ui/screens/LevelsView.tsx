import { ALGORITHMS, RARITY_COLORS, type Field } from "../../content/algorithms";
import { TASKS, type TaskId } from "../../content/tasks";
import {
  algorithmMult,
  algorithmRiskMult,
  alignLevel,
  levelPerkText,
  misalignRisk,
  mlLevel,
  rates,
  taskLevel,
  xpForLevel,
  type GameState,
} from "../../engine/game";

export function LevelsView({ game }: { game: GameState }) {
  const r = rates(game);
  const ml = mlLevel(game);
  const al = alignLevel(game);
  const risk = misalignRisk(game);
  const discovery: Partial<Record<TaskId, number>> = { ml: r.mlDiscovery, alignment: r.alignDiscovery };

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Every kind of work levels up with practice</p>
          <h2>Levels</h2>
        </div>
      </header>

      <section className="side-card levels">
        <div className="level-grid">
          {TASKS.map((t) => (
            <LevelBar
              key={t.id}
              id={t.id}
              label={t.name}
              level={taskLevel(game, t.id)}
              xp={game.xp[t.id]}
              perDay={r.xp[t.id]}
              chance={discovery[t.id]}
              perk={levelPerkText(game, t.id)}
            />
          ))}
        </div>
        <p className={`small ${risk > 0.25 ? "why" : "muted"}`}>
          A model trained now has a {Math.round(risk * 100)}% chance of coming out misaligned.{" "}
          {ml > al ? "ML is ahead of alignment, so the risk climbs with every level of difference." : "Alignment is keeping up with ML."}
        </p>
        <p className="muted small">Each level comes from experience: every point of effort on a task each day is one experience point. Assign people in Work.</p>
      </section>

      <Codex game={game} field="ml" title="ML discoveries" summary={`Models ×${algorithmMult(game).toFixed(2)} stronger`} />
      <Codex game={game} field="alignment" title="Alignment discoveries" summary={`Misalignment risk ×${algorithmRiskMult(game).toFixed(2)}`} />
    </div>
  );
}

function LevelBar(p: { id: string; label: string; level: number; xp: number; perDay: number; chance?: number; perk: string }) {
  const lo = xpForLevel(p.level);
  const hi = xpForLevel(p.level + 1);
  return (
    <div className="level" id={`level-${p.id}`}>
      <div className="level-head">
        <span>{p.label}</span>
        <strong className="mono">Level {p.level}</strong>
      </div>
      <div className="progress"><div style={{ width: `${((p.xp - lo) / (hi - lo)) * 100}%` }} /></div>
      <span className="muted small">
        {Math.floor(p.xp - lo)} / {hi - lo} XP · +{p.perDay.toFixed(1)}/day
        {p.chance !== undefined && ` · ${(p.chance * 100).toFixed(2)}% daily discovery chance`}
      </span>
      <span className="small">{p.perk}</span>
    </div>
  );
}

function Codex({ game, field, title, summary }: { game: GameState; field: Field; title: string; summary: string }) {
  const all = ALGORITHMS.filter((a) => a.field === field);
  const found = all.filter((a) => game.algorithms.includes(a.id)).length;
  return (
    <section className="side-card codex-card">
      <div className="task-head">
        <h3>{title}</h3>
        <span className="small muted">
          {found} of {all.length} found · {summary}
        </span>
      </div>
      <ul className="codex">
        {all.map((a) => {
          const known = game.algorithms.includes(a.id);
          return (
            <li key={a.id} className={known ? "is-known" : "is-hidden"} style={{ borderColor: RARITY_COLORS[a.rarity] }}>
              <span className="codex-rarity" style={{ color: RARITY_COLORS[a.rarity] }}>{a.rarity}</span>
              {known ? (
                <>
                  <span className="board-name">{a.name}</span>
                  <span className="muted small">{a.description}</span>
                  <span className="mono small">
                    {[
                      a.scoreMult && `models ×${a.scoreMult}`,
                      a.alignBonus && `${a.alignBonus > 0 ? "+" : ""}${a.alignBonus}% alignment`,
                      a.riskMult && `risk ×${a.riskMult}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </>
              ) : (
                <span className="codex-unknown">Undiscovered</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
