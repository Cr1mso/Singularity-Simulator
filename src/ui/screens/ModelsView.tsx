import { useState } from "react";
import { ALGORITHM_BY_ID, RARITY_COLORS } from "../../content/algorithms";
import { TRAINING_DURATIONS } from "../../content/funding";
import {
  algorithmMult,
  buyGpus,
  effort,
  teamBonus,
  estimateScore,
  gpuPower,
  gpuPrice,
  releaseModel,
  rivalModel,
  startTraining,
  trainingCost,
  visibleRivals,
  whyNotBuyGpus,
  whyNotTrain,
  type GameState,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function ModelsView({ game, update }: Props) {
  const [days, setDays] = useState(TRAINING_DURATIONS[0]);
  const run = game.training;
  const why = whyNotTrain(game, days);
  const price = gpuPrice(game.date);

  const board = [
    ...game.models.map((m) => ({ key: `me-${m.id}`, name: m.name, owner: game.companyName, score: m.score, mine: true, color: "" })),
    ...visibleRivals(game).map((r) => {
      const m = rivalModel(r, game.date);
      return { key: r.id, name: m.name, owner: r.name, score: m.score, mine: false, color: r.color };
    }),
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Training runs and models</p>
          <h2>AI models</h2>
        </div>
      </header>

      <div className="pv-grid">
        <section className="side-card">
          <h3>Compute</h3>
          <dl className="rate-list">
            <div><dt>GPUs owned</dt><dd>{game.gpus.toLocaleString()}</dd></div>
            <div><dt>Speed vs a 2017 GPU</dt><dd>{gpuPower(game.date).toFixed(2)}×</dd></div>
            <div><dt>Price per GPU</dt><dd>{money(price)}</dd></div>
          </dl>
          <div className="btn-row">
            {[8, 32, 128, 512].map((n) => {
              const w = whyNotBuyGpus(game, n);
              return (
                <button key={n} id={`buy-gpus-${n}`} className="hq-btn ghost" disabled={!!w} title={w ?? undefined} onClick={() => update((g) => buyGpus(g, n))}>
                  +{n} · {money(price * n)}
                </button>
              );
            })}
          </div>
          <p className="muted small">GPUs get faster and cheaper every year. Training also pays a power bill per GPU per day.</p>
        </section>

        <section className="side-card">
          <h3>Training run</h3>
          {run ? (
            <>
              <p>
                Training <strong>{run.name}</strong> on {run.gpus.toLocaleString()} GPUs.
              </p>
              <div className="progress" role="progressbar" aria-valuenow={Math.round((1 - run.daysLeft / run.days) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: `${(1 - run.daysLeft / run.days) * 100}%` }} />
              </div>
              <p className="muted small">
                {run.daysLeft} days left. Expected score ~{(run.baseScore * teamBonus(effort(game).training)).toFixed(0)}.
                {effort(game).training <= 0 && <span className="why"> Paused: nobody is on model training.</span>}
              </p>
            </>
          ) : (
            <>
              <div className="seg" role="radiogroup" aria-label="Training length">
                {TRAINING_DURATIONS.map((d) => (
                  <button key={d} role="radio" aria-checked={d === days} className={`seg-btn ${d === days ? "is-on" : ""}`} onClick={() => setDays(d)}>
                    {d} days
                  </button>
                ))}
              </div>
              <dl className="rate-list">
                <div><dt>Expected score</dt><dd>~{estimateScore(game, days).toFixed(0)}</dd></div>
                <div><dt>Power bill</dt><dd>{money(trainingCost(game.gpus, days))}</dd></div>
              </dl>
              <button id="start-training" className="hq-btn" disabled={!!why} onClick={() => update((g) => startTraining(g, days))}>
                Start training
              </button>
              {why && <span className="why small">{why}</span>}
            </>
          )}
          <dl className="rate-list">
            <div><dt>Training data</dt><dd>{game.data.toFixed(0)} TB</dd></div>
            <div><dt>Algorithm boost</dt><dd>×{algorithmMult(game).toFixed(2)}</dd></div>
            <div><dt>Training team bonus</dt><dd>×{teamBonus(effort(game).training).toFixed(2)}</dd></div>
          </dl>
          <p className="muted small">More GPUs, longer runs, more data, better algorithms and a skilled training team all make a better model.</p>
        </section>

        <section className="side-card pv-wide">
          <h3>Algorithms</h3>
          {game.algorithms.length === 0 ? (
            <p className="muted small">None yet. Run ML research projects in Team &amp; Work to discover them. Rare ones are worth a lot more.</p>
          ) : (
            <ul className="algo-list">
              {game.algorithms.map((id) => {
                const a = ALGORITHM_BY_ID[id];
                return (
                  <li key={id} style={{ borderLeftColor: RARITY_COLORS[a.rarity] }}>
                    <span className="board-name">{a.name}</span>
                    <span className="small" style={{ color: RARITY_COLORS[a.rarity] }}>{a.rarity}</span>
                    <span className="mono small">×{a.scoreMult}{a.alignBonus ? ` · ${a.alignBonus > 0 ? "+" : ""}${a.alignBonus} alignment` : ""}</span>
                    <span className="muted small algo-desc">{a.description}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="side-card pv-wide">
          <h3>Your models</h3>
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Finish a training run to get your first one, then show it to investors.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th>Model</th><th>Score</th><th>Alignment</th><th>Finished</th><th /></tr>
              </thead>
              <tbody>
                {game.models.map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td className="mono">{m.score.toFixed(0)}</td>
                    <td className={`mono ${m.alignment < 40 ? "bad" : m.alignment < 70 ? "warn" : "good"}`}>{m.alignment}%</td>
                    <td className="small">{longDate(m.trainedOn)}</td>
                    <td>
                      {m.released ? (
                        <span className="muted small">Released</span>
                      ) : (
                        <button className="hq-btn ghost" title="Release it to the public for hype" onClick={() => update((g) => releaseModel(g, m.id))}>
                          Release
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="muted small">Releasing a model raises hype, which raises what investors will pay. A model with low alignment will misbehave in public and cost you trust.</p>
        </section>

        <section className="side-card pv-wide">
          <h3>Leaderboard</h3>
          <ol className="board">
            {board.map((row) => (
              <li key={row.key} className={row.mine ? "is-mine" : ""} style={row.color ? { borderLeftColor: row.color } : undefined}>
                <span className="board-name">{row.name}</span>
                <span className="muted small">{row.owner}</span>
                <span className="mono">{row.score.toFixed(0)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
