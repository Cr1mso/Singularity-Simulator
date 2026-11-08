import { useState } from "react";
import { ALGORITHM_BY_ID, RARITY_COLORS } from "../../content/algorithms";
import { DEPLOY_MIN_SCORE, GRID_NAME, MAX_PASSES, MODEL_SIZES } from "../../content/funding";
import {
  algorithmMult,
  alignLevel,
  buyGpus,
  deployModel,
  effort,
  estimateScore,
  expectedAlignment,
  gpuPower,
  gpuPrice,
  hasOwnPower,
  misalignRisk,
  mlLevel,
  planCost,
  planDays,
  powerPrice,
  releaseModel,
  rivalModel,
  startTraining,
  teamBonus,
  visibleRivals,
  whyNotBuyGpus,
  whyNotDeploy,
  whyNotTrain,
  type GameState,
  type TrainingPlan,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

const SIZE_NAME: Record<string, string> = Object.fromEntries(MODEL_SIZES.map((s) => [s.id, s.name]));

export function ModelsView({ game, update }: Props) {
  const [size, setSize] = useState("s");
  const [gpuPick, setGpuPick] = useState<number | null>(null); // null = all
  const [dataPick, setDataPick] = useState<number | null>(null); // null = all
  const [passes, setPasses] = useState(1);
  const run = game.training;
  const price = gpuPrice(game.date);
  const maxData = Math.max(1, Math.floor(game.data));
  const plan: TrainingPlan = {
    size,
    gpus: Math.min(game.gpus, gpuPick ?? game.gpus),
    data: Math.min(maxData, dataPick ?? maxData),
    passes,
  };
  const why = whyNotTrain(game, plan);
  const risk = misalignRisk(game);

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
          <h3>Compute and power</h3>
          <dl className="rate-list">
            <div><dt>GPUs owned</dt><dd>{game.gpus.toLocaleString()}</dd></div>
            <div><dt>Speed vs a 2017 GPU</dt><dd>{gpuPower(game.date).toFixed(2)}×</dd></div>
            <div><dt>Price per GPU</dt><dd>{money(price)}</dd></div>
            <div><dt>Power from</dt><dd className="plain">{hasOwnPower(game) ? "Your own power plant" : GRID_NAME}</dd></div>
            <div><dt>Power per GPU-day</dt><dd>${powerPrice(game).toFixed(2)}</dd></div>
          </dl>
          <div className="btn-row">
            {[8, 32, 128, 512, 2048].map((n) => {
              const w = whyNotBuyGpus(game, n);
              return (
                <button key={n} id={`buy-gpus-${n}`} className="hq-btn ghost" disabled={!!w} title={w ?? undefined} onClick={() => update((g) => buyGpus(g, n))}>
                  +{n.toLocaleString()} · {money(price * n)}
                </button>
              );
            })}
          </div>
          <p className="muted small">GPUs get faster and cheaper every year. You pay the power bill when a run starts. Build a Power Plant on your campus to cut it.</p>
        </section>

        <section className="side-card">
          <h3>Training run</h3>
          {run ? (
            <>
              <p>
                Training <strong>{run.name}</strong>, a {SIZE_NAME[run.plan.size].toLowerCase()} model on {run.plan.gpus.toLocaleString()} GPUs and{" "}
                {run.plan.data.toLocaleString()} TB of data.
              </p>
              <div className="progress" role="progressbar" aria-valuenow={Math.round((1 - run.daysLeft / run.days) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: `${(1 - run.daysLeft / run.days) * 100}%` }} />
              </div>
              <p className="muted small">
                {run.daysLeft} days left. Expected score ~{(run.baseScore * teamBonus(effort(game).training)).toFixed(0)}, {Math.round(run.risk * 100)}% risk of
                misalignment.
                {effort(game).training <= 0 && <span className="why"> Paused: nobody is on model training.</span>}
              </p>
            </>
          ) : (
            <div className="planner">
              <label>
                Model size
                <div className="seg" role="radiogroup" aria-label="Model size">
                  {MODEL_SIZES.map((m) => (
                    <button
                      key={m.id}
                      role="radio"
                      aria-checked={m.id === size}
                      className={`seg-btn ${m.id === size ? "is-on" : ""}`}
                      disabled={game.gpus < m.minGpus}
                      title={`Needs at least ${m.minGpus.toLocaleString()} GPUs`}
                      onClick={() => setSize(m.id)}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                <span>GPUs <strong>{plan.gpus.toLocaleString()} of {game.gpus.toLocaleString()}</strong></span>
                <input id="plan-gpus" type="range" min={1} max={Math.max(1, game.gpus)} value={plan.gpus} onChange={(e) => setGpuPick(Number(e.target.value))} />
              </label>
              <label>
                <span>Data <strong>{plan.data.toLocaleString()} of {maxData.toLocaleString()} TB</strong></span>
                <input id="plan-data" type="range" min={1} max={maxData} value={plan.data} onChange={(e) => setDataPick(Number(e.target.value))} />
              </label>
              <label>
                Passes over the data
                <div className="seg" role="radiogroup" aria-label="Passes over the data">
                  {Array.from({ length: MAX_PASSES }, (_, i) => i + 1).map((n) => (
                    <button key={n} role="radio" aria-checked={n === passes} className={`seg-btn ${n === passes ? "is-on" : ""}`} onClick={() => setPasses(n)}>
                      {n}×
                    </button>
                  ))}
                </div>
              </label>
              <dl className="rate-list plan-summary">
                <div><dt>Takes</dt><dd>{planDays(game, plan).toLocaleString()} days</dd></div>
                <div><dt>Power bill</dt><dd>{money(planCost(game, plan))}</dd></div>
                <div><dt>Expected score</dt><dd>~{estimateScore(game, plan).toFixed(0)}</dd></div>
                <div><dt>Expected alignment</dt><dd>{expectedAlignment(game)}%</dd></div>
                <div><dt>Misalignment risk</dt><dd className={risk > 0.25 ? "why" : ""}>{Math.round(risk * 100)}%</dd></div>
              </dl>
              <button id="start-training" className="hq-btn" disabled={!!why} onClick={() => update((g) => startTraining(g, plan))}>
                Train · {planDays(game, plan)} days · {money(planCost(game, plan))}
              </button>
              {why && <span className="why small">{why}</span>}
            </div>
          )}
          <dl className="rate-list">
            <div><dt>ML level / alignment level</dt><dd>{mlLevel(game)} / {alignLevel(game)}</dd></div>
            <div><dt>Algorithm boost</dt><dd>×{algorithmMult(game).toFixed(2)}</dd></div>
            <div><dt>Training team bonus</dt><dd>×{teamBonus(effort(game).training).toFixed(2)}</dd></div>
          </dl>
          <p className="muted small">Bigger models, more data, more passes, a higher ML level, better algorithms and a skilled training team all raise the score. More GPUs just make it faster.</p>
        </section>

        <section className="side-card pv-wide">
          <h3>Your models</h3>
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Finish a training run to get your first one, then release it so investors can see it.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th>Model</th><th>Size</th><th>Score</th><th>Alignment</th><th>Finished</th><th /></tr>
              </thead>
              <tbody>
                {game.models.map((m) => {
                  const deployWhy = whyNotDeploy(game, m.id);
                  return (
                    <tr key={m.id}>
                      <td>
                        {m.name}
                        {m.misaligned && <span className="badge-bad">Misaligned</span>}
                        {game.deployedModelId === m.id && <span className="badge-on">In research</span>}
                      </td>
                      <td className="small">{SIZE_NAME[m.size] ?? ""}</td>
                      <td className="mono">{m.score.toFixed(0)}</td>
                      <td className={`mono ${m.alignment < 40 ? "bad" : m.alignment < 70 ? "warn" : "good"}`}>{m.alignment}%</td>
                      <td className="small">{longDate(m.trainedOn)}</td>
                      <td className="row-actions">
                        {m.released ? (
                          <span className="muted small">Released</span>
                        ) : (
                          <button className="hq-btn ghost" id={`release-${m.id}`} title="Release it to the public for hype" onClick={() => update((g) => releaseModel(g, m.id))}>
                            Release
                          </button>
                        )}
                        {game.deployedModelId !== m.id && m.score >= DEPLOY_MIN_SCORE && (
                          <button className="hq-btn ghost" disabled={!!deployWhy} title="Let it help your researchers" onClick={() => update((g) => deployModel(g, m.id))}>
                            Use in research
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <p className="muted small">
            Releasing a model raises hype, and investors only look at released models. A poorly aligned or misaligned model will misbehave in public and cost you trust. Any
            model scoring {DEPLOY_MIN_SCORE} or more can be put to work in your own research to speed it up.
          </p>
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
