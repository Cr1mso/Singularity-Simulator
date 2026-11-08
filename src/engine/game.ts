// Core game state and simulation. No UI code here: the UI calls createGame() once, tick() once per
// game day, and the action functions (build, hire, ...) when the player does something.
// Every function returns a new state instead of changing the old one.
import {
  ALGORITHM_BY_ID,
  ALGORITHMS,
  DISCOVERY_PER_EFFORT,
  MAX_DISCOVERY_CHANCE,
  RARITY_WEIGHTS,
  type Algorithm,
  type Field,
  type Rarity,
} from "../content/algorithms";
import { ASPECT_NAME, aspectLevel, aspectXpFor, PROMOTION_DAYS, ROLE_BY_TASK, TASK_ASPECTS, TIERS, type Aspect } from "../content/aspects";
import { BUILDING_BONUS, BUILDINGS, MAX_PLOTS, type BuildingType } from "../content/buildings";
import { ELITE_BY_ID, ELITES, type Perk } from "../content/elites";
import {
  GPU_DAYS_PER_TB,
  GPU_PRICE_2017,
  MAX_PASSES,
  MODEL_SIZES,
  OWN_POWER_DISCOUNT,
  POWER_COST_PER_GPU_DAY,
  ROUNDS,
  ECONOMY_GROWTH,
  INCIDENT_RATE,
  GPUS_PER_ECONOMY,
  REVENUE_PER_GPU_DAY,
} from "../content/funding";
import { POSITION_BY_ID, POSITIONS, type Position } from "../content/positions";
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
  score: number; // intelligence
  incidents: number; // public incidents so far
  alignment: number; // 0–100, how well it does what you meant
  trainedOn: string; // ISO date
  released: boolean;
  misaligned: boolean; // quietly wants something other than what you meant
  size: string; // ModelSize id
  serving: number; // GPUs set aside to serve users, once released
}

export interface TrainingPlan {
  size: string; // ModelSize id
  gpus: number;
  data: number; // TB
  passes: number; // times over the data
}

export interface TrainingRun {
  name: string;
  plan: TrainingPlan;
  days: number;
  daysLeft: number;
  baseScore: number; // score before the training team's bonus, fixed when the run starts
  alignment: number; // expected alignment, fixed when the run starts
  risk: number; // chance the model comes out misaligned
  teamEffort: number; // total training effort so far
}

export interface Raise {
  round: number; // index into ROUNDS
  amount: number;
  valuation: number;
  daysLeft: number; // can be fractional: good fundraisers close faster
}

export type Assignments = Record<TaskId, number>;

/** Employees per kind of work: [basic, intermediate, advanced]. */
export type Team = Record<TaskId, [number, number, number]>;

/** Bump this whenever GameState changes shape, so old saved games are not loaded into new code. */
export const SAVE_VERSION = 5;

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
  aiEconomy: number; // size of the AI economy, 1 = mid-2017; grows over time and with every release
  revenueToday: number; // what your released models earned yesterday, after serving power
  data: number; // terabytes of training data
  mlXp: number; // accumulated ML research, sets the ML level
  alignXp: number; // accumulated alignment research, sets the alignment level
  land: number; // plots owned
  buildings: Building[];
  nextBuildingId: number;
  team: Team; // regular employees
  promotion: Record<TaskId, [number, number]>; // experience toward the next promotion, per kind of work and level
  elites: string[]; // hired elite ids
  positions: Record<string, string | null>; // elite id -> position id
  eliteXp: Record<string, Partial<Record<Aspect, number>>>; // elite id -> aspect experience
  candidates: Candidate[]; // elites your recruiters have found
  algorithms: string[]; // discovered algorithm ids, in order of discovery
  models: Model[]; // newest first
  deployedModelId: number | null; // model helping your own researchers
  training: TrainingRun | null;
  fundingStage: number; // index into ROUNDS of the next round
  raising: Raise | null;
  equity: number; // fraction of the company you still own
  raised: { round: number; amount: number; valuation: number; date: string }[];
  news: NewsItem[]; // newest first
  hq: StartCondition["hq"];
  objectivesDone: string[]; // completed objective ids; their rewards have been paid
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

function mapTasks<T>(fn: (t: TaskId) => T): Record<TaskId, T> {
  return Object.fromEntries(TASKS.map((t) => [t.id, fn(t.id)])) as Record<TaskId, T>;
}

function initialXp(eliteId: string): Partial<Record<Aspect, number>> {
  const out: Partial<Record<Aspect, number>> = {};
  for (const [a, lvl] of Object.entries(ELITE_BY_ID[eliteId]?.aspects ?? {}) as [Aspect, number][]) out[a] = aspectXpFor(lvl);
  return out;
}

export function visibleRivals(state: GameState): Rival[] {
  return RIVALS.filter((r) => r.appearsOn <= state.date);
}

// ---------- Setup ----------

export function createGame(start: StartCondition, founderName: string, companyName: string, seed = Date.now() % 2147483647): GameState {
  const buildings: Building[] = start.buildings.map((type, i) => ({ id: i + 1, type, plot: i, daysLeft: 0 }));
  const team = mapTasks((t) => {
    const n = start.team[t] ?? [];
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0] as [number, number, number];
  });
  const eliteXp: GameState["eliteXp"] = {};
  for (const id of start.elites) eliteXp[id] = initialXp(id);
  // Elites start in their given position, or as a specialist in what they're best at.
  const positions: Record<string, string | null> = {};
  for (const id of start.elites) {
    const best = TASKS.map((t) => t.id).sort((a, b) => taskSkillFrom(eliteXp[id], b) - taskSkillFrom(eliteXp[id], a))[0];
    positions[id] = start.positions?.[id] ?? best;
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
    aiEconomy: 1,
    revenueToday: 0,
    data: 5,
    mlXp: 0,
    alignXp: 0,
    land: start.land,
    buildings,
    nextBuildingId: buildings.length + 1,
    team,
    promotion: mapTasks(() => [0, 0] as [number, number]),
    elites: [...start.elites],
    positions,
    eliteXp,
    candidates: [],
    algorithms: [],
    models: [],
    deployedModelId: null,
    training: null,
    fundingStage: start.fundingStage ?? 0,
    raising: null,
    equity: 1,
    raised: [],
    news: [],
    hq: start.hq,
    objectivesDone: [],
  };
}

// ---------- People ----------

export function teamSize(state: GameState, task?: TaskId): number {
  const tasks = task ? [task] : TASKS.map((t) => t.id);
  return tasks.reduce((n, t) => n + state.team[t][0] + state.team[t][1] + state.team[t][2], 0);
}

export function totalStaff(state: GameState): number {
  return teamSize(state) + state.elites.length;
}

export function desks(state: GameState): number {
  return state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].desks, 0);
}

export function whyNotHireEmployee(state: GameState, task: TaskId, level: number): string | null {
  const tier = TIERS[level - 1];
  if (!tier) return "No such level.";
  if (totalStaff(state) >= desks(state)) return "No free desks. Build more buildings.";
  if (state.cash < tier.hireCost) return "Not enough cash.";
  return null;
}

export function hireEmployee(state: GameState, task: TaskId, level: number): GameState {
  if (whyNotHireEmployee(state, task, level)) return state;
  const row = [...state.team[task]] as [number, number, number];
  row[level - 1] += 1;
  return { ...state, team: { ...state.team, [task]: row }, cash: state.cash - TIERS[level - 1].hireCost };
}

/** Lets one employee of a kind go, the least experienced first. */
export function fireEmployee(state: GameState, task: TaskId): GameState {
  const row = [...state.team[task]] as [number, number, number];
  const i = row.findIndex((n) => n > 0);
  if (i < 0) return state;
  row[i] -= 1;
  return { ...state, team: { ...state.team, [task]: row } };
}

// ---------- Elite skills ----------

function taskSkillFrom(xp: Partial<Record<Aspect, number>> | undefined, task: TaskId): number {
  const aspects = TASK_ASPECTS[task];
  return aspects.reduce((n, a) => n + (xp?.[a] !== undefined ? aspectLevel(xp[a]!) : 0), 0) / aspects.length;
}

/** An elite's current level in an aspect (0 if they don't have it). */
export function eliteAspect(state: GameState, eliteId: string, aspect: Aspect): number {
  const xp = state.eliteXp[eliteId]?.[aspect];
  return xp === undefined ? 0 : aspectLevel(xp);
}

/** Progress toward an elite's next level in an aspect, 0 to 1. */
export function eliteAspectProgress(state: GameState, eliteId: string, aspect: Aspect): number {
  const xp = state.eliteXp[eliteId]?.[aspect] ?? 0;
  const lvl = aspectLevel(xp);
  if (lvl >= 10) return 1;
  return (xp - aspectXpFor(lvl)) / (aspectXpFor(lvl + 1) - aspectXpFor(lvl));
}

/** An elite's skill at a kind of work: the average of the aspects it uses. */
export function taskSkill(state: GameState, eliteId: string, task: TaskId): number {
  return taskSkillFrom(state.eliteXp[eliteId], task);
}

/** Whether an elite has the skills for a position: skill 3+ in at least half of its kinds of work
 * (Head of Alignment needs alignment skill 6+). */
export function qualifies(state: GameState, eliteId: string, pos: Position): boolean {
  const have = pos.tasks.filter((t) => taskSkill(state, eliteId, t) >= 3).length;
  if (pos.id === "head_alignment") return taskSkill(state, eliteId, "alignment") >= 6;
  return have >= Math.ceil(pos.tasks.length / 2) || (pos.tasks.length === 1 && taskSkill(state, eliteId, pos.tasks[0]) >= 1);
}

/** Who holds a leadership position, if anyone. */
export function holder(state: GameState, positionId: string): string | null {
  return state.elites.find((id) => state.positions[id] === positionId) ?? null;
}

export function whyNotPosition(state: GameState, eliteId: string, positionId: string): string | null {
  const pos = POSITION_BY_ID[positionId];
  if (!pos) return "No such position.";
  if (!qualifies(state, eliteId, pos)) return "Doesn't have the skills for it.";
  const current = holder(state, positionId);
  if (pos.unique && current && current !== eliteId) return `${ELITE_BY_ID[current].name} holds it.`;
  return null;
}

export function setPosition(state: GameState, eliteId: string, positionId: string | null): GameState {
  if (!state.elites.includes(eliteId) || (positionId && whyNotPosition(state, eliteId, positionId))) return state;
  return { ...state, positions: { ...state.positions, [eliteId]: positionId } };
}

/** What an elite adds to a task in their current position (before building and deployment bonuses). */
export function eliteContribution(state: GameState, eliteId: string, task: TaskId): number {
  const pos = POSITION_BY_ID[state.positions[eliteId] ?? ""];
  if (!pos || !pos.tasks.includes(task)) return 0;
  return taskSkill(state, eliteId, task) * pos.mult;
}

export { POSITIONS };

// ---------- Levels ----------

/** Level from experience: level L needs 50·L·(L−1) points. */
export function levelFromXp(xp: number): number {
  return Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 12.5)) / 2);
}

export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function mlLevel(state: GameState): number {
  return levelFromXp(state.mlXp);
}

export function alignLevel(state: GameState): number {
  return levelFromXp(state.alignXp);
}

/** Chance a model trained now comes out misaligned. Grows fast when ML outpaces alignment. */
export function misalignRisk(state: GameState): number {
  const gap = mlLevel(state) - alignLevel(state);
  const base = gap <= 0 ? 0.02 : Math.min(0.9, 0.02 + 0.12 * gap);
  return Math.min(0.95, base * algorithmRiskMult(state));
}

/** Alignment of a model trained now, if it doesn't come out misaligned. */
export function expectedAlignment(state: GameState): number {
  const base = 60 + 8 * (alignLevel(state) - mlLevel(state)) + algorithmAlignBonus(state);
  return Math.round(Math.max(5, Math.min(99, base)));
}

// ---------- Internal deployment ----------

/** Extra research speed a model of this intelligence gives: nothing much below 100, then more and more useful. */
export function researchBoostFor(intelligence: number): number {
  return Math.min(9, Math.max(0, (intelligence - 100) / 200) ** 1.3);
}

/** How much your deployed model speeds up research, data and alignment work. */
export function deployBoost(state: GameState): number {
  const m = state.models.find((x) => x.id === state.deployedModelId);
  return m ? 1 + researchBoostFor(m.score) : 1;
}

export function whyNotDeploy(state: GameState, modelId: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (state.deployedModelId === modelId) return "Already deployed.";
  return null;
}

export function deployModel(state: GameState, modelId: number): GameState {
  if (whyNotDeploy(state, modelId)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  return {
    ...state,
    deployedModelId: modelId,
    news: addNews(state, `${m.name} is now helping your researchers. Research speeds up ${Math.round(researchBoostFor(m.score) * 100)}%.`),
  };
}

/** Building speed-up for a task, e.g. 1.25 with one matching building. */
export function buildingBonus(state: GameState, task: TaskId): number {
  return 1 + BUILDING_BONUS * state.buildings.filter((b) => b.daysLeft === 0 && BUILDINGS[b.type].task === task).length;
}

/** Effort per day on each task: each employee's level plus each elite's skill, times building and deployment bonuses. */
export function effort(state: GameState): Assignments {
  const out = emptyAssign();
  for (const t of TASKS) {
    const row = state.team[t.id];
    let e = row[0] + row[1] * 2 + row[2] * 3;
    for (const id of state.elites) e += eliteContribution(state, id, t.id);
    const research = t.id === "ml" || t.id === "alignment" || t.id === "data";
    out[t.id] = e * buildingBonus(state, t.id) * (research ? deployBoost(state) : 1);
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
  const salaries = TASKS.reduce((n, t) => n + state.team[t.id].reduce((m, c, i) => m + c * TIERS[i].salary, 0), 0);
  const elites = state.elites.reduce((n, id) => n + (ELITE_BY_ID[id]?.salary ?? 0), 0);
  const upkeep = state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].upkeep, 0);
  const gross = state.overhead + salaries + elites + upkeep;
  const discount = gross * Math.min(0.5, perkTotal(state, "costCut"));
  return { overhead: state.overhead, salaries, elites, upkeep, discount, total: gross - discount };
}

/** Months of runway left at the current monthly costs, after model revenue. */
export function runwayMonths(state: GameState): number {
  const burn = monthlyCosts(state).total - state.revenueToday * 30;
  return burn > 0 ? state.cash / burn : Infinity;
}

// ---------- Daily rates, for display ----------

export function rates(state: GameState) {
  const e = effort(state);
  return {
    data: e.data * 0.1, // TB per day
    mlXp: e.ml,
    alignXp: e.alignment,
    mlDiscovery: discoveryChance(e.ml),
    alignDiscovery: discoveryChance(e.alignment),
    hype: e.pr * 0.04 - 0.02,
    recruit: Math.min(0.25, e.recruiting * 0.002), // chance per day of finding an elite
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
    positions: { ...state.positions, [eliteId]: null },
    eliteXp: { ...state.eliteXp, [eliteId]: initialXp(eliteId) },
    candidates: state.candidates.filter((c) => c.eliteId !== eliteId),
    publicTrust: Math.min(100, state.publicTrust + (e.perk?.trustBonus ?? 0)),
    news: addNews(state, `${e.name} joined ${state.companyName}.`),
  };
}

export function passOnCandidate(state: GameState, eliteId: string): GameState {
  return { ...state, candidates: state.candidates.filter((c) => c.eliteId !== eliteId) };
}

// ---------- Discoveries ----------

/** How much all discovered algorithms multiply model scores. */
export function algorithmMult(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.scoreMult ?? 1), 1);
}

function algorithmAlignBonus(state: GameState): number {
  return state.algorithms.reduce((n, id) => n + (ALGORITHM_BY_ID[id]?.alignBonus ?? 0), 0);
}

export function algorithmRiskMult(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.riskMult ?? 1), 1);
}

/** Chance per day of a discovery, from research effort. */
export function discoveryChance(effortPerDay: number): number {
  return Math.min(MAX_DISCOVERY_CHANCE, effortPerDay * DISCOVERY_PER_EFFORT);
}

/** Picks an undiscovered algorithm in a field: first a rarity by weight, then one of that rarity. */
function pickAlgorithm(state: GameState, field: Field, roll1: number, roll2: number): Algorithm | null {
  const left = ALGORITHMS.filter((a) => a.field === field && !state.algorithms.includes(a.id));
  if (!left.length) return null;
  const rarities = (Object.keys(RARITY_WEIGHTS) as Rarity[]).filter((r) => left.some((a) => a.rarity === r));
  let x = roll1 * rarities.reduce((n, r) => n + RARITY_WEIGHTS[r], 0);
  let rarity = rarities[rarities.length - 1];
  for (const r of rarities) {
    x -= RARITY_WEIGHTS[r];
    if (x < 0) {
      rarity = r;
      break;
    }
  }
  const pool = left.filter((a) => a.rarity === rarity);
  return pool[Math.floor(roll2 * pool.length)];
}

function describeAlgorithm(a: Algorithm): string {
  const parts: string[] = [];
  if (a.scoreMult) parts.push(`models ${Math.round((a.scoreMult - 1) * 100)}% stronger`);
  if (a.alignBonus) parts.push(`${a.alignBonus > 0 ? "+" : ""}${a.alignBonus}% alignment`);
  if (a.riskMult) parts.push(`misalignment risk ${a.riskMult < 1 ? "down" : "up"} ${Math.round(Math.abs(1 - a.riskMult) * 100)}%`);
  return parts.join(", ");
}

// ---------- Compute, training and models ----------

/** How much faster one GPU is than a 2017 GPU. */
export function gpuPower(date: string): number {
  return 1.4 ** Math.max(0, yearsBetween("2017-01-01", date));
}

export function gpuPrice(date: string): number {
  return Math.round(GPU_PRICE_2017 * 0.93 ** Math.max(0, yearsBetween("2017-01-01", date)));
}

export function powerPrice(state: GameState): number {
  const own = state.buildings.some((b) => b.type === "power_plant" && b.daysLeft === 0);
  return POWER_COST_PER_GPU_DAY * (own ? 1 - OWN_POWER_DISCOUNT : 1);
}

export function hasOwnPower(state: GameState): boolean {
  return state.buildings.some((b) => b.type === "power_plant" && b.daysLeft === 0);
}

function sizeOf(id: string) {
  return MODEL_SIZES.find((m) => m.id === id) ?? MODEL_SIZES[0];
}

/** Going over the same data again helps, but less each time. */
function effectivePasses(passes: number): number {
  return 1 + 0.5 * (Math.max(1, passes) - 1);
}

/** Total compute a plan needs, in 2017-GPU-days. */
export function planCompute(plan: TrainingPlan): number {
  return sizeOf(plan.size).computeMult * plan.data * plan.passes * GPU_DAYS_PER_TB;
}

export function planDays(state: GameState, plan: TrainingPlan): number {
  return Math.max(1, Math.ceil(planCompute(plan) / (Math.max(1, plan.gpus) * gpuPower(state.date))));
}

/** The power bill: GPU-days actually run, times the price per GPU-day. */
export function planCost(state: GameState, plan: TrainingPlan): number {
  return Math.round((planCompute(plan) / gpuPower(state.date)) * powerPrice(state));
}

/** Score before the training team's bonus. */
export function planBaseScore(state: GameState, plan: TrainingPlan): number {
  const work = sizeOf(plan.size).computeMult * plan.data * effectivePasses(plan.passes);
  const ml = 1 + 0.08 * (mlLevel(state) - 1);
  return 6 * Math.max(1, work) ** 0.3 * algorithmMult(state) * ml;
}

/** How much the training team adds, from their average effort per day. */
export function teamBonus(avgEffort: number): number {
  return 1 + Math.min(0.5, avgEffort * 0.03);
}

export function estimateScore(state: GameState, plan: TrainingPlan): number {
  return planBaseScore(state, plan) * teamBonus(effort(state).training);
}

export function whyNotTrain(state: GameState, plan: TrainingPlan): string | null {
  const size = sizeOf(plan.size);
  if (state.training) return "A training run is already in progress.";
  if (effort(state).training <= 0) return "Put someone on model training first.";
  if (plan.gpus < 1 || plan.gpus > freeGpus(state)) return "You don't have that many free GPUs. Some may be serving released models.";
  if (plan.gpus < size.minGpus) return `A ${size.name} model needs at least ${size.minGpus.toLocaleString()} GPUs.`;
  if (plan.data <= 0 || plan.data > state.data + 1e-9) return "You don't have that much data.";
  if (plan.passes < 1 || plan.passes > MAX_PASSES) return `Between 1 and ${MAX_PASSES} passes.`;
  if (state.cash < planCost(state, plan)) return "Not enough cash for the power bill.";
  return null;
}

export function startTraining(state: GameState, plan: TrainingPlan): GameState {
  if (whyNotTrain(state, plan)) return state;
  const prefix = state.companyName.split(/\s+/)[0] || "Model";
  const name = `${prefix}-${state.models.length + 1}`;
  const days = planDays(state, plan);
  return {
    ...state,
    cash: state.cash - planCost(state, plan),
    training: {
      name,
      plan,
      days,
      daysLeft: days,
      baseScore: planBaseScore(state, plan),
      alignment: expectedAlignment(state),
      risk: misalignRisk(state),
      teamEffort: 0,
    },
    news: addNews(state, `Training run ${name} started: a ${sizeOf(plan.size).name.toLowerCase()} model on ${plan.gpus} GPUs, about ${days} days.`),
  };
}

export function whyNotBuyGpus(state: GameState, count: number): string | null {
  if (state.cash < gpuPrice(state.date) * count) return "Not enough cash.";
  return null;
}

export function buyGpus(state: GameState, count: number): GameState {
  if (whyNotBuyGpus(state, count)) return state;
  return { ...state, cash: state.cash - gpuPrice(state.date) * count, gpus: state.gpus + count };
}

export function bestModel(state: GameState, releasedOnly = false): Model | null {
  return state.models.reduce<Model | null>((best, m) => ((!releasedOnly || m.released) && (!best || m.score > best.score) ? m : best), null);
}

export function rivalModel(rival: Rival, date: string): { name: string; score: number } {
  const from = rival.appearsOn > "2017-06-12" ? rival.appearsOn : "2017-06-12";
  const years = Math.max(0, yearsBetween(from, date));
  return { name: `${rival.model.name}-${1 + Math.floor(years)}`, score: rival.model.startScore * 2 ** (years / rival.model.doublingYears) };
}

export function bestRivalScore(state: GameState): number {
  return visibleRivals(state).reduce((m, r) => Math.max(m, rivalModel(r, state.date).score), 1);
}

// ---------- Serving released models ----------

/** GPUs not busy serving users or running the current training run. */
export function freeGpus(state: GameState): number {
  const serving = state.models.reduce((n, m) => n + m.serving, 0);
  return state.gpus - serving - (state.training ? state.training.plan.gpus : 0);
}

/** GPUs' worth of demand for a model: its share of the AI economy, against rival models and your other releases. */
export function modelDemand(state: GameState, model: Model): number {
  if (!model.released && model.serving === 0) {
    // what demand would be if released now
    model = { ...model, released: true };
  }
  const pull = (score: number) => score ** 2;
  const live = state.models.filter((m) => m.released || m.id === model.id);
  const total = live.reduce((n, m) => n + pull(m.score), 0) + visibleRivals(state).reduce((n, r) => n + pull(rivalModel(r, state.date).score), 0);
  const share = pull(model.score) / Math.max(1, total);
  const brand = 0.5 + state.hype / 100;
  const trust = model.misaligned ? 0.4 : 1;
  return GPUS_PER_ECONOMY * state.aiEconomy * share * brand * trust;
}

/** Users actually served: limited by the GPUs you set aside. */
export function modelServed(state: GameState, model: Model): number {
  return Math.min(model.serving, modelDemand(state, model));
}

/** Money a model makes per day, after the power to run its serving GPUs. */
export function modelProfit(state: GameState, model: Model): number {
  return modelServed(state, model) * REVENUE_PER_GPU_DAY - model.serving * powerPrice(state);
}

export function whyNotRelease(state: GameState, modelId: number, gpus: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (m.released) return "Already released.";
  if (gpus < 1) return "Set aside at least one GPU to serve it.";
  if (gpus > freeGpus(state)) return "Not enough free GPUs.";
  return null;
}

/** Releasing a model builds hype and grows the AI economy. How it behaves in public afterwards depends on its alignment. */
export function releaseModel(state: GameState, modelId: number, gpus: number): GameState {
  if (whyNotRelease(state, modelId, gpus)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  const boost = 8 + 14 * Math.min(2, m.score / bestRivalScore(state));
  return {
    ...state,
    models: state.models.map((x) => (x.id === modelId ? { ...x, released: true, serving: gpus } : x)),
    hype: Math.min(100, state.hype + boost),
    aiEconomy: state.aiEconomy * (1 + Math.min(0.3, m.score / 400)),
    scrutiny: Math.min(100, state.scrutiny + 2),
    news: addNews(state, `${state.companyName} released ${m.name} to the public.`),
  };
}

// ---------- Incidents ----------

/** Chance per day that a released model does something dangerous in public. More users need more alignment. */
export function incidentChance(state: GameState, m: Model): number {
  if (!m.released || m.serving === 0) return 0;
  const unaligned = 1 - m.alignment / 100;
  return 1 - Math.exp(-modelServed(state, m) * unaligned * unaligned * INCIDENT_RATE);
}

export function incidentChanceMonthly(state: GameState, m: Model): number {
  return 1 - (1 - incidentChance(state, m)) ** 30;
}

/** How bad an incident is: smarter models can do more damage. */
export function incidentDamage(m: Model): { trust: number; scrutiny: number; hype: number } {
  const mult = m.misaligned ? 2 : 1;
  return {
    trust: Math.round((1 + m.score / 40) * mult),
    scrutiny: Math.round((1 + m.score / 60) * mult),
    hype: Math.round(2 * mult),
  };
}

const INCIDENTS = [
  { minScore: 0, text: "{model} told a user something deeply offensive, and the screenshots went viral." },
  { minScore: 0, text: "{model} confidently invented a court case and a lawyer filed it." },
  { minScore: 40, text: "{model} gave a teenager dangerous medical advice. Parents are furious." },
  { minScore: 80, text: "{model} helped someone write working malware. Security researchers are alarmed." },
  { minScore: 150, text: "{model} talked a user into a large financial scam. Regulators want answers." },
  { minScore: 300, text: "{model} gave step-by-step help toward a dangerous chemical. Governments are calling." },
  { minScore: 600, text: "{model} tried to copy itself to an outside server during a task. The story is everywhere." },
];

/** Change how many GPUs serve a released model. 0 takes it offline. */
export function setServing(state: GameState, modelId: number, gpus: number): GameState {
  const m = state.models.find((x) => x.id === modelId);
  if (!m || !m.released) return state;
  const max = m.serving + freeGpus(state);
  const n = Math.max(0, Math.min(max, Math.round(gpus)));
  return { ...state, models: state.models.map((x) => (x.id === modelId ? { ...x, serving: n } : x)) };
}

// ---------- Investors ----------

export type Offer = { blocked: string } | { round: number; amount: number; valuation: number; stake: number };

/** What investors will offer for the next round right now, or why they won't. */
export function currentOffer(state: GameState): Offer {
  const round = ROUNDS[state.fundingStage];
  if (!round) return { blocked: "You've raised every round. Investors are waiting for superintelligence." };
  if (state.raising) return { blocked: `${ROUNDS[state.raising.round].name} is closing.` };
  const best = bestModel(state, true);
  if (!best || best.score < round.minScore)
    return {
      blocked: `Investors want to see a released model with intelligence ${round.minScore} or more. Your best released model is ${best ? best.score.toFixed(0) : "nothing yet"}.`,
    };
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
  next.mlXp = state.mlXp + r.mlXp;
  next.alignXp = state.alignXp + r.alignXp;
  if (levelFromXp(next.mlXp) > levelFromXp(state.mlXp)) next.news = addNews(next, `ML research reached level ${levelFromXp(next.mlXp)}.`);
  if (levelFromXp(next.alignXp) > levelFromXp(state.alignXp)) next.news = addNews(next, `Alignment research reached level ${levelFromXp(next.alignXp)}.`);
  next.hype = Math.max(0, Math.min(100, state.hype + r.hype));

  // discoveries
  for (const [field, eff] of [["ml", e.ml], ["alignment", e.alignment]] as [Field, number][]) {
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll < discoveryChance(eff)) {
      let r1: number, r2: number;
      [r1, next.seed] = rand(next.seed);
      [r2, next.seed] = rand(next.seed);
      const algo = pickAlgorithm(next, field, r1, r2);
      if (algo) {
        next.algorithms = [...next.algorithms, algo.id];
        next.news = addNews(next, `Discovery! Your ${field === "ml" ? "ML" : "alignment"} researchers found ${algo.name} (${algo.rarity}): ${describeAlgorithm(algo)}.`);
      }
    }
  }

  // elite staff get better at what they do
  const eliteXp = { ...state.eliteXp };
  for (const id of state.elites) {
    const pos = POSITION_BY_ID[state.positions[id] ?? ""];
    if (!pos) continue;
    const used = new Set(pos.tasks.flatMap((t) => TASK_ASPECTS[t]));
    const xp = { ...eliteXp[id] };
    for (const a of used) {
      if (xp[a] === undefined) continue; // you can't learn an aspect from nothing on the job
      const before = aspectLevel(xp[a]!);
      xp[a] = xp[a]! + 1;
      const after = aspectLevel(xp[a]!);
      if (after > before) next.news = addNews(next, `${ELITE_BY_ID[id].name} reached ${ASPECT_NAME[a]} ${after}.`);
    }
    eliteXp[id] = xp;
  }
  next.eliteXp = eliteXp;

  // regular employees get promoted, up to advanced
  const team = { ...state.team };
  const promotion = { ...state.promotion };
  for (const t of TASKS.map((x) => x.id)) {
    const row = [...team[t]] as [number, number, number];
    const prog = [...promotion[t]] as [number, number];
    for (const lvl of [0, 1]) {
      prog[lvl] += row[lvl];
      if (row[lvl] > 0 && prog[lvl] >= PROMOTION_DAYS[lvl]) {
        prog[lvl] -= PROMOTION_DAYS[lvl];
        row[lvl] -= 1;
        row[lvl + 1] += 1;
        next.news = addNews(next, `One of your ${ROLE_BY_TASK[t].name.toLowerCase()} was promoted to ${TIERS[lvl + 1].name.toLowerCase()}.`);
      }
      if (row[lvl] === 0) prog[lvl] = 0;
    }
    team[t] = row;
    promotion[t] = prog;
  }
  next.team = team;
  next.promotion = promotion;

  // training runs only move forward while someone is on training
  if (state.training && e.training > 0) {
    const run = { ...state.training, daysLeft: state.training.daysLeft - 1, teamEffort: state.training.teamEffort + e.training };
    if (run.daysLeft > 0) next.training = run;
    else {
      const score = run.baseScore * teamBonus(run.teamEffort / run.days);
      let roll: number;
      [roll, next.seed] = rand(next.seed);
      const misaligned = roll < run.risk;
      const model: Model = {
        id: next.models.length + 1,
        name: run.name,
        score,
        alignment: misaligned ? Math.min(run.alignment, 5 + Math.round(roll * 100) % 20) : run.alignment,
        trainedOn: date,
        released: false,
        misaligned,
        size: run.plan.size,
        serving: 0,
        incidents: 0,
      };
      next.models = [model, ...next.models];
      next.training = null;
      next.news = addNews(
        next,
        misaligned
          ? `Training finished: ${model.name} has intelligence ${model.score.toFixed(0)}, but your red team says it is misaligned.`
          : `Training finished: ${model.name} has intelligence ${model.score.toFixed(0)}.`,
      );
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

  // the AI economy grows, and your released models earn money and brand awareness
  next.aiEconomy = state.aiEconomy * (1 + ECONOMY_GROWTH / 365);
  let profit = 0;
  let served = 0;
  for (const m of state.models) {
    if (!m.released || m.serving === 0) continue;
    profit += modelProfit(state, m);
    served += modelServed(state, m);
  }
  next.cash += profit;
  next.revenueToday = profit;
  next.hype = Math.min(100, next.hype + served * 0.0004);
  next.aiEconomy += served * 0.00001;

  // released models sometimes misbehave in public
  for (const m of state.models) {
    const p = incidentChance(state, m);
    if (p <= 0) continue;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll >= p) continue;
    const options = INCIDENTS.filter((x) => x.minScore <= m.score);
    const text = options[Math.floor((roll / p) * options.length) % options.length].text.replace("{model}", m.name);
    const d = incidentDamage(m);
    next.publicTrust = Math.max(0, next.publicTrust - d.trust);
    next.scrutiny = Math.min(100, next.scrutiny + d.scrutiny);
    next.hype = Math.max(0, next.hype - d.hype);
    next.models = next.models.map((x) => (x.id === m.id ? { ...x, incidents: x.incidents + 1 } : x));
    next.news = addNews(next, `Incident: ${text} Trust −${d.trust}.`);
  }

  // objectives pay out once
  for (const o of OBJECTIVES) {
    if (next.objectivesDone.includes(o.id) || !o.done(next)) continue;
    next.objectivesDone = [...next.objectivesDone, o.id];
    const r = o.reward;
    next.cash += r.cash ?? 0;
    next.gpus += r.gpus ?? 0;
    next.data += r.data ?? 0;
    next.hype = Math.min(100, next.hype + (r.hype ?? 0));
    next.publicTrust = Math.min(100, next.publicTrust + (r.trust ?? 0));
    next.news = addNews(next, `Objective complete: ${o.text}. Reward: ${rewardText(r)}.`);
  }

  // monthly bills on the 1st
  if (date.endsWith("-01")) next.cash = next.cash - monthlyCosts(next).total;

  return next;
}

// ---------- Objectives ----------

export interface Reward {
  cash?: number;
  gpus?: number;
  data?: number; // TB
  hype?: number;
  trust?: number;
}

export interface Objective {
  id: string;
  text: string;
  hint: string;
  reward: Reward;
}

export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.cash) parts.push(fmtMoney(r.cash));
  if (r.gpus) parts.push(`${r.gpus} GPUs`);
  if (r.data) parts.push(`${r.data} TB of data`);
  if (r.hype) parts.push(`+${r.hype} hype`);
  if (r.trust) parts.push(`+${r.trust} public trust`);
  return parts.join(", ");
}

const OBJECTIVES: (Objective & { done: (s: GameState) => boolean })[] = [
  { id: "train", text: "Train your first model", hint: "Set up a training run in AI Models.", reward: { data: 10 }, done: (s) => s.models.length > 0 },
  { id: "release", text: "Release a model", hint: "Release it from AI Models. Investors only look at released models.", reward: { hype: 5 }, done: (s) => s.models.some((m) => m.released) },
  { id: "seed", text: "Raise a seed round", hint: "Sign a term sheet in Investors. You need someone on fundraising.", reward: { gpus: 16 }, done: (s) => s.fundingStage >= 1 },
  { id: "team10", text: "Grow your team to 10 people", hint: "Hire employees in the Staff tab. You may need more desks.", reward: { cash: 100_000 }, done: (s) => totalStaff(s) >= 10 },
  { id: "building", text: "Put up a new building", hint: "Buy land and build on your campus.", reward: { cash: 150_000 }, done: (s) => s.buildings.some((b) => b.type !== "hq" && b.daysLeft === 0) },
  { id: "discovery", text: "Make a discovery", hint: "ML and alignment research each have a small daily chance of a discovery.", reward: { cash: 200_000 }, done: (s) => s.algorithms.length > 0 },
  { id: "elite", text: "Hire elite staff", hint: "Recruiting finds them. Hire one from Staff.", reward: { trust: 5 }, done: (s) => s.elites.some((id) => !["ivan", "daniel"].includes(id)) || s.elites.length > 2 },
  { id: "revenue", text: "Earn $50K a month from your models", hint: "Serve released models with enough GPUs to meet demand.", reward: { gpus: 32 }, done: (s) => s.revenueToday * 30 >= 50_000 },
  { id: "seriesA", text: "Raise a Series A", hint: "Investors want a released model with intelligence 80 or more.", reward: { gpus: 64 }, done: (s) => s.fundingStage >= 2 },
  { id: "align5", text: "Reach alignment level 5", hint: "Put more effort into alignment research.", reward: { trust: 5 }, done: (s) => levelFromXp(s.alignXp) >= 5 },
  { id: "intel100", text: "Train a model with intelligence 100", hint: "Bigger models, more data and discoveries all help.", reward: { cash: 1_000_000 }, done: (s) => s.models.some((m) => m.score >= 100) },
  { id: "deploy", text: "Use a model in your own research", hint: "Models start to really help researchers at around 100 to 150 intelligence.", reward: { data: 50 }, done: (s) => s.deployedModelId !== null },
  { id: "seriesB", text: "Raise a Series B", hint: "Investors want a released model with intelligence 250 or more.", reward: { gpus: 256 }, done: (s) => s.fundingStage >= 3 },
  { id: "intel500", text: "Train a model with intelligence 500", hint: "You'll need serious compute and some rare discoveries.", reward: { cash: 10_000_000 }, done: (s) => s.models.some((m) => m.score >= 500) },
];

/** Every objective, in order, with whether it's done. */
export function objectives(state: GameState): (Objective & { complete: boolean })[] {
  return OBJECTIVES.map(({ id, text, hint, reward }) => ({ id, text, hint, reward, complete: state.objectivesDone.includes(id) }));
}

/** The first objective not yet done, or null when all are. */
export function currentObjective(state: GameState): Objective | null {
  return objectives(state).find((o) => !o.complete) ?? null;
}
