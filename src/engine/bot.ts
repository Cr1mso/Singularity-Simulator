// An AI player for a lab. Not a language model: a plain strategy with a handful of knobs (a "brain"), the same
// moves a person can make, and nothing else. The knobs are tuned by self-play (scripts/train-bots.ts): labs with
// different brains play whole games against each other, the winners' brains are kept and varied, and the
// losers' are dropped. Easy, medium and hard are brains from early, middle and late in that training.
import { ALGORITHMS } from "../content/algorithms";
import { BUILDINGS, type BuildingType } from "../content/buildings";
import { abilitiesOf, TALENT_ON } from "../content/elites";
import type { TaskId } from "../content/tasks";
import { ROLES } from "../content/roles";
import {
  aligningJob,
  driftDanger,
  inRsi,
  isAgi,
  setRsiGpus,
  startAlign,
  startRsi,
  stopRsi,
  whyNotAlign,
  whyNotRsi,
  labsLeft,
  labScore,
  buildRobotFactory,
  whyNotRobotFactory,
  ROBOT_FACTORY_COST,
  ROBOTS_FOR_GOV,
  startWar,
  whyNotWar,
  warChance,
  startBio,
  whyNotBio,
  releaseVirus,
  whyNotRelease as whyNotReleaseVirus,
  releaseGoo,
  whyNotGoo,
  startMatrix,
  whyNotMatrix,
  matrixCost,
} from "./agi";
import { FRONTIER_LABS } from "../content/buildings";
import { LAWS, type LawId } from "../content/laws";
import {
  acquireCost,
  acquireLab,
  billCost,
  briefCost,
  briefGovernment,
  buyStake,
  certifyCost,
  certifyModel,
  contactCost,
  contactOp,
  dealCost,
  distributionDeal,
  evidenceOn,
  knownCharter,
  lawOn,
  labTargets,
  lobbyBill,
  lobbyCost,
  paperCost,
  proposeBill,
  publishResearch,
  releaseDataset,
  selfId,
  setCharter,
  setPrice,
  stakeCost,
  startPriceWar,
  tipLab,
  whyNotAcquire,
  whyNotBrief,
  whyNotBuyStake,
  whyNotCertify,
  whyNotContact,
  whyNotDeal,
  whyNotLobby,
  whyNotPriceWar,
  whyNotPropose,
  whyNotPublish,
  whyNotReleaseDataset,
  whyNotSetPrice,
  whyNotTip,
  type ContactOp,
} from "./strategy";
import {
  acceptOffer,
  bestModel,
  build,
  buyFarm,
  farmUpgradeCost,
  buyGpus,
  buyLand,
  landPrice,
  whyNotBuyLand,
  buyRack,
  campaignBudgets,
  campaignLeads,
  chipPrice,
  currentOffer,
  deployModel,
  effort,
  facilities,
  freeGpus,
  freeMarketingStaff,
  freeSlots,
  testAlignment,
  whyNotTestAlignment,
  incidentChance,
  startProtocol,
  whyNotProtocol,
  buyCampus,
  whyNotBuyCampus,
  bribeAgent,
  reconAgent,
  whyNotBribe,
  whyNotReconAgent,
  hostFundEvent,
  whyNotFundEvent,
  getData,
  gpusToServe,
  hireCandidate,
  hireRole,
  roleHireCost,
  roleSalary,
  incorporate,
  lendElite,
  marketingOpen,
  maxHire,
  monthlyCosts,
  planCompute,
  planCost,
  planDays,
  estimateScore,
  postCost,
  postMethods,
  preAlgorithms,
  setAiGpus,
  setResearchers,
  idleResearchers,
  researcherCount,
  setServing,
  startCampaign,
  startScrape,
  scrapeLeads,
  changeScrape,
  dataStaff,
  stopCampaign,
  smearTargets,
  startPostTraining,
  startTraining,
  unlockAlgorithm,
  unlockCost,
  upgradeBuilding,
  upgradeFarm,
  whyNotAcceptOffer,
  whyNotBuild,
  whyNotBuyFarm,
  whyNotBuyGpus,
  whyNotCampaign,
  whyNotGetData,
  whyNotHireCandidate,
  whyNotPlot,
  whyNotRelease,
  whyNotTrain,
  whyNotUnlock,
  whyNotUpgradeBuilding,
  whyNotUpgradeFarm,
  releaseModel,
  campusGrid,
  DATA_SOURCES,
  dataSourceCost,
  type CampaignKind,
  type GameState,
  type Model,
  type TrainingPlan,
} from "./game";
import { MODEL_SIZES } from "../content/funding";
import { BOT_STYLES, type BotStyle, type BotStyleId } from "../content/botStyles";
import { hostRecruitEvent, whyNotRecruitEvent, RECRUIT_EVENT_COST, testAlignment as runAlignmentTest, hasUnlock } from "./game";

/** The kinds of work a bot hires people for. */
export const BOT_TASKS = ["ml", "training", "data", "alignment", "pr", "fundraising", "security"] as const;
export type BotTask = (typeof BOT_TASKS)[number];

/** A brain: the knobs that make one AI player different from another. */
export interface Brain {
  reserveMonths: number; // months of losses it keeps in the bank before spending on growth (3–36)
  gpuShare: number; // share of spare cash that goes to compute rather than people and buildings (0–1)
  mix: Record<BotTask, number>; // how it splits its hiring between kinds of work
  trainDays: number; // how long a training run it's willing to wait for (15–240)
  dataBuy: number; // how readily it pays for data (0–1)
  releaseMargin: number; // how much smarter a model must be than its last release before it bothers releasing it (0–0.5)
  postTrain: number; // how readily it post-trains before releasing (0–1)
  focus: number; // post-training focus: 0 all safety, 1 all capability
  aiResearch: number; // share of free compute it lets its own AI do research with (0–1)
  marketing: number; // how much it spends on campaigns (0–1)
  safety: number; // how much harm it puts up with before alignment post-training, and how early it re-aligns an AGI (0–1)
  thinkEvery: number; // days between decisions (1–14): slower brains react slower
  style?: BotStyleId; // its play style in Vanilla (content/botStyles.ts); none plays the plain trained brain
}

/** A trained brain bent to a play style, with every knob nudged up to 15% either way so no two labs match. */
export function styleBrain(base: Brain, style: BotStyleId, seed: number): Brain {
  let x = seed % 2147483647 || 1;
  const jitter = () => {
    x = (x * 48271) % 2147483647;
    return 0.85 + 0.3 * (x / 2147483647);
  };
  const st = BOT_STYLES[style];
  const out: Brain = { ...base, mix: { ...base.mix }, style };
  for (const k of Object.keys(BRAIN_RANGES) as (keyof typeof BRAIN_RANGES)[]) {
    if (k === "thinkEvery") continue;
    const [lo, hi] = BRAIN_RANGES[k];
    out[k] = Math.max(lo, Math.min(hi, ((st.knobs[k as keyof BotStyle["knobs"]] ?? base[k]) as number) * jitter()));
  }
  for (const t of BOT_TASKS) out.mix[t] = base.mix[t] * (st.mix[t] ?? 1) * jitter();
  return out;
}

function styleOf(b: Brain): BotStyle | null {
  return b.style ? BOT_STYLES[b.style] ?? null : null;
}

/** Ranges for each knob, for random brains and for mutation. */
export const BRAIN_RANGES: Record<Exclude<keyof Brain, "mix" | "style">, [number, number]> = {
  reserveMonths: [3, 36],
  gpuShare: [0, 1],
  trainDays: [15, 240],
  dataBuy: [0, 1],
  releaseMargin: [0, 0.5],
  postTrain: [0, 1],
  focus: [0, 1],
  aiResearch: [0, 1],
  marketing: [0, 1],
  safety: [0, 1],
  thinkEvery: [1, 14],
};

/** Days since the start, for deciding when a bot thinks. */
function dayNumber(date: string): number {
  return Math.floor(Date.parse(date) / 86_400_000);
}

/** A day for a bot: on its thinking days, it looks at its lab and makes its moves. */
export function botDay(state: GameState, brain: Brain): GameState {
  if (state.gameOver) return state;
  let s: GameState = state.popups.length ? { ...state, popups: [] } : state; // bots don't read their mail
  const every = Math.max(1, Math.round(brain.thinkEvery));
  if (dayNumber(s.date) % every !== 0) return s;
  s = organize(s);
  s = charter(s, brain);
  s = austerity(s, brain);
  s = feds(s);
  s = fundraise(s);
  s = research(s, brain);
  s = models(s, brain);
  s = data(s, brain);
  s = grow(s, brain);
  s = talent(s, brain);
  s = marketing(s, brain);
  s = strategyMoves(s, brain);
  s = agi(s, brain);
  s = science(s, brain);
  return s;
}

/** What it loses a month, counting what its models earn (and never less than a quarter of its costs). */
function burn(s: GameState, extra = 0): number {
  const costs = monthlyCosts(s).total + extra;
  return Math.max(costs - s.revenueToday * 30 * 0.6, costs * 0.3); // revenue swings, so it only half trusts it
}

/** Cash it won't touch: some months of what it's losing. */
function reserve(s: GameState, b: Brain, extra = 0): number {
  // before the Series A there's little revenue to count on, so it keeps twice as much
  return burn(s, extra) * b.reserveMonths * (s.fundingStage < 2 ? 2 : 1);
}

function spare(s: GameState, b: Brain): number {
  return s.cash - reserve(s, b);
}

/** Running out of money: stop its AI's research and let people go until the money lasts a few months. */
function austerity(s: GameState, b: Brain): GameState {
  const months = s.cash / Math.max(1, burn(s));
  if (months >= Math.min(4, b.reserveMonths / 3)) return s;
  let g = s.researchGpus > 0 ? { ...s, researchGpus: 0, aiSplit: Object.fromEntries(Object.keys(s.aiSplit).map((k) => [k, 0])) as GameState["aiSplit"] } : s;
  const goes = [...g.staff].filter((p) => p.task !== "training").sort((a, x) => x.id - a.id);
  for (const p of goes) {
    if (g.cash / Math.max(1, burn(g)) >= 4 || g.staff.length <= 4) break;
    g = { ...g, staff: g.staff.filter((x) => x.id !== p.id) };
  }
  return g;
}

/** Found the company if it hasn't, so investors can invest. */
function organize(s: GameState): GameState {
  return s.incorporated ? s : incorporate(s, s.companyName);
}

/** Take any funding offer on the table. */
function fundraise(s: GameState): GameState {
  const offer = currentOffer(s);
  if ("blocked" in offer || s.raising) return s;
  let g = s;
  if (effort(g).fundraising <= 0) {
    const who = g.elites.find((id) => abilitiesOf(id).includes("fundraising"));
    if (who) g = lendElite(g, who, "fundraising");
  }
  return whyNotAcceptOffer(g) ? s : acceptOffer(g);
}

/** Spend research points: the cheapest upgrade it can take in each field, a few at a time. */
function research(s: GameState, b: Brain): GameState {
  const prefer: Partial<Record<string, number>> = { science: 3, ...(styleOf(b)?.fields ?? {}) };
  let g = s;
  // after AGI, frontier labs before any other Company expansion skill: they lead to Science
  const frontier = ["labauto", "robolab", "biolab", "physlab", "foundry"];
  for (const id of frontier) if (!whyNotUnlock(g, id)) g = unlockAlgorithm(g, id);
  const saving = !g.algorithms.includes("labauto") && g.models.some((m) => isAgi(m));
  // fundraising events first: selling a little of the company keeps the lights on between rounds
  if (!whyNotUnlock(g, "fundevents")) g = unlockAlgorithm(g, "fundevents");
  if (!whyNotUnlock(g, "aligntune")) g = unlockAlgorithm(g, "aligntune");
  for (let i = 0; i < 6; i++) {
    let best: { id: string; cost: number } | null = null;
    for (const a of ALGORITHMS) {
      if (g.algorithms.includes(a.id) || whyNotUnlock(g, a.id)) continue;
      if (saving && a.field === "buildings") continue; // saving its points for frontier labs
      // the cheapest, weighed by how much its style cares about the field
      const cost = unlockCost(a.id, g) / (prefer[a.field] ?? 1);
      if (!best || cost < best.cost) best = { id: a.id, cost };
    }
    if (!best) break;
    g = unlockAlgorithm(g, best.id);
  }
  return g;
}

/** Its best released model's intelligence (raw), or 0. */
function releasedBest(s: GameState): number {
  return bestModel(s, true)?.score ?? 0;
}

/** Training, post-training, releasing and serving. */
function models(s: GameState, b: Brain): GameState {
  let g = s;
  // serve: the best released model gets what it needs, older ones go dark once a better one is out
  const top = bestModel(g, true);
  // an older model keeps serving until the newest has more users than it
  for (const m of g.models) if (m.released && top && m.id !== top.id && m.serving > 0 && (top.users ?? 0) >= (m.users ?? 0)) g = setServing(g, m.id, 0);
  const cap = riskCap(g);
  const risk = (m: Model) => 1 - (1 - incidentChance(g, { ...m, serving: Math.max(1, m.serving) })) ** 30;
  if (top && cap !== null && risk(top) > cap) {
    if (top.serving > 0) g = setServing(g, top.id, 0);
  } else if (top) {
    // once it's big, a third of its compute stays free for training and research
    const want = Math.min(gpusToServe(g, top), g.gpus < 5000 ? Infinity : Math.floor(g.gpus * 0.65));
    const cur = g.models.find((m) => m.id === top.id)!.serving;
    if (want > cur) g = setServing(g, top.id, cur + Math.min(want - cur, Math.floor(freeGpus(g))));
    else if (want < cur * 0.8) g = setServing(g, top.id, want);
  }
  if (g.training) return g;

  // a model out there doing harm gets alignment post-training before anything else; how much harm it puts up
  // with is its safety. A new model is judged as if it already had the current one's users.
  const tolerable = Math.min(cap ?? 1, 0.05 + 0.6 * (1 - b.safety));
  const alignable = (m: Model) => m.alignment < 80 + 15 * b.safety; // past this, more alignment training barely helps and costs intelligence
  const monthlyRisk = (m: Model) => {
    const asServed = m.released ? { ...m, serving: Math.max(1, m.serving) } : { ...m, released: true, serving: top?.serving ?? 1, users: top?.users ?? 0 };
    return 1 - (1 - incidentChance(g, asServed)) ** 30;
  };
  const alignGpus = Math.floor(freeGpus(g));
  const risky = g.models.filter((m) => m.released && (m.serving > 0 || m.id === top?.id)).sort((x, y) => monthlyRisk(y) - monthlyRisk(x))[0];
  if (risky && alignGpus >= 1 && alignable(risky) && monthlyRisk(risky) > tolerable && !whyNotProtocol(g, risky.id, "align", alignGpus)) return startProtocol(g, risky.id, "align", alignGpus);

  // the newest unreleased model: post-train it, release it, or set it aside
  const fresh = g.models.filter((m) => !m.released && !m.flagged).sort((a, x) => x.score - a.score)[0];
  const bar = releasedBest(g) * (1 + b.releaseMargin);
  const style = styleOf(b);
  if (fresh && fresh.score > bar && style?.testAlignment && fresh.stage === "post" && fresh.tested === null && !whyNotTestAlignment(g, fresh.id) && g.cash > reserve(g, b) * 0.5) g = runAlignmentTest(g, fresh.id);
  if (fresh && fresh.score > bar && !g.models.find((m) => m.id === fresh.id)?.flagged) {
    const methods = postMethods(g, fresh);
    if (b.postTrain >= 0.35 && methods.length && fresh.stage !== "post") {
      const plan = { methods, focus: b.focus, gpus: Math.max(1, Math.floor(freeGpus(g))) };
      if (postCost(g, fresh, plan) < spare(g, b) + reserve(g, b) * 0.5) {
        const next = startPostTraining(g, fresh.id, plan);
        if (next !== g) return next;
      }
    }
    if (alignGpus >= 1 && alignable(fresh) && monthlyRisk(fresh) > tolerable && !whyNotProtocol(g, fresh.id, "align", alignGpus)) return startProtocol(g, fresh.id, "align", alignGpus);
    const gpus = Math.max(1, Math.min(Math.floor(freeGpus(g)), gpusToServe(g, fresh)));
    // the law wants a passed alignment test before release
    if (lawOn(g, "mandatory_evals") && g.models.find((m) => m.id === fresh.id)?.tested === null && !whyNotTestAlignment(g, fresh.id)) g = runAlignmentTest(g, fresh.id);
    // an Open lab gives its models away once donations and hosting can pay the bills
    const open = g.strat?.charter?.main === "commons" && g.algorithms.includes("cm_foundation") && g.algorithms.includes("cm_hosting") && !whyNotRelease(g, fresh.id, gpus, true);
    if (!whyNotRelease(g, fresh.id, gpus, open) && (cap === null || monthlyRisk(fresh) <= cap)) g = releaseModel(g, fresh.id, gpus, open);
  }

  // quantize what it serves, to fit twice the users on its GPUs
  const served = bestModel(g, true);
  if (style?.quantize && served && !served.quantized && served.serving > 0) {
    const gpus = Math.max(1, Math.floor(freeGpus(g) * 0.5));
    if (!whyNotProtocol(g, served.id, "quant", gpus)) return startProtocol(g, served.id, "quant", gpus);
  }

  // its own AI does research with some of the free compute
  const best = bestModel(g);
  if (best && b.aiResearch > 0.05) {
    if (g.deployedModelId !== best.id) g = deployModel(g, best.id);
    // a share of all its compute, not more: training needs the rest
    const target = Math.floor(g.gpus * b.aiResearch * 0.25);
    if (g.aiSplit.ml < target) g = setAiGpus(g, "ml", Math.min(target, g.aiSplit.ml + Math.floor(freeGpus(g) * 0.5)));
    else if (g.aiSplit.ml > target * 1.3) g = setAiGpus(g, "ml", target);
  }

  // a new pretraining run: the biggest model it can finish in the time it's willing to wait
  return pretrain(g, b);
}

function pretrain(g: GameState, b: Brain): GameState {
  const gpus = Math.floor(freeGpus(g));
  if (gpus < 1 || g.data <= 0) return g;
  const algorithms = preAlgorithms(g);
  const target = Math.max(releasedBest(g), ...g.models.map((m) => m.score)) * 1.05;
  for (let i = MODEL_SIZES.length - 1; i >= 0; i--) {
    const size = MODEL_SIZES[i];
    if (gpus < size.minCompute) continue;
    // as much data as fits in the time it'll wait, and no more than it has
    const daysPerTb = planCompute(g, { size: size.id, gpus, data: 1, passes: 1, algorithms }) / gpus;
    const fit = Math.min(g.data, Math.max(0.1, b.trainDays / Math.max(1e-9, daysPerTb)));
    const plan: TrainingPlan = { size: size.id, gpus, data: Math.round(fit * 10) / 10, passes: 1, algorithms };
    if (plan.data <= 0 || planDays(g, plan) > b.trainDays * 1.5) continue;
    if (estimateScore(g, plan) < target) continue;
    if (planCost(g, plan) > Math.max(0, spare(g, b)) + reserve(g, b) * 0.5) continue;
    if (whyNotTrain(g, plan)) continue;
    return startTraining(g, plan);
  }
  return g;
}

/** About a fifth of its researchers get training data (taken from Machine learning); the rest research. */
const GATHER_SHARE = 0.2;

/** Data: researchers on getting it, crawling (cheap, so always) and synthetic data, by appetite. */
function data(s: GameState, b: Brain): GameState {
  let g = s;
  const target = Math.floor(researcherCount(g) * GATHER_SHARE);
  const cur = g.dataGatherers ?? 0;
  if (target !== cur) {
    const free = idleResearchers(g);
    const fromMl = Math.max(0, Math.min(g.researchSplit.ml, target - cur - free));
    const ml = g.researchSplit.ml - fromMl + Math.max(0, cur - target); // any let go from data go back to Machine learning
    g = { ...g, researchSplit: { ...g.researchSplit, ml }, dataGatherers: target > cur ? cur + Math.min(target - cur, free + fromMl) : target };
  }
  // scraping runs by itself with every data engineer
  for (const src of DATA_SOURCES) {
    if (whyNotGetData(g, src.id)) continue;
    const cost = dataSourceCost(g, src.id);
    if (src.id !== "crawl" && cost > spare(g, b) * b.dataBuy * 0.5) continue;
    g = getData(g, src.id);
  }
  return g;
}

/** Where a kind of work is done, for building more room. */
const HOME: Record<BotTask, BuildingType> = {
  ml: "ml_lab",
  alignment: "ml_lab",
  training: "ml_lab",
  data: "ml_lab", // data engineers work in data centers: see makeRoom
  pr: "marketing_pod",
  fundraising: "marketing_pod",
  security: "ml_lab",
};

/** A free plot on any campus, or null. */
function freePlot(s: GameState): { campus: number; plot: number } | null {
  for (const campus of [0, ...s.campuses.map((c) => c.id)]) {
    const owned = campusGrid(s, campus).owned;
    for (let plot = 0; plot < owned; plot++) if (!whyNotPlot(s, campus, plot)) return { campus, plot };
  }
  return null;
}

/** Compute and people: split what it can spare by its brain's taste. */
function grow(s: GameState, b: Brain): GameState {
  let g = s;
  let money = spare(g, b);
  if (money <= 0) return g;
  // compute
  // with no talent to do the work, a lab with hardly anyone hires people before it buys more compute
  let gpuMoney = !TALENT_ON && g.staff.length < 6 ? 0 : money * b.gpuShare;
  const price = chipPrice(g);
  if (gpuMoney > price) {
    if (freeSlots(g) < 1) g = makeRoomForGpus(g, gpuMoney);
    const n = Math.min(Math.floor(freeSlots(g)), Math.floor(gpuMoney / price), Math.floor(g.chipsLeft));
    if (n >= 1 && !whyNotBuyGpus(g, n)) {
      g = buyGpus(g, n);
      gpuMoney -= n * price;
    }
  }
  // people
  money = Math.min(spare(g, b), money * (1 - b.gpuShare));
  const total = Object.values(b.mix).reduce((n, x) => n + x, 0) || 1;
  const blocked = new Set<BotTask>(); // no desk for it and no way to make one yet: hire for the rest
  for (let i = 0; i < 40 && money > 0; i++) {
    // ML and alignment are researchers, counted by the topic they're on
    const counts = Object.fromEntries(BOT_TASKS.map((t) => [t, t === "ml" || t === "alignment" ? g.researchSplit?.[t] ?? 0 : g.staff.filter((p) => p.task === t).length])) as Record<BotTask, number>;
    const staff = g.staff.length + 1;
    const roleOfTask = (t: BotTask) => ROLES.find((r) => r.task === (t === "ml" || t === "alignment" ? "research" : t));
    const want = BOT_TASKS.filter((t) => !blocked.has(t) && b.mix[t] > 0.02 && roleOfTask(t)).sort((x, y) => counts[x] / staff - b.mix[x] / total - (counts[y] / staff - b.mix[y] / total))[0];
    if (!want) break;
    const role = roleOfTask(want)!;
    const place = facilities(g).find((f) => maxHire(g, f.id, role.id) > 0);
    if (!place) {
      const next = makeRoom(g, want);
      if (next !== g) {
        g = next;
        break;
      }
      blocked.add(want);
      continue;
    }
    const salary = roleSalary(g, role);
    if (g.cash - roleHireCost(g, role) < reserve(g, b, salary)) break; // can't keep paying them
    let next = hireRole(g, place.id, role.id);
    if (next === g) break;
    // a new researcher starts on Machine learning (or idle): put them on the topic it hired them for
    if (want === "alignment") {
      const sp = next.researchSplit;
      next = idleResearchers(next) > 0 ? setResearchers(next, "alignment", sp.alignment + 1) : sp.ml > 0 ? { ...next, researchSplit: { ...sp, ml: sp.ml - 1, alignment: sp.alignment + 1 } } : next;
    } else if (want === "ml" && idleResearchers(next) > 0) next = setResearchers(next, "ml", next.researchSplit.ml + 1);
    money -= g.cash - next.cash;
    g = next;
  }
  return g;
}

/** No desk for a kind of work: build where it's done, buying land first if it must. */
function makeRoom(s: GameState, task: TaskId): GameState {
  if (task === "data") {
    // data engineers work in data centers: build one, or grow one into a bigger size (more desks)
    if (s.farms.some((f) => f.daysLeft > 0)) return s;
    const spot = freePlot(s);
    if (spot && !whyNotBuyFarm(s, spot.campus, spot.plot)) return buyFarm(s, spot.campus, spot.plot);
    const grow = s.farms.find((f) => !whyNotUpgradeFarm(s, f.id));
    if (grow && s.cash > farmUpgradeCost(grow.kind) * 3) return upgradeFarm(s, grow.id);
    if (spot) return s;
    return expand(s, s.cash / 1.5);
  }
  const type = HOME[task as BotTask] ?? "ml_lab";
  const upgradable = s.buildings.find((x) => x.type === type && !whyNotUpgradeBuilding(s, x.id));
  if (upgradable && s.cash > BUILDINGS[type].cost * 3) return upgradeBuilding(s, upgradable.id);
  if (s.buildings.some((x) => x.type === type && x.daysLeft > 0)) return s; // one is on its way
  const spot = freePlot(s);
  if (spot) return whyNotBuild(s, type, spot.plot, spot.campus) ? s : build(s, type, spot.plot, spot.campus);
  return expand(s, s.cash / 1.5);
}

/** Out of land: the next plot of a campus with room, else the first plot of a new campus in another state. */
function expand(s: GameState, money: number): GameState {
  if (landPrice(s) > money) return s;
  const room = s.campuses.find((c) => !whyNotBuyLand(s, c.id));
  if (room) return buyLand(s, room.id);
  return whyNotBuyCampus(s, "lot") ? s : buyCampus(s, "lot");
}

/** No room for GPUs: a rack where one fits, else a data center, else a bigger one. */
function makeRoomForGpus(s: GameState, money: number): GameState {
  for (const f of facilities(s)) {
    if (f.id <= 0 || !f.ready || f.racks >= f.maxRacks) continue;
    const next = buyRack(s, f.id);
    if (next !== s) return next;
  }
  for (const f of s.farms) if (!whyNotUpgradeFarm(s, f.id) && money > 0) return upgradeFarm(s, f.id);
  const spot = freePlot(s);
  if (spot && !whyNotBuyFarm(s, spot.campus, spot.plot)) return buyFarm(s, spot.campus, spot.plot);
  if (!spot) return expand(s, money);
  return s;
}

/** Talent: hire any lead it can afford. */
function talent(s: GameState, b: Brain): GameState {
  let g = s;
  for (const c of g.candidates) {
    if (c.kind !== "elite" || whyNotHireCandidate(g, c.id)) continue;
    const before = g.cash;
    const next = hireCandidate(g, c.id);
    const keen = styleOf(b)?.hireAnyTalent;
    if (before - next.cash > spare(g, b) * (keen ? 0.8 : 0.5) || next.cash < reserve(next, b) * (keen ? 0.85 : 1)) continue;
    g = next;
  }
  return g;
}

/** Campaigns: image; a smear against the leading lab when it's behind. All of them stop when money runs short. */
function marketing(s: GameState, b: Brain): GameState {
  let g = s;
  // money first: a Marketing Center once it has a model out, then a fundraising event whenever investors will come
  if (bestModel(g, true) && !g.buildings.some((x) => x.type === "marketing_pod") && g.cash > BUILDINGS.marketing_pod.cost * 3) g = makeRoom(g, "pr");
  if (!whyNotFundEvent(g)) g = hostFundEvent(g);
  if (styleOf(b)?.recruitEvents && !whyNotRecruitEvent(g) && g.cash > reserve(g, b) + RECRUIT_EVENT_COST * 4) g = hostRecruitEvent(g);
  // campaigns cost every day: drop them when the bank gets thin
  if (g.cash < reserve(g, b) * 0.5) {
    for (const c of [...g.campaigns]) g = stopCampaign(g, c.kind);
    return g;
  }
  if (b.marketing < 0.15) return g;
  const top = bestModel(g, true);
  const mine = top ? top.score : 0;
  const leader = smearTargets(g)
    .map((t) => ({ t, score: g.arena?.peers.find((p) => p.id === t.id)?.best?.score ?? 0 }))
    .sort((x, y) => y.score - x.score)[0];
  const order: { kind: CampaignKind; target?: string }[] = [{ kind: "image" }];
  if (b.marketing >= 0.5 && leader && (leader.score > mine || styleOf(b)?.smearAlways)) order.push({ kind: "smear", target: leader.t.id });
  for (const { kind, target } of order) {
    if (!marketingOpen(g, kind) || g.campaigns.some((c) => c.kind === kind)) continue;
    const lead = campaignLeads(g).filter((id) => id !== "you")[0]; // the founder stays on research
    if (!lead) break;
    const budgets = campaignBudgets(g, kind, target);
    const step = Math.min(budgets.length - 1, Math.floor(b.marketing * budgets.length));
    const budget = budgets[step];
    if (budget > spare(g, b) * 0.15 || g.cash < reserve(g, b) + budget * 3) continue;
    const plan = { lead, staff: freeMarketingStaff(g), budget, modelId: top?.id, target };
    if (whyNotCampaign(g, kind, plan)) continue;
    g = startCampaign(g, kind, plan);
  }
  return g;
}

/** The most monthly incident risk it will serve: less the closer scrutiny gets to a case, or a case to a seizure. Null when it doesn't care. */
function riskCap(s: GameState): number | null {
  if (s.govCase) return s.scrutiny >= 70 ? 0.01 : 0.03;
  return s.scrutiny >= 30 ? 0.15 : null;
}

/** Scrutiny and a federal agent: risky models go dark as scrutiny climbs; on a case, find out what the agent is like and pay them off if they'd take it. */
function feds(s: GameState): GameState {
  const c = s.govCase;
  let g = s;
  if (c && !c.intel && !whyNotReconAgent(g)) g = reconAgent(g);
  const k = g.govCase;
  if (k?.intel) {
    const price = Math.ceil(k.price / 50_000) * 50_000;
    if (k.amenable >= 0.45 && g.cash > price * 1.5 && !whyNotBribe(g, price)) return bribeAgent(g, price);
  }
  const limit = riskCap(g);
  if (limit !== null) for (const m of g.models) if (m.released && m.serving > 0 && 1 - (1 - incidentChance(g, m)) ** 30 > limit) g = setServing(g, m.id, 0);
  return g;
}

/** After AGI: the leapfrog. Up to two AGIs improve themselves; whichever nears the edge of its alignment is aligned
 * again by the other (or by its researchers while it's small enough). One that nobody can align any more stops
 * improving rather than drift into escaping. */
function agi(s: GameState, b: Brain): GameState {
  let g = s;
  const agis = () => g.models.filter((m) => isAgi(m));
  if (!agis().length) return g;
  const limit = 0.4 + 0.5 * (1 - b.safety); // how close to the edge it lets a model get
  // test every AGI that's growing: one caught hiding its goals stops and gets aligned again
  for (const slot of g.rsi) if (!whyNotTestAlignment(g, slot.modelId)) g = testAlignment(g, slot.modelId);
  for (const m of agis().sort((x, y) => y.score - x.score)) {
    if (aligningJob(g, m.id) || (driftDanger(m) < limit && !m.flagged)) continue;
    const overseers: (Model | null)[] = [
      ...agis()
        .filter((o) => o.id !== m.id && !o.flagged && !aligningJob(g, o.id) && driftDanger(o) < 0.8)
        .sort((x, y) => y.score - x.score),
      null,
    ];
    const ok = overseers.find((o) => !whyNotAlign(g, m.id, o?.id ?? null));
    if (ok !== undefined) g = startAlign(g, m.id, ok?.id ?? null);
    else if (inRsi(g, m.id)) g = stopRsi(g, m.id);
  }
  // self-improvement for the two smartest that are safe to grow, sharing most of the free compute
  const growing = () => g.rsi.length;
  for (const m of agis().sort((x, y) => y.score - x.score)) {
    if (growing() >= 2) break;
    if (inRsi(g, m.id) || aligningJob(g, m.id) || m.flagged || driftDanger(m) >= limit) continue;
    const gpus = Math.floor(freeGpus(g) * (growing() ? 0.8 : 0.45));
    if (!whyNotRsi(g, m.id, gpus)) g = startRsi(g, m.id, gpus);
  }
  // compute grows: each self-improving AGI keeps its share of what's free
  if (g.rsi.length) {
    const share = Math.floor(((freeGpus(g) + g.rsi.reduce((n, x) => n + x.gpus, 0)) * 0.9) / g.rsi.length);
    for (const slot of g.rsi) if (slot.gpus < share * 0.8) g = setRsiGpus(g, slot.modelId, share);
  }
  return g;
}

/** After AGI, science: frontier labs, then whatever the Science skill opens. Robots against the lab they can most
 * likely take, a virus (only once its own people are vaccinated) against the strongest, the upload, and grey goo.
 * Careful labs (Safety first) stop at robots and the upload; the rest also make viruses, and the bolder ones goo. */
function science(s: GameState, b: Brain): GameState {
  let g = s;
  if (!g.models.some((m) => isAgi(m))) return g;
  // frontier labs: robotics and biology first, then physics and the foundry
  const order: BuildingType[] = ["robotics_lab", "bio_lab", "physics_lab", "chip_foundry"];
  for (const type of order.filter((t) => FRONTIER_LABS.includes(t))) {
    if (!hasUnlock(g, `build:${type}`) || g.buildings.some((x) => x.type === type)) continue;
    if (g.cash < BUILDINGS[type].cost + reserve(g, b) * 0.5) break;
    const spot = freePlot(g);
    if (!spot) {
      g = expand(g, g.cash / 1.5);
      break;
    }
    if (!whyNotBuild(g, type, spot.plot, spot.campus)) g = build(g, type, spot.plot, spot.campus);
    break;
  }
  // its own AI works on Company expansion until the frontier labs are open, then on Science
  const aiTarget = Math.floor(g.gpus * Math.max(0.1, b.aiResearch) * 0.25);
  const field = !g.algorithms.includes("labauto") ? "buildings" : g.fieldsOpen.includes("science") ? "science" : null;
  if (field && g.deployedModelId !== null && g.aiSplit[field] < aiTarget * 0.8) g = setAiGpus(g, field, Math.min(aiTarget, g.aiSplit[field] + Math.floor(freeGpus(g) * 0.5)));
  const bold = 1 - b.safety; // 0 careful … 1 reckless
  const careful = b.style === "safety" || b.safety >= 0.97; // no viruses or goo
  // robot factories while there's money, then war on whichever lab its robots can most likely take
  if (!whyNotRobotFactory(g) && g.cash > reserve(g, b) + ROBOT_FACTORY_COST * 2 && (g.robotFactories ?? 0) < 4 + Math.floor(g.cash / 2e10)) g = buildRobotFactory(g);
  if (hasUnlock(g, "op:robots") && !g.war) {
    const need = 0.7 - 0.25 * bold;
    if (!g.govFallen && g.robots >= ROBOTS_FOR_GOV * 1.5 && warChance(g, "gov") >= need && !whyNotWar(g, "gov")) g = startWar(g, "gov");
    else {
      const best = labsLeft(g)
        .map((id) => ({ id, p: warChance(g, id) }))
        .sort((x, y) => y.p - x.p)[0];
      if (best && best.p >= need && !whyNotWar(g, best.id)) g = startWar(g, best.id);
    }
  }
  // a virus, its vaccine, its own people vaccinated, then the strongest lab gets it
  if (!careful) {
    for (const kind of ["virus", "vaccine", "vaccinate"] as const) {
      if (whyNotBio(g, kind)) continue;
      if (g.cash < reserve(g, b) * 0.5 + 1e9) break;
      g = startBio(g, kind);
      break;
    }
    if (g.bio.vaccinated && g.bio.virus !== null) {
      const target = labsLeft(g)
        .filter((id) => !g.bio.outbreaks.some((o) => o.lab === id))
        .sort((x, y) => labScore(g, y) - labScore(g, x))[0];
      if (target && !whyNotReleaseVirus(g, target)) g = releaseVirus(g, target);
    }
  }
  // the upload: anyone who can pay for it
  if (!whyNotMatrix(g) && g.cash > matrixCost(g) + reserve(g, b)) g = startMatrix(g);
  // grey goo: only the reckless
  if (!careful && bold > 0.1 && !g.matrix && !whyNotGoo(g)) g = releaseGoo(g);
  return { ...g, popups: [] };
}

// ---------- The five strategies ----------

/** Adopt its style's charter on its first thinking day. */
function charter(s: GameState, b: Brain): GameState {
  const st = styleOf(b);
  if (!st || s.strat?.charter) return s;
  return setCharter(s, st.charter.main, st.charter.ally);
}

/** The lab other labs would most like to slow down: the one with the smartest model. */
function leaderOf(s: GameState): string | null {
  const peers = (s.arena?.peers ?? []).filter((p) => !p.out);
  const top = peers.sort((x, y) => (y.top ?? 0) - (x.top ?? 0))[0];
  return top && (top.top ?? 0) > (bestModel(s)?.score ?? 0) ? top.id : peers[0]?.id ?? null;
}

/** Each doctrine's own moves, a few at a time, when there's money to spare. */
function strategyMoves(s: GameState, b: Brain): GameState {
  const main = s.strat?.charter?.main;
  if (!main) return s;
  let g = s;
  const rich = (cost: number) => g.cash > reserve(g, b) + cost * 2;
  const targets = labTargets(g);
  // everyone: keep a licence when the law needs one
  if (lawOn(g, "licensing") && g.strat.standing < 45) {
    if (!g.algorithms.includes("tp_policy") && !whyNotUnlock(g, "tp_policy")) g = unlockAlgorithm(g, "tp_policy");
    if (!whyNotBrief(g) && g.cash > reserve(g, b) * 0.5) g = briefGovernment(g);
  }
  // everyone: pass evidence on, and fight laws that hurt it
  for (const t of targets) if (evidenceOn(g, t.id) >= 15 && !(main === "covert" && g.algorithms.includes("cv_kompromat")) && !whyNotTip(g, t.id)) g = tipLab(g, t.id);
  for (const bill of g.strat.bills)
    if (bill.by !== selfId(g) && LAWS[bill.law].hurts.includes(main) && rich(lobbyCost(g)) && !whyNotLobby(g, bill.law, true)) g = lobbyBill(g, bill.law, true);
  switch (main) {
    case "trust": {
      for (const m of g.models) if (!whyNotCertify(g, m.id) && rich(certifyCost(g))) g = certifyModel(g, m.id);
      if (!whyNotBrief(g) && rich(briefCost(g))) g = briefGovernment(g);
      const law = (["mandatory_evals", "compute_reporting", "licensing", "liability", "treaty"] as LawId[]).find((l) => !whyNotPropose(g, l));
      if (law && rich(billCost(g))) g = proposeBill(g, law);
      for (const bill of g.strat.bills) if (bill.by === selfId(g) && rich(lobbyCost(g)) && !whyNotLobby(g, bill.law, false)) g = lobbyBill(g, bill.law, false);
      break;
    }
    case "market": {
      for (const m of g.models) if (m.released && !m.open && (m.price ?? 1) !== 0.8 && !whyNotSetPrice(g, m.id, 0.8)) g = setPrice(g, m.id, 0.8);
      const leader = leaderOf(g);
      if (leader && g.cash > 3 * reserve(g, b) && !whyNotPriceWar(g)) g = startPriceWar(g);
      if (!whyNotDeal(g) && rich(dealCost(g))) g = distributionDeal(g);
      for (const t of targets) if (!whyNotAcquire(g, t.id) && rich(acquireCost(g, t.id))) g = acquireLab(g, t.id);
      for (const t of targets) if (!whyNotBuyStake(g, t.id) && rich(stakeCost(g, t.id))) g = buyStake(g, t.id);
      if (!whyNotPropose(g, "open_ban") && targets.some((t) => knownCharter(g, t.id)?.main === "commons") && rich(billCost(g))) g = proposeBill(g, "open_ban");
      break;
    }
    case "covert": {
      const leader = leaderOf(g);
      const order: ContactOp[] = ["scout", "insider", "dirt", "research", "data", "poison", "hack", "weights", "kompromat"];
      for (const t of targets) {
        for (const op of order) {
          if (op === "poison" || op === "hack" || op === "weights") if (t.id !== leader) continue;
          if (!whyNotContact(g, t.id, op) && rich(contactCost(g, op))) {
            g = contactOp(g, t.id, op);
            break; // one operation per lab per thinking day
          }
        }
      }
      break;
    }
    case "commons": {
      if (!whyNotReleaseDataset(g)) g = releaseDataset(g);
      if (!whyNotPublish(g) && g.points.ml > paperCost(g) * 3) g = publishResearch(g);
      for (const m of g.models) if (!whyNotCertify(g, m.id) && rich(certifyCost(g) * 2)) g = certifyModel(g, m.id);
      break;
    }
    case "frontier": {
      // scouting the competition, and dirt on whoever passes a law against it
      for (const t of targets) if (!g.strat.known.includes(t.id) && !whyNotContact(g, t.id, "scout") && rich(contactCost(g, "scout"))) g = contactOp(g, t.id, "scout");
      break;
    }
  }
  return g;
}
