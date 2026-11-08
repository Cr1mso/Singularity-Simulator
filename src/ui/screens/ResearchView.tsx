import { ALGORITHMS, RARITY_COLORS, type Field } from "../../content/algorithms";
import {
  algorithmMult,
  algorithmRiskMult,
  alignLevel,
  misalignRisk,
  mlLevel,
  rates,
  xpForLevel,
  type GameState,
} from "../../engine/game";

export function ResearchView({ game }: { game: GameState }) {
  const r = rates(game);
  const ml = mlLevel(game);
  const al = alignLevel(game);
  const risk = misalignRisk(game);

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Levels and discoveries</p>
          <h2>Research</h2>
        </div>
      </header>

      <section className="side-card levels">
        <h3>Research levels</h3>
        <div className="level-row">
          <LevelBar label="ML" level={ml} xp={game.mlXp} perDay={r.mlXp} chance={r.mlDiscovery} />
          <LevelBar label="Alignment" level={al} xp={game.alignXp} perDay={r.alignXp} chance={r.alignDiscovery} />
        </div>
        <p className={`small ${risk > 0.25 ? "why" : "muted"}`}>
          A model trained now has a {Math.round(risk * 100)}% chance of coming out misaligned.{" "}
          {ml > al ? "ML is ahead of alignment, so the risk climbs with every level of difference." : "Alignment is keeping up with ML."}
        </p>
        <p className="muted small">
          A higher ML level makes every model stronger. Discoveries are rare: each day of research has a small chance of one, and most finds are
          common ones.
        </p>
      </section>

      <Codex game={game} field="ml" title="ML discoveries" summary={`Models ×${algorithmMult(game).toFixed(2)} stronger`} />
      <Codex game={game} field="alignment" title="Alignment discoveries" summary={`Misalignment risk ×${algorithmRiskMult(game).toFixed(2)}`} />
    </div>
  );
}

function LevelBar({ label, level, xp, perDay, chance }: { label: string; level: number; xp: number; perDay: number; chance: number }) {
  const lo = xpForLevel(level);
  const hi = xpForLevel(level + 1);
  return (
    <div className="level">
      <div className="level-head">
        <span>{label}</span>
        <strong className="mono">Level {level}</strong>
      </div>
      <div className="progress"><div style={{ width: `${((xp - lo) / (hi - lo)) * 100}%` }} /></div>
      <span className="muted small">
        {Math.floor(xp - lo)} / {hi - lo} XP to level {level + 1} · +{perDay.toFixed(1)}/day · {(chance * 100).toFixed(2)}% daily discovery chance
      </span>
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
