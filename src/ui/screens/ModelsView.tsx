import { HoldButton } from "../components/HoldButton";
import { certifyCost, certifyModel, setPrice, whyNotCertify } from "../../engine/strategy";
import { useState } from "react";
import { TalentSlot } from "../components/TalentSlot";
import { FARM_BY_KIND, FARM_SITES, FARMS } from "../../content/farms";
import { RACK_SLOTS } from "../../content/buildings";
import { GPU_DAYS_PER_TB, GRID_NAME, MODEL_SIZES } from "../../content/funding";
import { ALGORITHM_BY_ID, FIELD_NAMES } from "../../content/algorithms";
import { CHIP_GENS, chipGenAt } from "../../content/chips";
import { SUPERINTELLIGENCE, toIq } from "../../content/difficulty";
import {
  alignLevel,
  alignmentTestCost,
  describeAlgorithm,
  canPredict,
  postCost,
  postDays,
  postDaysEquation,
  postMethods,
  preAlgorithms,
  SCORE_SPREAD,
  startPostTraining,
  testAlignment,
  whyNotPostTrain,
  whyNotTestAlignment,
  type PostPlan,
  distillSizes,
  fieldOpen,
  PROTOCOLS,
  protocolCost,
  protocolDays,
  roundGain,
  startProtocol,
  whyNotProtocol,
  type Protocol,
  deployModel,
  estimateScore,
  freeGpus,
  incidentChanceMonthly,
  aiCopies,
  aiEffort,
  aiSkill,
  daysToAscend,
  gpusForCopies,
  iqText,
  setAiGpus,
  setResearchers,
  researchEffort,
  researcherCount,
  idleResearchers,
  AI_APTITUDE,
  AI_FIELDS,
  type AiField,
  stopResearchUse,
  modelDemand,
  modelUserGoal,
  priceTier,
  retention,
  modelProfit,
  modelServed,
  gpusToServe,
  revenuePerUser,
  usersPerGpu,
  setServing,
  setAutoServe,
  whyNotRelease,
  type Model,
  gpuPower,
  gpuPrice,
  hasOwnPower,
  misalignRisk,
  mlLevel,
  planCost,
  planDays,
  planDaysEquation,
  usersEquation,
  powerPrice,
  releaseModel,
  marketModels,
  startTraining,
  visibleRivals,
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
  sellGpus,
  gpuSaleValue,
  whyNotSwapGpus,
  whyNotDeploy,
  whyNotTrain,
  type GameState,
  type TrainingPlan,
  DATA_TIME_EXPONENT, gatherTbPerDay, setGatherers } from "../../engine/game";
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

/**
 * The training run window: start a pretraining run, or post-train any model you have. In the campus side panel
 * (`side`) it is a panel with two tabs, Pretraining run and Post-training, instead of a window with both side by side.
 */
export function TrainWindow({ game, update, onClose, side = false }: Props & { onClose: () => void; side?: boolean }) {
  const [tab, setTab] = useState<"pre" | "post">("pre");
  const [size, setSize] = useDraft("size");
  const [gpuPick, setGpuPick] = useDraft("gpuPick"); // null = all
  const [dataPick, setDataPick] = useDraft("dataPick"); // null = about 45 days' worth
  const passes = 1; // passes over the data are off for now: always one
  const [algosOff, setAlgosOff] = useDraft("algosOff"); // algorithms left out; new discoveries start in
  const [postFor, setPostFor] = useState<number | null>(null);
  const run = game.training;
  const maxData = Math.max(1, Math.floor(game.data));
  const known = preAlgorithms(game);
  const free = Math.max(0, freeGpus(game));
  const gpus = Math.max(1, Math.min(free, gpuPick ?? free));
  // Until the player picks, use as much data as fits in about 45 days of training.
  const sizeMult = MODEL_SIZES.find((m) => m.id === size)?.computeMult ?? 1;
  const work45 = (45 * gpus) / (sizeMult * passes * GPU_DAYS_PER_TB);
  const data45 = Math.floor(work45 <= 1 ? work45 : work45 ** (1 / DATA_TIME_EXPONENT)); // undoes dataWork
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
  const postModel = game.models.find((m) => m.id === postFor);
  if (postModel) return <PostTrainPanel m={postModel} game={game} update={update} onClose={() => setPostFor(null)} inline={side} />;

  const pre = (
        <>
          <TalentSlot game={game} update={update} task="training" label="model training" auto />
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
                      disabled={game.gpus < m.minCompute}
                      title={`${m.params} parameters. Needs at least ${flops(m.minCompute)} of compute`}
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
              <dl className="rate-list plan-summary">
                <div title={planDaysEquation(game, plan)} style={{ cursor: "help" }}><dt>Takes</dt><dd>{planDays(game, plan).toLocaleString()} days</dd></div>
                <div><dt>Power bill</dt><dd>{money(planCost(game, plan))}</dd></div>
                <div>
                  <dt>Intelligence</dt>
                  <dd>{canPredict(game) ? `${iqText(est * (1 - SCORE_SPREAD))} to ${iqText(est * (1 + SCORE_SPREAD))}` : "Unknown until it's done"}</dd>
                </div>
                <div><dt>Misalignment risk</dt><dd className={risk > 0.25 ? "why" : ""}>{Math.round(risk * 100)}%</dd></div>
              </dl>
              <button id="start-training" className="hq-btn" disabled={!!why} onClick={() => update((g) => startTraining(g, plan))}>
                <span title={planDaysEquation(game, plan)}>Train · {planDays(game, plan)} days</span> · {money(planCost(game, plan))}
              </button>
              {why && <span className="why small">{why}</span>}
            </div>
          )}
          <dl className="rate-list">
            <div><dt>ML level / alignment level</dt><dd>{mlLevel(game)} / {alignLevel(game)}</dd></div>
          </dl>
        </>
  );
  const post = (
        <>
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Finish a pretraining run first.</p>
          ) : (
            <ul className="farm-list owned">
              {game.models.map((m) => {
                const left = postMethods(game, m);
                const can = m.stage === "base" || left.length > 0 || (Object.keys(PROTOCOLS) as Protocol[]).some((p) => game.algorithms.includes(PROTOCOLS[p].skill));
                return (
                  <li key={m.id}>
                    <span>
                      <strong>{m.name}</strong> <span className="muted small mono">{iqText(m.score)}</span>
                      <br />
                      <span className="muted small">
                        {m.stage === "base" ? "Base model" : `Post-trained${m.post.length ? ` with ${m.post.map((id) => ALGORITHM_BY_ID[id]?.name).filter(Boolean).join(", ")}` : ""}`}
                        {m.rounds > 0 ? ` · ${m.rounds} more ${m.rounds === 1 ? "round" : "rounds"}` : ""}
                        {m.quantized ? " · quantized" : ""}
                        {m.released ? " · released" : ""}
                      </span>
                    </span>
                    <button
                      id={`post-${m.id}`}
                      className="hq-btn ghost small-btn"
                      disabled={!can || !!run}
                      title={!can ? "No new methods to teach it. Discover more in Skills." : run ? "Wait for the current run to finish." : "Choose how to train it"}
                      onClick={() => setPostFor(m.id)}
                    >
                      Post-train
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
  );

  if (side)
    return (
      <section className="side-card train-side" aria-label="Train a model">
        <p className="eyebrow">AI models</p>
        <h3>Train a model</h3>
        <div className="train-tabs" role="tablist">
          <button id="train-tab-pre" role="tab" aria-selected={tab === "pre"} className={`train-tab ${tab === "pre" ? "is-on" : ""}`} onClick={() => setTab("pre")}>Pretraining run</button>
          <button id="train-tab-post" role="tab" aria-selected={tab === "post"} className={`train-tab ${tab === "post" ? "is-on" : ""}`} onClick={() => setTab("post")}>Post-training</button>
        </div>
        <div role="tabpanel">{tab === "pre" ? pre : post}</div>
      </section>
    );

  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="train-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">AI models</p>
            <h2 id="train-title">Train a model</h2>
          </div>
          <button id="train-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <div className="pv-grid">
          <section className="side-card"><h3>Pretraining run</h3>{pre}</section>
          <section className="side-card"><h3>Post-training</h3>{post}</section>
        </div>
      </section>
    </div>
  );
}

/** The deploy window: release models to the public, and put one to work on your own research. */
export function DeployWindow({ game, update, onClose }: Props & { onClose: () => void }) {
  const [info, setInfo] = useState<InfoTarget>(null);
  const market = marketModels(game);
  const topRival = market.find((m) => !m.mine);
  if (info) return <ModelInfo {...info} onClose={() => setInfo(null)} />;
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="deploy-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">AI models</p>
            <h2 id="deploy-title">Deploy a model</h2>
          </div>
          <button id="deploy-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <section className="side-card">
          <h3>Release to the public</h3>
          <TalentSlot game={game} update={update} task="alignment" label="alignment (for alignment tests)" auto />
          {game.models.length === 0 ? (
            <p className="muted small">No models yet. Train one first, then release it so investors can see it.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th>Model</th><th>Intelligence</th><th>Alignment</th><th>Users</th><th>Profit/day</th><th /></tr>
              </thead>
              <tbody>
                {game.models.map((m) => (
                  <ModelRow key={m.id} m={m} game={game} update={update} onInfo={() => setInfo({ name: m.name, owner: game.companyName, score: m.score })} />
                ))}
              </tbody>
            </table>
          )}
          <p className="muted small">
            To release a model, set aside compute to serve it. Most users go to the smartest model on the market, so a better rival model takes most of yours. Each user brings
            in about 3 cents a day, minus the power. Investors only look at released models. Alignment is the chance a model doesn't do something dangerous in public.
            {topRival && ` The smartest rival model is ${topRival.name} from ${topRival.owner}, at intelligence ${iqText(topRival.score)}.`}
          </p>
        </section>
      </section>
    </div>
  );
}

const tbDay = (n: number) => (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));

/** The Research operation (at Headquarters or a Research Lab): put researchers on each skill or on getting data, and your own AI on research. */
export function ResearchWindow({ game, update, onClose }: Props & { onClose: () => void }) {
  const total = researcherCount(game);
  const idle = idleResearchers(game);
  const FIELD_NAME: Record<AiField, string> = { ...FIELD_NAMES, ml: "Machine learning" };
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="research-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Operations</p>
            <h2 id="research-title">Research</h2>
          </div>
          <button id="research-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <section className="side-card" id="research-people">
          <h3>Researchers</h3>
          <p className="muted small">
            {total === 0
              ? "No researchers yet. Hire them at your headquarters or a Research Lab."
              : `${total} ${total === 1 ? "researcher" : "researchers"}${idle > 0 ? `, ${idle} on nothing` : ""}. Each earns points in the skill you put them on; on Machine learning and Alignment they also raise your ML and alignment levels.`}
          </p>
          {total > 0 && (
            <ul className="farm-list owned">
              {AI_FIELDS.filter((f) => fieldOpen(game, f)).map((f) => {
                const n = game.researchSplit?.[f] ?? 0;
                return (
                  <li key={f}>
                    <span>
                      {FIELD_NAME[f]}
                      <br />
                      <span className="muted small">+{researchEffort(game, f).toFixed(1)} effort</span>
                    </span>
                    <span className="stepper">
                      <button className="step-btn step-word" aria-label={`No researchers on ${FIELD_NAME[f]}`} disabled={n <= 0} onClick={() => update((g) => setResearchers(g, f, 0))}>0</button>
                      <HoldButton id={`res-less-${f}`} aria-label={`Fewer researchers on ${FIELD_NAME[f]}`} disabled={n <= 0} onStep={() => update((g) => setResearchers(g, f, (g.researchSplit?.[f] ?? 0) - 1))}>−</HoldButton>
                      <span className="mono small">{n}</span>
                      <HoldButton id={`res-more-${f}`} aria-label={`More researchers on ${FIELD_NAME[f]}`} disabled={idle === 0} onStep={() => update((g) => setResearchers(g, f, (g.researchSplit?.[f] ?? 0) + 1))}>+</HoldButton>
                      <button className="step-btn step-word" aria-label={`Every free researcher on ${FIELD_NAME[f]}`} disabled={idle === 0} onClick={() => update((g) => setResearchers(g, f, Infinity))}>Max</button>
                    </span>
                  </li>
                );
              })}
              <li key="gather">
                <span>
                  Getting data
                  <br />
                  <span className="muted small">+{tbDay(gatherTbPerDay(game))} TB of training data a day</span>
                </span>
                <span className="stepper">
                  <button className="step-btn step-word" aria-label="No researchers getting data" disabled={(game.dataGatherers ?? 0) <= 0} onClick={() => update((g) => setGatherers(g, 0))}>0</button>
                  <HoldButton id="res-less-gather" aria-label="Fewer researchers getting data" disabled={(game.dataGatherers ?? 0) <= 0} onStep={() => update((g) => setGatherers(g, (g.dataGatherers ?? 0) - 1))}>−</HoldButton>
                  <span className="mono small">{game.dataGatherers ?? 0}</span>
                  <HoldButton id="res-more-gather" aria-label="More researchers getting data" disabled={idle === 0} onStep={() => update((g) => setGatherers(g, (g.dataGatherers ?? 0) + 1))}>+</HoldButton>
                  <button className="step-btn step-word" aria-label="Every free researcher getting data" disabled={idle === 0} onClick={() => update((g) => setGatherers(g, Infinity))}>Max</button>
                </span>
              </li>
            </ul>
          )}
        </section>
        <ResearchUse game={game} update={update} />
      </section>
    </div>
  );
}

/** Run copies of one of your models on ML, alignment and security research. */
function ResearchUse({ game, update }: Props) {
  const on = game.models.find((m) => m.id === game.deployedModelId) ?? null;
  const [pick, setPick] = useState<number | null>(null);
  const chosen = game.models.find((m) => m.id === (pick ?? on?.id ?? game.models[0]?.id)) ?? null;
  const free = Math.max(0, freeGpus(game));
  const ascend = daysToAscend(game);
  const FIELD_NAME: Record<AiField, string> = { ...FIELD_NAMES, ml: "ML research" };
  const deployWhy = chosen ? whyNotDeploy(game, chosen.id) : "No models yet.";
  return (
    <section className="side-card" id="research-use">
      <h3>Your AI on research</h3>
      <p className="muted small">Copies of one of your models work alongside your researchers, as skilled as its intelligence allows. More compute runs more copies.</p>
      {game.models.length === 0 ? (
        <p className="muted small">No models yet.</p>
      ) : (
        <div className="btn-row">
          <select id="research-model" className="assign-select" value={chosen?.id ?? ""} aria-label="Model for research" onChange={(e) => setPick(Number(e.target.value))}>
            {game.models.map((m) => (
              <option key={m.id} value={m.id}>{m.name} · intelligence {iqText(m.score)}</option>
            ))}
          </select>
          {chosen && on?.id !== chosen.id && (
            <button id="use-research" className="hq-btn ghost small-btn" disabled={!!deployWhy} title={deployWhy ?? undefined} onClick={() => update((g) => deployModel(g, chosen.id))}>
              {on ? `Switch to ${chosen.name}` : `Use ${chosen.name}`}
            </button>
          )}
          {on && (
            <button id="stop-research" className="link-btn" onClick={() => update(stopResearchUse)}>
              Stop
            </button>
          )}
        </div>
      )}
      {on && (
        <>
          <p className="small">
            <strong>{on.name}</strong> is doing research: skill {aiSkill(on).toFixed(aiSkill(on) < 1 ? 2 : 1)} per copy.
          </p>
          <ul className="farm-list owned">
            {AI_FIELDS.filter((f) => fieldOpen(game, f)).map((f) => {
              const step = Math.max(1, Math.round(Math.max(game.aiSplit[f], gpusForCopies(game, on)) / 10));
              return (
                <li key={f}>
                  <span>
                    {FIELD_NAME[f]}
                    <br />
                    <span className="muted small">
                      {fmtUsers(aiCopies(game, f))} copies · +{aiEffort(game, f).toFixed(1)} effort · {AI_APTITUDE[f] === 1 ? "as good as at ML" : `${Math.round(AI_APTITUDE[f] * 100)}% as good as at ML`}
                    </span>
                  </span>
                  <span className="stepper">
                    <button className="step-btn step-word" aria-label={`No compute on ${FIELD_NAME[f]}`} disabled={game.aiSplit[f] <= 0} onClick={() => update((g) => setAiGpus(g, f, 0))}>0</button>
                    <HoldButton id={`ai-less-${f}`} aria-label={`Less compute on ${FIELD_NAME[f]}`} disabled={game.aiSplit[f] <= 0} onStep={() => update((g) => setAiGpus(g, f, g.aiSplit[f] - step))}>−</HoldButton>
                    <span className="mono small">{flops(game.aiSplit[f])}</span>
                    <HoldButton id={`ai-more-${f}`} aria-label={`More compute on ${FIELD_NAME[f]}`} disabled={free === 0} onStep={() => update((g) => setAiGpus(g, f, g.aiSplit[f] + step))}>+</HoldButton>
                    <button className="step-btn step-word" aria-label={`All free compute on ${FIELD_NAME[f]}`} disabled={free === 0} onClick={() => update((g) => setAiGpus(g, f, Infinity))}>Max</button>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="muted small">{flops(free)} free. Power for this compute is billed monthly.</p>
          {ascend !== null && <span className="small good">A model in self-improvement ascends in about {ascend.toLocaleString()} days at this rate</span>}
          {on.score >= SUPERINTELLIGENCE && !game.algorithms.includes("rsi") && <span className="small warn">Learn Recursive self-improvement in Machine learning to let it improve itself.</span>}
        </>
      )}
    </section>
  );
}

/** Your compute, GPUs and data centers, for the Campus overview (the body of its card). */
export function ComputeCard({ game, update, onOpen }: Props & { onOpen: (facilityId: number) => void }) {
  const chip = CHIP_GENS[chipGenAt(game.date)];
  const swapN = Math.min(oldChips(game), Math.max(8, Math.round(chipCount(game) / 4)), Math.floor(game.chipsLeft));
  const free = Math.max(0, freeGpus(game));
  return (
    <>
      <dl className="rate-list">
        <div><dt>Your compute</dt><dd>{flops(game.gpus)}</dd></div>
        <div><dt>Free compute</dt><dd>{flops(free)}</dd></div>
        {game.researchGpus > 0 && <div><dt>Running your model on research</dt><dd>{flops(game.researchGpus)}</dd></div>}
        <div><dt>GPUs</dt><dd>{chipCount(game).toLocaleString()} in {gpuSlots(game).toLocaleString()} slots</dd></div>
        {slotsComing(game) > 0 && <div><dt>Slots being built</dt><dd>{slotsComing(game).toLocaleString()}</dd></div>}
        <div><dt>Power from</dt><dd className="plain">{hasOwnPower(game) ? "Your own power plant" : GRID_NAME}</dd></div>
        <div><dt>Power per PFLOPS a day</dt><dd>{money(computePowerPrice(game) * 8)}</dd></div>
      </dl>
      <p className="small">
        Newest GPU: <strong>{chip.name}</strong> · {chip.tflops.toLocaleString()} TFLOPS · {money(chipPrice(game))} each
        {game.chipShock > 1.05 && <span className="warn"> (supply shock: ×{game.chipShock.toFixed(1)})</span>}
        <span className="muted"> · {Math.floor(game.chipsLeft).toLocaleString()} left. Buy them in a building with server racks.</span>
      </p>
      {oldChips(game) > 0 && (
        <button id="swap-gpus" className="hq-btn ghost small-btn" disabled={!!whyNotSwapGpus(game, swapN)} title={whyNotSwapGpus(game, swapN) ?? "Old GPUs out, new ones in. You get more compute from the same slots."} onClick={() => update((g) => swapGpus(g, swapN))}>
          Swap {swapN.toLocaleString()} old GPUs for {chip.name}s · {money(swapN * chipPrice(game))}
        </button>
      )}
      {game.chips.length > 0 && (
        <ul className="farm-list owned chip-list">
          {game.chips.map((c, i) => ({ c, i })).sort((x, y) => y.c.gen - x.c.gen).map(({ c, i }) => {
            const part = Math.max(1, Math.round(c.count / 4));
            return (
              <li key={i}>
                <span>{c.count.toLocaleString()} × {CHIP_GENS[c.gen].name}</span>
                <span className="muted small">{flops(c.count * CHIP_GENS[c.gen].power * (c.boost ?? 1))}</span>
                <span className="chip-sell">
                  {part < c.count && (
                    <button id={`sell-gpus-${i}`} className="hq-btn ghost small-btn" title="Half of what they cost you" onClick={() => update((g) => sellGpus(g, i, part))}>
                      Sell {part.toLocaleString()} · {money(gpuSaleValue(game, i, part))}
                    </button>
                  )}
                  <button id={`sell-all-gpus-${i}`} className="hq-btn ghost small-btn" title="Half of what they cost you" onClick={() => update((g) => sellGpus(g, i, c.count))}>
                    Sell all · {money(gpuSaleValue(game, i, c.count))}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {game.farms.length > 0 && (
        <>
          <h4 className="sub-head">Your data centers</h4>
          <ul className="farm-list owned">
            {game.farms.map((f) => (
              <li key={f.id}>
                <span>
                  {FARM_BY_KIND[f.kind].name}
                  {f.upgrade && <span className="warn small"> · upgrading, {f.upgrade.daysLeft} days</span>}
                  <br />
                  <span className={`small ${f.daysLeft ? "warn" : "muted"}`}>{f.daysLeft ? `${f.daysLeft} days to go` : `${FARM_BY_KIND[f.kind].racks.toLocaleString()} racks`}</span>
                </span>
                <button id={`open-farm-${f.id}`} className="hq-btn ghost small-btn" onClick={() => onOpen(-f.id)}>Manage</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="small">
        Data centers go on empty plots of your campus. Learn <strong>Small data centers</strong> in the Company expansion skill to build one, then each bigger size there
        to upgrade it. Open an empty plot in Campus to start.
      </p>
      <p className="muted small">
        Envy launches a faster chip about once a year, and each GPU keeps the speed it was made with, so swapping old ones out is how you grow once your racks are full. You pay
        the power bill when a run starts; a Power Plant on your campus cuts it.
      </p>
    </>
  );
}

function ModelRow({ m, game, update, onInfo }: { m: Model; game: GameState; update: Props["update"]; onInfo: () => void }) {
  const risk = incidentChanceMonthly(game, m);
  const testWhy = whyNotTestAlignment(game, m.id);
  const demand = modelDemand(game, m);
  const goal = modelUserGoal(game, m);
  const tier = priceTier(m);
  const cents = (d: number) => `${(d * 100).toFixed(1)}¢`;
  const free = Math.max(0, freeGpus(game));
  const [pick, setPick] = useState<string | null>(null); // what's typed in the box; null = what it needs
  const need = gpusToServe(game, m);
  const typed = pick === null ? Math.max(1, need) : Math.floor(Number(pick)) || 0;
  const releaseGpus = Math.min(free, typed);
  const [open, setOpen] = useState(false);
  const canOpen = game.algorithms.includes("cm_weights");
  const why = whyNotRelease(game, m.id, releaseGpus, open && canOpen);
  const certWhy = whyNotCertify(game, m.id);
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
        {m.open && <span className="badge-on">Open weights</span>}
        {m.certified && <span className="badge-on">Certified</span>}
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
        {game.algorithms.includes("tp_audits") && !m.certified && (
          <>
            <br />
            <button className="link-btn small" id={`certify-${m.id}`} disabled={!!certWhy} title={certWhy ?? "An audit on top of a passed test: it can sell to enterprise, and to the government once a law passes."} onClick={() => update((g) => certifyModel(g, m.id))}>
              Certify · {money(certifyCost(game))}
            </button>
          </>
        )}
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
            <span title={usersEquation(game, m)} style={{ cursor: "help" }}>
              {fmtUsers(m.users)} users {m.users < goal * 0.99 ? `→ ${fmtUsers(goal)}` : m.users > goal * 1.01 ? `↓ ${fmtUsers(goal)}` : ""}
            </span>
            {modelServed(game, m) < m.users * 0.99 && <span className="warn"> · serving {fmtUsers(modelServed(game, m))}</span>}
            <br />
            <span className="muted">
              {flops(m.serving)} · needs {flops(need)}
            </span>
            <br />
            <span className="muted" title={tier.detail}>
              {m.open ? "Open weights" : tier.name} · {cents(revenuePerUser(game, m))}/user a day · keeps {Math.round(retention(m) * 100)}%
            </span>
            {!m.open && game.algorithms.includes("mk_pricing") && (
              <>
                <br />
                <label className="muted">
                  Price{" "}
                  <select aria-label={`Price of ${m.name}`} value={m.price ?? 1} onChange={(e) => update((g) => setPrice(g, m.id, Number(e.target.value)))}>
                    {[0.5, 0.65, 0.8, 1, 1.25, 1.5, 2].map((x) => (
                      <option key={x} value={x}>×{x}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </>
        ) : (
          <span className="muted">
            ~{fmtUsers(demand)} users in time · {flops(need)}
            <br />
            <span title={tier.detail}>{tier.name} · {cents(revenuePerUser(game, m))} per user a day</span>
          </span>
        )}
      </td>
      <td className={`mono ${m.released && profit < 0 ? "bad" : ""}`}>{m.released ? `$${Math.round(profit).toLocaleString()}` : ""}</td>
      <td className="row-actions">
        {m.released ? (
          <span className="stepper">
            <button className="step-btn step-word" aria-label="No serving GPUs" title="0: take it offline" disabled={m.serving === 0 || !!m.autoServe} onClick={() => update((g) => setServing(g, m.id, 0))}>0</button>
            <HoldButton aria-label="Fewer serving GPUs" disabled={m.serving === 0 || !!m.autoServe} onStep={() => update((g) => setServing(g, m.id, (g.models.find((x) => x.id === m.id)?.serving ?? 0) - step))}>−</HoldButton>
            <span className="mono small">{flops(m.serving)}</span>
            <HoldButton aria-label="More serving GPUs" disabled={free === 0 || !!m.autoServe} onStep={() => update((g) => setServing(g, m.id, (g.models.find((x) => x.id === m.id)?.serving ?? 0) + step))}>+</HoldButton>
            <button className="step-btn step-word" aria-label="All free GPUs" title="Max: every free GPU" disabled={free === 0 || !!m.autoServe} onClick={() => update((g) => setServing(g, m.id, Infinity))}>Max</button>
            <label className="small muted" title="Every day, give it exactly the compute its users need: free compute when it needs more, and back to the pool when it needs less.">
              <input type="checkbox" checked={!!m.autoServe} onChange={(e) => update((g) => setAutoServe(g, m.id, e.target.checked))} /> Auto
            </label>
          </span>
        ) : (
          <span className="release-box">
            <input type="range" min={1} max={Math.max(1, free)} value={releaseGpus} aria-label="Compute to serve it" onChange={(e) => setPick(e.target.value)} />
            {canOpen && (
              <label className="small muted" title="Open weights: anyone can use it for free. It earns little, sets a price floor for closed models, and wins developers.">
                <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Open weights
              </label>
            )}
            <button className="hq-btn ghost" id={`release-${m.id}`} disabled={!!why} title={why ?? "Release it to the public"} onClick={() => update((g) => releaseModel(g, m.id, releaseGpus, open && canOpen))}>
              Release on {flops(releaseGpus)}
            </button>
          </span>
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
function PostTrainPanel({ m, game, update, onClose, inline = false }: { m: Model; game: GameState; update: Props["update"]; onClose: () => void; inline?: boolean }) {
  const known = postMethods(game, m);
  const free = Math.max(0, freeGpus(game));
  const [methods, setMethods] = useState<string[]>(known);
  const [focus, setFocus] = useState(50);
  const [gpus, setGpus] = useState(Math.max(1, free));
  const plan: PostPlan = { methods, focus: focus / 100, gpus: Math.max(1, Math.min(free, gpus)) };
  const why = whyNotPostTrain(game, m.id, plan);
  const toggle = (id: string) => setMethods(methods.includes(id) ? methods.filter((x) => x !== id) : [...methods, id]);
  const body = (
    <>
        {inline && <button id="post-back" className="link-btn" onClick={onClose}>← Post-training</button>}
        <p className="eyebrow">Post-training</p>
        <h2 id="post-title">{m.name}</h2>
        <TalentSlot game={game} update={update} task="training" label="model training" auto />
        <p className="muted small">
          {m.stage === "base"
            ? "A base model only knows how to continue text. Post-training with reinforcement learning teaches it to follow instructions, be useful and stay safe. Every method you add makes it better and takes a little longer."
            : "This model is already post-trained. Another round teaches it the methods it hasn't had yet."}{" "}
          You'll see the result when it's done.
        </p>
        <h4 className="sub-head">Methods</h4>
        {known.length === 0 ? (
          <p className="muted small">No new methods to add. Research ML and alignment to find some, like instruction tuning or learning from human feedback.</p>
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
          <span title={postDaysEquation(m, plan)} style={{ cursor: "help" }}>Takes {postDays(m, plan).toLocaleString()} days</span> · power bill {money(postCost(game, m, plan))}
        </p>
        {why && <span className="why small">{why}</span>}
        <Protocols m={m} game={game} update={update} gpus={plan.gpus} onDone={onClose} />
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
    </>
  );
  if (inline) return <section className="side-card train-side post-train">{body}</section>;
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal post-train" role="dialog" aria-modal="true" aria-labelledby="post-title">{body}</section>
    </div>
  );
}

/** Other kinds of training that skills unlock: more rounds, alignment post-training, distillation and quantization. */
function Protocols({ m, game, update, gpus, onDone }: { m: Model; game: GameState; update: Props["update"]; gpus: number; onDone: () => void }) {
  const sizes = distillSizes(m);
  const [size, setSize] = useState(sizes[sizes.length - 1] ?? "s");
  const known = (Object.keys(PROTOCOLS) as Protocol[]).filter((p) => game.algorithms.includes(PROTOCOLS[p].skill));
  if (!known.length)
    return <p className="muted small">Skills in Machine learning and Alignment can unlock other kinds of training here, like distillation or alignment post-training.</p>;
  return (
    <>
      <h4 className="sub-head">Other kinds of training</h4>
      <ul className="farm-list protocol-list">
        {known.map((p) => {
          const sz = p === "distill" ? size : undefined;
          const why = whyNotProtocol(game, m.id, p, gpus, sz);
          const extra = p === "round" ? ` Next round: about +${Math.round(roundGain(m) * 100 * 10) / 10}% intelligence.` : "";
          return (
            <li key={p}>
              <span>
                <strong>{PROTOCOLS[p].name}</strong>
                <br />
                <span className="muted small">{PROTOCOLS[p].description}{extra}</span>
                {p === "distill" && sizes.length > 0 && (
                  <span className="seg protocol-sizes" role="radiogroup" aria-label="Student size">
                    {sizes.map((id) => (
                      <button key={id} role="radio" aria-checked={id === size} className={`seg-btn ${id === size ? "is-on" : ""}`} onClick={() => setSize(id)}>
                        {SIZE_NAME[id]}
                      </button>
                    ))}
                  </span>
                )}
                {why && <span className="why small"> {why}</span>}
              </span>
              <button
                id={`protocol-${p}`}
                className="hq-btn ghost small-btn"
                disabled={!!why}
                onClick={() => {
                  update((g) => startProtocol(g, m.id, p, gpus, sz));
                  onDone();
                }}
              >
                {protocolDays(m, p, gpus, sz)} days · {money(protocolCost(game, m, p, sz))}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
