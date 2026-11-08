import { useState } from "react";
import { FARM_BY_KIND, FARM_SITES, FARMS } from "../../content/farms";
import { GPU_DAYS_PER_TB, GRID_NAME, MAX_PASSES, MODEL_SIZES } from "../../content/funding";
import { ALGORITHM_BY_ID } from "../../content/algorithms";
import {
  algorithmMult,
  alignLevel,
  buyFarm,
  farmCost,
  deployModel,
  effort,
  estimateScore,
  expectedAlignment,
  freeGpus,
  incidentChanceMonthly,
  researchBoostFor,
  researchGpusNeeded,
  setResearchGpus,
  stopResearchUse,
  modelDemand,
  modelProfit,
  modelServed,
  gpusToServe,
  revenuePerUser,
  usersPerGpu,
  setServing,
  whyNotRelease,
  type Model,
  gpuPower,
  gpuPrice,
  hasOwnPower,
  misalignRisk,
  mlLevel,
  planCost,
  planDays,
  powerPrice,
  releaseModel,
  marketModels,
  startTraining,
  teamBonus,
  visibleRivals,
  whyNotBuyFarm,
  gpusComing,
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

// The training plan you're setting up, kept while you visit other tabs.
const draft = { size: "s", gpuPick: null as number | null, dataPick: null as number | null, passes: 1 };

/** useState that also remembers its value in `draft`, so it survives switching tabs. */
function useDraft<K extends keyof typeof draft>(key: K) {
  const [value, setValue] = useState(draft[key]);
  const set = (v: (typeof draft)[K]) => {
    draft[key] = v;
    setValue(v);
  };
  return [value, set] as const;
}

export function ModelsView({ game, update }: Props) {
  const [size, setSize] = useDraft("size");
  const [gpuPick, setGpuPick] = useDraft("gpuPick"); // null = all
  const [dataPick, setDataPick] = useDraft("dataPick"); // null = about 45 days' worth
  const [passes, setPasses] = useDraft("passes");
  const run = game.training;
  const price = gpuPrice(game.date);
  const maxData = Math.max(1, Math.floor(game.data));
  const free = Math.max(0, freeGpus(game));
  const gpus = Math.max(1, Math.min(free, gpuPick ?? free));
  // Until the player picks, use as much data as fits in about 45 days of training.
  const sizeMult = MODEL_SIZES.find((m) => m.id === size)?.computeMult ?? 1;
  const data45 = Math.floor((45 * gpus * gpuPower(game.date)) / (sizeMult * passes * GPU_DAYS_PER_TB));
  const plan: TrainingPlan = {
    size,
    gpus,
    data: Math.min(maxData, dataPick ?? Math.max(1, data45)),
    passes,
  };
  const why = whyNotTrain(game, plan);
  const risk = misalignRisk(game);

  const market = marketModels(game);
  const topRival = market.find((m) => !m.mine);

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
            <div><dt>Free GPUs</dt><dd>{free.toLocaleString()}</dd></div>
            {game.researchGpus > 0 && <div><dt>Helping researchers</dt><dd>{game.researchGpus.toLocaleString()}</dd></div>}
            {gpusComing(game) > 0 && <div><dt>Being set up</dt><dd>{gpusComing(game).toLocaleString()}</dd></div>}
            <div><dt>Speed vs a 2017 GPU</dt><dd>{gpuPower(game.date).toFixed(2)}×</dd></div>
            <div><dt>Price per GPU</dt><dd>{money(price)}</dd></div>
            <div><dt>Power from</dt><dd className="plain">{hasOwnPower(game) ? "Your own power plant" : GRID_NAME}</dd></div>
            <div><dt>Power per GPU-day</dt><dd>${powerPrice(game).toFixed(2)}</dd></div>
          </dl>
          <h4 className="sub-head">Buy compute</h4>
          <ul className="farm-list">
            {FARMS.map((f) => {
              const w = whyNotBuyFarm(game, f.kind);
              return (
                <li key={f.kind}>
                  <span>
                    <strong>{f.name}</strong> · {f.gpus.toLocaleString()} GPUs
                    <br />
                    <span className="muted small">
                      {f.days} days to set up · {money(f.upkeep)}/mo upkeep
                    </span>
                  </span>
                  <button id={`buy-farm-${f.kind}`} className="hq-btn ghost small-btn" disabled={!!w} title={w ?? f.description} onClick={() => update((g) => buyFarm(g, f.kind))}>
                    {money(farmCost(game, f.kind))}
                  </button>
                </li>
              );
            })}
          </ul>
          {game.farms.length > 0 && (
            <>
              <h4 className="sub-head">Your server farms</h4>
              <ul className="farm-list owned">
                {game.farms.map((f) => (
                  <li key={f.id}>
                    <span>
                      {FARM_BY_KIND[f.kind].name}
                      {f.site !== null && <span className="muted"> · {FARM_SITES[f.site].city}</span>}
                    </span>
                    <span className={`small ${f.daysLeft ? "warn" : "good"}`}>{f.daysLeft ? `${f.daysLeft} days to go` : `${FARM_BY_KIND[f.kind].gpus.toLocaleString()} GPUs online`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small">Server farms are how you get more GPUs. GPUs get faster and cheaper every year, so the same money buys more later. You pay the power bill when a run starts. Build a Power Plant on your campus to cut it.</p>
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
                {Math.ceil(run.daysLeft)} days left. Expected intelligence ~{(run.baseScore * teamBonus(effort(game).training)).toFixed(0)}, {Math.round(run.risk * 100)}% risk of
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
                <span>GPUs <strong>{plan.gpus.toLocaleString()} of {free.toLocaleString()} free</strong></span>
                <input id="plan-gpus" type="range" min={1} max={Math.max(1, free)} value={plan.gpus} onChange={(e) => setGpuPick(Number(e.target.value))} />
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
                <div><dt>Expected intelligence</dt><dd>~{estimateScore(game, plan).toFixed(0)}</dd></div>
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
          <p className="muted small">Bigger models, more data, more passes, a higher ML level, better algorithms and a skilled training team all raise intelligence. More GPUs just make it faster.</p>
        </section>

        <section className="side-card pv-wide">
          <h3>Your models</h3>
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Finish a training run to get your first one, then release it so investors can see it.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th>Model</th><th>Intelligence</th><th>Alignment</th><th>Users</th><th>Profit/day</th><th /></tr>
              </thead>
              <tbody>
                {game.models.map((m) => (
                  <ModelRow key={m.id} m={m} game={game} update={update} />
                ))}
              </tbody>
            </table>
          )}
          <p className="muted small">
            To release a model, set aside GPUs to serve it. Demand is counted in users: everyone using AI picks a model, and most go to the smartest one, so a
            better rival model takes most of your users. Bigger models and features like memory or agents pull more users; smaller models serve far more
            people per GPU. Each user brings in about 3 cents a day (more with some features), minus the power for your GPUs. Releases also bring more people
            to AI and build your brand. Investors only look at released models. Alignment is the chance a model doesn't do something dangerous in public: the more people use it, the higher it needs to
            be, and the smarter the model, the worse an incident. Models can also work in your own research, which starts to really help at around 100 to 150
            intelligence. That takes GPUs too: each researcher uses it as much as 2,000 users, so a bigger model needs more GPUs to help everyone.
          </p>
          <p className="muted small">
            {fmtUsers(game.aiUsers * 1e6)} people use AI today, and the number keeps growing.
            {topRival && ` The smartest rival model is ${topRival.name} from ${topRival.owner}, at intelligence ${topRival.score.toFixed(0)}.`}
          </p>
        </section>

        <section className="side-card pv-wide">
          <h3>Models on the market</h3>
          <p className="muted small">Every released model, smartest first. Users go mostly to the smartest models, so this is who you're competing with.</p>
          <table className="tbl market" id="market">
            <thead>
              <tr><th>Model</th><th>Lab</th><th>Intelligence</th><th>Users a day</th></tr>
            </thead>
            <tbody>
              {market.map((row) => (
                <tr key={row.key} className={row.mine ? "is-mine" : ""}>
                  <td><span className="swatch" style={{ background: row.color || "var(--signal)" }} />{row.name}</td>
                  <td className="muted small">{row.owner}</td>
                  <td className="mono">{row.score.toFixed(0)}</td>
                  <td className="mono">{fmtUsers(row.users)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function ModelRow({ m, game, update }: { m: Model; game: GameState; update: Props["update"] }) {
  const demand = modelDemand(game, m);
  const free = Math.max(0, freeGpus(game));
  const [pick, setPick] = useState<string | null>(null); // what's typed in the box; null = what it needs
  const need = gpusToServe(game, m);
  const typed = pick === null ? Math.max(1, need) : Math.floor(Number(pick)) || 0;
  const releaseGpus = Math.min(free, typed);
  const why = whyNotRelease(game, m.id, releaseGpus);
  const deployWhy = whyNotDeploy(game, m.id);
  const researchNeed = researchGpusNeeded(game, m);
  const researchStep = Math.max(1, Math.round(Math.max(game.researchGpus, researchNeed) / 10));
  const step = Math.max(1, Math.round(Math.max(m.serving, need) / 10));
  const profit = modelProfit(game, m);
  return (
    <tr>
      <td>
        {m.name} <span className="muted small">{SIZE_NAME[m.size] ?? ""}</span>
        {m.misaligned && <span className="badge-bad">Misaligned</span>}
        {game.deployedModelId === m.id && <span className="badge-on">In research</span>}
        {m.features.length > 0 && (
          <span className="feature-chips">
            {m.features.map((id) => (
              <span key={id} className="ctag">{ALGORITHM_BY_ID[id]?.name}</span>
            ))}
          </span>
        )}
      </td>
      <td className="mono">{m.score.toFixed(0)}</td>
      <td className="mono">
        <span className={m.alignment < 40 ? "bad" : m.alignment < 70 ? "warn" : "good"}>{m.alignment}%</span>
        {m.released && (
          <>
            <br />
            <span className="muted small" title="Chance of at least one public incident in the next month at today's usage">
              {Math.round(incidentChanceMonthly(game, m) * 100)}% incident risk/mo{m.incidents > 0 ? ` · ${m.incidents} so far` : ""}
            </span>
          </>
        )}
      </td>
      <td className="mono small">
        {m.released ? (
          <>
            {fmtUsers(modelServed(game, m))} of {fmtUsers(demand)} users
            <br />
            <span className="muted">
              {m.serving} GPUs · need {need} · {fmtUsers(usersPerGpu(game, m))}/GPU
            </span>
          </>
        ) : (
          <span className="muted">
            ~{fmtUsers(demand)} users · {need} GPUs
            <br />{(revenuePerUser(m) * 100).toFixed(1)}¢ per user a day
          </span>
        )}
      </td>
      <td className={`mono ${m.released && profit < 0 ? "bad" : ""}`}>{m.released ? `$${Math.round(profit).toLocaleString()}` : ""}</td>
      <td className="row-actions">
        {m.released ? (
          <span className="stepper">
            <button className="step-btn" aria-label="Fewer serving GPUs" disabled={m.serving === 0} onClick={() => update((g) => setServing(g, m.id, m.serving - step))}>−</button>
            <span className="mono small">{m.serving}</span>
            <button className="step-btn" aria-label="More serving GPUs" disabled={free === 0} onClick={() => update((g) => setServing(g, m.id, m.serving + step))}>+</button>
          </span>
        ) : (
          <span className="release-box">
            <input type="number" min={1} max={Math.max(1, free)} value={pick ?? String(releaseGpus)} aria-label="GPUs to serve it" onChange={(e) => setPick(e.target.value)} />
            <button className="hq-btn ghost" id={`release-${m.id}`} disabled={!!why} title={why ?? "Release it to the public"} onClick={() => update((g) => releaseModel(g, m.id, releaseGpus))}>
              Release on {releaseGpus} GPUs
            </button>
          </span>
        )}
        {game.deployedModelId === m.id ? (
          <span className="research-use">
            <span className="small">
              Research on <strong className="mono">{game.researchGpus}</strong> GPUs <span className="muted">(needs {researchNeed})</span>
            </span>
            <span className="stepper">
              <button className="step-btn" aria-label="Fewer research GPUs" disabled={game.researchGpus <= 1} onClick={() => update((g) => setResearchGpus(g, g.researchGpus - researchStep))}>−</button>
              <button className="step-btn" aria-label="More research GPUs" disabled={free === 0} onClick={() => update((g) => setResearchGpus(g, g.researchGpus + researchStep))}>+</button>
            </span>
            <button className="link-btn" onClick={() => update(stopResearchUse)}>Stop</button>
          </span>
        ) : (
          <button className="hq-btn ghost" disabled={!!deployWhy} title={deployWhy ?? `Let it help your researchers. It needs ${researchNeed} GPUs to help all of them.`} onClick={() => update((g) => deployModel(g, m.id))}>
            Use in research on {Math.min(free + game.researchGpus, researchNeed)} GPUs · {researchBoostFor(m.score) > 0 ? `+${Math.round(researchBoostFor(m.score) * 100)}%` : "too weak to help yet"}
          </button>
        )}
      </td>
    </tr>
  );
}

function fmtUsers(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return Math.round(n).toString();
}
