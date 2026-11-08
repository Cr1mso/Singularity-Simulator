// Core game state and simulation. No UI code here: the UI calls createGame() once, tick() once per
// game day, and the action functions (build, hire, ...) when the player does something.
// Every function returns a new state instead of changing the old one.
import { BUILDINGS, MAX_PLOTS, type BuildingType, type StaffRole } from "../content/buildings";
import { ELITE_BY_ID, ELITES, type Perk } from "../content/elites";
import { RIVALS, type Rival } from "../content/rivals";
import type { StartCondition } from "../content/starts";
import { GPU_PRICE_2017, POWER_COST_PER_GPU_DAY, ROUNDS } from "../content/funding";

export interface Building {
  id: number;
  type: BuildingType;
  plot: number; // index into the HQ plot grid
  daysLeft: number; // construction days remaining; 0 = open
  staff: number;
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
  compute: number; // effective compute, GPU-days scaled by hardware speed
}

export interface Raise {
  round: number; // index into ROUNDS
  amount: number;
  valuation: number;
  daysLeft: number;
}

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
  capability: number; // accumulated ML research
  alignment: number; // accumulated alignment research
  hype: number; // 0–100
  land: number; // plots owned
  buildings: Building[];
  nextBuildingId: number;
  elites: string[]; // hired elite ids
  candidates: Candidate[]; // elites your recruiters have found
  news: NewsItem[]; // newest first
  hq: StartCondition["hq"];
  models: Model[]; // newest first
  training: TrainingRun | null;
  fundingStage: number; // index into ROUNDS of the next round
  raising: Raise | null;
  equity: number; // fraction of the company you still own
  raised: { round: number; amount: number; valuation: number; date: string }[];
}

// ---------- Helpers ----------

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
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
  return state.elites.reduce((sum, id) => sum + (ELITE_BY_ID[id]?.perk[key] ?? 0), 0);
}

export function staffByRole(state: GameState, role: StaffRole): number {
  return state.buildings.filter((b) => b.daysLeft === 0 && BUILDINGS[b.type].role === role).reduce((n, b) => n + b.staff, 0);
}

export function totalStaff(state: GameState): number {
  return state.buildings.reduce((n, b) => n + b.staff, 0) + state.elites.length;
}

export function hasOpenBuilding(state: GameState, type: BuildingType): boolean {
  return state.buildings.some((b) => b.type === type && b.daysLeft === 0);
}

export function visibleRivals(state: GameState): Rival[] {
  return RIVALS.filter((r) => r.appearsOn <= state.date);
}

// ---------- Setup ----------

export function createGame(start: StartCondition, founderName: string, companyName: string, seed = Date.now() % 2147483647): GameState {
  const buildings: Building[] = start.buildings.map((b, i) => ({ id: i + 1, type: b.type, plot: i, daysLeft: 0, staff: b.staff }));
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
    capability: 0,
    alignment: 0,
    hype: 10,
    land: start.land,
    buildings,
    nextBuildingId: buildings.length + 1,
    elites: [...start.elites],
    candidates: [],
    news: [],
    hq: start.hq,
    models: [],
    training: null,
    fundingStage: start.fundingStage ?? 0,
    raising: null,
    equity: 1,
    raised: [],
  };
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
  const salaries = state.buildings.reduce((n, b) => n + b.staff * BUILDINGS[b.type].salary, 0);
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

// ---------- Research rates (per game day) ----------

export function rates(state: GameState) {
  const ml = staffByRole(state, "ml") + state.elites.filter((id) => ELITE_BY_ID[id]?.role === "ml").length;
  const al = staffByRole(state, "alignment") + state.elites.filter((id) => ELITE_BY_ID[id]?.role === "alignment").length;
  const mk = staffByRole(state, "marketing") + state.elites.filter((id) => ELITE_BY_ID[id]?.role === "marketing").length;
  const rc = staffByRole(state, "recruiter");
  return {
    capability: ml * 0.02 * (1 + perkTotal(state, "mlMult")),
    alignment: al * 0.02 * (1 + perkTotal(state, "alignMult")),
    hype: mk * 0.025 * (1 + perkTotal(state, "hypeMult")) - 0.01,
    // chance per day that recruiters find an elite
    recruit: Math.min(0.25, rc * 0.004 * (1 + perkTotal(state, "recruitMult"))),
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
  const price = landPrice(state);
  return { ...state, cash: state.cash - price, land: state.land + 1 };
}

export function whyNotBuild(state: GameState, type: BuildingType, plot: number): string | null {
  if (plot >= state.land) return "You don't own this plot.";
  if (state.buildings.some((b) => b.plot === plot)) return "This plot is taken.";
  if (state.cash < BUILDINGS[type].cost) return "Not enough cash.";
  return null;
}

export function build(state: GameState, type: BuildingType, plot: number): GameState {
  if (whyNotBuild(state, type, plot)) return state;
  const def = BUILDINGS[type];
  const b: Building = { id: state.nextBuildingId, type, plot, daysLeft: def.buildDays, staff: 0 };
  return {
    ...state,
    cash: state.cash - def.cost,
    buildings: [...state.buildings, b],
    nextBuildingId: state.nextBuildingId + 1,
    news: addNews(state, `Construction started on a new ${def.name}.`),
  };
}

// ---------- Staff ----------

export function whyNotHire(state: GameState, buildingId: number): string | null {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b) return "No such building.";
  if (b.daysLeft > 0) return "Still under construction.";
  if (b.staff >= BUILDINGS[b.type].capacity) return "This building is full.";
  if (state.cash < BUILDINGS[b.type].hireCost) return "Not enough cash.";
  return null;
}

export function hire(state: GameState, buildingId: number): GameState {
  if (whyNotHire(state, buildingId)) return state;
  let cost = 0;
  const buildings = state.buildings.map((b) => {
    if (b.id !== buildingId) return b;
    cost = BUILDINGS[b.type].hireCost;
    return { ...b, staff: b.staff + 1 };
  });
  return { ...state, buildings, cash: state.cash - cost };
}

export function fire(state: GameState, buildingId: number): GameState {
  return { ...state, buildings: state.buildings.map((b) => (b.id === buildingId && b.staff > 0 ? { ...b, staff: b.staff - 1 } : b)) };
}

// ---------- Elite employees ----------

const ROLE_BUILDING: Record<StaffRole, BuildingType> = {
  ml: "ml_lab",
  alignment: "alignment_center",
  marketing: "marketing_pod",
  recruiter: "recruiting_office",
};

export function whyNotHireElite(state: GameState, eliteId: string): string | null {
  const e = ELITE_BY_ID[eliteId];
  if (!e) return "Unknown person.";
  if (state.elites.includes(eliteId)) return "Already on your team.";
  if (!hasOpenBuilding(state, ROLE_BUILDING[e.role])) return `Needs a ${BUILDINGS[ROLE_BUILDING[e.role]].name} to work in.`;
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
    candidates: state.candidates.filter((c) => c.eliteId !== eliteId),
    publicTrust: Math.min(100, state.publicTrust + (e.perk.trustBonus ?? 0)),
    news: addNews(state, `${e.name} joined ${state.companyName}.`),
  };
}

export function passOnCandidate(state: GameState, eliteId: string): GameState {
  return { ...state, candidates: state.candidates.filter((c) => c.eliteId !== eliteId) };
}

export function eliteBuildingType(eliteId: string): BuildingType | null {
  const e = ELITE_BY_ID[eliteId];
  return e ? ROLE_BUILDING[e.role] : null;
}

// ---------- Time ----------

/** Advances the game by one day. */
export function tick(state: GameState): GameState {
  const date = addDays(state.date, 1);
  let next: GameState = { ...state, date };

  // construction
  let finished = false;
  next.buildings = state.buildings.map((b) => {
    if (b.daysLeft === 0) return b;
    if (b.daysLeft === 1) {
      finished = true;
      next.news = addNews(next, `Your new ${BUILDINGS[b.type].name} is open. Time to hire.`);
    }
    return { ...b, daysLeft: b.daysLeft - 1 };
  });
  void finished;

  // research
  const r = rates(next);
  next.capability = state.capability + r.capability;
  next.alignment = state.alignment + r.alignment;
  next.hype = Math.max(0, Math.min(100, state.hype + r.hype));

  // recruiters find elite employees
  let roll: number;
  [roll, next.seed] = rand(state.seed);
  if (roll < r.recruit && next.candidates.length < 3) {
    const pool = ELITES.filter(
      (e) => e.availableFrom <= date && !next.elites.includes(e.id) && !next.candidates.some((c) => c.eliteId === e.id),
    );
    if (pool.length) {
      let pickRoll: number;
      [pickRoll, next.seed] = rand(next.seed);
      const e = pool[Math.floor(pickRoll * pool.length)];
      next.candidates = [...next.candidates, { eliteId: e.id, expires: addDays(date, 60) }];
      next.news = addNews(next, `Your recruiters found ${e.name}, ${e.title.toLowerCase()}.`);
    }
  }
  next.candidates = next.candidates.filter((c) => c.expires > date);

  // new rivals enter the race
  for (const rival of RIVALS) {
    if (rival.appearsOn === date) next.news = addNews(next, `New competitor: ${rival.name} has entered the AI race.`);
  }

  // training runs finish into models
  if (next.training) {
    const run = next.training;
    if (run.daysLeft > 1) next.training = { ...run, daysLeft: run.daysLeft - 1 };
    else {
      const score = modelScore(run.compute, next.capability);
      const model: Model = {
        id: next.models.length + 1,
        name: run.name,
        score,
        alignment: modelAlignment(next.alignment, score),
        trainedOn: date,
        released: false,
      };
      next.models = [model, ...next.models];
      next.training = null;
      next.news = addNews(next, `Training finished: ${model.name} scores ${model.score.toFixed(0)}.`);
    }
  }

  // funding rounds close after due diligence
  if (next.raising) {
    const r = next.raising;
    if (r.daysLeft > 1) next.raising = { ...r, daysLeft: r.daysLeft - 1 };
    else {
      const round = ROUNDS[r.round];
      next.cash += r.amount;
      next.equity = next.equity * (1 - round.stake);
      next.fundingStage = r.round + 1;
      next.raised = [...next.raised, { round: r.round, amount: r.amount, valuation: r.valuation, date }];
      next.raising = null;
      next.hype = Math.min(100, next.hype + 5);
      next.news = addNews(next, `${round.name} closed: ${fmtMoney(r.amount)} at a ${fmtMoney(r.valuation)} valuation.`);
    }
  }

  // monthly bills on the 1st
  if (date.endsWith("-01")) next.cash = next.cash - monthlyCosts(next).total;

  return next;
}

// ---------- Compute, training and models ----------

function yearsSince2017(date: string): number {
  return (Date.parse(date + "T00:00:00Z") - Date.parse("2017-01-01T00:00:00Z")) / (365.25 * 86_400_000);
}

/** How much faster one GPU is than a 2017 GPU. */
export function gpuPower(date: string): number {
  return 1.4 ** Math.max(0, yearsSince2017(date));
}

export function gpuPrice(date: string): number {
  return Math.round(GPU_PRICE_2017 * 0.93 ** Math.max(0, yearsSince2017(date)));
}

/** Capability score from effective compute and accumulated ML research. */
export function modelScore(compute: number, research: number): number {
  return 2 * compute ** 0.3 * (1 + Math.sqrt(Math.max(0, research)) / 4);
}

/** How aligned a model is: alignment research measured against how capable the model is. */
export function modelAlignment(alignmentResearch: number, score: number): number {
  return Math.round((100 * alignmentResearch) / (alignmentResearch + score * 0.5 + 1e-9));
}

export function trainingCost(gpus: number, days: number): number {
  return gpus * days * POWER_COST_PER_GPU_DAY;
}

export function estimateScore(state: GameState, days: number): number {
  return modelScore(state.gpus * days * gpuPower(state.date), state.capability);
}

export function whyNotTrain(state: GameState, days: number): string | null {
  if (state.training) return "A training run is already in progress.";
  if (!hasOpenBuilding(state, "ml_lab")) return "You need an open ML Lab.";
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
    training: { name, gpus: state.gpus, days, daysLeft: days, compute: state.gpus * days * gpuPower(state.date) },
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
  const years = Math.max(0, (Date.parse(date + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / (365.25 * 86_400_000));
  return { name: `${rival.model.name}-${1 + Math.floor(years)}`, score: rival.model.startScore * 2 ** (years / rival.model.doublingYears) };
}

export function bestRivalScore(state: GameState): number {
  return visibleRivals(state).reduce((m, r) => Math.max(m, rivalModel(r, state.date).score), 1);
}

export function releaseModel(state: GameState, modelId: number): GameState {
  const m = state.models.find((x) => x.id === modelId);
  if (!m || m.released) return state;
  const boost = 8 + 14 * Math.min(2, m.score / bestRivalScore(state));
  return {
    ...state,
    models: state.models.map((x) => (x.id === modelId ? { ...x, released: true } : x)),
    hype: Math.min(100, state.hype + boost),
    scrutiny: Math.min(100, state.scrutiny + 2),
    news: addNews(state, `${state.companyName} released ${m.name} to the public.`),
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
  const valuation = round.baseValuation * (best.score / round.minScore) ** 0.8 * (0.5 + state.hype / 100);
  return { round: state.fundingStage, amount: valuation * round.stake, valuation, stake: round.stake };
}

export function acceptOffer(state: GameState): GameState {
  const offer = currentOffer(state);
  if ("blocked" in offer) return state;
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
