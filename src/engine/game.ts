// Core game state and simulation. No UI code here: the UI calls createGame() once, tick() once per
// game day, and the action functions (build, hire, ...) when the player does something.
// Every function returns a new state instead of changing the old one.
import { CAPABILITIES, PAPERS, capabilityLevel } from "../content/capabilities";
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
import { ASPECT_NAME, aspectLevel, aspectXpFor, DEFAULT_SPECIALTY, PROMOTION_DAYS, SPECIALTIES, SPECIALTY_BY_ASPECT, TASK_ASPECTS, TIERS, tasksFor, type Aspect } from "../content/aspects";
import { BUILDING_BONUS, BUILDINGS, MAX_PLOTS, type BuildingType } from "../content/buildings";
import { ELITE_BY_ID, ELITES, eliteEquity, type Perk } from "../content/elites";
import {
  GPU_DAYS_PER_TB,
  GPU_PRICE_2017,
  MAX_PASSES,
  MODEL_SIZES,
  OWN_POWER_DISCOUNT,
  POWER_COST_PER_GPU_DAY,
  ROUNDS,
  AI_USERS_2017,
  AI_USERS_GROWTH,
  DEMAND_EXPONENT,
  REVENUE_PER_USER_DAY,
  INCIDENT_RATE,
  STARTING_POOL,
  POOL_STEP,
  MAX_POOL,
  IPO_STAKE,
  IPO_DAYS,
} from "../content/funding";
import { POSITION_BY_ID, POSITIONS, type Position } from "../content/positions";
import { RIVAL_BY_ID, RIVALS, type Rival } from "../content/rivals";
import { FARM_BY_KIND, FARM_SITES, FARMS, type FarmKind } from "../content/farms";
import { CHIP_GENS, chipGenAt } from "../content/chips";
import { WORLD_EVENTS, type WorldEvent } from "../content/events";
import { SEIZE_IQ } from "../content/governments";
import {
  DIFFICULTY_BY_ID,
  RACE_EVENTS,
  RACE_MILESTONES,
  RACE_START_DATE,
  RACE_START_SCORE,
  SUPERINTELLIGENCE,
  ASCENSION,
  ASCEND_DAYS,
  frontierIq,
  fromIq,
  toIq,
  type DifficultyId,
} from "../content/difficulty";
import type { StartCondition } from "../content/starts";
import { TASKS, type TaskId } from "../content/tasks";

export interface Building {
  id: number;
  type: BuildingType;
  plot: number; // index into the HQ plot grid
  daysLeft: number; // construction days remaining; 0 = open
}

/** Someone your recruiters found: an elite, or a regular employee of some rarity. */
export type Candidate =
  | { kind: "elite"; id: number; eliteId: string; expires: string; free?: boolean } // free: no signing bonus (an objective reward)
  | { kind: "employee"; id: number; aspect: Aspect; level: number; expires: string };

/** A regular employee: one specialty at level 1–3, working on one task or idle. */
export interface Employee {
  id: number;
  aspect: Aspect;
  level: number;
  task: TaskId | null;
  days: number; // days worked toward the next promotion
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
  misaligned: boolean; // quietly wants something other than what you meant (hidden from the player)
  features: string[]; // product features built in during post-training
  size: string; // ModelSize id
  serving: number; // GPUs set aside to serve users, once released
  stage: "base" | "post"; // base: straight out of pretraining; post: post-trained
  facade: number; // the alignment it shows the world: equal to alignment unless it's misaligned
  risk: number; // chance it is misaligned, from how it was trained
  roll: number; // hidden roll against that risk
  tested: number | null; // how aligned it looked in its last alignment test
  flagged: boolean; // an alignment test caught it being misaligned
}

/** Post-training: the methods to use, and how much to lean towards capability (1) or safety (0). */
export interface PostPlan {
  methods: string[];
  focus: number; // 0–1
  gpus: number;
}

export interface TrainingPlan {
  size: string; // ModelSize id
  gpus: number;
  data: number; // TB
  passes: number; // times over the data
  algorithms: string[]; // pretraining algorithms built in
}

export interface TrainingRun {
  name: string;
  plan: TrainingPlan;
  days: number;
  daysLeft: number;
  baseScore: number; // score before the training team's bonus, fixed when the run starts
  alignment: number; // expected alignment, fixed when the run starts
  risk: number; // chance the model comes out misaligned
  features: string[]; // features it will have
  teamEffort: number; // total training effort so far
  kind: "pre" | "post";
  modelId?: number; // the model being post-trained
}

/** A server farm you bought. Its GPUs join your fleet when setup finishes. */
export interface Farm {
  id: number;
  kind: FarmKind;
  site: number | null; // index into FARM_SITES for big sites; small ones sit near HQ
  daysLeft: number;
}

/** GPUs of one Envy generation that you own. */
export interface ChipBatch {
  gen: number; // index into CHIP_GENS
  count: number;
}

/** A box that pops up in the middle of the screen: chip launches and world events. */
export interface Popup {
  title: string;
  text: string;
  kind: "chip" | "event" | "paper";
  paper?: string; // newspaper name, for kind "paper"
  deck?: string; // line under the headline, for kind "paper"
}

/** One line of the cap table. */
export interface Owner {
  id: string; // "founder", "pool", "public", "elite:<id>" or "round:<n>"
  name: string;
  kind: "founder" | "pool" | "elite" | "investor" | "public";
  share: number; // 0–1
}

export interface Raise {
  round: number; // index into ROUNDS
  amount: number;
  valuation: number;
  daysLeft: number; // can be fractional: good fundraisers close faster
}

export type Assignments = Record<TaskId, number>;

/** Employees per kind of work: [basic, intermediate, advanced]. */

/** Bump this whenever GameState changes shape, so old saved games are not loaded into new code. */
export const SAVE_VERSION = 16;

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
  aiUsers: number; // millions of people using AI; grows over time and with every release
  revenueToday: number; // what your released models earned yesterday, after serving power
  data: number; // terabytes of training data
  xp: Record<TaskId, number>; // accumulated work on each task, sets its level
  land: number; // plots owned
  buildings: Building[];
  nextBuildingId: number;
  staff: Employee[]; // regular employees
  nextPersonId: number; // for employees and candidates
  elites: string[]; // hired elite ids
  positions: Record<string, string | null>; // elite id -> leadership title
  eliteTask: Record<string, TaskId | null>; // elite id -> the one task they work on
  eliteXp: Record<string, Partial<Record<Aspect, number>>>; // elite id -> aspect experience
  candidates: Candidate[]; // people your recruiters have found
  algorithms: string[]; // discovered algorithm ids, in order of discovery
  models: Model[]; // newest first
  deployedModelId: number | null; // your model working as an AI employee
  researchGpus: number; // GPUs running copies of it
  aiTask: TaskId; // what your AI employee works on
  rivalDates: Record<string, string>; // when labs that appear by events (not by date) entered the race
  eventsFired: string[]; // world events that have happened
  rental: { rivalId: string; copies: number } | null; // a rival's public model you pay to use as AI employees
  paidTo: Record<string, number>; // what you've paid each rival for their models
  training: TrainingRun | null;
  fundingStage: number; // index into ROUNDS of the next round
  raising: Raise | null;
  owners: Owner[]; // who owns the company; shares add up to 1
  ipo: { daysLeft: number; amount: number; valuation: number } | null; // roadshow in progress
  isPublic: boolean;
  farms: Farm[]; // data centers you've built
  chips: ChipBatch[]; // GPUs installed in them, by Envy generation
  chipsLeft: number; // Envy GPUs still on the market for you until the next launch
  chipShock: number; // price multiplier from supply shocks; 1 is normal
  popups: Popup[]; // boxes waiting to be shown, oldest first
  raised: { round: number; amount: number; valuation: number; date: string }[];
  news: NewsItem[]; // newest first
  hq: StartCondition["hq"];
  objectivesDone: string[]; // completed objective ids; their rewards have been paid
  race: Race;
  gameOver: { date: string; text: string; won: boolean } | null; // set when the game has ended
  poachReady: Record<string, string>; // rival id -> date you can try poaching from them again
}

/** The AI race: when Infini will reach superintelligence. */
export interface Race {
  difficulty: DifficultyId;
  siDate: string; // when the leading rival lab gets there, as things stand; moves with random events
  lead: string; // the leading rival's id
  milestones: number; // how many RACE_MILESTONES have been announced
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

/** Intelligence on the IQ scale, as text: "7.4", "112", "25,000". */
export function iqText(raw: number): string {
  const iq = toIq(raw);
  return iq < 10 ? iq.toFixed(1) : Math.round(iq).toLocaleString("en-US");
}

function addNews(state: GameState, text: string): NewsItem[] {
  return [{ date: state.date, text }, ...state.news].slice(0, 30);
}

function perkTotal(state: GameState, key: keyof Perk): number {
  return state.elites.reduce((sum, id) => sum + (ELITE_BY_ID[id]?.perk?.[key] ?? 0), 0);
}

function emptyAssign(): Assignments {
  return { ml: 0, alignment: 0, data: 0, training: 0, security: 0, pr: 0, fundraising: 0, recruiting: 0 };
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
  return RIVALS.filter((r) => rivalAppeared(state, r, state.date));
}

function rivalAppeared(state: GameState, r: Rival, date: string): boolean {
  if (r.appearsAtIq !== undefined) return (state.rivalDates[r.id] ?? "9999") <= date;
  return r.appearsOn <= date;
}

/** The rival lab you're racing: Humane in Silicon Startup, Infini otherwise. */
export function leadRival(state: GameState): Rival {
  return RIVAL_BY_ID[state.race.lead] ?? RIVALS[0];
}

/** The lab ahead in the race right now: the lead rival once it exists, before that Infini. */
export function raceLeader(state: GameState): Rival {
  const lead = leadRival(state);
  return rivalAppeared(state, lead, state.date) ? lead : RIVALS[0];
}

/** When the lead rival's superintelligence will have improved itself all the way to ascension. */
export function ascendDate(state: GameState): string {
  return addDays(state.race.siDate, ASCEND_DAYS);
}

// ---------- The AI race ----------

/** Share of calendar time from mid-2017 to Infini's superintelligence date, 0–1. */
function raceTime(state: GameState, date = state.date): number {
  const total = yearsBetween(RACE_START_DATE, state.race.siDate);
  return Math.max(0, Math.min(1, yearsBetween(RACE_START_DATE, date) / total));
}

/** How far Infini is toward superintelligence, 0–1 (in orders of magnitude of intelligence). Progress speeds up over time. */
export function raceProgress(state: GameState, date = state.date): number {
  return raceTime(state, date) ** 1.3;
}

function rivalStrength(state: GameState, r: Rival): number {
  if (r.id === state.race.lead) return 1;
  const base = r.id === "infini" ? 0.97 : r.model.strength;
  if (!r.model.catchUp) return base;
  const from = state.rivalDates[r.id] ?? r.appearsOn;
  return Math.min(0.96, base + r.model.catchUp * Math.max(0, yearsBetween(from, state.date)));
}

// Raw capability grows this much per day once a superintelligence improves itself (about 18 months to ascension).
const SELF_IMPROVE_RATE = Math.log(ASCENSION / SUPERINTELLIGENCE) / ASCEND_DAYS;

/** A rival lab's best model. Raw capability; the lead rival goes exponential after its superintelligence date. */
export function rivalModel(state: GameState, rival: Rival): { name: string; score: number } {
  const years = Math.max(0, yearsBetween(RACE_START_DATE, state.date));
  let score = fromIq(frontierIq(raceTime(state)) * rivalStrength(state, rival) ** 1.5);
  if (rival.id === state.race.lead && state.date > state.race.siDate) {
    const days = yearsBetween(state.race.siDate, state.date) * 365.25;
    score = SUPERINTELLIGENCE * Math.exp(SELF_IMPROVE_RATE * days);
  }
  return { name: `${rival.model.name}-${1 + Math.floor(years)}`, score };
}

/** Smartest released model anywhere, yours or a rival's (raw). */
export function bestReleasedAnywhere(state: GameState): number {
  const mine = bestModel(state, true)?.score ?? 0;
  return Math.max(mine, ...visibleRivals(state).map((r) => rivalModel(state, r).score));
}

/** Early, mid or late game, by the smartest released model anywhere. */
export function gameStage(state: GameState): "early" | "mid" | "late" {
  const iq = toIq(bestReleasedAnywhere(state));
  return iq < 30 ? "early" : iq < 90 ? "mid" : "late";
}

export function siDifficulty(state: GameState) {
  return DIFFICULTY_BY_ID[state.race.difficulty];
}

// ---------- Setup ----------

export function createGame(
  start: StartCondition,
  founderName: string,
  companyName: string,
  difficulty: DifficultyId = "medium",
  seed = Date.now() % 2147483647,
): GameState {
  const d = DIFFICULTY_BY_ID[difficulty];
  let dateRoll: number;
  [dateRoll, seed] = rand(seed);
  const siDate = addDays(`${d.from}-01-01`, Math.floor(dateRoll * yearsDays(d.from, d.to)));
  const buildings: Building[] = start.buildings.map((type, i) => ({ id: i + 1, type, plot: i, daysLeft: 0 }));
  const staff: Employee[] = [];
  for (const t of TASKS.map((x) => x.id)) {
    (start.team[t] ?? []).forEach((n, i) => {
      for (let k = 0; k < n; k++) staff.push({ id: staff.length + 1, aspect: DEFAULT_SPECIALTY[t], level: i + 1, task: t, days: 0 });
    });
  }
  const eliteXp: GameState["eliteXp"] = {};
  for (const id of start.elites) eliteXp[id] = initialXp(id);
  // Elites start with their given title and task, or on what they're best at.
  const positions: Record<string, string | null> = {};
  const eliteTask: Record<string, TaskId | null> = {};
  for (const id of start.elites) {
    positions[id] = start.positions?.[id] ?? null;
    eliteTask[id] = start.work?.[id] ?? bestTaskFrom(eliteXp[id]);
  }
  return {
    startId: start.id,
    founderName,
    companyName,
    date: start.startDate,
    seed,
    cash: start.cash,
    overhead: start.overhead,
    gpus: start.gpus * CHIP_GENS[chipGenAt(start.startDate)].power,
    publicTrust: start.publicTrust,
    scrutiny: start.scrutiny,
    hype: 10,
    aiUsers: AI_USERS_2017,
    revenueToday: 0,
    data: 5,
    xp: mapTasks(() => 0),
    land: start.land,
    buildings,
    nextBuildingId: buildings.length + 1,
    staff,
    nextPersonId: staff.length + 1,
    elites: [...start.elites],
    positions,
    eliteTask,
    eliteXp,
    candidates: [],
    algorithms: ALGORITHMS.filter((a) => a.starting).map((a) => a.id),
    models: [],
    deployedModelId: null,
    researchGpus: 0,
    aiTask: "ml",
    rivalDates: {},
    eventsFired: [],
    rental: null,
    paidTo: {},
    training: null,
    fundingStage: start.fundingStage ?? 0,
    raising: null,
    owners: startingOwners(start, founderName),
    ipo: null,
    isPublic: false,
    farms: startFarms(start.gpus),
    chips: [{ gen: chipGenAt(start.startDate), count: start.gpus }],
    chipsLeft: marketShare(chipGenAt(start.startDate)),
    chipShock: 1,
    popups: [],
    raised: [],
    news: [],
    hq: start.hq,
    objectivesDone: [],
    race: { difficulty, siDate, milestones: 0, lead: start.leadRival ?? "infini" },
    gameOver: null,
    poachReady: {},
  };
}

/** Elites you start with are part of the founding team and hold a bigger slice. */
const FOUNDING_TEAM_STAKE = 0.08;

/**
 * Bring a save from an older version of the game up to date: anything the old save doesn't have
 * is taken from a fresh game with the same start, founder and company. Returns null if it can't be played.
 */
export function upgradeSave(start: StartCondition, saved: Partial<GameState>): GameState | null {
  try {
    if (!saved.date || !saved.founderName || !saved.companyName) return null;
    const fresh = createGame(start, saved.founderName, saved.companyName, saved.race?.difficulty ?? "medium");
    const merged: Record<string, unknown> = { ...fresh };
    for (const [k, v] of Object.entries(saved)) {
      const base = (fresh as unknown as Record<string, unknown>)[k];
      const isRecord = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
      merged[k] = isRecord(base) && isRecord(v) ? { ...(base as object), ...(v as object) } : v;
    }
    const game = merged as unknown as GameState;
    for (const id of fresh.algorithms) if (!game.algorithms.includes(id)) game.algorithms = [id, ...game.algorithms];
    game.models = game.models.map((m) => ({
      ...m,
      features: m.features ?? [],
      stage: m.stage ?? "post",
      facade: m.facade ?? (m.misaligned ? Math.max(m.alignment, 60) : m.alignment),
      risk: m.risk ?? (m.misaligned ? 1 : 0),
      roll: m.roll ?? (m.misaligned ? 0 : 1),
      tested: m.tested === undefined ? (m.misaligned ? null : m.alignment) : m.tested,
      flagged: m.flagged ?? false,
    }));
    if (game.training) {
      const plan = { ...game.training.plan, algorithms: game.training.plan.algorithms ?? preAlgorithms(game) };
      game.training = { ...game.training, plan, features: game.training.features ?? [], kind: game.training.kind ?? "pre" };
    }
    tick(game); // make sure it runs
    return game;
  } catch {
    return null;
  }
}

/** The data center a start comes with: the smallest one that holds its GPUs. */
function startFarms(gpus: number): Farm[] {
  const def = FARMS.find((f) => f.slots >= gpus) ?? FARMS[FARMS.length - 1];
  return [{ id: 1, kind: def.kind, site: def.slots >= 1024 ? 0 : null, daysLeft: 0 }];
}

function startingOwners(start: StartCondition, founderName: string): Owner[] {
  const elites: Owner[] = start.elites.map((id) => ({ id: `elite:${id}`, name: ELITE_BY_ID[id]?.name ?? id, kind: "elite", share: Math.max(eliteEquity(id), FOUNDING_TEAM_STAKE) }));
  const taken = STARTING_POOL + elites.reduce((n, o) => n + o.share, 0);
  return [{ id: "founder", name: founderName || "You", kind: "founder", share: 1 - taken }, ...elites, { id: "pool", name: "Stock pool for elite hires", kind: "pool", share: STARTING_POOL }];
}

function yearsDays(fromYear: number, toYear: number): number {
  return Math.round((Date.parse(`${toYear}-12-31T00:00:00Z`) - Date.parse(`${fromYear}-01-01T00:00:00Z`)) / 86_400_000);
}

// ---------- People ----------

/** Regular employees, optionally only those working on one task. */
export function teamSize(state: GameState, task?: TaskId): number {
  return task ? state.staff.filter((p) => p.task === task).length : state.staff.length;
}

export function totalStaff(state: GameState): number {
  return state.staff.length + state.elites.length;
}

export function desks(state: GameState): number {
  return state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].desks, 0);
}

/** Employees who could work on a task (their specialty fits it). */
export function canWorkOn(p: Employee, task: TaskId): boolean {
  return tasksFor(p.aspect).includes(task);
}

/** Put an employee on a task, or take them off work (null). */
export function assignEmployee(state: GameState, employeeId: number, task: TaskId | null): GameState {
  const p = state.staff.find((x) => x.id === employeeId);
  if (!p || (task && !canWorkOn(p, task))) return state;
  return { ...state, staff: state.staff.map((x) => (x.id === employeeId ? { ...x, task } : x)) };
}

/** Add one worker to a task: the best idle employee who can do it. Returns the state unchanged if there is none. */
export function addWorker(state: GameState, task: TaskId): GameState {
  const p = [...state.staff].filter((x) => x.task === null && canWorkOn(x, task)).sort((a, b) => b.level - a.level)[0];
  return p ? assignEmployee(state, p.id, task) : state;
}

/** Take one worker off a task: the least experienced one. They become idle. */
export function removeWorker(state: GameState, task: TaskId): GameState {
  const p = [...state.staff].filter((x) => x.task === task).sort((a, b) => a.level - b.level)[0];
  return p ? assignEmployee(state, p.id, null) : state;
}

export function fireEmployee(state: GameState, employeeId: number): GameState {
  return { ...state, staff: state.staff.filter((x) => x.id !== employeeId) };
}

export function whyNotHireCandidate(state: GameState, candidateId: number): string | null {
  const c = state.candidates.find((x) => x.id === candidateId);
  if (!c) return "This lead has gone cold.";
  if (c.kind === "elite") return whyNotHireElite(state, c.eliteId, c.free);
  if (totalStaff(state) >= desks(state)) return "No free desks. Build more buildings or let someone go.";
  if (state.cash < TIERS[c.level - 1].hireCost) return "Not enough cash.";
  return null;
}

/** Hire someone your recruiters found. Employees start on the first task their specialty fits. */
export function hireCandidate(state: GameState, candidateId: number): GameState {
  const c = state.candidates.find((x) => x.id === candidateId);
  if (!c || whyNotHireCandidate(state, candidateId)) return state;
  if (c.kind === "elite") return hireElite(state, c.eliteId, c.free);
  const p: Employee = { id: state.nextPersonId, aspect: c.aspect, level: c.level, task: tasksFor(c.aspect)[0] ?? null, days: 0 };
  return {
    ...state,
    cash: state.cash - TIERS[c.level - 1].hireCost,
    staff: [...state.staff, p],
    nextPersonId: state.nextPersonId + 1,
    candidates: state.candidates.filter((x) => x.id !== candidateId),
  };
}

export function whyNotHireEmployee(state: GameState, level: number): string | null {
  if (totalStaff(state) >= desks(state)) return "No free desks. Build more on your campus, or let someone go.";
  if (state.cash < TIERS[level - 1].hireCost) return "Not enough cash.";
  return null;
}

/** Hire an employee straight from the job market: pick a specialty and how experienced. */
export function hireEmployee(state: GameState, aspect: Aspect, level: number): GameState {
  if (whyNotHireEmployee(state, level)) return state;
  const p: Employee = { id: state.nextPersonId, aspect, level, task: tasksFor(aspect)[0] ?? null, days: 0 };
  return { ...state, cash: state.cash - TIERS[level - 1].hireCost, staff: [...state.staff, p], nextPersonId: state.nextPersonId + 1 };
}

export function passOnCandidate(state: GameState, candidateId: number): GameState {
  return { ...state, candidates: state.candidates.filter((c) => c.id !== candidateId) };
}

// ---------- Elite skills ----------

function bestTaskFrom(xp: Partial<Record<Aspect, number>> | undefined): TaskId {
  return TASKS.map((t) => t.id).sort((a, b) => taskSkillFrom(xp, b) - taskSkillFrom(xp, a))[0];
}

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
  if (pos.minSkill !== undefined) return pos.tasks.some((t) => taskSkill(state, eliteId, t) >= pos.minSkill!);
  const have = pos.tasks.filter((t) => taskSkill(state, eliteId, t) >= 3).length;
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

/** What an elite adds to a task (before building and deployment bonuses). Elites work on one task at a time; a title boosts its area. */
export function eliteContribution(state: GameState, eliteId: string, task: TaskId): number {
  if (state.eliteTask[eliteId] !== task) return 0;
  const pos = POSITION_BY_ID[state.positions[eliteId] ?? ""];
  return taskSkill(state, eliteId, task) * (pos && pos.tasks.includes(task) ? pos.mult : 1);
}

export function whyNotEliteTask(state: GameState, eliteId: string, task: TaskId): string | null {
  if (!state.elites.includes(eliteId)) return "Not on your team.";
  if (taskSkill(state, eliteId, task) < 1) return "Doesn't have the skills for it.";
  return null;
}

/** Put an elite on one task (taking them off whatever they were doing), or on nothing (null). */
export function setEliteTask(state: GameState, eliteId: string, task: TaskId | null): GameState {
  if (task && whyNotEliteTask(state, eliteId, task)) return state;
  return { ...state, eliteTask: { ...state.eliteTask, [eliteId]: task } };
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

export function taskLevel(state: GameState, task: TaskId): number {
  return levelFromXp(state.xp[task]);
}

export function mlLevel(state: GameState): number {
  return taskLevel(state, "ml");
}

export function alignLevel(state: GameState): number {
  return taskLevel(state, "alignment");
}

/** What each level of a task is worth. Multipliers grow with every level past 1. */
export function levelPerks(state: GameState) {
  const L = (t: TaskId) => taskLevel(state, t) - 1;
  return {
    data: 1 + 0.1 * L("data"), // data gathered per day
    training: 1 + 0.08 * L("training"), // training speed
    hype: 1 + 0.1 * L("pr"), // hype from PR
    incidentShield: Math.max(0.5, 1 - 0.05 * L("pr")), // trust lost in incidents
    valuation: 1 + 0.06 * L("fundraising"), // investor offers
    recruit: 1 + 0.15 * L("recruiting"), // chance of finding an elite
  };
}

/** One line on what a task's level does, for the Levels screen. */
export function levelPerkText(state: GameState, task: TaskId): string {
  const p = levelPerks(state);
  const pct = (x: number) => `${Math.round((x - 1) * 100)}%`;
  switch (task) {
    case "ml":
      return `Models ×${(1 + 0.08 * (mlLevel(state) - 1)).toFixed(2)} smarter. Running ahead of alignment raises misalignment risk.`;
    case "alignment":
      return "Higher expected alignment and lower misalignment risk.";
    case "data":
      return `+${pct(p.data)} data gathered per day.`;
    case "training":
      return `Training runs go ${pct(p.training)} faster.`;
    case "pr":
      return `+${pct(p.hype)} hype from PR, and incidents cost ${Math.round((1 - p.incidentShield) * 100)}% less trust.`;
    case "fundraising":
      return `Investor offers +${pct(p.valuation)}.`;
    case "recruiting":
      return `+${pct(p.recruit)} chance a week of finding an elite.`;
    case "security":
      return `Blocks ${Math.round(securityDefense(state) * 100)}% of sabotage attempts at today's effort.`;
  }
}

/** Chance a model trained now comes out misaligned. Grows fast when ML outpaces alignment.
 *  Pass the pretraining algorithms to count their risk too (some powerful ones are risky). */
export function misalignRisk(state: GameState, algorithms: string[] = []): number {
  const gap = mlLevel(state) - alignLevel(state);
  const base = gap <= 0 ? 0.02 : Math.min(0.9, 0.02 + 0.12 * gap);
  return Math.min(0.95, base * algorithmRiskMult(state) * chosenProduct(algorithms, "riskMult"));
}

/** Alignment of a base model trained now, before post-training. */
export function baseAlignment(state: GameState): number {
  return Math.round(Math.max(5, Math.min(60, 40 + 8 * (alignLevel(state) - mlLevel(state)))));
}

/** A misaligned model's real alignment, hidden behind the one it shows. */
function hiddenAlignment(facade: number, roll: number): number {
  return Math.min(facade, 5 + (Math.round(roll * 1000) % 20));
}

// ---------- Internal deployment ----------

// ---------- AI employees ----------
// A model you own can work as an employee. It runs on your own GPUs: every copy needs as much compute as
// AI_USERS_EACH ordinary users, and each copy works at a skill set by its intelligence (an average-human
// model is about as good as a rare employee). More GPUs, more copies.
const AI_USERS_EACH = 500_000;
/** Tasks an AI employee can take on. */
export const AI_TASKS: TaskId[] = ["ml", "alignment", "data", "training", "security"];

/** How good one copy of a model is at a job: 3 at intelligence 100, like a rare employee. */
export function aiSkill(m: Model): number {
  return 3 * (toIq(m.score) / 100) ** 2;
}

/** Copies of your AI employee running on its GPUs. */
export function aiCopies(state: GameState): number {
  const m = state.models.find((x) => x.id === state.deployedModelId);
  return m ? (state.researchGpus * usersPerGpu(state, m)) / AI_USERS_EACH : 0;
}

/** Effort your AI employee adds to its task each day. */
export function aiEffort(state: GameState): number {
  const m = state.models.find((x) => x.id === state.deployedModelId);
  return m ? aiCopies(state) * aiSkill(m) : 0;
}

/** GPUs that run about ten copies of a model. */
export function gpusForCopies(state: GameState, m: Model, copies = 10): number {
  return Math.max(1, Math.ceil((copies * AI_USERS_EACH) / usersPerGpu(state, m)));
}

export function whyNotDeploy(state: GameState, modelId: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (state.deployedModelId === modelId) return "Already working for you.";
  if (freeGpus(state) + state.researchGpus < 1) return "No free GPUs to run it on.";
  return null;
}

/** Put a model to work as an employee, on enough GPUs for about ten copies (or as many as are free). */
export function deployModel(state: GameState, modelId: number): GameState {
  if (whyNotDeploy(state, modelId)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  const gpus = Math.min(freeGpus(state) + state.researchGpus, gpusForCopies(state, m));
  return {
    ...state,
    deployedModelId: modelId,
    researchGpus: gpus,
    news: addNews(state, `${m.name} has joined the team as an AI employee, running on ${gpus.toLocaleString("en-US")} GPUs.`),
  };
}

// ---------- Renting rival models ----------
// You can pay to use another lab's public model as AI employees. The money goes to them.
// Labs don't rent out a superintelligence.

/** What one copy of a model this smart costs to rent for a day. */
export function rentPricePerCopy(raw: number): number {
  return 0.02 * toIq(raw) ** 2;
}

export function whyNotRent(state: GameState, rivalId: string): string | null {
  const r = RIVAL_BY_ID[rivalId];
  if (!r || !rivalAppeared(state, r, state.date)) return "No such model on the market.";
  if (rivalModel(state, r).score >= SUPERINTELLIGENCE) return `${r.name} isn't renting out its superintelligence.`;
  return null;
}

/** Rent copies of a rival's public model (0 stops renting). */
export function rentModel(state: GameState, rivalId: string, copies: number): GameState {
  if (copies <= 0) return { ...state, rental: null };
  if (whyNotRent(state, rivalId)) return state;
  const r = RIVAL_BY_ID[rivalId];
  const news = state.rental?.rivalId === rivalId ? state.news : addNews(state, `${state.companyName} is now renting ${r.name}'s ${rivalModel(state, r).name} as AI employees.`);
  return { ...state, rental: { rivalId, copies: Math.round(copies) }, news };
}

export function rentalCostPerDay(state: GameState): number {
  if (!state.rental) return 0;
  const r = RIVAL_BY_ID[state.rental.rivalId];
  return r ? state.rental.copies * rentPricePerCopy(rivalModel(state, r).score) : 0;
}

export function rentalEffort(state: GameState): number {
  if (!state.rental) return 0;
  const r = RIVAL_BY_ID[state.rental.rivalId];
  if (!r) return 0;
  return state.rental.copies * 3 * (toIq(rivalModel(state, r).score) / 100) ** 2;
}

export function setAiTask(state: GameState, task: TaskId): GameState {
  return AI_TASKS.includes(task) ? { ...state, aiTask: task } : state;
}

/** Change how many GPUs run your AI employee. */
export function setResearchGpus(state: GameState, gpus: number): GameState {
  if (state.deployedModelId === null) return state;
  const n = Math.max(1, Math.min(state.researchGpus + freeGpus(state), Math.round(gpus)));
  return { ...state, researchGpus: n };
}

/** Take the AI employee off work and free its GPUs. */
export function stopResearchUse(state: GameState): GameState {
  return { ...state, deployedModelId: null, researchGpus: 0 };
}

/** Building speed-up for a task, e.g. 1.25 with one matching building. */
export function buildingBonus(state: GameState, task: TaskId): number {
  void task;
  return 1 + BUILDING_BONUS; // buildings add desks now, not speed
}

/** Effort per day on each task: each employee's level, each elite's skill and your AI employee, times building bonuses. */
export function effort(state: GameState): Assignments {
  const out = emptyAssign();
  for (const t of TASKS) {
    let e = state.staff.reduce((n, p) => n + (p.task === t.id ? p.level : 0), 0);
    for (const id of state.elites) e += eliteContribution(state, id, t.id);
    if (state.aiTask === t.id) e += aiEffort(state) + rentalEffort(state);
    out[t.id] = e * buildingBonus(state, t.id);
  }
  return out;
}

// ---------- Money ----------

export interface CostBreakdown {
  overhead: number;
  salaries: number;
  elites: number;
  upkeep: number; // buildings plus server farms
  buildings: number;
  farms: number;
  research: number; // power for GPUs running a model for your researchers
  rental: number; // renting a rival's model
  discount: number;
  total: number;
}

export function monthlyCosts(state: GameState): CostBreakdown {
  const salaries = state.staff.reduce((n, p) => n + TIERS[p.level - 1].salary, 0);
  const elites = state.elites.reduce((n, id) => n + (ELITE_BY_ID[id]?.salary ?? 0), 0);
  const buildings = state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].upkeep, 0);
  const farms = state.farms.filter((f) => f.daysLeft === 0).reduce((n, f) => n + FARM_BY_KIND[f.kind].upkeep, 0);
  const upkeep = buildings + farms;
  const research = Math.round(state.researchGpus * computePowerPrice(state) * 30);
  const rental = Math.round(rentalCostPerDay(state) * 30);
  const gross = state.overhead + salaries + elites + upkeep + research + rental;
  const titleCut = state.elites.reduce((n, id) => n + (POSITION_BY_ID[state.positions[id] ?? ""]?.costCut ?? 0), 0);
  const discount = gross * Math.min(0.5, perkTotal(state, "costCut") + titleCut);
  return { overhead: state.overhead, salaries, elites, upkeep, buildings, farms, research, rental, discount, total: gross - discount };
}

/** Profit per month at today's rate: what your models earn (after serving power) minus every monthly cost. */
export function monthlyNet(state: GameState): number {
  return state.revenueToday * 30 - monthlyCosts(state).total;
}

/** Months of runway left at the current monthly costs, after model revenue. */
export function runwayMonths(state: GameState): number {
  const burn = monthlyCosts(state).total - state.revenueToday * 30;
  return burn > 0 ? state.cash / burn : Infinity;
}

// ---------- Daily rates, for display ----------

// Recruiting hunts for elite staff. Once a week there's a small chance of a find: a little anyway, more per
// point of recruiting effort, all scaled by how attractive the company looks (hype and public trust).
// Daniel on recruiting at the start finds an elite every few months. Regular employees are hired directly in Staff.
const RECRUIT_BASE = 0.01; // chance a week with nobody recruiting
const RECRUIT_PER_EFFORT = 0.003;
const MAX_LEADS = 6;

/** How attractive the company is to job seekers: 1 at hype 10 and trust 50. */
export function recruitAppeal(state: GameState): number {
  return 0.4 + state.hype / 100 + state.publicTrust / 100;
}

export function rates(state: GameState) {
  const e = effort(state);
  return {
    data: e.data * 0.1 * levelPerks(state).data, // TB per day
    xp: e, // experience per day on each task
    mlDiscovery: discoveryChance(e.ml),
    alignDiscovery: discoveryChance(e.alignment),
    hype: e.pr * 0.04 * levelPerks(state).hype - 0.02,
    recruit: Math.min(0.08, (RECRUIT_BASE + e.recruiting * RECRUIT_PER_EFFORT) * levelPerks(state).recruit * recruitAppeal(state)), // chance per week of finding an elite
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

export function whyNotHireElite(state: GameState, eliteId: string, free = false): string | null {
  const e = ELITE_BY_ID[eliteId];
  if (!e) return "Unknown person.";
  if (state.elites.includes(eliteId)) return "Already on your team.";
  if (totalStaff(state) >= desks(state)) return "No free desk. Build more buildings or let someone go.";
  if (!free && state.cash < e.signingBonus) return "Not enough cash for the signing bonus.";
  if (poolLeft(state) + 1e-9 < eliteEquity(eliteId))
    return `Not enough stock in the pool: needs ${pctText(eliteEquity(eliteId))}, ${pctText(poolLeft(state))} left. Grow the pool in Investors.`;
  return null;
}

export function hireElite(state: GameState, eliteId: string, free = false): GameState {
  if (whyNotHireElite(state, eliteId, free)) return state;
  const e = ELITE_BY_ID[eliteId];
  return {
    ...state,
    cash: state.cash - (free ? 0 : e.signingBonus),
    owners: grant(state.owners, { id: `elite:${eliteId}`, name: e.name, kind: "elite", share: eliteEquity(eliteId) }),
    elites: [...state.elites, eliteId],
    positions: { ...state.positions, [eliteId]: null },
    eliteTask: { ...state.eliteTask, [eliteId]: bestTaskFrom(initialXp(eliteId)) },
    eliteXp: { ...state.eliteXp, [eliteId]: initialXp(eliteId) },
    candidates: state.candidates.filter((c) => !(c.kind === "elite" && c.eliteId === eliteId)),
    publicTrust: Math.min(100, state.publicTrust + (e.perk?.trustBonus ?? 0)),
    news: addNews(state, `${e.name} joined ${state.companyName}.`),
  };
}


/** Elites who could still join you: available by now and not already yours or on your lead list. */
function elitePool(state: GameState): string[] {
  return ELITES.filter((x) => x.availableFrom <= state.date && !state.elites.includes(x.id) && !state.candidates.some((c) => c.kind === "elite" && c.eliteId === x.id)).map(
    (x) => x.id,
  );
}

function pickSpecialty(roll: number): Aspect {
  const total = SPECIALTIES.reduce((n, sp) => n + sp.weight, 0);
  let x = roll * total;
  for (const sp of SPECIALTIES) {
    if (x < sp.weight) return sp.aspect;
    x -= sp.weight;
  }
  return SPECIALTIES[0].aspect;
}

// ---------- Poaching ----------

export function poachCost(state: GameState, rival: Rival): number {
  return Math.min(50_000_000, Math.round(150_000 * Math.max(1, toIq(rivalModel(state, rival).score) / 5) ** 1.2 / 10_000) * 10_000);
}

/** Chance a poaching attempt lands someone. Hype, trust and your recruiting effort all help. */
export function poachChance(state: GameState): number {
  return Math.max(0.05, Math.min(0.6, 0.1 + state.hype / 400 + state.publicTrust / 400 + effort(state).recruiting * 0.01));
}

export function whyNotPoach(state: GameState, rivalId: string): string | null {
  const rival = RIVALS.find((r) => r.id === rivalId);
  if (!rival || !visibleRivals(state).includes(rival)) return "No such lab.";
  const ready = state.poachReady[rivalId];
  if (ready && ready > state.date) return `Their people won't take your calls until ${ready}.`;
  if (state.cash < poachCost(state, rival)) return "Not enough cash.";
  if (state.candidates.length >= MAX_LEADS) return "Your lead list is full. Hire or pass on someone first.";
  return null;
}

/** Try to lure someone away from a rival. Costs money win or lose; success gives a rare employee or, sometimes, an elite lead. */
export function poach(state: GameState, rivalId: string): GameState {
  if (whyNotPoach(state, rivalId)) return state;
  const rival = RIVALS.find((r) => r.id === rivalId)!;
  let seed = state.seed;
  let hit: number, kind: number, pick: number;
  [hit, seed] = rand(seed);
  [kind, seed] = rand(seed);
  [pick, seed] = rand(seed);
  const next: GameState = {
    ...state,
    seed,
    cash: state.cash - poachCost(state, rival),
    poachReady: { ...state.poachReady, [rivalId]: addDays(state.date, 60) },
  };
  if (hit >= poachChance(state)) {
    next.news = addNews(next, `Nobody at ${rival.name} would bite. The headhunters still sent their bill.`);
    return next;
  }
  const pool = elitePool(state);
  if (pool.length && kind < 0.4) {
    const id = pool[Math.floor(pick * pool.length)];
    next.candidates = [...state.candidates, { kind: "elite", id: state.nextPersonId, eliteId: id, expires: addDays(state.date, 30) }];
    next.news = addNews(next, `${ELITE_BY_ID[id].name} is ready to leave ${rival.name} for you. Make an offer in Staff.`);
  } else {
    const aspect = pickSpecialty(pick);
    next.candidates = [...state.candidates, { kind: "employee", id: state.nextPersonId, aspect, level: 3, expires: addDays(state.date, 30) }];
    next.news = addNews(next, `A rare ${SPECIALTY_BY_ASPECT[aspect].singular} at ${rival.name} wants to join you. Make an offer in Staff.`);
  }
  next.nextPersonId = state.nextPersonId + 1;
  return next;
}

// ---------- Discoveries ----------

/** How much all discovered algorithms could multiply model scores, if you use them all. */
export function algorithmMult(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.scoreMult ?? 1), 1);
}

/** Risk from algorithms that work on their own (not picked per run), like capability evals. */
export function algorithmRiskMult(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.stage ? 1 : ALGORITHM_BY_ID[id]?.riskMult ?? 1), 1);
}

/** Product of one multiplier over a chosen set of algorithms. */
function chosenProduct(ids: string[], key: "scoreMult" | "riskMult" | "smallMult"): number {
  return ids.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

/** Discovered algorithms you can build into a pretraining run. */
export function preAlgorithms(state: GameState): string[] {
  return state.algorithms.filter((id) => ALGORITHM_BY_ID[id]?.stage === "pre");
}

/** Discovered methods and features you can use in post-training. */
export function postMethods(state: GameState): string[] {
  return state.algorithms.filter((id) => ALGORITHM_BY_ID[id]?.stage === "post");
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

/** Product of one multiplier over every algorithm you've discovered. */
function algoProduct(state: GameState, key: "serveMult"): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

export function describeAlgorithm(a: Algorithm): string {
  const parts: string[] = [];
  if (a.starting) parts.push("the foundation everything else builds on");
  if (a.scoreMult) parts.push(`models ${Math.round((a.scoreMult - 1) * 100)}% stronger`);
  if (a.smallMult) parts.push(`small and medium models ${Math.round((a.smallMult - 1) * 100)}% stronger`);
  if (a.serveMult) parts.push(`each GPU serves ${a.serveMult}× the users`);
  if (a.demandMult) parts.push(`feature: ${Math.round((a.demandMult - 1) * 100)}% more demand for new models`);
  if (a.revenueMult) parts.push(`${Math.round((a.revenueMult - 1) * 100)}% more money per user`);
  if (a.alignBonus) parts.push(`${a.alignBonus > 0 ? "+" : ""}${a.alignBonus}% alignment`);
  if (a.riskMult) parts.push(`misalignment risk ${a.riskMult < 1 ? "down" : "up"} ${Math.round(Math.abs(1 - a.riskMult) * 100)}%`);
  return parts.join(", ");
}

// ---------- Compute, training and models ----------

/** Compute of the newest Envy chip on sale, where a 2017 chip is 1. */
export function gpuPower(date: string): number {
  return CHIP_GENS[chipGenAt(date)].power;
}

/** List price of the newest Envy chip. */
export function gpuPrice(date: string): number {
  return CHIP_GENS[chipGenAt(date)].price;
}

/** What you actually pay for the newest chip, after any supply shock. */
export function chipPrice(state: GameState): number {
  return Math.round(gpuPrice(state.date) * state.chipShock);
}

/** The big labs pre-order most of every launch; this much is left on the open market for you. */
const OPEN_MARKET = 0.15;
function marketShare(gen: number): number {
  return Math.round(CHIP_GENS[gen].supply * OPEN_MARKET);
}

/** Power bill for one unit of compute for a day: newer chips do more work per watt. */
export function computePowerPrice(state: GameState): number {
  return powerPrice(state) / gpuPower(state.date);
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
  return sizeOf(plan.size).computeMult * plan.data * plan.passes * GPU_DAYS_PER_TB * algorithmOverhead(plan.algorithms);
}

/** Every extra algorithm in a run adds a little work. */
export function algorithmOverhead(algorithms: string[]): number {
  return 1 + 0.03 * Math.max(0, algorithms.length - 1);
}

export function planDays(state: GameState, plan: TrainingPlan): number {
  return Math.max(1, Math.ceil(planCompute(plan) / Math.max(1, plan.gpus)));
}

/** The power bill: compute-days run, times the price per compute-day. */
export function planCost(state: GameState, plan: TrainingPlan): number {
  return Math.round(planCompute(plan) * computePowerPrice(state));
}

/** Score before the training team's bonus. */
export function planBaseScore(state: GameState, plan: TrainingPlan): number {
  const work = sizeOf(plan.size).computeMult * plan.data * effectivePasses(plan.passes);
  const ml = 1 + 0.08 * (mlLevel(state) - 1);
  const algos = plan.algorithms.filter((id) => state.algorithms.includes(id));
  const small = plan.size === "s" || plan.size === "m" ? chosenProduct(algos, "smallMult") : 1;
  return 8 * Math.max(0.01, work) ** 0.405 * chosenProduct(algos, "scoreMult") * ml * small;
}

/** How far off a prediction can be: a finished model lands anywhere in ±20% of it. */
export const SCORE_SPREAD = 0.2;

/** With scaling laws, you can see a range for a run's intelligence before it starts. */
export function canPredict(state: GameState): boolean {
  return state.algorithms.includes("scaling");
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
  if (!plan.algorithms.includes("transformer")) return "Every run needs the transformer architecture.";
  if (plan.algorithms.some((id) => !state.algorithms.includes(id))) return "You haven't discovered one of those algorithms.";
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
      alignment: baseAlignment(state),
      risk: misalignRisk(state, plan.algorithms),
      features: [],
      teamEffort: 0,
      kind: "pre",
    },
    news: addNews(state, `Training run ${name} started: a ${sizeOf(plan.size).name.toLowerCase()} model on ${plan.gpus} GPUs, about ${days} days.`),
  };
}

// ---------- Post-training ----------
// A base model straight out of pretraining is raw. Post-training teaches it to be useful and safe:
// pick the methods you've discovered and how much to lean towards capability or safety.

/** Compute for post-training, in 2017-GPU-days: a small slice of a full run, more with more methods. */
export function postCompute(m: Model, plan: PostPlan): number {
  return sizeOf(m.size).computeMult * 20 * (4 + plan.methods.length);
}

export function postDays(m: Model, plan: PostPlan): number {
  return Math.max(1, Math.ceil(postCompute(m, plan) / Math.max(1, plan.gpus)));
}

export function postCost(state: GameState, m: Model, plan: PostPlan): number {
  return Math.round(postCompute(m, plan) * computePowerPrice(state));
}

/** What post-training does, worked out when it starts. Kept from the player until it finishes. */
function postResult(m: Model, plan: PostPlan) {
  const methods = plan.methods.map((id) => ALGORITHM_BY_ID[id]).filter(Boolean);
  const gain = 1.05 * methods.reduce((x, a) => x * (a.scoreMult ?? 1), 1);
  const align = (20 + methods.reduce((n, a) => n + (a.alignBonus ?? 0), 0)) * (1.5 - plan.focus);
  return {
    score: m.score * gain ** (0.5 + plan.focus),
    facade: Math.round(Math.min(99, m.facade + align)),
    risk: Math.min(0.95, m.risk * methods.reduce((x, a) => x * (a.riskMult ?? 1), 1)),
    features: methods.filter((a) => a.feature).map((a) => a.id),
  };
}

export function whyNotPostTrain(state: GameState, modelId: number, plan: PostPlan): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (m.stage === "post") return "Already post-trained.";
  if (m.released) return "It's already out. Post-train a model before you release it.";
  if (state.training) return "Wait for the current training run to finish.";
  if (effort(state).training <= 0) return "Put someone on model training first.";
  if (plan.gpus < 1 || plan.gpus > freeGpus(state)) return "Not enough free GPUs.";
  if (plan.methods.some((id) => !postMethods(state).includes(id))) return "You haven't discovered one of those methods.";
  if (state.cash < postCost(state, m, plan)) return "Not enough cash for the power bill.";
  return null;
}

export function startPostTraining(state: GameState, modelId: number, plan: PostPlan): GameState {
  if (whyNotPostTrain(state, modelId, plan)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  const days = postDays(m, plan);
  const r = postResult(m, plan);
  return {
    ...state,
    cash: state.cash - postCost(state, m, plan),
    training: {
      name: m.name,
      plan: { size: m.size, gpus: plan.gpus, data: 0, passes: 1, algorithms: plan.methods },
      days,
      daysLeft: days,
      baseScore: r.score,
      alignment: r.facade,
      risk: r.risk,
      features: r.features,
      teamEffort: 0,
      kind: "post",
      modelId,
    },
    news: addNews(state, `Post-training ${m.name} started, about ${days} days.`),
  };
}

// ---------- Alignment tests ----------
// You never see a model's real alignment. A test tells you how aligned it looks; a misaligned model
// looks fine unless the test catches it, which gets likelier with alignment research.

export function alignmentTestCost(m: Model): number {
  return Math.round((30_000 * Math.sqrt(sizeOf(m.size).computeMult)) / 1000) * 1000;
}

/** Chance one test catches a misaligned model. */
export function detectChance(state: GameState): number {
  const bonus: Record<string, number> = { evals: 0.15, features: 0.15, debate: 0.1, oversight: 0.1, steering: 0.05, elk: 0.25, corrigibility: 0.1 };
  const fromAlgos = state.algorithms.reduce((n, id) => n + (bonus[id] ?? 0), 0);
  return Math.min(0.9, 0.1 + 0.05 * alignLevel(state) + fromAlgos);
}

/** How far a reading can be off, in points. */
export function testError(state: GameState): number {
  return Math.max(2, 12 - alignLevel(state));
}

export function whyNotTestAlignment(state: GameState, modelId: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (effort(state).alignment <= 0) return "Put someone on alignment research first.";
  if (state.cash < alignmentTestCost(m)) return "Not enough cash.";
  return null;
}

export function testAlignment(state: GameState, modelId: number): GameState {
  if (whyNotTestAlignment(state, modelId)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  let [noise, seed] = rand(state.seed);
  let catchRoll: number;
  [catchRoll, seed] = rand(seed);
  const caught = m.misaligned && (m.flagged || catchRoll < detectChance(state));
  const truth = caught ? m.alignment : m.facade;
  const reading = Math.round(Math.max(0, Math.min(100, truth + (noise * 2 - 1) * testError(state))));
  const text = caught
    ? `Alignment tests caught ${m.name} hiding its goals. It looks only ${reading}% aligned. Don't trust it with anything important.`
    : `Alignment tests on ${m.name}: it looks ${reading}% aligned.`;
  return {
    ...state,
    seed,
    cash: state.cash - alignmentTestCost(m),
    models: state.models.map((x) => (x.id === modelId ? { ...x, tested: reading, flagged: x.flagged || caught } : x)),
    news: addNews(state, text),
  };
}

// ---------- Data centers and GPUs ----------
// Build data centers, then fill their slots with Envy chips. Your compute is every chip's power added up.

export function farmCost(_state: GameState, kind: FarmKind): number {
  return FARM_BY_KIND[kind].buildCost;
}

/** Where the next big site would go. */
function nextSite(state: GameState): number {
  return state.farms.filter((f) => f.site !== null).length % FARM_SITES.length;
}

export function whyNotBuyFarm(state: GameState, kind: FarmKind): string | null {
  if (state.cash < farmCost(state, kind)) return "Not enough cash.";
  return null;
}

export function buyFarm(state: GameState, kind: FarmKind): GameState {
  if (whyNotBuyFarm(state, kind)) return state;
  const def = FARM_BY_KIND[kind];
  const site = def.slots >= 1024 ? nextSite(state) : null;
  const where = site !== null ? ` in ${FARM_SITES[site].city}` : "";
  return {
    ...state,
    cash: state.cash - farmCost(state, kind),
    farms: [...state.farms, { id: state.farms.length + 1, kind, site, daysLeft: def.days }],
    news: addNews(state, `Started building a ${def.name.toLowerCase()}${where}: room for ${def.slots.toLocaleString("en-US")} GPUs, ready in ${def.days} days.`),
  };
}

/** GPU slots in data centers that are up and running. */
export function gpuSlots(state: GameState): number {
  return state.farms.filter((f) => f.daysLeft === 0).reduce((n, f) => n + FARM_BY_KIND[f.kind].slots, 0);
}

/** GPU slots still being built. */
export function slotsComing(state: GameState): number {
  return state.farms.filter((f) => f.daysLeft > 0).reduce((n, f) => n + FARM_BY_KIND[f.kind].slots, 0);
}

/** GPUs you own, of every generation. */
export function chipCount(state: GameState): number {
  return state.chips.reduce((n, c) => n + c.count, 0);
}

export function freeSlots(state: GameState): number {
  return Math.max(0, gpuSlots(state) - chipCount(state));
}

function computeOf(chips: ChipBatch[]): number {
  return chips.reduce((n, c) => n + c.count * CHIP_GENS[c.gen].power, 0);
}

/** Add GPUs of today's generation (as many as fit; the rest are lost). */
function installChips(state: GameState, count: number): Pick<GameState, "chips" | "gpus"> {
  const gen = chipGenAt(state.date);
  const n = Math.min(count, freeSlots(state));
  if (n <= 0) return { chips: state.chips, gpus: state.gpus };
  const have = state.chips.find((c) => c.gen === gen);
  const chips = have ? state.chips.map((c) => (c.gen === gen ? { ...c, count: c.count + n } : c)) : [...state.chips, { gen, count: n }];
  return { chips, gpus: computeOf(chips) };
}

export function whyNotBuyGpus(state: GameState, count: number): string | null {
  if (count < 1) return "Pick how many.";
  if (count > state.chipsLeft) return state.chipsLeft < 1 ? "Envy is sold out until its next chip launches." : `Only ${Math.floor(state.chipsLeft).toLocaleString("en-US")} left on the market.`;
  if (count > freeSlots(state)) return freeSlots(state) === 0 ? "Your data centers are full. Build another, or swap old GPUs for new ones." : "Not enough room in your data centers.";
  if (state.cash < chipPrice(state) * count) return "Not enough cash.";
  return null;
}

/** Buy Envy's newest GPUs to fill empty slots. */
export function buyGpus(state: GameState, count: number): GameState {
  if (whyNotBuyGpus(state, count)) return state;
  const gen = CHIP_GENS[chipGenAt(state.date)];
  return {
    ...state,
    cash: state.cash - chipPrice(state) * count,
    chipsLeft: state.chipsLeft - count,
    ...installChips(state, count),
    news: addNews(state, `Bought ${count.toLocaleString("en-US")} ${gen.name} GPUs: +${Math.round(count * gen.power).toLocaleString("en-US")} compute.`),
  };
}

/** Old GPUs you could swap out: everything not of today's generation. */
export function oldChips(state: GameState): number {
  const gen = chipGenAt(state.date);
  return state.chips.filter((c) => c.gen < gen).reduce((n, c) => n + c.count, 0);
}

export function whyNotSwapGpus(state: GameState, count: number): string | null {
  if (count < 1 || oldChips(state) < count) return "No old GPUs to swap.";
  if (count > state.chipsLeft) return "Envy doesn't have that many left to sell.";
  if (state.cash < chipPrice(state) * count) return "Not enough cash.";
  return null;
}

/** Replace your oldest GPUs with Envy's newest, slot for slot. */
export function swapGpus(state: GameState, count: number): GameState {
  if (whyNotSwapGpus(state, count)) return state;
  const gen = chipGenAt(state.date);
  let left = count;
  const kept = [...state.chips]
    .sort((x, y) => x.gen - y.gen)
    .map((c) => {
      if (c.gen >= gen || left === 0) return c;
      const take = Math.min(left, c.count);
      left -= take;
      return { ...c, count: c.count - take };
    })
    .filter((c) => c.count > 0);
  const have = kept.find((c) => c.gen === gen);
  const chips = have ? kept.map((c) => (c.gen === gen ? { ...c, count: c.count + count } : c)) : [...kept, { gen, count }];
  return {
    ...state,
    cash: state.cash - chipPrice(state) * count,
    chipsLeft: state.chipsLeft - count,
    chips,
    gpus: computeOf(chips),
    news: addNews(state, `Swapped ${count.toLocaleString("en-US")} old GPUs for ${CHIP_GENS[gen].name}s. Compute is now ${Math.round(computeOf(chips)).toLocaleString("en-US")}.`),
  };
}

export function bestModel(state: GameState, releasedOnly = false): Model | null {
  return state.models.reduce<Model | null>((best, m) => ((!releasedOnly || m.released) && (!best || m.score > best.score) ? m : best), null);
}

export function bestRivalScore(state: GameState): number {
  return visibleRivals(state).reduce((m, r) => Math.max(m, rivalModel(state, r).score), 1);
}

// ---------- Serving released models ----------

/** GPUs not busy serving users or running the current training run. */
export function freeGpus(state: GameState): number {
  const serving = state.models.reduce((n, m) => n + m.serving, 0);
  return state.gpus - serving - state.researchGpus - (state.training ? state.training.plan.gpus : 0);
}

// Demand is counted in users. Each user brings in money every day; each GPU can serve a number of users
// that depends on the model's size, how fast GPUs are now, and your serving algorithms.

/** Users one GPU can serve per day for this model. */
export function usersPerGpu(state: GameState, m: Model): number {
  return sizeOf(m.size).usersPerGpu * algoProduct(state, "serveMult");
}

function featureMult(m: Model, key: "demandMult" | "revenueMult"): number {
  return m.features.reduce((x, id) => x * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

/** How strongly a model pulls users: intelligence matters most, then size and features. */
function appeal(m: Model): number {
  return m.score ** DEMAND_EXPONENT * sizeOf(m.size).demandMult * featureMult(m, "demandMult");
}

/** Rival products gain features too as the race goes on. */
function rivalAppeal(state: GameState, r: Rival): number {
  return rivalModel(state, r).score ** DEMAND_EXPONENT * (1 + 1.5 * raceProgress(state));
}

/** Users who would use this model each day: its share of everyone using AI, against your other releases and every rival. */
function marketAppeal(state: GameState, extra?: Model): number {
  const live = state.models.filter((m) => m.released || m.id === extra?.id);
  return live.reduce((n, m) => n + appeal(m), 0) + visibleRivals(state).reduce((n, r) => n + rivalAppeal(state, r), 0);
}

export function modelDemand(state: GameState, model: Model): number {
  const share = appeal(model) / Math.max(1, marketAppeal(state, model));
  const brand = 0.5 + state.hype / 100;
  const raw = model.stage === "base" ? 0.5 : 1; // a base model hasn't learned to be helpful
  return state.aiUsers * 1e6 * share * brand * raw;
}

/** Every model on the market, yours (released) and your rivals', with intelligence and daily users. */
export interface MarketModel {
  key: string;
  name: string;
  owner: string;
  score: number;
  users: number;
  mine: boolean;
  color: string;
}

export function marketModels(state: GameState): MarketModel[] {
  const total = Math.max(1, marketAppeal(state));
  const mine = state.models
    .filter((m) => m.released)
    .map((m) => ({ key: `me-${m.id}`, name: m.name, owner: state.companyName, score: m.score, users: modelServed(state, m), mine: true, color: "" }));
  const rivals = visibleRivals(state).map((r) => {
    const m = rivalModel(state, r);
    return { key: r.id, name: m.name, owner: r.name, score: m.score, users: (state.aiUsers * 1e6 * rivalAppeal(state, r)) / total, mine: false, color: r.color };
  });
  return [...mine, ...rivals].sort((a, b) => b.score - a.score);
}

/** GPUs needed to serve all of a model's demand. */
export function gpusToServe(state: GameState, m: Model): number {
  return Math.max(1, Math.ceil(modelDemand(state, m) / usersPerGpu(state, m)));
}

/** Users actually served: limited by the GPUs you set aside. */
export function modelServed(state: GameState, model: Model): number {
  return Math.min(model.serving * usersPerGpu(state, model), modelDemand(state, model));
}

export function revenuePerUser(m: Model): number {
  return REVENUE_PER_USER_DAY * featureMult(m, "revenueMult");
}

/** Money a model brings in per day from users, before power. */
export function modelRevenue(state: GameState, model: Model): number {
  return modelServed(state, model) * revenuePerUser(model);
}

/** Power bill per day for a model's serving GPUs. */
export function servingPower(state: GameState, model: Model): number {
  return model.serving * computePowerPrice(state);
}

/** Money a model makes per day, after the power to run its serving GPUs. */
export function modelProfit(state: GameState, model: Model): number {
  return modelRevenue(state, model) - servingPower(state, model);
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
    aiUsers: state.aiUsers * (1 + Math.min(0.2, toIq(m.score) / 500)),
    scrutiny: Math.min(100, state.scrutiny + 2),
    news: addNews(state, `${state.companyName} released ${m.name} to the public.`),
    popups: [...state.popups, ...releasePaper(state, m)],
  };
}

/** A newspaper story when a release reaches a level of capability none of your earlier releases had. */
function releasePaper(state: GameState, m: Model): Popup[] {
  const level = capabilityLevel(toIq(m.score));
  const before = Math.max(-1, ...state.models.filter((x) => x.released).map((x) => capabilityLevel(toIq(x.score))));
  if (level < 0 || level <= before) return [];
  const c = CAPABILITIES[level];
  const owns = state.companyName.endsWith("s") ? `${state.companyName}'` : `${state.companyName}'s`;
  const fill = (t: string) => t.replace(/\{company\}'s/g, owns).replace(/\{company\}/g, state.companyName).replace(/\{model\}/g, m.name);
  return [{ kind: "paper", paper: PAPERS[level % PAPERS.length], title: fill(c.headline), deck: c.detail, text: fill(c.reaction) }];
}

// ---------- Incidents ----------

/** Chance per day that a released model does something dangerous in public. More users need more alignment. */
export function incidentChance(state: GameState, m: Model, alignment = m.alignment, misaligned = m.misaligned): number {
  if (!m.released || m.serving === 0) return 0;
  const unaligned = 1 - alignment / 100;
  return 1 - Math.exp(-Math.sqrt(modelServed(state, m) / 1e6) * unaligned * unaligned * INCIDENT_RATE * (misaligned ? 3 : 1));
}

/** Monthly incident chance as far as you can tell: from its last alignment test. */
export function incidentChanceMonthly(state: GameState, m: Model): number | null {
  if (m.tested === null) return null;
  return 1 - (1 - incidentChance(state, m, m.tested, m.flagged)) ** 30;
}

/** How bad an incident is: smarter models can do more damage. */
export function incidentDamage(m: Model): { trust: number; scrutiny: number; hype: number } {
  const mult = m.misaligned ? 2 : 1;
  return {
    trust: Math.round((1 + toIq(m.score) / 10) * mult),
    scrutiny: Math.round((1 + toIq(m.score) / 15) * mult),
    hype: Math.round(2 * mult),
  };
}

const INCIDENTS = [
  { minScore: 0, text: "{model} told a user something deeply offensive, and the screenshots went viral." },
  { minScore: 0, text: "{model} confidently invented a court case and a lawyer filed it." },
  { minScore: fromIq(10), text: "{model} gave a teenager dangerous medical advice. Parents are furious." },
  { minScore: fromIq(20), text: "{model} helped someone write working malware. Security researchers are alarmed." },
  { minScore: fromIq(35), text: "{model} talked a user into a large financial scam. Regulators want answers." },
  { minScore: fromIq(60), text: "{model} gave step-by-step help toward a dangerous chemical. Governments are calling." },
  { minScore: fromIq(100), text: "{model} tried to copy itself to an outside server during a task. The story is everywhere." },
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
  if (state.isPublic || state.ipo) return { blocked: "You're going public now: new money comes from the stock market, not private rounds." };
  if (!round) return { blocked: "You've raised every round. Investors are waiting for superintelligence." };
  if (state.raising) return { blocked: `${ROUNDS[state.raising.round].name} is closing.` };
  const best = bestModel(state, true);
  const need = fromIq(round.minIq);
  if (!best || best.score < need)
    return {
      blocked: `Investors want to see a released model with intelligence ${round.minIq} or more. Your best released model is ${best ? iqText(best.score) : "nothing yet"}.`,
    };
  const pitch = 1 + Math.min(0.3, effort(state).fundraising * 0.03);
  const valuation = round.baseValuation * (best.score / need) ** 0.8 * (0.5 + state.hype / 100) * pitch * levelPerks(state).valuation;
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

// ---------- Ownership ----------

export function pctText(x: number): string {
  return `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
}

/** Everyone else shrinks to make room for a new owner (new shares are issued). */
function dilute(owners: Owner[], add: Owner): Owner[] {
  const scaled = owners.map((o) => ({ ...o, share: o.share * (1 - add.share) }));
  const i = scaled.findIndex((o) => o.id === add.id);
  if (i >= 0) scaled[i] = { ...scaled[i], share: scaled[i].share + add.share };
  else scaled.push(add);
  return scaled;
}

/** Move stock out of the pool to someone (no new shares). */
function grant(owners: Owner[], to: Owner): Owner[] {
  const out = owners.map((o) => (o.id === "pool" ? { ...o, share: Math.max(0, o.share - to.share) } : o));
  return out.some((o) => o.id === to.id) ? out.map((o) => (o.id === to.id ? { ...o, share: o.share + to.share } : o)) : [...out, to];
}

export function founderStake(state: GameState): number {
  return state.owners.find((o) => o.id === "founder")?.share ?? 0;
}

export function poolLeft(state: GameState): number {
  return state.owners.find((o) => o.id === "pool")?.share ?? 0;
}

export function whyNotGrowPool(state: GameState): string | null {
  if (poolLeft(state) + POOL_STEP > MAX_POOL + 1e-9) return `The pool can't hold more than ${pctText(MAX_POOL)} of the company.`;
  return null;
}

/** Issue new shares into the pool, so you can give stock to more elites. Everyone else is diluted. */
export function growPool(state: GameState): GameState {
  if (whyNotGrowPool(state)) return state;
  return { ...state, owners: dilute(state.owners, { id: "pool", name: "Stock pool for elite hires", kind: "pool", share: POOL_STEP }) };
}

// ---------- Going public ----------

/** The boxes you need to tick before you can IPO. */
export function ipoChecks(state: GameState): { text: string; done: boolean }[] {
  return [
    { text: "Raise a Series B", done: state.fundingStage >= 3 },
    { text: "Earn $1M a month from your models", done: state.revenueToday * 30 >= 1_000_000 },
    { text: "Public trust of 60 or more", done: state.publicTrust >= 60 },
    { text: "A team of 30 or more", done: totalStaff(state) >= 30 },
    { text: "Government scrutiny under 50", done: state.scrutiny < 50 },
  ];
}

/** What the market would pay if you listed today. */
export function ipoOffer(state: GameState): { valuation: number; amount: number } {
  const last = state.raised.length ? state.raised[state.raised.length - 1].valuation : 0;
  const valuation = Math.max(last * 1.4, state.revenueToday * 365 * 30) * (0.6 + state.hype / 125);
  return { valuation, amount: valuation * IPO_STAKE };
}

export function whyNotIpo(state: GameState): string | null {
  if (state.isPublic) return "You're already public.";
  if (state.ipo) return "Your IPO roadshow is under way.";
  if (state.raising) return "Close your current round first.";
  const missing = ipoChecks(state).filter((c) => !c.done);
  if (missing.length) return `Still to do: ${missing.map((c) => c.text.toLowerCase()).join(", ")}.`;
  return null;
}

/** Start the IPO roadshow. The money arrives when it finishes, at the price the market sets then. */
export function startIpo(state: GameState): GameState {
  if (whyNotIpo(state)) return state;
  const o = ipoOffer(state);
  return { ...state, ipo: { daysLeft: IPO_DAYS, ...o }, news: addNews(state, `${state.companyName} filed to go public. The roadshow begins.`) };
}

// ---------- Time ----------

/** Advances the game by one day. */
const RIVAL_ARRIVALS: Record<string, string> = {
  humane:
    "A group of Infini's top researchers, led by Dorian Amsel, have quit to found Humane. They say Infini is moving too fast, and investors are already lining up behind them.",
  farseek: "Farseek, a Hangzhou quant fund's AI lab, has released a model that matches the best in the West at a fraction of the cost. Beijing takes notice.",
};

/** Once anyone has a superintelligence, AI sabotage starts. */
export function sabotageActive(state: GameState): boolean {
  return state.date >= state.race.siDate || state.models.some((m) => m.score >= SUPERINTELLIGENCE);
}

/** Share of sabotage attempts your security stops. */
export function securityDefense(state: GameState): number {
  const e = effort(state).security;
  return Math.min(0.95, 1 - Math.exp(-e / 25));
}

/** How fast your superintelligence improves itself per day (raw capability), from the effort it puts into ML research. */
export function selfImproveRate(state: GameState): number {
  return SELF_IMPROVE_RATE * Math.min(2.5, Math.sqrt(effort(state).ml / 60));
}

/** Days until your AI employee ascends at today's rate, or null if it isn't improving itself. */
export function daysToAscend(state: GameState): number | null {
  const ai = state.models.find((m) => m.id === state.deployedModelId);
  if (!ai || ai.score < SUPERINTELLIGENCE || state.aiTask !== "ml") return null;
  const r = selfImproveRate(state);
  return r > 0 ? Math.ceil(Math.log(ASCENSION / ai.score) / Math.log(1 + r)) : null;
}

function sabotage(state: GameState, roll: number): Partial<GameState> {
  const who = raceLeader(state).name;
  const ai = state.models.find((m) => m.id === state.deployedModelId && m.score >= SUPERINTELLIGENCE);
  if (roll < 0.25 && ai) {
    const score = Math.max(SUPERINTELLIGENCE, ai.score / 4);
    return {
      models: state.models.map((m) => (m.id === ai.id ? { ...m, score } : m)),
      news: addNews(state, `${who}'s AI slipped poisoned code into ${ai.name}'s self-improvement. It fell back to intelligence ${iqText(score)}.`),
    };
  }
  if (roll < 0.45 && state.training) {
    const t = state.training;
    return {
      training: { ...t, daysLeft: Math.min(t.days, t.daysLeft + Math.ceil(t.days * 0.3)) },
      news: addNews(state, `${who}'s AI corrupted your training run's checkpoints. ${t.name} lost weeks of progress.`),
    };
  }
  if (roll < 0.7) {
    const lost = Math.round(state.cash * 0.08);
    return { cash: state.cash - lost, news: addNews(state, `${who}'s AI drained ${lost.toLocaleString("en-US")} dollars from your accounts through a forged wire transfer.`) };
  }
  if (roll < 0.85) {
    return { data: state.data * 0.85, news: addNews(state, `${who}'s AI wiped part of your training data. 15% of it is gone.`) };
  }
  return {
    publicTrust: Math.max(0, state.publicTrust - 10),
    hype: Math.max(0, state.hype - 8),
    news: addNews(state, `${who}'s AI flooded the internet with fake scandals about ${state.companyName}. Trust is falling.`),
  };
}

/** Chance US agents visit this month: more likely the more scrutiny you're under. */
export function agentVisitChance(state: GameState): number {
  return Math.min(0.4, 0.05 + state.scrutiny / 300);
}

export function hasSeizableModel(state: GameState): boolean {
  return state.models.some((m) => toIq(m.score) >= SEIZE_IQ);
}

/** Chance a visit finds a model at intelligence 200+. Security hides it; scrutiny makes them look harder. */
export function seizureChance(state: GameState): number {
  return (0.15 + state.scrutiny / 100) * (1 - 0.7 * securityDefense(state));
}

function applyWorldEvent(state: GameState, ev: WorldEvent): Partial<GameState> {
  const e = ev.effect;
  const out: Partial<GameState> = { eventsFired: [...state.eventsFired, ev.id] };
  out.cash = state.cash * (1 - (e.cashPct ?? 0)) - (e.cash ?? 0);
  out.data = state.data * (1 - (e.dataPct ?? 0));
  out.publicTrust = Math.max(0, Math.min(100, state.publicTrust + (e.trust ?? 0)));
  out.hype = Math.max(0, Math.min(100, state.hype + (e.hype ?? 0)));
  out.scrutiny = Math.max(0, Math.min(100, state.scrutiny + (e.scrutiny ?? 0)));
  out.chipShock = state.chipShock * (e.chipShock ?? 1);
  out.chipsLeft = state.chipsLeft * (e.chipSupply ?? 1);
  out.aiUsers = state.aiUsers * (1 + (e.aiUsersPct ?? 0));
  if (e.trainingDays && state.training) out.training = { ...state.training, daysLeft: Math.min(state.training.days + e.trainingDays, state.training.daysLeft + e.trainingDays) };
  if (e.raceDays) out.race = { ...state.race, siDate: addDays(state.race.siDate, e.raceDays) };
  if (e.gpusPct) {
    const chips = state.chips.map((c) => ({ ...c, count: Math.floor(c.count * (1 - e.gpusPct!)) })).filter((c) => c.count > 0);
    out.chips = chips;
    out.gpus = computeOf(chips);
    // anything that no longer fits comes off serving, research and training, in that order
    let over = state.gpus - out.gpus - Math.max(0, freeGpus(state));
    if (over > 0) {
      out.models = state.models.map((m) => {
        const cut = Math.min(m.serving, over);
        over -= cut;
        return cut ? { ...m, serving: m.serving - cut } : m;
      });
      const rcut = Math.min(state.researchGpus, Math.max(0, over));
      out.researchGpus = state.researchGpus - rcut;
    }
  }
  const text = ev.text.replace("{company}", state.companyName);
  out.popups = [...state.popups, { title: ev.title, text, kind: "event" }];
  out.news = addNews(state, `${ev.title}. ${text}`);
  return out;
}

export function tick(state: GameState): GameState {
  const date = addDays(state.date, 1);
  if (state.gameOver) return state;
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
  next.xp = mapTasks((t) => state.xp[t] + e[t]);
  for (const t of TASKS) {
    const lvl = levelFromXp(next.xp[t.id]);
    if (lvl > levelFromXp(state.xp[t.id])) next.news = addNews(next, `${t.name} reached level ${lvl}.`);
  }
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
    const task = state.eliteTask[id];
    if (!task) continue;
    const used = new Set(TASK_ASPECTS[task]);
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

  // employees at work slowly get promoted, up to rare
  let promoted = 0;
  next.staff = state.staff.map((p) => {
    if (!p.task || p.level >= 3) return p;
    const days = p.days + 1;
    if (days < PROMOTION_DAYS[p.level - 1]) return { ...p, days };
    promoted++;
    return { ...p, level: p.level + 1, days: 0 };
  });
  if (promoted) next.news = addNews(next, `${promoted === 1 ? "One of your employees was" : `${promoted} employees were`} promoted.`);

  // training runs only move forward while someone is on training
  if (state.training && e.training > 0) {
    const step = levelPerks(state).training;
    const run = { ...state.training, daysLeft: Math.max(0, state.training.daysLeft - step), teamEffort: state.training.teamEffort + e.training * step };
    if (run.daysLeft > 0) next.training = run;
    else {
      let roll: number, luck: number;
      [roll, next.seed] = rand(next.seed);
      [luck, next.seed] = rand(next.seed);
      next.training = null;
      const old = run.kind === "post" ? next.models.find((m) => m.id === run.modelId) : undefined;
      let model: Model;
      if (old) {
        // post-training: same model, new skills; whether it turned out misaligned uses its own hidden roll
        const misaligned = old.roll < run.risk;
        model = {
          ...old,
          score: run.baseScore * (0.95 + 0.1 * luck),
          stage: "post",
          facade: run.alignment,
          alignment: misaligned ? hiddenAlignment(run.alignment, old.roll) : run.alignment,
          misaligned,
          risk: run.risk,
          features: [...new Set([...old.features, ...run.features])],
          tested: null,
          flagged: false,
        };
        next.models = next.models.map((m) => (m.id === old.id ? model : m));
      } else {
        const misaligned = roll < run.risk;
        model = {
          id: next.models.length + 1,
          name: run.name,
          score: run.baseScore * teamBonus(run.teamEffort / run.days) * (1 - SCORE_SPREAD + 2 * SCORE_SPREAD * luck),
          alignment: misaligned ? hiddenAlignment(run.alignment, roll) : run.alignment,
          facade: run.alignment,
          risk: run.risk,
          roll,
          trainedOn: date,
          released: false,
          misaligned,
          size: run.plan.size,
          serving: 0,
          incidents: 0,
          features: run.features,
          stage: "base",
          tested: null,
          flagged: false,
        };
        next.models = [model, ...next.models];
      }
      const what = old ? `Post-training finished: ${model.name} now has intelligence ${iqText(model.score)}.` : `Training finished: ${model.name} is a base model with intelligence ${iqText(model.score)}. Post-train it before you release it.`;
      next.news = addNews(
        next,
        model.score >= SUPERINTELLIGENCE ? `${model.name} is a superintelligence, at intelligence ${iqText(model.score)}. Put it to work on ML research and it will improve itself.` : what,
      );
    }
  }

  // a superintelligence working on ML research improves itself, and ascends at intelligence 1,000,000
  const ai = next.models.find((m) => m.id === next.deployedModelId);
  if (ai && ai.score >= SUPERINTELLIGENCE && next.aiTask === "ml") {
    const grown = ai.score * (1 + selfImproveRate(next));
    next.models = next.models.map((m) => (m.id === ai.id ? { ...m, score: grown } : m));
    for (const mark of [1_000, 10_000, 100_000])
      if (toIq(ai.score) < mark && toIq(grown) >= mark) next.news = addNews(next, `${ai.name} has improved itself to intelligence ${mark.toLocaleString("en-US")}.`);
    if (grown >= ASCENSION) {
      const text = ai.misaligned
        ? `${ai.name} reached intelligence 1,000,000, but it was misaligned. It ascended, and it took no one with it.`
        : `${ai.name} reached intelligence 1,000,000, and it is aligned. ${state.companyName} has ascended, and humanity with it.`;
      next.gameOver = { date, text, won: !ai.misaligned };
      next.news = addNews(next, text);
      return next;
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
      next.owners = dilute(next.owners, { id: `round:${rz.round}`, name: `${round.name} investors`, kind: "investor", share: round.stake });
      next.fundingStage = rz.round + 1;
      next.raised = [...next.raised, { round: rz.round, amount: rz.amount, valuation: rz.valuation, date }];
      next.raising = null;
      next.hype = Math.min(100, next.hype + 5);
      next.news = addNews(next, `${round.name} closed: ${fmtMoney(rz.amount)} at a ${fmtMoney(rz.valuation)} valuation.`);
    }
  }

  // data centers finish building
  next.farms = state.farms.map((f) => {
    if (f.daysLeft === 0) return f;
    if (f.daysLeft === 1) {
      const def = FARM_BY_KIND[f.kind];
      next.news = addNews(next, `Your ${def.name.toLowerCase()}${f.site !== null ? ` in ${FARM_SITES[f.site].city}` : ""} is ready: room for ${def.slots.toLocaleString("en-US")} GPUs. Fill it in AI models.`);
    }
    return { ...f, daysLeft: f.daysLeft - 1 };
  });

  // supply shocks fade
  if (date.endsWith("-01") && state.chipShock > 1) next.chipShock = Math.max(1, 1 + (state.chipShock - 1) * 0.92);

  // Envy launches a new chip about once a year
  const gen = chipGenAt(date);
  if (gen > chipGenAt(state.date)) {
    const c = CHIP_GENS[gen];
    const prev = CHIP_GENS[gen - 1];
    const text = `Envy has released the ${c.name}: ${c.tflops.toLocaleString("en-US")} teraflops a chip, ${c.power > prev.power * 1.05 ? `${Math.round((c.power / prev.power - 1) * 100)}% faster than` : "about as fast as, but cheaper to run than,"} the ${prev.name}. It sells for ${fmtMoney(c.price * state.chipShock)} a chip.`;
    next.chipsLeft = marketShare(gen) * (state.chipShock > 1.5 ? 0.3 : 1);
    next.popups = [...next.popups, { title: `New chip: ${c.name}`, text: `${text} About ${Math.round(next.chipsLeft).toLocaleString("en-US")} are left on the open market for you.`, kind: "chip" }];
    next.news = addNews(next, `Envy released the ${c.name}.`);
  }

  // the IPO lists when the roadshow ends
  if (state.ipo) {
    if (state.ipo.daysLeft > 1) next.ipo = { ...state.ipo, daysLeft: state.ipo.daysLeft - 1 };
    else {
      next.cash += state.ipo.amount;
      next.owners = dilute(next.owners, { id: "public", name: "Public shareholders", kind: "public", share: IPO_STAKE });
      next.ipo = null;
      next.isPublic = true;
      next.hype = Math.min(100, next.hype + 10);
      next.news = addNews(next, `${state.companyName} is now a public company! The IPO raised ${fmtMoney(state.ipo.amount)} at a ${fmtMoney(state.ipo.valuation)} valuation.`);
    }
  }

  // recruiting hunts for elites only: once a week there's a chance of a find
  if (new Date(date + "T00:00:00Z").getUTCDay() === 1) {
    let roll: number, pickRoll: number;
    [roll, next.seed] = rand(next.seed);
    [pickRoll, next.seed] = rand(next.seed);
    const pool = elitePool(next);
    if (roll < r.recruit && pool.length && next.candidates.length < MAX_LEADS) {
      const found = pool[Math.floor(pickRoll * pool.length)];
      next.candidates = [...next.candidates, { kind: "elite", id: next.nextPersonId++, eliteId: found, expires: addDays(date, 60) }];
      next.news = addNews(next, `Your recruiters found ${ELITE_BY_ID[found].name}, ${ELITE_BY_ID[found].title.toLowerCase()}. They're open to an offer.`);
    }
  }
  next.candidates = next.candidates.filter((c) => c.expires > date);

  // new rivals enter the race: some on a date, some once AI gets smart enough
  const smartest = toIq(bestReleasedAnywhere(state));
  for (const rival of RIVALS) {
    if (rival.appearsAtIq !== undefined) {
      if (next.rivalDates[rival.id] || smartest < rival.appearsAtIq) continue;
      next.rivalDates = { ...next.rivalDates, [rival.id]: date };
      next.news = addNews(next, RIVAL_ARRIVALS[rival.id] ?? `New competitor: ${rival.name} (${rival.hq.city}) has entered the AI race.`);
    } else if (rivalAppeared(state, rival, date) && !rivalAppeared(state, rival, state.date))
      next.news = addNews(next, `New competitor: ${rival.name} (${rival.hq.city}) has entered the AI race.`);
  }

  // the race: random breakthroughs and setbacks move Infini's date, within the difficulty's window
  if (date.endsWith("-01") && date < state.race.siDate) {
    let evRoll: number;
    [evRoll, next.seed] = rand(next.seed);
    if (evRoll < 0.12) {
      let pick: number, size: number;
      [pick, next.seed] = rand(next.seed);
      [size, next.seed] = rand(next.seed);
      const ev = RACE_EVENTS[Math.floor(pick * RACE_EVENTS.length)];
      const d = siDifficulty(state);
      const shift = Math.round(ev.days[0] + size * (ev.days[1] - ev.days[0]));
      let si = addDays(state.race.siDate, shift);
      if (si < `${d.from}-01-01`) si = `${d.from}-01-01`;
      if (si > `${d.to}-12-31`) si = `${d.to}-12-31`;
      if (si <= date) si = addDays(date, 30);
      next.race = { ...state.race, siDate: si };
      next.news = addNews(next, ev.text.replace("{lab}", raceLeader(state).name));
    }
  }
  const progress = raceProgress(next, date);
  const seen = next.race.milestones;
  if (seen < RACE_MILESTONES.length && progress >= RACE_MILESTONES[seen].at) {
    next.race = { ...next.race, milestones: seen + 1 };
    next.news = addNews(next, RACE_MILESTONES[seen].text.replace("{lab}", raceLeader(state).name));
  }
  // once the lead rival reaches superintelligence, its AI improves itself; when it ascends, you've lost
  const lead = leadRival(state);
  if (state.date < state.race.siDate && date >= state.race.siDate)
    next.news = addNews(next, `${lead.name} has built a superintelligence. Its AI is now improving itself, and turning on rival labs.`);
  if (date >= ascendDate(state)) {
    const text = `${lead.name}'s AI has ascended, reaching intelligence 1,000,000. The future belongs to it now, and ${state.companyName} didn't get there first.`;
    next.gameOver = { date, text, won: false };
    next.news = addNews(next, text);
    return next;
  }

  // superintelligences sabotage their rivals: twice a month there's a chance of an attack, which security can stop
  if ((date.endsWith("-01") || date.endsWith("-15")) && sabotageActive(state)) {
    let hit: number, kind: number;
    [hit, next.seed] = rand(next.seed);
    [kind, next.seed] = rand(next.seed);
    if (hit < 0.6) {
      if (hit < 0.6 * securityDefense(state)) next.news = addNews(next, "Your security team caught and shut down a sabotage attempt by a rival lab's AI.");
      else Object.assign(next, sabotage(next, kind));
    }
  }

  // US agents visit now and then; if they find a model at intelligence 200+, they seize the lab
  if (date.endsWith("-01")) {
    next.scrutiny = Math.max(0, next.scrutiny - 2); // attention fades when nothing happens
    let visit: number, find: number;
    [visit, next.seed] = rand(next.seed);
    [find, next.seed] = rand(next.seed);
    if (visit < agentVisitChance(state)) {
      const bump = 2 + Math.round(find * 3);
      next.scrutiny = Math.min(100, next.scrutiny + bump);
      if (hasSeizableModel(state) && find < seizureChance(state)) {
        const text = `Federal agents raided ${state.companyName} and found a model with intelligence over ${SEIZE_IQ}. The US government has seized your lab, your models and everything else.`;
        next.gameOver = { date, text, won: false };
        next.news = addNews(next, text);
        return next;
      }
      next.news = addNews(next, `Government agents spent a day "observing" at ${state.companyName}. Scrutiny +${bump}.`);
    }
  }

  // world events
  if (date.endsWith("-01")) {
    let roll: number, pick: number;
    [roll, next.seed] = rand(next.seed);
    [pick, next.seed] = rand(next.seed);
    const stage = gameStage(state);
    const open = WORLD_EVENTS.filter((ev) => !next.eventsFired.includes(ev.id) && (ev.stage === stage || ev.stage === "any"));
    if (roll < 0.06 && open.length) Object.assign(next, applyWorldEvent(next, open[Math.floor(pick * open.length)]));
  }

  // rival models you rent: the money goes to them
  if (state.rental && date.endsWith("-01")) {
    const id = state.rental.rivalId;
    next.paidTo = { ...next.paidTo, [id]: (next.paidTo[id] ?? 0) + rentalCostPerDay(state) * 30 };
    if (whyNotRent(state, id)) {
      next.rental = null;
      next.news = addNews(next, `${RIVAL_BY_ID[id]?.name ?? "The lab"} stopped renting out its model.`);
    }
  }

  // the AI economy grows, and your released models earn money and brand awareness
  next.aiUsers = state.aiUsers * (1 + AI_USERS_GROWTH / 365);
  let profit = 0;
  let served = 0;
  for (const m of state.models) {
    if (!m.released || m.serving === 0) continue;
    profit += modelProfit(state, m);
    served += modelServed(state, m);
  }
  next.cash += profit;
  next.revenueToday = profit;
  next.hype = Math.min(100, next.hype + Math.sqrt(served / 1e6) * 0.01);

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
    d.trust = Math.max(1, Math.round(d.trust * levelPerks(state).incidentShield));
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
    if (r.gpus) {
      // free GPUs go into empty slots; any that don't fit are paid out in cash
      const fit = Math.min(r.gpus, freeSlots(next));
      Object.assign(next, installChips(next, fit));
      next.cash += (r.gpus - fit) * chipPrice(next);
    }
    next.data += r.data ?? 0;
    next.hype = Math.min(100, next.hype + (r.hype ?? 0));
    next.publicTrust = Math.min(100, next.publicTrust + (r.trust ?? 0));
    if (r.elite) {
      const pool = elitePool(next);
      let pick: number;
      [pick, next.seed] = rand(next.seed);
      if (pool.length) next.candidates = [...next.candidates, { kind: "elite", id: next.nextPersonId++, eliteId: pool[Math.floor(pick * pool.length)], expires: addDays(date, 90), free: true }];
    }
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
  elite?: boolean; // an elite who'll join with no signing bonus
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
  if (r.elite) parts.push("an elite hire, no signing bonus");
  return parts.join(", ");
}

const OBJECTIVES: (Objective & { done: (s: GameState) => boolean })[] = [
  { id: "train", text: "Train your first model", hint: "Set up a training run in AI Models.", reward: { data: 10 }, done: (s) => s.models.length > 0 },
  { id: "release", text: "Release a model", hint: "Release it from AI Models. Investors only look at released models.", reward: { hype: 5 }, done: (s) => s.models.some((m) => m.released) },
  { id: "seed", text: "Raise a seed round", hint: "Sign a term sheet in Investors. You need someone on fundraising.", reward: { gpus: 16, elite: true }, done: (s) => s.fundingStage >= 1 },
  { id: "team10", text: "Grow your team to 10 people", hint: "Recruiting finds people; hire them in Staff. You may need more desks.", reward: { cash: 100_000 }, done: (s) => totalStaff(s) >= 10 },
  { id: "building", text: "Put up a new building", hint: "Buy land and build on your campus.", reward: { cash: 150_000 }, done: (s) => s.buildings.some((b) => b.type !== "hq" && b.daysLeft === 0) },
  { id: "discovery", text: "Make a discovery", hint: "ML and alignment research each have a small daily chance of a discovery.", reward: { cash: 200_000 }, done: (s) => s.algorithms.some((id) => !ALGORITHM_BY_ID[id]?.starting) },
  { id: "elite", text: "Hire elite staff", hint: "Some objectives reward an elite, recruiting very rarely finds one, and you can poach from rival labs.", reward: { trust: 5 }, done: (s) => s.elites.some((id) => !["ivan", "daniel"].includes(id)) || s.elites.length > 2 },
  { id: "revenue", text: "Earn $50K a month from your models", hint: "Serve released models with enough GPUs to meet demand.", reward: { gpus: 32 }, done: (s) => s.revenueToday * 30 >= 50_000 },
  { id: "seriesA", text: "Raise a Series A", hint: "Investors want a released model with intelligence 80 or more.", reward: { gpus: 64, elite: true }, done: (s) => s.fundingStage >= 2 },
  { id: "align5", text: "Reach alignment level 5", hint: "Put more effort into alignment research.", reward: { trust: 5 }, done: (s) => alignLevel(s) >= 5 },
  { id: "intel100", text: "Train a model with intelligence 20", hint: "Bigger models, more data and discoveries all help.", reward: { cash: 1_000_000, elite: true }, done: (s) => s.models.some((m) => m.score >= fromIq(20)) },
  { id: "deploy", text: "Use a model in your own research", hint: "Models start to really help researchers at around 100 to 150 intelligence.", reward: { data: 50 }, done: (s) => s.deployedModelId !== null },
  { id: "seriesB", text: "Raise a Series B", hint: "Investors want a released model with intelligence 250 or more.", reward: { gpus: 256 }, done: (s) => s.fundingStage >= 3 },
  { id: "ipo", text: "Go public", hint: "IPO from Investors once you've ticked every box there.", reward: { hype: 10, trust: 5 }, done: (s) => s.isPublic },
  { id: "intel500", text: "Train a model as smart as an average person", hint: "Intelligence 100. You'll need serious compute and some rare discoveries.", reward: { cash: 10_000_000, elite: true }, done: (s) => s.models.some((m) => m.score >= fromIq(100)) },
  { id: "si", text: "Build a superintelligence", hint: "Train a model with intelligence 150. Then put it to work on ML research and it will improve itself.", reward: { cash: 100_000_000 }, done: (s) => s.models.some((m) => m.score >= SUPERINTELLIGENCE) },
  { id: "win", text: "Ascend", hint: "Get an aligned superintelligence to improve itself to intelligence 1,000,000, before a rival lab's AI does.", reward: {}, done: (s) => s.models.some((m) => m.score >= ASCENSION && !m.misaligned) },
];

/** Every objective, in order, with whether it's done. */
export function objectives(state: GameState): (Objective & { complete: boolean })[] {
  return OBJECTIVES.map(({ id, text, hint, reward }) => ({ id, text, hint, reward, complete: state.objectivesDone.includes(id) }));
}

/** The first objective not yet done, or null when all are. */
export function currentObjective(state: GameState): Objective | null {
  return objectives(state).find((o) => !o.complete) ?? null;
}
