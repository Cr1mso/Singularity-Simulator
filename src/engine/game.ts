// Core game state and simulation. No UI code here: the UI calls createGame() once, tick() once per
// game day, and the action functions (build, hire, ...) when the player does something.
// Every function returns a new state instead of changing the old one.
import { ALGORITHM_BY_ID, ALGORITHMS, RESEARCH_KINDS, type Algorithm, type Rarity, type ResearchKind } from "../content/algorithms";
import { BUILDING_BONUS, BUILDINGS, HIRE_COST, MAX_PLOTS, SALARY, type BuildingType } from "../content/buildings";
import { ELITE_BY_ID, ELITES, type Perk } from "../content/elites";
import { GPU_PRICE_2017, POWER_COST_PER_GPU_DAY, ROUNDS } from "../content/funding";
import { RIVALS, type Rival } from "../content/rivals";
import type { StartCondition } from "../content/starts";
import { TASKS, type TaskId } from "../content/tasks";

export interface Building {
  id: number;
  type: BuildingType;
  plot: number; // index into the HQ plot grid
  daysLeft: number; // construction days remaining; 0 = open
}

export interface Candidate {
  eliteId: string;
  expires: string; // ISO date the lead goes cold
}

export interface NewsItem {
  date: string;
  text: string;
}

export interface Model {
  id: number;
  name: string;
  score: number; // capability score
  alignment: number; // 0–100, how well it does what you meant
  trainedOn: string; // ISO date
  released: boolean;
}

export interface TrainingRun {
  name: string;
  gpus: number;
  days: number;
  daysLeft: number;
  baseScore: number; // score before the training team's bonus, fixed when the run starts
  alignBonus: number; // from algorithms known when the run started
  teamEffort: number; // total training effort so far
}

export interface ResearchProject {
  kind: ResearchKind["id"];
  daysLeft: number;
  effort: number; // ML research effort put in so far
}

export interface Raise {
  round: number; // index into ROUNDS
  amount: number;
  valuation: number;
  daysLeft: number; // can be fractional: good fundraisers close faster
}

export type Assignments = Record<TaskId, number>;

/** Bump this whenever GameState changes shape, so old saved games are not loaded into new code. */
export const SAVE_VERSION = 2;

export interface GameState {
  startId: string;
  founderName: string;
  companyName: string;
  date: string; // ISO date, YYYY-MM-DD
  seed: number; // random number generator state, so games can be replayed
  cash: number;
  overhead: number;
  gpus: number;
  publicTrust: number; // 0–100
  scrutiny: number; // 0–100
  hype: number; // 0–100
  data: number; // terabytes of training data
  alignment: number; // accumulated alignment research
  land: number; // plots owned
  buildings: Building[];
  nextBuildingId: number;
  staff: number; // basic employees
  assign: Assignments; // basic employees per task
  elites: string[]; // hired elite ids
  eliteTask: Record<string, TaskId | null>; // what each elite is working on
  candidates: Candidate[]; // elites your recruiters have found
  algorithms: string[]; // discovered algorithm ids, in order of discovery
  research: ResearchProject | null;
  models: Model[]; // newest first
  training: TrainingRun | null;
  fundingStage: number; // index into ROUNDS of the next round
  raising: Raise | null;
  equity: number; // fraction of the company you still own
  raised: { round: number; amount: number; valuation: number; date: string }[];
  news: NewsItem[]; // newest first
  hq: StartCondition["hq"];
}

// ---------- Helpers ----------

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function yearsBetween(from: string, to: string): number {
  return (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / (365.25 * 86_400_000);
}

/** Deterministic random number in [0, 1); returns the value and the next seed. */
function rand(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, (seed + 0x6d2b79f5) | 0];
}

function addNews(state: GameState, text: string): NewsItem[] {
  return [{ date: state.date, text }, ...state.news].slice(0, 30);
}

function perkTotal(state: GameState, key: keyof Perk): number {
  return state.elites.reduce((sum, id) => sum + (ELITE_BY_ID[id]?.perk?.[key] ?? 0), 0);
}

function emptyAssign(): Assignments {
  return { ml: 0, alignment: 0, data: 0, training: 0, pr: 0, fundraising: 0, recruiting: 0 };
}

export function visibleRivals(state: GameState): Rival[] {
  return RIVALS.filter((r) => r.appearsOn <= state.date);
}

// ---------- Setup ----------

export function createGame(start: StartCondition, founderName: string, companyName: string, seed = Date.now() % 2147483647): GameState {
  const buildings: Building[] = start.buildings.map((type, i) => ({ id: i + 1, type, plot: i, daysLeft: 0 }));
  const assign = { ...emptyAssign(), ...start.assign };
  // Elites start on the work they're best at.
  const eliteTask: Record<string, TaskId | null> = {};
  for (const id of start.elites) {
    const skills = Object.entries(ELITE_BY_ID[id]?.skills ?? {}) as [TaskId, number][];
    eliteTask[id] = skills.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  return {
    startId: start.id,
    founderName,
    companyName,
    date: start.startDate,
    seed,
    cash: start.cash,
    overhead: start.overhead,
    gpus: start.gpus,
    publicTrust: start.publicTrust,
    scrutiny: start.scrutiny,
    hype: 10,
    data: 5,
    alignment: 0,
    land: start.land,
    buildings,
    nextBuildingId: buildings.length + 1,
    staff: start.staff,
    assign,
    elites: [...start.elites],
    eliteTask,
    candidates: [],
    algorithms: [],
    research: null,
    models: [],
    training: null,
    fundingStage: start.fundingStage ?? 0,
    raising: null,
    equity: 1,
    raised: [],
    news: [],
    hq: start.hq,
  };
}

// ---------- People ----------

export function totalStaff(state: GameState): number {
  return state.staff + state.elites.length;
}

export function desks(state: GameState): number {
  return state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].desks, 0);
}

export function unassigned(state: GameState): number {
  return state.staff - Object.values(state.assign).reduce((a, b) => a + b, 0);
}

export function whyNotHireStaff(state: GameState, count = 1): string | null {
  if (totalStaff(state) + count > desks(state)) return "No free desks. Build more buildings.";
  if (state.cash < HIRE_COST * count) return "Not enough cash.";
  return null;
}

export function hireStaff(state: GameState, count = 1): GameState {
  if (whyNotHireStaff(state, count)) return state;
  return { ...state, staff: state.staff + count, cash: state.cash - HIRE_COST * count };
}

/** Lets one basic employee go: an idle one if there is one, otherwise one from the busiest task. */
export function fireStaff(state: GameState): GameState {
  if (state.staff === 0) return state;
  const assign = { ...state.assign };
  if (unassigned(state) === 0) {
    const busiest = (Object.keys(assign) as TaskId[]).sort((a, b) => assign[b] - assign[a])[0];
    assign[busiest] -= 1;
  }
  return { ...state, staff: state.staff - 1, assign };
}

/** Moves basic employees on or off a task. */
export function assignStaff(state: GameState, task: TaskId, delta: number): GameState {
  const n = state.assign[task] + delta;
  if (n < 0 || (delta > 0 && unassigned(state) < delta)) return state;
  return { ...state, assign: { ...state.assign, [task]: n } };
}

export function canDo(eliteId: string, task: TaskId): boolean {
  return (ELITE_BY_ID[eliteId]?.skills[task] ?? 0) > 0;
}

export function setEliteTask(state: GameState, eliteId: string, task: TaskId | null): GameState {
  if (!state.elites.includes(eliteId) || (task && !canDo(eliteId, task))) return state;
  return { ...state, eliteTask: { ...state.eliteTask, [eliteId]: task } };
}

/** Building speed-up for a task, e.g. 1.25 with one matching building. */
export function buildingBonus(state: GameState, task: TaskId): number {
  return 1 + BUILDING_BONUS * state.buildings.filter((b) => b.daysLeft === 0 && BUILDINGS[b.type].task === task).length;
}

/** Effort per day on each task: 1 per basic employee plus each elite's skill level, times building bonuses. */
export function effort(state: GameState): Assignments {
  const out = emptyAssign();
  for (const t of TASKS) {
    let e = state.assign[t.id];
    for (const id of state.elites) if (state.eliteTask[id] === t.id) e += ELITE_BY_ID[id]?.skills[t.id] ?? 0;
    out[t.id] = e * buildingBonus(state, t.id);
  }
  return out;
}

// ---------- Money ----------

export interface CostBreakdown {
  overhead: number;
  salaries: number;
  elites: number;
  upkeep: number;
  discount: number;
  total: number;
}

export function monthlyCosts(state: GameState): CostBreakdown {
  const salaries = state.staff * SALARY;
  const elites = state.elites.reduce((n, id) => n + (ELITE_BY_ID[id]?.salary ?? 0), 0);
  const upkeep = state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].upkeep, 0);
  const gross = state.overhead + salaries + elites + upkeep;
  const discount = gross * Math.min(0.5, perkTotal(state, "costCut"));
  return { overhead: state.overhead, salaries, elites, upkeep, discount, total: gross - discount };
}

/** Months of runway left at the current monthly costs. */
export function runwayMonths(state: GameState): number {
  const cost = monthlyCosts(state).total;
  return cost > 0 ? state.cash / cost : Infinity;
}

// ---------- Daily rates, for display ----------

export function rates(state: GameState) {
  const e = effort(state);
  return {
    data: e.data * 0.5, // TB per day
    alignment: e.alignment * 0.1,
    hype: e.pr * 0.04 - 0.02,
    recruit: Math.min(0.25, e.recruiting * 0.004), // chance per day of finding an elite
  };
}

// ---------- Land and construction ----------

export function landPrice(state: GameState): number {
  return Math.round(250_000 * 1.45 ** Math.max(0, state.land - 2));
}

/** Returns why the player can't buy land, or null if they can. */
export function whyNotBuyLand(state: GameState): string | null {
  if (state.land >= MAX_PLOTS) return "You own every plot available.";
  if (state.cash < landPrice(state)) return "Not enough cash.";
  return null;
}

export function buyLand(state: GameState): GameState {
  if (whyNotBuyLand(state)) return state;
  return { ...state, cash: state.cash - landPrice(state), land: state.land + 1 };
}

export function whyNotBuild(state: GameState, type: BuildingType, plot: number): string | null {
  if (type === "hq") return "You already have a headquarters.";
  if (plot >= state.land) return "You don't own this plot.";
  if (state.buildings.some((b) => b.plot === plot)) return "This plot is taken.";
  if (state.cash < BUILDINGS[type].cost) return "Not enough cash.";
  return null;
}

export function build(state: GameState, type: BuildingType, plot: number): GameState {
  if (whyNotBuild(state, type, plot)) return state;
  const def = BUILDINGS[type];
  const b: Building = { id: state.nextBuildingId, type, plot, daysLeft: def.buildDays };
  return {
    ...state,
    cash: state.cash - def.cost,
    buildings: [...state.buildings, b],
    nextBuildingId: state.nextBuildingId + 1,
    news: addNews(state, `Construction started on a new ${def.name}.`),
  };
}

// ---------- Elite employees ----------

export function whyNotHireElite(state: GameState, eliteId: string): string | null {
  const e = ELITE_BY_ID[eliteId];
  if (!e) return "Unknown person.";
  if (state.elites.includes(eliteId)) return "Already on your team.";
  if (totalStaff(state) >= desks(state)) return "No free desk. Build more buildings or let someone go.";
  if (state.cash < e.signingBonus) return "Not enough cash for the signing bonus.";
  return null;
}

export function hireElite(state: GameState, eliteId: string): GameState {
  if (whyNotHireElite(state, eliteId)) return state;
  const e = ELITE_BY_ID[eliteId];
  return {
    ...state,
    cash: state.cash - e.signingBonus,
    elites: [...state.elites, eliteId],
    eliteTask: { ...state.eliteTask, [eliteId]: null },
    candidates: state.candidates.filter((c) => c.eliteId !== eliteId),
    publicTrust: Math.min(100, state.publicTrust + (e.perk?.trustBonus ?? 0)),
    news: addNews(state, `${e.name} joined ${state.companyName}.`),
  };
}

export function passOnCandidate(state: GameState, eliteId: string): GameState {
  return { ...state, candidates: state.candidates.filter((c) => c.eliteId !== eliteId) };
}

// ---------- ML research and algorithms ----------

/** How much all discovered algorithms multiply model scores. */
export function algorithmMult(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.scoreMult ?? 1), 1);
}

function algorithmAlignBonus(state: GameState): number {
  return state.algorithms.reduce((n, id) => n + (ALGORITHM_BY_ID[id]?.alignBonus ?? 0), 0);
}

/** Chance a project succeeds, given the research effort put into it. */
export function successChance(kind: ResearchKind, totalEffort: number): number {
  return Math.min(0.9, 1 - Math.exp(-totalEffort / kind.effortNeeded));
}

/** Expected success chance if today's ML research effort keeps up for the whole project. */
export function estimateChance(state: GameState, kindId: ResearchKind["id"]): number {
  const kind = RESEARCH_KINDS.find((k) => k.id === kindId)!;
  const so = state.research?.kind === kindId ? state.research : null;
  const total = (so?.effort ?? 0) + effort(state).ml * (so ? so.daysLeft : kind.days);
  return successChance(kind, total);
}

export function whyNotResearch(state: GameState): string | null {
  if (state.research) return "A research project is already running.";
  if (state.algorithms.length === ALGORITHMS.length) return "You've discovered every algorithm there is.";
  if (effort(state).ml <= 0) return "Put someone on ML research first.";
  return null;
}

export function startResearch(state: GameState, kindId: ResearchKind["id"]): GameState {
  if (whyNotResearch(state)) return state;
  const kind = RESEARCH_KINDS.find((k) => k.id === kindId)!;
  return { ...state, research: { kind: kindId, daysLeft: kind.days, effort: 0 }, news: addNews(state, `Research project started: ${kind.name.toLowerCase()}.`) };
}

function pickAlgorithm(state: GameState, kind: ResearchKind, roll: number): Algorithm | null {
  const left = ALGORITHMS.filter((a) => !state.algorithms.includes(a.id));
  if (!left.length) return null;
  // Weight each remaining algorithm by its rarity's weight, split among that rarity's algorithms.
  const perRarity = (r: Rarity) => left.filter((a) => a.rarity === r).length;
  const weights = left.map((a) => kind.weights[a.rarity] / perRarity(a.rarity));
  let x = roll * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < left.length; i++) {
    x -= weights[i];
    if (x < 0) return left[i];
  }
  return left[left.length - 1];
}

// ---------- Compute, training and models ----------

/** How much faster one GPU is than a 2017 GPU. */
export function gpuPower(date: string): number {
  return 1.4 ** Math.max(0, yearsBetween("2017-01-01", date));
}

export function gpuPrice(date: string): number {
  return Math.round(GPU_PRICE_2017 * 0.93 ** Math.max(0, yearsBetween("2017-01-01", date)));
}

/** Capability score from compute (GPU-days in 2017 GPUs), data (TB) and algorithms. */
export function modelScore(compute: number, data: number, algoMult: number): number {
  return 3 * Math.max(1, compute) ** 0.25 * Math.max(1, data) ** 0.15 * algoMult;
}

/** How much the training team adds, from their average effort per day. */
export function teamBonus(avgEffort: number): number {
  return 1 + Math.min(0.5, avgEffort * 0.03);
}

/** How aligned a model is: alignment research measured against how capable the model is. */
export function modelAlignment(alignmentResearch: number, score: number, bonus = 0): number {
  const base = (100 * alignmentResearch) / (alignmentResearch + score * 0.5 + 1e-9);
  return Math.round(Math.max(0, Math.min(100, base + bonus)));
}

export function trainingCost(gpus: number, days: number): number {
  return gpus * days * POWER_COST_PER_GPU_DAY;
}

export function estimateScore(state: GameState, days: number): number {
  return modelScore(state.gpus * days * gpuPower(state.date), state.data, algorithmMult(state)) * teamBonus(effort(state).training);
}

export function whyNotTrain(state: GameState, days: number): string | null {
  if (state.training) return "A training run is already in progress.";
  if (effort(state).training <= 0) return "Put someone on model training first.";
  if (state.gpus <= 0) return "You have no GPUs.";
  if (state.cash < trainingCost(state.gpus, days)) return "Not enough cash for the power bill.";
  return null;
}

export function startTraining(state: GameState, days: number): GameState {
  if (whyNotTrain(state, days)) return state;
  const prefix = state.companyName.split(/\s+/)[0] || "Model";
  const name = `${prefix}-${state.models.length + 1}`;
  return {
    ...state,
    cash: state.cash - trainingCost(state.gpus, days),
    training: {
      name,
      gpus: state.gpus,
      days,
      daysLeft: days,
      baseScore: modelScore(state.gpus * days * gpuPower(state.date), state.data, algorithmMult(state)),
      alignBonus: algorithmAlignBonus(state),
      teamEffort: 0,
    },
    news: addNews(state, `Training run ${name} started on ${state.gpus} GPUs.`),
  };
}

export function whyNotBuyGpus(state: GameState, count: number): string | null {
  if (state.training) return "Can't add GPUs during a training run.";
  if (state.cash < gpuPrice(state.date) * count) return "Not enough cash.";
  return null;
}

export function buyGpus(state: GameState, count: number): GameState {
  if (whyNotBuyGpus(state, count)) return state;
  return { ...state, cash: state.cash - gpuPrice(state.date) * count, gpus: state.gpus + count };
}

export function bestModel(state: GameState): Model | null {
  return state.models.reduce<Model | null>((best, m) => (!best || m.score > best.score ? m : best), null);
}

export function rivalModel(rival: Rival, date: string): { name: string; score: number } {
  const from = rival.appearsOn > "2017-06-12" ? rival.appearsOn : "2017-06-12";
  const years = Math.max(0, yearsBetween(from, date));
  return { name: `${rival.model.name}-${1 + Math.floor(years)}`, score: rival.model.startScore * 2 ** (years / rival.model.doublingYears) };
}

export function bestRivalScore(state: GameState): number {
  return visibleRivals(state).reduce((m, r) => Math.max(m, rivalModel(r, state.date).score), 1);
}

/** Releasing a model builds hype. A poorly aligned one embarrasses you and costs public trust. */
export function releaseModel(state: GameState, modelId: number): GameState {
  const m = state.models.find((x) => x.id === modelId);
  if (!m || m.released) return state;
  const boost = 8 + 14 * Math.min(2, m.score / bestRivalScore(state));
  const trust = m.alignment < 50 ? -Math.round((50 - m.alignment) / 4) : m.alignment >= 75 ? 3 : 0;
  const text =
    trust < 0
      ? `${m.name} is out, and users already have it saying awful things. Public trust falls.`
      : trust > 0
        ? `${state.companyName} released ${m.name}. Reviewers call it both impressive and well behaved.`
        : `${state.companyName} released ${m.name} to the public.`;
  return {
    ...state,
    models: state.models.map((x) => (x.id === modelId ? { ...x, released: true } : x)),
    hype: Math.min(100, state.hype + boost),
    publicTrust: Math.max(0, Math.min(100, state.publicTrust + trust)),
    scrutiny: Math.min(100, state.scrutiny + 2),
    news: addNews(state, text),
  };
}

// ---------- Investors ----------

export type Offer = { blocked: string } | { round: number; amount: number; valuation: number; stake: number };

/** What investors will offer for the next round right now, or why they won't. */
export function currentOffer(state: GameState): Offer {
  const round = ROUNDS[state.fundingStage];
  if (!round) return { blocked: "You've raised every round. Investors are waiting for superintelligence." };
  if (state.raising) return { blocked: `${ROUNDS[state.raising.round].name} is closing.` };
  const best = bestModel(state);
  if (!best || best.score < round.minScore)
    return { blocked: `Investors want to see a model scoring at least ${round.minScore}. Your best is ${best ? best.score.toFixed(0) : "nothing yet"}.` };
  const pitch = 1 + Math.min(0.3, effort(state).fundraising * 0.03);
  const valuation = round.baseValuation * (best.score / round.minScore) ** 0.8 * (0.5 + state.hype / 100) * pitch;
  return { round: state.fundingStage, amount: valuation * round.stake, valuation, stake: round.stake };
}

export function whyNotAcceptOffer(state: GameState): string | null {
  const offer = currentOffer(state);
  if ("blocked" in offer) return offer.blocked;
  if (effort(state).fundraising <= 0) return "Put someone on fundraising to pitch and sign.";
  return null;
}

export function acceptOffer(state: GameState): GameState {
  const offer = currentOffer(state);
  if ("blocked" in offer || whyNotAcceptOffer(state)) return state;
  const round = ROUNDS[offer.round];
  return {
    ...state,
    raising: { round: offer.round, amount: offer.amount, valuation: offer.valuation, daysLeft: round.closeDays },
    news: addNews(state, `${state.companyName} signed a term sheet for its ${round.name}.`),
  };
}

function fmtMoney(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n / 1e3)}K`;
}

// ---------- Time ----------

/** Advances the game by one day. */
export function tick(state: GameState): GameState {
  const date = addDays(state.date, 1);
  const next: GameState = { ...state, date };
  const e = effort(state);
  const r = rates(state);

  // construction
  next.buildings = state.buildings.map((b) => {
    if (b.daysLeft === 0) return b;
    if (b.daysLeft === 1) next.news = addNews(next, `Your new ${BUILDINGS[b.type].name} is open.`);
    return { ...b, daysLeft: b.daysLeft - 1 };
  });

  // steady work
  next.data = state.data + r.data;
  next.alignment = state.alignment + r.alignment;
  next.hype = Math.max(0, Math.min(100, state.hype + r.hype));

  // ML research projects
  if (state.research) {
    const p = { ...state.research, daysLeft: state.research.daysLeft - 1, effort: state.research.effort + e.ml };
    if (p.daysLeft > 0) next.research = p;
    else {
      const kind = RESEARCH_KINDS.find((k) => k.id === p.kind)!;
      let roll: number;
      [roll, next.seed] = rand(next.seed);
      next.research = null;
      if (roll < successChance(kind, p.effort)) {
        [roll, next.seed] = rand(next.seed);
        const algo = pickAlgorithm(next, kind, roll);
        if (algo) {
          next.algorithms = [...next.algorithms, algo.id];
          next.news = addNews(next, `Breakthrough! Your researchers discovered ${algo.name} (${algo.rarity}). Future models get ${Math.round((algo.scoreMult - 1) * 100)}% stronger.`);
        }
      } else next.news = addNews(next, `Your ${kind.name.toLowerCase()} came up empty. That's research.`);
    }
  }

  // training runs only move forward while someone is on training
  if (state.training && e.training > 0) {
    const run = { ...state.training, daysLeft: state.training.daysLeft - 1, teamEffort: state.training.teamEffort + e.training };
    if (run.daysLeft > 0) next.training = run;
    else {
      const score = run.baseScore * teamBonus(run.teamEffort / run.days);
      const model: Model = {
        id: next.models.length + 1,
        name: run.name,
        score,
        alignment: modelAlignment(next.alignment, score, run.alignBonus),
        trainedOn: date,
        released: false,
      };
      next.models = [model, ...next.models];
      next.training = null;
      next.news = addNews(next, `Training finished: ${model.name} scores ${model.score.toFixed(0)}.`);
    }
  }

  // funding rounds close after due diligence; good fundraisers speed it up
  if (state.raising) {
    const left = state.raising.daysLeft - (1 + Math.min(1, e.fundraising * 0.1));
    if (left > 0) next.raising = { ...state.raising, daysLeft: left };
    else {
      const rz = state.raising;
      const round = ROUNDS[rz.round];
      next.cash += rz.amount;
      next.equity = next.equity * (1 - round.stake);
      next.fundingStage = rz.round + 1;
      next.raised = [...next.raised, { round: rz.round, amount: rz.amount, valuation: rz.valuation, date }];
      next.raising = null;
      next.hype = Math.min(100, next.hype + 5);
      next.news = addNews(next, `${round.name} closed: ${fmtMoney(rz.amount)} at a ${fmtMoney(rz.valuation)} valuation.`);
    }
  }

  // recruiting finds elite employees
  let roll: number;
  [roll, next.seed] = rand(next.seed);
  if (roll < r.recruit && next.candidates.length < 3) {
    const pool = ELITES.filter((x) => x.availableFrom <= date && !next.elites.includes(x.id) && !next.candidates.some((c) => c.eliteId === x.id));
    if (pool.length) {
      let pickRoll: number;
      [pickRoll, next.seed] = rand(next.seed);
      const found = pool[Math.floor(pickRoll * pool.length)];
      next.candidates = [...next.candidates, { eliteId: found.id, expires: addDays(date, 60) }];
      next.news = addNews(next, `Your recruiters found ${found.name}, ${found.title.toLowerCase()}.`);
    }
  }
  next.candidates = next.candidates.filter((c) => c.expires > date);

  // new rivals enter the race
  for (const rival of RIVALS) {
    if (rival.appearsOn === date) next.news = addNews(next, `New competitor: ${rival.name} has entered the AI race.`);
  }

  // monthly bills on the 1st
  if (date.endsWith("-01")) next.cash = next.cash - monthlyCosts(next).total;

  return next;
}
