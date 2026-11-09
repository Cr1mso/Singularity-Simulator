import { useState } from "react";
import { FARM_BY_KIND, FARM_SITES, FARMS } from "../../content/farms";
import { GPU_DAYS_PER_TB, GRID_NAME, MAX_PASSES, MODEL_SIZES } from "../../content/funding";
import { ALGORITHM_BY_ID } from "../../content/algorithms";
import { CHIP_GENS, chipGenAt } from "../../content/chips";
import { TASK_BY_ID } from "../../content/tasks";
import { SUPERINTELLIGENCE, toIq } from "../../content/difficulty";
import { SEIZE_IQ } from "../../content/governments";
import {
  alignLevel,
  alignmentTestCost,
  describeAlgorithm,
  canPredict,
  postCost,
  postDays,
  postMethods,
  preAlgorithms,
  SCORE_SPREAD,
  startPostTraining,
  testAlignment,
  whyNotPostTrain,
  whyNotTestAlignment,
  type PostPlan,
  buyFarm,
  farmCost,
  deployModel,
  effort,
  estimateScore,
  freeGpus,
  incidentChanceMonthly,
  aiCopies,
  aiEffort,
  aiSkill,
  AI_TASKS,
  daysToAscend,
  gpusForCopies,
  iqText,
  setAiTask,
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
  gpuSlots,
  slotsComing,
  chipCount,
  freeSlots,
  chipPrice,
  computePowerPrice,
  buyGpus,
  whyNotBuyGpus,
  oldChips,
  swapGpus,
  whyNotSwapGpus,
  whyNotDeploy,
  whyNotTrain,
  type GameState,
  type TrainingPlan,
} from "../../engine/game";
import { flops, longDate, money } from "../format";
import { ModelInfo } from "../components/ModelInfo";

type InfoTarget = { name: string; owner: string; score: number } | null;

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

const SIZE_NAME: Record<string, string> = Object.fromEntries(MODEL_SIZES.map((s) => [s.id, s.name]));

// The training plan you're setting up, kept while you visit other tabs.
const draft = { size: "s", gpuPick: null as number | null, dataPick: null as number | null, passes: 1, algosOff: [] as string[] };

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
  const [algosOff, setAlgosOff] = useDraft("algosOff"); // algorithms left out; new discoveries start in
  const run = game.training;
  const chip = CHIP_GENS[chipGenAt(game.date)];
  const swapN = Math.min(oldChips(game), Math.max(8, Math.round(chipCount(game) / 4)), Math.floor(game.chipsLeft));
  const maxData = Math.max(1, Math.floor(game.data));
  const known = preAlgorithms(game);
  const free = Math.max(0, freeGpus(game));
  const gpus = Math.max(1, Math.min(free, gpuPick ?? free));
  // Until the player picks, use as much data as fits in about 45 days of training.
  const sizeMult = MODEL_SIZES.find((m) => m.id === size)?.computeMult ?? 1;
  const data45 = Math.floor((45 * gpus) / (sizeMult * passes * GPU_DAYS_PER_TB));
  const plan: TrainingPlan = {
    size,
    gpus,
    data: Math.min(maxData, dataPick ?? Math.max(1, data45)),
    passes,
    algorithms: known.filter((id) => ALGORITHM_BY_ID[id]?.starting || !algosOff.includes(id)),
  };
  const why = whyNotTrain(game, plan);
  const risk = misalignRisk(game, plan.algorithms);
  const est = estimateScore(game, plan);

  const market = marketModels(game);
  const topRival = market.find((m) => !m.mine);
  const [info, setInfo] = useState<InfoTarget>(null);
  const [postFor, setPostFor] = useState<number | null>(null);
  const postModel = game.models.find((m) => m.id === postFor && m.stage === "base" && !m.released);

  return (
    <div className="panelview">
      {info && <ModelInfo {...info} onClose={() => setInfo(null)} />}
      {postModel && <PostTrainPanel m={postModel} game={game} update={update} onClose={() => setPostFor(null)} />}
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
            <div><dt>Your compute</dt><dd>{flops(game.gpus)}</dd></div>
            <div><dt>Free compute</dt><dd>{flops(free)}</dd></div>
            {game.researchGpus > 0 && <div><dt>Running your AI employee</dt><dd>{flops(game.researchGpus)}</dd></div>}
            <div><dt>GPUs</dt><dd>{chipCount(game).toLocaleString()} in {gpuSlots(game).toLocaleString()} slots</dd></div>
            {slotsComing(game) > 0 && <div><dt>Slots being built</dt><dd>{slotsComing(game).toLocaleString()}</dd></div>}
            <div><dt>Power from</dt><dd className="plain">{hasOwnPower(game) ? "Your own power plant" : GRID_NAME}</dd></div>
            <div><dt>Power per PFLOPS a day</dt><dd>{money(computePowerPrice(game) * 8)}</dd></div>
          </dl>

          <h4 className="sub-head">Buy GPUs from Envy</h4>
          <p className="small">
            <strong>{chip.name}</strong> · {chip.tflops.toLocaleString()} TFLOPS · {money(chipPrice(game))} each
            {game.chipShock > 1.05 && <span className="warn"> (supply shock: ×{game.chipShock.toFixed(1)})</span>}
            <br />
            <span className="muted">
              {Math.floor(game.chipsLeft).toLocaleString()} left on the market · {freeSlots(game).toLocaleString()} free slots
            </span>
          </p>
          <div className="btn-row">
            {[8, 64, 512, 4096, 32768, 262144].filter((n) => n <= Math.max(8, freeSlots(game)) || n === 8).slice(0, 4).map((n) => {
              const w = whyNotBuyGpus(game, n);
              return (
                <button key={n} id={`buy-gpus-${n}`} className="hq-btn ghost small-btn" disabled={!!w} title={w ?? `${flops(n * chip.power)} for ${money(n * chipPrice(game))}`} onClick={() => update((g) => buyGpus(g, n))}>
                  +{n.toLocaleString()} · {money(n * chipPrice(game))}
                </button>
              );
            })}
            {freeSlots(game) > 0 && !whyNotBuyGpus(game, Math.min(freeSlots(game), Math.floor(game.chipsLeft))) && (
              <button id="buy-gpus-fill" className="hq-btn ghost small-btn" onClick={() => update((g) => buyGpus(g, Math.min(freeSlots(g), Math.floor(g.chipsLeft))))}>
                Fill all · {money(Math.min(freeSlots(game), Math.floor(game.chipsLeft)) * chipPrice(game))}
              </button>
            )}
          </div>
          {oldChips(game) > 0 && (
            <button id="swap-gpus" className="hq-btn ghost small-btn" disabled={!!whyNotSwapGpus(game, swapN)} title={whyNotSwapGpus(game, swapN) ?? "Old GPUs out, new ones in. You get more compute from the same slots."} onClick={() => update((g) => swapGpus(g, swapN))}>
              Swap {swapN.toLocaleString()} old GPUs for {chip.name}s · {money(swapN * chipPrice(game))}
            </button>
          )}
          {game.chips.length > 0 && (
            <ul className="farm-list owned chip-list">
              {[...game.chips].sort((x, y) => y.gen - x.gen).map((c) => (
                <li key={c.gen}>
                  <span>{c.count.toLocaleString()} × {CHIP_GENS[c.gen].name}</span>
                  <span className="muted small">{flops(c.count * CHIP_GENS[c.gen].power)}</span>
                </li>
              ))}
            </ul>
          )}

          <h4 className="sub-head">Build data centers</h4>
          <ul className="farm-list">
            {FARMS.map((f) => {
              const w = whyNotBuyFarm(game, f.kind);
              return (
                <li key={f.kind}>
                  <span>
                    <strong>{f.name}</strong> · {f.slots.toLocaleString()} GPU slots
                    <br />
                    <span className="muted small">
                      {f.days} days to build · {money(f.upkeep)}/mo upkeep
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
              <h4 className="sub-head">Your data centers</h4>
              <ul className="farm-list owned">
                {game.farms.map((f) => (
                  <li key={f.id}>
                    <span>
                      {FARM_BY_KIND[f.kind].name}
                      {f.site !== null && <span className="muted"> · {FARM_SITES[f.site].city}</span>}
                    </span>
                    <span className={`small ${f.daysLeft ? "warn" : "good"}`}>{f.daysLeft ? `${f.daysLeft} days to go` : `${FARM_BY_KIND[f.kind].slots.toLocaleString()} slots`}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="muted small">
            Build data centers, then fill them with Envy GPUs. Envy launches a faster chip about once a year, and each GPU keeps the speed it was made with, so
            swapping old ones out is how you grow once your slots are full. Envy only sells so many each year. You pay the power bill when a run starts; a Power
            Plant on your campus cuts it.
          </p>
        </section>

        <section className="side-card">
          <h3>Training run</h3>
          {run ? (
            <>
              <p>
                {run.kind === "post" ? (
                  <>Post-training <strong>{run.name}</strong> on {flops(run.plan.gpus)}.</>
                ) : (
                  <>
                    Training <strong>{run.name}</strong>, a {SIZE_NAME[run.plan.size].toLowerCase()} model on {flops(run.plan.gpus)} and{" "}
                    {run.plan.data.toLocaleString()} TB of data, with {run.plan.algorithms.length} {run.plan.algorithms.length === 1 ? "algorithm" : "algorithms"}.
                  </>
                )}
              </p>
              <div className="progress" role="progressbar" aria-valuenow={Math.round((1 - run.daysLeft / run.days) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: `${(1 - run.daysLeft / run.days) * 100}%` }} />
              </div>
              <p className="muted small">
                {Math.ceil(run.daysLeft)} days left. You'll find out how smart it is when it's done.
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
                      title={`${m.params} parameters. Needs at least ${flops(m.minGpus)} of compute`}
                      onClick={() => setSize(m.id)}
                    >
                      {m.name} <span className="seg-sub">{m.params}</span>
                    </button>
                  ))}
                </div>
              </label>
              <label>
                <span>Compute <strong>{flops(plan.gpus)} of {flops(free)} free</strong></span>
                <input id="plan-gpus" type="range" min={1} max={Math.max(1, free)} value={plan.gpus} onChange={(e) => setGpuPick(Number(e.target.value))} />
              </label>
              <label>
                <span>Data <strong>{plan.data.toLocaleString()} of {maxData.toLocaleString()} TB</strong></span>
                <input id="plan-data" type="range" min={1} max={maxData} value={plan.data} onChange={(e) => setDataPick(Number(e.target.value))} />
              </label>
              <label>
                <span>Algorithms <span className="muted small">each extra one adds 3% to the work</span></span>
                <div className="algo-pick">
                  {known.map((id) => {
                    const a = ALGORITHM_BY_ID[id];
                    const on = plan.algorithms.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`algo-btn ${on ? "is-on" : ""}`}
                        aria-pressed={on}
                        disabled={!!a.starting}
                        title={describeAlgorithm(a)}
                        onClick={() => setAlgosOff(on ? [...algosOff, id] : algosOff.filter((x) => x !== id))}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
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
                <div>
                  <dt>Intelligence</dt>
                  <dd>{canPredict(game) ? `${iqText(est * (1 - SCORE_SPREAD))} to ${iqText(est * (1 + SCORE_SPREAD))}` : "Unknown until it's done"}</dd>
                </div>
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
            <div><dt>Training team bonus</dt><dd>×{teamBonus(effort(game).training).toFixed(2)}</dd></div>
          </dl>
          <p className="muted small">
            Bigger models, more data, more passes, a higher ML level, the algorithms you build in and a skilled training team all raise intelligence, with some luck on top. More
            compute just makes it faster. {canPredict(game) ? "Scaling laws let you predict a range." : "Discover scaling laws to predict how smart a run will be."} A run gives you a base
            model: post-train it to make it useful and safer before you release it.
          </p>
        </section>

        <section className="side-card pv-wide">
          <h3>Your models</h3>
          {game.models.some((m) => toIq(m.score) >= 180) && (
            <p className="why small">
              Careful: if US agents find a model at intelligence {SEIZE_IQ} or more, the government seizes your lab. Keep scrutiny low and security high.
            </p>
          )}
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Finish a training run to get your first one, then release it so investors can see it.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th>Model</th><th>Intelligence</th><th>Alignment</th><th>Users</th><th>Profit/day</th><th /></tr>
              </thead>
              <tbody>
                {game.models.map((m) => (
                  <ModelRow key={m.id} m={m} game={game} update={update} onInfo={() => setInfo({ name: m.name, owner: game.companyName, score: m.score })} onPost={() => setPostFor(m.id)} />
                ))}
              </tbody>
            </table>
          )}
          <p className="muted small">
            To release a model, set aside compute to serve it. Demand is counted in users: everyone using AI picks a model, and most go to the smartest one, so a
            better rival model takes most of your users. Bigger models and features like memory or agents pull more users; smaller models serve far more
            people per unit of compute. Each user brings in about 3 cents a day (more with some features), minus the power for your compute. Releases also bring more people
            to AI and build your brand. Investors only look at released models. Alignment is the chance a model doesn't do something dangerous in public: the more people use it, the higher it needs to
            be, and the smarter the model, the worse an incident. A model can also work for you as an AI employee: it runs as many copies as its compute allows, each as skilled as its intelligence (an average-human model at 100 works like a rare employee). A superintelligence (150) on ML research improves itself until it ascends at 1,000,000.
          </p>
          <p className="muted small">
            {fmtUsers(game.aiUsers * 1e6)} people use AI today, and the number keeps growing.
            {topRival && ` The smartest rival model is ${topRival.name} from ${topRival.owner}, at intelligence ${iqText(topRival.score)}.`}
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
                  <td>
                    <span className="swatch" style={{ background: row.color || "var(--signal)" }} />
                    {row.name}{" "}
                    <button className="info-btn" aria-label={`What ${row.name} can do`} onClick={() => setInfo({ name: row.name, owner: row.owner, score: row.score })}>i</button>
                  </td>
                  <td className="muted small">{row.owner}</td>
                  <td className="mono">{iqText(row.score)}</td>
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

function ModelRow({ m, game, update, onInfo, onPost }: { m: Model; game: GameState; update: Props["update"]; onInfo: () => void; onPost: () => void }) {
  const risk = incidentChanceMonthly(game, m);
  const testWhy = whyNotTestAlignment(game, m.id);
  const postWhy = whyNotPostTrain(game, m.id, { methods: [], focus: 0.5, gpus: Math.max(1, Math.min(freeGpus(game), m.serving || 1)) });
  const demand = modelDemand(game, m);
  const free = Math.max(0, freeGpus(game));
  const [pick, setPick] = useState<string | null>(null); // what's typed in the box; null = what it needs
  const need = gpusToServe(game, m);
  const typed = pick === null ? Math.max(1, need) : Math.floor(Number(pick)) || 0;
  const releaseGpus = Math.min(free, typed);
  const why = whyNotRelease(game, m.id, releaseGpus);
  const deployWhy = whyNotDeploy(game, m.id);
  const tenCopies = gpusForCopies(game, m);
  const researchStep = Math.max(1, Math.round(Math.max(game.researchGpus, tenCopies) / 10));
  const ascend = daysToAscend(game);
  const step = Math.max(1, Math.round(Math.max(m.serving, need) / 10));
  const profit = modelProfit(game, m);
  return (
    <tr>
      <td>
        {m.name}{" "}
        <button className="info-btn" id={`model-info-${m.id}`} aria-label={`What ${m.name} can do`} onClick={onInfo}>i</button>{" "}
        <span className="muted small">{SIZE_NAME[m.size] ?? ""}</span>
        {m.stage === "base" && <span className="badge-base">Base model</span>}
        {m.flagged && <span className="badge-bad">Red flags</span>}
        {game.deployedModelId === m.id && <span className="badge-on">In research</span>}
        {m.features.length > 0 && (
          <span className="feature-chips">
            {m.features.map((id) => (
              <span key={id} className="ctag">{ALGORITHM_BY_ID[id]?.name}</span>
            ))}
          </span>
        )}
      </td>
      <td className="mono">{iqText(m.score)}</td>
      <td className="mono">
        {m.tested === null ? (
          <span className="muted">Untested</span>
        ) : (
          <span className={m.tested < 40 ? "bad" : m.tested < 70 ? "warn" : "good"} title="How aligned it looked in its last test. A model can look better than it is.">
            Looks {m.tested}%
          </span>
        )}
        <br />
        <button className="link-btn small" id={`test-${m.id}`} disabled={!!testWhy} title={testWhy ?? "Run alignment tests. They show how aligned it looks, and sometimes catch a model hiding its goals."} onClick={() => update((g) => testAlignment(g, m.id))}>
          Test · {money(alignmentTestCost(m))}
        </button>
        {m.released && (
          <>
            <br />
            <span className="muted small" title="Chance of at least one public incident in the next month at today's usage, going by its last test">
              {risk === null ? "Incident risk unknown" : `~${Math.round(risk * 100)}% incident risk/mo`}
              {m.incidents > 0 ? ` · ${m.incidents} so far` : ""}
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
              {flops(m.serving)} · needs {flops(need)}
            </span>
          </>
        ) : (
          <span className="muted">
            ~{fmtUsers(demand)} users · {flops(need)}
            <br />{(revenuePerUser(m) * 100).toFixed(1)}¢ per user a day
          </span>
        )}
      </td>
      <td className={`mono ${m.released && profit < 0 ? "bad" : ""}`}>{m.released ? `$${Math.round(profit).toLocaleString()}` : ""}</td>
      <td className="row-actions">
        {m.stage === "base" && !m.released && (
          <button className="hq-btn" id={`post-${m.id}`} disabled={!!postWhy && !postWhy.startsWith("Not enough")} title={postWhy ?? "Teach it to be helpful and safe"} onClick={onPost}>
            Post-train
          </button>
        )}
        {m.released ? (
          <span className="stepper">
            <button className="step-btn" aria-label="Fewer serving GPUs" disabled={m.serving === 0} onClick={() => update((g) => setServing(g, m.id, m.serving - step))}>−</button>
            <span className="mono small">{flops(m.serving)}</span>
            <button className="step-btn" aria-label="More serving GPUs" disabled={free === 0} onClick={() => update((g) => setServing(g, m.id, m.serving + step))}>+</button>
          </span>
        ) : (
          <span className="release-box">
            <input type="range" min={1} max={Math.max(1, free)} value={releaseGpus} aria-label="Compute to serve it" onChange={(e) => setPick(e.target.value)} />
            <button className="hq-btn ghost" id={`release-${m.id}`} disabled={!!why} title={why ?? "Release it to the public"} onClick={() => update((g) => releaseModel(g, m.id, releaseGpus))}>
              Release on {flops(releaseGpus)}
            </button>
          </span>
        )}
        {game.deployedModelId === m.id ? (
          <span className="research-use">
            <span className="small">
              AI employee on <strong className="mono">{flops(game.researchGpus)}</strong>: {fmtUsers(aiCopies(game))} copies, +{aiEffort(game).toFixed(1)} effort on
            </span>
            <select id="ai-task" className="assign-select" value={game.aiTask} onChange={(e) => update((g) => setAiTask(g, e.target.value as typeof g.aiTask))}>
              {AI_TASKS.map((t) => (
                <option key={t} value={t}>{TASK_BY_ID[t].name}</option>
              ))}
            </select>
            <span className="stepper">
              <button className="step-btn" aria-label="Fewer GPUs for the AI employee" disabled={game.researchGpus <= 1} onClick={() => update((g) => setResearchGpus(g, g.researchGpus - researchStep))}>−</button>
              <button className="step-btn" aria-label="More GPUs for the AI employee" disabled={free === 0} onClick={() => update((g) => setResearchGpus(g, g.researchGpus + researchStep))}>+</button>
            </span>
            <button className="link-btn" onClick={() => update(stopResearchUse)}>Stop</button>
            {ascend !== null && <span className="small good">Improving itself: ascends in about {ascend.toLocaleString()} days at this rate</span>}
            {m.score >= SUPERINTELLIGENCE && game.aiTask !== "ml" && <span className="small warn">Put it on ML research to let it improve itself.</span>}
          </span>
        ) : (
          <button className="hq-btn ghost" disabled={!!deployWhy} title={deployWhy ?? "Run copies of it as an AI employee. Each copy works at a skill set by its intelligence."} onClick={() => update((g) => deployModel(g, m.id))}>
            Put to work on {flops(Math.min(free + game.researchGpus, tenCopies))} · skill {aiSkill(m).toFixed(aiSkill(m) < 1 ? 2 : 1)} per copy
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

/** Choose post-training methods for a base model and how far to lean towards capability or safety. */
function PostTrainPanel({ m, game, update, onClose }: { m: Model; game: GameState; update: Props["update"]; onClose: () => void }) {
  const known = postMethods(game);
  const free = Math.max(0, freeGpus(game));
  const [methods, setMethods] = useState<string[]>(known);
  const [focus, setFocus] = useState(50);
  const [gpus, setGpus] = useState(Math.max(1, free));
  const plan: PostPlan = { methods, focus: focus / 100, gpus: Math.max(1, Math.min(free, gpus)) };
  const why = whyNotPostTrain(game, m.id, plan);
  const toggle = (id: string) => setMethods(methods.includes(id) ? methods.filter((x) => x !== id) : [...methods, id]);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal post-train" role="dialog" aria-modal="true" aria-labelledby="post-title">
        <p className="eyebrow">Post-training</p>
        <h2 id="post-title">{m.name}</h2>
        <p className="muted small">
          A base model only knows how to continue text. Post-training teaches it to follow instructions, be useful and stay safe. Basic fine-tuning is always included; every
          method you add makes it better and takes a little longer. You'll see the result when it's done.
        </p>
        <h4 className="sub-head">Methods</h4>
        {known.length === 0 ? (
          <p className="muted small">No methods discovered yet. Research ML and alignment to find some, like instruction tuning or learning from human feedback.</p>
        ) : (
          <div className="algo-pick">
            {known.map((id) => {
              const a = ALGORITHM_BY_ID[id];
              const on = methods.includes(id);
              return (
                <button key={id} type="button" className={`algo-btn ${on ? "is-on" : ""}`} aria-pressed={on} title={describeAlgorithm(a)} onClick={() => toggle(id)}>
                  {a.name}
                </button>
              );
            })}
          </div>
        )}
        <label className="post-focus">
          <span>
            Lean towards <strong>{focus < 40 ? "safety" : focus > 60 ? "capability" : "a balance"}</strong>
          </span>
          <span className="focus-row">
            <span className="small muted">Safety</span>
            <input id="post-focus" type="range" min={0} max={100} step={5} value={focus} onChange={(e) => setFocus(Number(e.target.value))} />
            <span className="small muted">Capability</span>
          </span>
        </label>
        <label>
          <span>Compute <strong>{flops(plan.gpus)} of {flops(free)} free</strong></span>
          <input type="range" min={1} max={Math.max(1, free)} value={plan.gpus} onChange={(e) => setGpus(Number(e.target.value))} />
        </label>
        <p className="small">
          Takes {postDays(m, plan).toLocaleString()} days · power bill {money(postCost(game, m, plan))}
        </p>
        {why && <span className="why small">{why}</span>}
        <div className="modal-actions">
          <button className="link-btn" onClick={onClose}>Cancel</button>
          <button
            id="start-post"
            className="primary-btn"
            disabled={!!why}
            onClick={() => {
              update((g) => startPostTraining(g, m.id, plan));
              onClose();
            }}
          >
            Start post-training
          </button>
        </div>
      </section>
    </div>
  );
}
