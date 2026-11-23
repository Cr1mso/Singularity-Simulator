// Core game state and simulation. No UI code here: the UI calls createGame() once, tick() once per
// game day, and the action functions (build, hire, ...) when the player does something.
// Every function returns a new state instead of changing the old one.
import { CAPABILITIES, PAPERS, capabilityLevel, usersForIq } from "../content/capabilities";
import {
  ALGORITHM_BY_ID,
  ALGORITHMS,
  BASE_DATA_CAP,
  BASE_PARAM_CAP,
  FIELD_NAMES,
  POINTS_PER_EFFORT,
  PAST_CAP_EXPONENT,
  BRANCHES,
  BRANCH_BY_ID,
  type Algorithm,
  type Branch,
  type Field,
  type Gate,
} from "../content/algorithms";
import { ASPECT_NAME, aspectLevel, aspectXpFor, DEFAULT_SPECIALTY, PROMOTION_DAYS, SPECIALTIES, SPECIALTY_BY_ASPECT, TASK_ASPECTS, TIERS, tasksFor, type Aspect } from "../content/aspects";
import {
  BUILDING_BONUS,
  BUILDING_ORDER,
  BUILDINGS,
  CAMPUS_CITIES,
  CAMPUS_SIZES,
  isHq,
  MAX_PLOTS,
  PLOT_PRICE,
  MAX_TIER,
  RACK_COST,
  RACK_SLOTS,
  TIER_DESKS,
  TIER_NAMES,
  TIER_POSTS,
  TIER_RACKS,
  TIERED,
  tierCost,
  tierDays,
  type BuildingType,
  type CampusSize,
  FRONTIER_LABS,
} from "../content/buildings";
import { GRADED_TASKS, ROLE_BY_ID, ROLES, roleFor, type Role } from "../content/roles";
import { abilitiesOf, ELITE_BY_ID, ELITES, eliteEquity, skillAt, type Perk, TALENT_ON } from "../content/elites";
import {
  GPU_DAYS_PER_TB,
  GPU_PRICE_2017,
  MAX_PASSES,
  MODEL_SIZES,
  OWN_POWER_DISCOUNT,
  POWER_COST_PER_GPU_DAY,
  ROUNDS,
  COMPANY_STAGE_IQS,
  DEMAND_EXPONENT,
  PRICE_TIERS,
  MARKET_ADOPT_RATE,
  ADOPT_RATE,
  CHURN_RATE,
  type PriceTier,
  INCIDENT_RATE,
  HELPFUL_RATE,
  STARTING_POOL,
  POOL_STEP,
  MAX_POOL,
  IPO_STAKE,
  IPO_DAYS,
} from "../content/funding";
import { POSITION_BY_ID, POSITIONS, type Position } from "../content/positions";
import { BIG_THREE, RIVAL_BY_ID, RIVALS, type Rival } from "../content/rivals";
import { aiUsersOn, HISTORY, REAL_END, worldPopulation } from "../content/history";
import { FARM_BY_KIND, FARM_SITES, FARMS, OLD_FARM_KINDS, type FarmKind } from "../content/farms";
import { CHIP_GENS, chipGenAt } from "../content/chips";
import { EX_ANGRY, EX_ANGRY_DAYS, EX_CASH, EX_COFFEE, EX_TWID, EX_TWID_DAYS, GRAMPA_GAP_DAYS, GRAMPA_TEXTS, STAN_ATTACK_TEXTS, STAN_TEXTS, STAN_TEXT_CHANCE } from "../content/texts";
import { AMBIENT_TWIDS, ambientWeight, authorActive, DATED_TWIDS, EVENT_TWIDS, presidentOn, TWID_AUTHOR_BY_ID, TWID_CHANCE_PER_DAY, type TwidEvent } from "../content/twids";
import { WORLD_EVENTS, type WorldEvent } from "../content/events";
import { DATA_SOURCE_BY_ID, DATA_SOURCES } from "../content/datasources";
import {
  DIFFICULTY_BY_ID,
  RACE_EVENTS,
  RACE_MILESTONES,
  SUPERINTELLIGENCE,
  ASCENSION,
  ASCEND_DAYS,
  fromIq,
  toIq,
  type DifficultyId,
} from "../content/difficulty";
import { STARTS, type StartCondition } from "../content/starts";
import { POLICY_WINDOW_DAYS, WINDOW_EVENTS } from "../content/laws";
import { agiDay, emptyBio, rsiGpus, rsiRate, type AlignJob, type BioState, type Rogue, type RsiSlot, type War } from "./agi";
import {
  doctrineCostMult,
  freshStrat,
  harmSideEffects,
  myPullInput,
  releaseSideEffects,
  rivalSegPulls,
  SEGMENTS,
  segmentShares,
  segPrice,
  segPull,
  segTotals,
  shareBySegment,
  stratDay,
  trainedScoreMult,
  trainSpeedMult,
  whyNotDoctrineSkill,
  whyNotOpenRelease,
  whyNotReleaseLaw,
  unlicensed,
  UNLICENSED_HARM,
  communityPoints,
  charterHas,
  lawOn,
  type Charter,
  type Segment,
  type StratState,
} from "./strategy";
import { TASK_BY_ID, TASKS, type TaskId } from "../content/tasks";

export interface Building {
  id: number;
  type: BuildingType;
  plot: number; // index into its campus's plot grid
  campus: number; // 0 for your first campus, or a CampusSite id
  daysLeft: number; // construction days remaining; 0 = open
  racks: number; // server racks for GPUs
  tier: number; // 1–3: upgrades add desks, posts and racks
  upgradeDays: number; // days left on an upgrade to the next tier; it keeps working meanwhile
  paid?: number; // everything spent on it: building, racks and upgrades (estimated for old saves; see placePaid)
}

/** A campus beyond your first one. You own all its plots. */
export interface CampusSite {
  id: number; // 1 and up; your first campus is 0
  size: CampusSize;
  city: string;
  state?: string; // the US state it stands in, picked on the map (none: the map finds it a free one)
  owned?: number; // plots bought so far, plot 0 up (a 4×4 `lot` is bought a plot at a time); none: all of them
}

/** Someone your recruiters found: an executive, or a regular employee of some rarity. */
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
  building: number; // id of the campus building they work in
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
  post: string[]; // post-training methods it has had
  rounds: number; // extra rounds of post-training after its first (each adds less)
  quantized: boolean; // stored in fewer bits: serves twice the users per GPU
  users: number; // people using it now; they trickle in towards its share of the market
  alignedAt?: number; // raw capability when an AGI was last aligned (agi.ts); its alignment holds a little past it
  open?: boolean; // released as open weights (Commons): free, a price floor, and anyone can build on it
  certified?: boolean; // passed an audit on top of an alignment test: sells to enterprise and the government
  price?: number; // your price as a multiple of the market's (Pricing); 1 when unset
  autoServe?: boolean; // serving GPUs follow what its users need each day (autoServeDay)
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
  modelId?: number; // the model being post-trained (or the teacher, for distillation)
  protocol?: Protocol; // a special kind of post-training
  outcome?: Partial<Model>; // what that protocol does to the model, worked out when it starts
}

/** A server farm you bought. Its GPUs join your fleet when setup finishes. */
export interface Farm {
  id: number;
  kind: FarmKind;
  site: number | null; // index into FARM_SITES, for old data centers away from any campus
  campus: number | null; // the campus it stands on (null for old off-campus ones)
  plot: number | null;
  daysLeft: number;
  upgrade: { kind: FarmKind; daysLeft: number } | null; // growing into the next size; it keeps working meanwhile
  paid?: number; // everything spent on it (estimated for old saves; see placePaid)
}

/** GPUs of one GreenCore generation that you own. */
export interface ChipBatch {
  gen: number; // index into CHIP_GENS
  count: number;
  boost?: number; // designed by your own AI: this many times faster than GreenCore's chip of the same year
  paid?: number; // what the whole batch cost (free GPUs cost nothing; launch price for old saves; see batchPaid)
}

/** A box that pops up in the middle of the screen: chip launches and world events. */
export interface Popup {
  title: string;
  text: string;
  kind: "chip" | "event" | "paper" | "letter";
  paper?: string; // newspaper name, for kind "paper"
  deck?: string; // line under the headline, for kind "paper"
  from?: string; // sender, for kind "letter"
  paragraphs?: string[]; // body, for kind "letter"
  signoff?: string; // for kind "letter"
  cash?: number; // money that arrives when you close it
  style?: "printed" | "handwritten"; // for kind "letter"
}

/** Close the oldest popup. A letter with a check in it pays out now. */
export function dismissPopup(state: GameState): GameState {
  const p = state.popups[0];
  if (!p) return state;
  const next = { ...state, popups: state.popups.slice(1) };
  if (!p.cash) return next;
  const amount = `$${Math.abs(p.cash).toLocaleString("en-US")}`;
  return { ...next, cash: state.cash + p.cash, news: addNews(next, p.cash > 0 ? `${p.from ?? "Someone"} sent you ${amount}.` : `You paid ${amount} to ${p.from ?? "someone"}.`) };
}

// ---------- Starting from nothing ----------

export function whyNotIncorporate(state: GameState, name: string): string | null {
  if (state.incorporated) return "You already have a company.";
  if (!name.trim()) return "Give it a name.";
  return null;
}

/** Change your own name (from your profile). Before you found a company, its stand-in name changes with it. */
export function renameFounder(state: GameState, name: string): GameState {
  const founderName = name.trim().slice(0, 40);
  if (!founderName || founderName === state.founderName) return state;
  const first = (n: string) => n.split(/\s+/)[0] || "You";
  const companyName = state.incorporated ? state.companyName : state.companyName.split(first(state.founderName)).join(first(founderName));
  const owners = state.owners.map((o) => (o.kind === "founder" ? { ...o, name: founderName } : o));
  return { ...state, founderName, companyName, owners };
}

/** Found the company. Until now it was just you and whoever believed in you. */
export function incorporate(state: GameState, name: string): GameState {
  if (whyNotIncorporate(state, name)) return state;
  const companyName = name.trim().slice(0, 40);
  return { ...state, companyName, incorporated: true, news: addNews(state, `${state.founderName} founded ${companyName}.`) };
}


/** What the university's GPU lab and servers have that you could walk out with. */
export const UNI_GPUS = 8;
export const UNI_DATA_TB = 3;

/** The university looking into what went missing over winter break. */
export interface Investigation {
  opens: string; // the day it starts: a week after the theft
  progress: number; // 0–100: how close they are to you; at 100 they press charges
  noted: number; // the last milestone that made the news
  watching: string | null; // you know their next moves until this date, and they move half as fast
  trails: number; // false trails that worked; each one weakens their evidence
  trial: Trial | null; // charged: the case is going to court
  closed: "cold" | "acquitted" | null; // over, and gone from Operations
}

/** The state's case against you, once the university has pressed charges. */
export interface Trial {
  daysLeft: number;
  evidence: number; // 0–100: how strong their case is
  lawyer: number; // index into LAWYERS, or -1 before you hire one
}

export const LAWYERS = [
  { name: "A public defender", cost: 0, defense: 10 },
  { name: "A local defense attorney", cost: 40_000, defense: 25 },
  { name: "A big-city law firm", cost: 250_000, defense: 40 },
  { name: "The best white-collar firm in the country", cost: 1_500_000, defense: 55 },
];
export const TRIAL_DAYS = 90;

function whyNotCampusCard(state: GameState): string | null {
  if (!state.campusCardUntil) return "You have no old campus card.";
  if (state.date >= state.campusCardUntil) return `Your campus card stopped working on ${state.campusCardUntil}.`;
  return null;
}

/** Is the campus card worth showing: it still works and there's something left to take. */
export function campusCardOpen(state: GameState): boolean {
  return !whyNotCampusCard(state) && (!state.stoleGpus || !state.tookUniData);
}

/** The university investigation is switched off for now. The code stays so it can come back. */
export const INVESTIGATION_ON = false;

function startInvestigation(state: GameState): Investigation | null {
  if (!INVESTIGATION_ON) return null;
  return state.investigation ?? { opens: addDays(state.date, 7), progress: 10, noted: 0, watching: null, trails: 0, trial: null, closed: null };
}

export function whyNotStealGpus(state: GameState): string | null {
  if (state.stoleGpus) return "You've already cleaned out the GPU lab.";
  const card = whyNotCampusCard(state);
  if (card) return card;
  const home = hqBuilding(state);
  if (BUILDINGS[home.type].maxRacks <= home.racks && freeSlotsAt(state, home.id) < UNI_GPUS) return "There's no room for another rack.";
  return null;
}

/** Wheel a rack of the GPU lab's cards out the loading dock at 3 a.m. */
export function stealGpus(state: GameState): GameState {
  if (whyNotStealGpus(state)) return state;
  const home = hqBuilding(state);
  const buildings = state.buildings.map((b) => (b.id === home.id && freeSlotsAt(state, home.id) < UNI_GPUS ? { ...b, racks: b.racks + 1 } : b));
  const next = { ...state, buildings };
  return {
    ...next,
    ...installChips(next, UNI_GPUS),
    stoleGpus: true,
    investigation: startInvestigation(state),
    news: addNews(state, `At 3 a.m. you and Wes wheeled a rack of ${UNI_GPUS} GPUs out of the university's loading dock. It's in your living room now.`),
  };
}

export function whyNotTakeUniData(state: GameState): string | null {
  if (state.tookUniData) return "You've already copied everything worth having.";
  return whyNotCampusCard(state);
}

/** Your campus card still gets you into the server room. Copy the department's datasets before it stops. */
export function takeUniData(state: GameState): GameState {
  if (whyNotTakeUniData(state)) return state;
  return {
    ...state,
    tookUniData: true,
    data: state.data + UNI_DATA_TB,
    investigation: startInvestigation(state),
    news: addNews(state, `You copied ${UNI_DATA_TB} TB of research datasets off the university's servers. Nobody noticed. Yet.`),
  };
}

/** Is the investigation something you can see and do something about: open, and not over. */
export function investigationActive(state: GameState): boolean {
  const inv = state.investigation;
  return INVESTIGATION_ON && !!inv && !inv.closed && state.date >= inv.opens;
}

/** How far they get each day: a little anyway, faster the more attention your company gets. */
export function investigationPace(state: GameState): number {
  const inv = state.investigation;
  if (!inv) return 0;
  const pace = 0.15 + (Math.abs(state.approval - 50) * 2 + state.scrutiny) / 600;
  return inv.watching && inv.watching > state.date ? pace / 2 : pace;
}

/** Your defense at trial: your lawyers plus what you've learned in Law. */
export function trialDefense(state: GameState): number {
  const t = state.investigation?.trial;
  return (t && t.lawyer >= 0 ? LAWYERS[t.lawyer].defense : 0) + algoSum(state, "legalDefense") + lawDefense(state);
}

/** What your own lawyers (in Law Offices) add to your defense at trial. */
export function lawDefense(state: GameState): number {
  return Math.min(25, effort(state).law * 1.5);
}

/** How much your own lawyers slow a government case: harm and scrutiny both count for less. */
export function lawShield(state: GameState): number {
  return 1 / (1 + effort(state).law * 0.03);
}

/** Chance the jury finds you guilty, as things stand. */
export function convictionChance(state: GameState): number {
  const t = state.investigation?.trial;
  if (!t) return 0;
  return Math.max(0.02, Math.min(0.98, (t.evidence - trialDefense(state)) / 100 + 0.1));
}

export function whyNotHireLawyer(state: GameState, i: number): string | null {
  const t = state.investigation?.trial;
  if (!t || state.investigation?.closed) return "Nobody has charged you with anything.";
  if (!LAWYERS[i]) return "No such lawyer.";
  if (i <= t.lawyer) return "You already have someone at least this good.";
  if (state.cash < LAWYERS[i].cost) return "Not enough cash.";
  return null;
}

export function hireLawyer(state: GameState, i: number): GameState {
  if (whyNotHireLawyer(state, i)) return state;
  const inv = state.investigation!;
  return {
    ...state,
    cash: state.cash - LAWYERS[i].cost,
    investigation: { ...inv, trial: { ...inv.trial!, lawyer: i } },
    news: addNews(state, `${LAWYERS[i].name} is defending you.`),
  };
}

// Only talent (you and your executives) can do the quiet work: watching investigators, laying false trails.

/** How good one of your talent is at quiet, careful work, 0 to 10. */
export function covertSkill(id: string): number {
  const e = ELITE_BY_ID[id];
  return e && abilitiesOf(id).includes("recon") ? e.stats.intelligence * 0.4 + e.stats.loyalty * 0.3 + e.stats.creativity * 0.3 : 0;
}

/** Who on your team you'd send. */
export function bestCovert(state: GameState): string | null {
  return [...state.elites].filter((id) => abilitiesOf(id).includes("recon")).sort((a, b) => covertSkill(b) - covertSkill(a))[0] ?? null;
}

/** Covert work is boosted across the board: operations cost this much of their listed price... */
export const COVERT_OP_COST_MULT = 0.5;
/** ...wait this much of their listed cooldown... */
export const COVERT_COOLDOWN_MULT = 0.5;
/** ...and are this much likelier to work, up to COVERT_CHANCE_CAP. */
export const COVERT_CHANCE_BONUS = 0.15;
export const COVERT_CHANCE_CAP = 0.97;
/** With no covert talent, your secret operators can go instead, as if they were a talent this good at it. */
export const OPERATOR_COVERT_SKILL = 6;

/** Can anyone do covert work: a talent who can, or a secret operator. */
export function canCovert(state: GameState): boolean {
  return !!bestCovert(state) || state.staff.some((p) => p.task === "recon");
}

/** Who would go: the best covert talent, or your secret operators. */
export function covertName(state: GameState): string {
  const id = bestCovert(state);
  return id ? eliteName(state, id) : "Your secret operators";
}

/** Chance a covert job works, from your best person (or your secret operators) and what you've learned in Covert. */
export function covertChance(state: GameState, base: number): number {
  const id = bestCovert(state);
  const skill = id ? covertSkill(id) : state.staff.some((p) => p.task === "recon") ? OPERATOR_COVERT_SKILL : null;
  return skill === null ? 0 : Math.min(COVERT_CHANCE_CAP, base + COVERT_CHANCE_BONUS + skill * 0.04 + algoSum(state, "recon"));
}

export type CaseOp = "watch" | "trail" | "witnesses";

export const CASE_OPS: Record<CaseOp, { name: string; cost: number; cooldown: number; base: number; description: string }> = {
  watch: { name: "Watch the investigation", cost: 2_000, cooldown: 14, base: 0.4, description: "Find out who they're talking to and what they have. For a month they get half as far each day." },
  trail: { name: "Leave a false trail", cost: 5_000, cooldown: 21, base: 0.1, description: "Point them at someone else. Each trail that works sets them back and weakens their evidence. Three that work and nothing left pointing at you, and they give up." },
  witnesses: { name: "Dig into their witnesses", cost: 20_000, cooldown: 14, base: 0.25, description: "Find out what the prosecution's witnesses would rather nobody knew." },
};

export function whyNotCaseOp(state: GameState, op: CaseOp): string | null {
  const inv = state.investigation;
  if (!inv || !investigationActive(state)) return "Nobody is investigating you.";
  if (op === "witnesses" ? !inv.trial : !!inv.trial) return op === "witnesses" ? "There's no trial yet." : "It's in court now.";
  if (!canCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
  if (state.cash < CASE_OPS[op].cost) return "Not enough cash.";
  return readyText(state, `case:${op}`);
}

function caseOpNow(state: GameState, op: CaseOp): GameState {
  if (whyNotCaseOp(state, op)) return state;
  const def = CASE_OPS[op];
  const who = covertName(state);
  const [roll, seed] = rand(state.seed);
  const ok = roll < covertChance(state, def.base);
  const inv = state.investigation!;
  const base = { ...state, seed, cash: state.cash - def.cost, readyOn: { ...state.readyOn, [`case:${op}`]: addDays(state.date, def.cooldown) } };
  const say = (t: string) => addNews(state, t);
  if (op === "watch") {
    if (ok) return { ...base, investigation: { ...inv, progress: Math.max(0, inv.progress - 3), watching: addDays(state.date, 30) }, news: say(`${who} found out who the university's detective has been talking to. For a month, you'll see them coming.`) };
    return { ...base, investigation: { ...inv, progress: Math.min(99, inv.progress + 10) }, news: say(`Campus police noticed ${who} asking questions about the investigation. That made them more interested, not less.`) };
  }
  if (op === "trail") {
    if (ok) {
      const progress = Math.max(0, inv.progress - 12);
      const trails = inv.trails + 1;
      const cold = progress <= 0 && trails >= 3;
      return {
        ...base,
        investigation: { ...inv, progress, trails, closed: cold ? "cold" : null },
        news: say(cold ? "The university has closed its investigation into the missing GPUs. It thinks a contractor did it." : `${who} planted a false trail. The detective spent two weeks on the wrong person.`),
      };
    }
    return { ...base, investigation: { ...inv, progress: Math.min(99, inv.progress + 15) }, news: say(`The detective saw through ${who}'s false trail, and now knows someone is covering for you.`) };
  }
  const t = inv.trial!;
  return ok
    ? { ...base, investigation: { ...inv, trial: { ...t, evidence: Math.max(0, t.evidence - 10) } }, news: say(`${who} found something the prosecution's key witness would rather nobody knew. Their case is weaker.`) }
    : { ...base, investigation: { ...inv, trial: { ...t, evidence: Math.min(100, t.evidence + 10) } }, news: say(`A witness told the prosecutor that ${who} had been following them. It didn't help.`) };
}

const INVESTIGATION_NEWS: [number, string][] = [
  [25, "Halverford University police are asking who was in the GPU lab over winter break."],
  [45, "The university has pulled the badge logs for the GPU lab and its server room."],
  [65, "Campus police have a list of former students whose cards still worked in December."],
  [80, "A detective called Wes's mother. She said he's doing very well, thank you."],
  [92, "The university is sure it was you. The district attorney has the file."],
];

function investigationDay(state: GameState, next: GameState, date: string): void {
  const inv = state.investigation;
  if (!INVESTIGATION_ON || !inv || inv.closed || date < inv.opens) return;
  if (date === inv.opens) next.news = addNews(next, "Halverford University has opened an investigation into GPUs and data missing from its engineering school.");
  if (inv.trial) {
    const t = { ...inv.trial, daysLeft: inv.trial.daysLeft - 1 };
    next.investigation = { ...inv, trial: t };
    if (t.daysLeft > 0) return;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll < convictionChance(next)) {
      const text = `The jury found ${state.founderName} guilty of stealing GPUs and data from Halverford University. You're going to prison, and ${state.companyName} is going with you.`;
      next.gameOver = { date, text, won: false };
      next.news = addNews(next, text);
      return;
    }
    next.investigation = { ...inv, trial: t, closed: "acquitted" };
    next.approval = moveApproval(next.approval, -5);
    next.news = addNews(next, `Not guilty. The jury couldn't be sure ${state.founderName} took the university's GPUs. It's over.`);
    return;
  }
  const progress = Math.max(0, Math.min(100, inv.progress + investigationPace(state)));
  let noted = inv.noted;
  for (const [at, text] of INVESTIGATION_NEWS)
    if (progress >= at && noted < at) {
      noted = at;
      next.news = addNews(next, text);
    }
  next.investigation = { ...inv, progress, noted };
  if (progress < 100) return;
  // charged: it goes to trial
  next.investigation = { ...inv, progress, noted, trial: { daysLeft: TRIAL_DAYS, evidence: Math.max(30, 85 - 10 * inv.trails), lawyer: -1 } };
  next.approval = moveApproval(next.approval, -15);
  const took = [state.stoleGpus ? `${UNI_GPUS} graphics processors and a server rack` : "", state.tookUniData ? `${UNI_DATA_TB} terabytes of research data` : ""].filter(Boolean).join(" and ");
  const paragraphs = [
    `Re: Commonwealth v. ${state.founderName}`,
    `Following a referral from Halverford University, this office has charged you with the theft of ${took} from the university in December 2017.`,
    `Your trial begins in ${TRIAL_DAYS} days. You are strongly advised to retain counsel.`,
    "The press has been informed.",
  ];
  next.popups = [...next.popups, { kind: "letter", style: "printed", title: "Notice of charges", from: "Office of the District Attorney, Commonwealth of Massachusetts", paragraphs, signoff: "Margaret L. Danvers, Assistant District Attorney", text: paragraphs.join(" ") }];
  next.news = addNews(next, `${state.founderName} has been charged with stealing GPUs and data from Halverford University. Trial in ${TRIAL_DAYS} days. Hire lawyers in Operations.`);
}

// ---------- The government's case ----------
// Only real harm raises government scrutiny (malware, scams, spying, weapons help; never hurt feelings), and it
// fades a little every day. Above 50 a federal agent opens a case that runs 45 days: scrutiny stops fading, and
// if it reaches 100 before the case closes they seize everything. Otherwise the case closes and scrutiny goes to
// 0. You can also look into the agent, and try to bribe them; a bribe that works also wipes scrutiny to 0.

export interface GovCase {
  agent: string;
  opened: string;
  ends: string; // the case closes on this day unless scrutiny reaches 100 first
  lastHarm: string; // the last day something raised scrutiny during the case
  amenable: number; // hidden: chance the agent takes a bribe
  price: number; // hidden: the least they'd take
  intel: boolean; // you've looked into them
  warnedAt?: number; // the highest scrutiny warning you've had during the case (one of CASE_WARNINGS)
  progress?: number; // old saves only
  lowDays?: number; // old saves only
  warned?: boolean; // old saves only
}

/** Something that moved government scrutiny or the case (Scrutiny's info button). */
export interface ScrutinyEvent {
  date: string;
  text: string;
  amount: number; // how much scrutiny (or the case) moved
  kind: "scrutiny" | "case" | "relief";
}

/** Scrutiny levels where you're warned again during a case. */
export const CASE_WARNINGS = [75, 85, 90, 95];
/** How long a federal case runs before it closes on its own. */
export const CASE_DAYS = 45;
/** Scrutiny lost each day as the government's attention drifts elsewhere (not while a case is open). */
export const SCRUTINY_FADE = 0.1;
/** A case opens when scrutiny goes above this. */
export const CASE_SCRUTINY = 50;
/** During a case, scrutiny reaching this means the government seizes the lab. */
export const SEIZE_SCRUTINY = 100;

const AGENT_NAMES = ["Dana Whitfield", "Marcus Hale", "Renee Castillo", "Tom Brennan", "Grace Okonkwo", "Paul Lindqvist", "Sara Mendel", "Victor Ames"];

/** How approval changes how much the government cares about harm: ×1 at 50%, ×0.75 at 70%, ×1.25 at 30%. */
export function approvalCheckMult(state: Pick<GameState, "approval">): number {
  return Math.max(0.3, Math.min(2, 1 + (50 - state.approval) / 80));
}

/** Note something in the scrutiny record, newest first. */
function logScrutiny(state: GameState, text: string, amount: number, kind: ScrutinyEvent["kind"]): ScrutinyEvent[] {
  return [{ date: state.date, text, amount, kind }, ...(state.scrutinyLog ?? [])].slice(0, 200);
}

/** Raise scrutiny directly (not through the case), and log why. */
export function addScrutiny(state: GameState, amount: number, why: string): Partial<GameState> {
  const scrutiny = Math.min(100, state.scrutiny + amount);
  return { scrutiny, scrutinyLog: logScrutiny(state, why, Math.round((scrutiny - state.scrutiny) * 10) / 10, "scrutiny") };
}

/**
 * Something harmful happened: it adds to the government's case if there is one, or to scrutiny if not
 * (more when the public dislikes you). `why` also makes the news; `what` only goes in the record.
 */
export function harm(state: GameState, amount: number, why?: string, what?: string): Partial<GameState> {
  const n = Math.round(amount * algoProduct(state, "caseShield") * lawShield(state) * 10) / 10;
  if (n <= 0) return {};
  const text = what ?? why ?? "Something harmful came out.";
  const gain = Math.round(n * approvalCheckMult(state) * 10) / 10;
  const scrutiny = Math.min(100, state.scrutiny + gain);
  return {
    ...harmSideEffects(state, n),
    scrutiny,
    govCase: state.govCase ? { ...state.govCase, lastHarm: state.date } : state.govCase,
    scrutinyLog: logScrutiny(state, text, Math.round((scrutiny - state.scrutiny) * 10) / 10, state.govCase ? "case" : "scrutiny"),
    news: why ? addNews(state, `${why} Scrutiny +${Math.round(gain)}.`) : state.news,
  };
}

/** A case that's resolved, by running out or by a bribe, leaves scrutiny at half: repeat offenders build up. */
function caseEnded(next: GameState, text: string): void {
  const drop = next.scrutiny - Math.min(CASE_SCRUTINY - 1, next.scrutiny / 2);
  next.scrutiny -= drop;
  next.govCase = null;
  next.scrutinyLog = logScrutiny(next, text, -Math.round(drop * 10) / 10, "relief");
}

/** Days left on a case. */
export function caseDaysLeft(state: GameState): number {
  return state.govCase ? Math.max(0, daysBetween(state.date, state.govCase.ends)) : 0;
}

function govDay(state: GameState, next: GameState, date: string): void {
  const c = next.govCase;
  if (!c) {
    next.scrutiny = Math.max(0, next.scrutiny - SCRUTINY_FADE);
    if (next.govFallen || next.scrutiny <= CASE_SCRUTINY) return;
    let pick: number, a: number, p: number;
    [pick, next.seed] = rand(next.seed);
    [a, next.seed] = rand(next.seed);
    [p, next.seed] = rand(next.seed);
    const agent = AGENT_NAMES[Math.floor(pick * AGENT_NAMES.length)];
    const price = Math.round(((150_000 + p * 850_000) * (1 + companyStage(state))) / 10_000) * 10_000;
    const warnedAt = CASE_WARNINGS.filter((w) => next.scrutiny >= w).pop() ?? 0;
    next.govCase = { agent, opened: date, ends: addDays(date, CASE_DAYS), lastHarm: date, amenable: a, price, intel: false, warnedAt };
    next.scrutinyLog = logScrutiny(next, `Scrutiny went above ${CASE_SCRUTINY}. Special Agent ${agent} opened a federal case.`, 0, "case");
    next.news = addNews(next, `Special Agent ${agent} has opened a federal case against ${state.companyName}. It's in Operations.`);
    next.popups = [
      ...next.popups,
      {
        kind: "event",
        title: "The government is investigating you",
        text: `Special Agent ${agent} has opened a federal case against ${state.companyName}. It runs for ${CASE_DAYS} days. If your scrutiny reaches ${SEIZE_SCRUTINY} before then, the government seizes your lab and you lose; if it doesn't, the case is closed and your scrutiny falls to half. Scrutiny doesn't fade while the case is open, so anything harmful counts. Lawyers soften harm. You can look into the agent, or try a bribe, in Operations.`,
      },
    ];
    twidEvent(next, "govCase");
    return;
  }
  if (next.scrutiny >= SEIZE_SCRUTINY) {
    const text = `Special Agent ${c.agent}'s case is complete. The US government has seized ${state.companyName}: your lab, your models and everything else.`;
    next.gameOver = { date, text, won: false };
    next.news = addNews(next, text);
    return;
  }
  if (date >= c.ends) {
    caseEnded(next, `Special Agent ${c.agent}'s case ran its ${CASE_DAYS} days without enough to charge you. Scrutiny falls to half.`);
    next.news = addNews(next, `Special Agent ${c.agent} has closed the case against ${state.companyName}. There wasn't enough. Scrutiny falls to half.`);
    return;
  }
  // warn at each scrutiny step passed; drop well below one, and you'll be warned again
  let warnedAt = c.warnedAt ?? 0;
  while (warnedAt > 0 && next.scrutiny < warnedAt - 10) warnedAt = CASE_WARNINGS.filter((w) => w < warnedAt).pop() ?? 0;
  const step = CASE_WARNINGS.filter((w) => next.scrutiny >= w && w > warnedAt).pop();
  next.govCase = { ...c, warnedAt: step ?? warnedAt };
  if (step) {
    next.popups = [
      ...next.popups,
      {
        kind: "event",
        title: step >= 90 ? "The government is about to seize your lab" : "The federal case is growing",
        text: `Your scrutiny is at ${Math.round(next.scrutiny)} with ${caseDaysLeft(next)} days left on Special Agent ${c.agent}'s case. At ${SEIZE_SCRUTINY} the government seizes your lab and the game is over. Stop anything harmful, put lawyers on it, or deal with the agent in Operations.`,
      },
    ];
    if (step === CASE_WARNINGS[0]) twidEvent(next, "caseNear");
  }
}

export function agentReconCost(state: GameState): number {
  return 25_000 * (1 + companyStage(state));
}

export function whyNotReconAgent(state: GameState): string | null {
  if (!state.govCase) return "No agent is looking at you.";
  if (state.govCase.intel) return "You already know what you need to.";
  if (!canCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
  if (state.cash < agentReconCost(state)) return "Not enough cash.";
  return readyText(state, "agentRecon");
}

/** Find out whether the agent would take money, and how much. Get caught, and the case grows. */
function reconAgentNow(state: GameState): GameState {
  if (whyNotReconAgent(state)) return state;
  const [roll, seed] = rand(state.seed);
  const who = covertName(state);
  const base = { ...state, seed, cash: state.cash - agentReconCost(state), readyOn: { ...state.readyOn, agentRecon: addDays(state.date, 14) } };
  if (roll >= covertChance(state, 0.35)) return { ...base, ...harm(base, 10, `Special Agent ${state.govCase!.agent} caught ${who} digging into their life.`) };
  return { ...base, govCase: { ...state.govCase!, intel: true }, news: addNews(state, `${who} found out what Special Agent ${state.govCase!.agent} is like. It's in Operations.`) };
}

/** What you learned about an agent, in words. */
export function agentIntel(c: GovCase): string {
  const how =
    c.amenable >= 0.75 ? "would very likely take a bribe" : c.amenable >= 0.45 ? "might take a bribe" : c.amenable >= 0.15 ? "probably wouldn't take a bribe" : "would never take a bribe";
  const price = Math.ceil(c.price / 50_000) * 50_000;
  return c.amenable >= 0.15 ? `${c.agent} ${how}, for about ${fmtMoney(price)}.` : `${c.agent} ${how}. Don't try.`;
}

export function whyNotBribe(state: GameState, amount: number): string | null {
  if (!state.govCase) return "No agent is looking at you.";
  if (!(amount > 0)) return "Name an amount.";
  if (state.strat?.charter && !charterHas(state, "covert")) return "Only a lab with Covert in its charter would try it.";
  if (state.cash < amount) return "Not enough cash.";
  return readyText(state, "bribe");
}

/** Offer the agent money to drop the case. Too little, or the wrong agent, and the case grows. Too much, and it's just gone. */
function bribeAgentNow(state: GameState, amount: number): GameState {
  if (whyNotBribe(state, amount)) return state;
  const c = state.govCase!;
  const [roll, seed] = rand(state.seed);
  const base = { ...state, seed, readyOn: { ...state.readyOn, bribe: addDays(state.date, 30) } };
  const shield = algoProduct(state, "bribeShield");
  if (roll >= c.amenable) return { ...base, ...harm(base, 25 * shield, `Special Agent ${c.agent} reported your bribe.`) };
  if (amount < c.price) return { ...base, ...harm(base, 12 * shield, `Special Agent ${c.agent} turned down ${fmtMoney(amount)}. It wasn't enough, and now they're angry.`) };
  return {
    ...base,
    cash: state.cash - amount,
    govCase: null,
    scrutiny: 0,
    scrutinyLog: logScrutiny(state, `Special Agent ${c.agent} took a bribe and closed the case. Scrutiny back to 0.`, -Math.round(state.scrutiny * 10) / 10, "relief"),
    news: addNews(state, `Special Agent ${c.agent} took ${fmtMoney(amount)} and closed the case. Nobody will ever know. Scrutiny is back to 0.`),
  };
}

// ---------- Talent ----------
// As more people use AI, everyone wants the people who build it. Regular staff cost a few times more;
// star executives end up with nine-figure signing bonuses.

/** What regular staff cost, as a multiple of 2017 rates. */
export function staffCostMult(state: Pick<GameState, "aiUsers" | "date">): number {
  return 1 + Math.min(4, aiUseShare(state as GameState) * 25);
}

/** What star executives cost, as a multiple of 2017 rates. */
export function starCostMult(state: Pick<GameState, "aiUsers" | "date">): number {
  return Math.min(100, 1 + 80 * (aiUseShare(state as GameState) / 0.1) ** 1.5);
}

export function roleHireCost(state: GameState, r: Role): number {
  return Math.round((r.hireCost * staffCostMult(state)) / 1000) * 1000;
}

export function roleSalary(state: GameState, r: Role): number {
  return Math.round((r.salary * staffCostMult(state)) / 100) * 100;
}

export function signingBonus(state: GameState, id: string): number {
  const e = ELITE_BY_ID[id];
  return e ? Math.round((e.signingBonus * starCostMult(state)) / 10_000) * 10_000 : 0;
}

export function eliteSalary(state: GameState, id: string): number {
  const e = ELITE_BY_ID[id];
  if (e?.fixedSalary) return e.salary;
  return e ? Math.round((e.salary * Math.sqrt(starCostMult(state))) / 100) * 100 : 0;
}

// ---------- Getting data ----------

// Data comes only from operations (Operations → Data → Get data). People on data engineering don't gather
// any by themselves: they earn Data skill points, and a bigger data team gets more out of each operation.

/** How much a data team adds to every data operation: +5% per point of effort, up to double. */
export function dataTeamMult(state: GameState): number {
  return 1 + Math.min(1, effort(state).data * 0.05);
}

/** How much a data source brings in today: the web grows, and your Data skill and data team help. */
export function dataSourceTb(state: GameState, id: string): number {
  const src = DATA_SOURCE_BY_ID[id];
  const years = Math.max(0, yearsBetween("2018-01-01", state.date));
  return src.tb * 1.5 ** years * algoProduct(state, "dataMult") * dataTeamMult(state);
}

/** Can you see this data source yet? Crawling always shows; synthetic data appears once its skill is learned. */
export function dataSourceVisible(state: GameState, id: string): boolean {
  const src = DATA_SOURCE_BY_ID[id];
  return !!src && (!src.needs || src.alwaysShown || state.algorithms.includes(src.needs));
}

export function dataSourceCost(state: GameState, id: string): number {
  const years = Math.max(0, yearsBetween("2018-01-01", state.date));
  return Math.round((DATA_SOURCE_BY_ID[id].cost * 1.25 ** years * (lawOn(state, "data_privacy") ? 1.5 : 1)) / 1000) * 1000;
}

export function whyNotGetData(state: GameState, id: string): string | null {
  const src = DATA_SOURCE_BY_ID[id];
  if (!src) return "No such source.";
  if (src.needs && !state.algorithms.includes(src.needs)) return `Needs ${ALGORITHM_BY_ID[src.needs]?.name ?? src.needs} from the Data skill.`;
  if (src.needsModel && state.models.length === 0) return "Needs a model of your own to write the data.";
  if (state.cash < dataSourceCost(state, id)) return "Not enough cash.";
  return readyText(state, `data:${id}`);
}

export function getData(state: GameState, id: string): GameState {
  if (whyNotGetData(state, id)) return state;
  const src = DATA_SOURCE_BY_ID[id];
  const tb = dataSourceTb(state, id);
  return {
    ...state,
    cash: state.cash - dataSourceCost(state, id),
    data: state.data + tb,
    readyOn: { ...state.readyOn, [`data:${id}`]: addDays(state.date, src.cooldownDays) },
    news: addNews(state, `${src.name}: +${tb < 10 ? tb.toFixed(1) : Math.round(tb).toLocaleString("en-US")} TB of training data.`),
  };
}

/** Data scraping: a talent on data engineering and some data engineers writing scrapers, every day until you stop it. */
export interface Scrape {
  lead: string; // the talent running it, lent to data engineering
  staff: number; // data engineers working on it
  since: string;
}

/** TB a day a scrape brings in in 2018 with factors of ×1; the web grows 1.5× a year after. */
export const SCRAPE_TB_PER_DAY = 0.15;

/** Data engineers: everyone on data engineering. */
export function dataStaff(state: GameState): number {
  return state.staff.filter((p) => p.task === "data").length;
}

/** Talent who could run a scrape: anyone who can do data engineering, not already running it or a campaign. */
export function scrapeLeads(state: GameState): string[] {
  return state.elites.filter((id) => abilitiesOf(id).includes("data") && state.scrape?.lead !== id && !state.campaigns.some((c) => c.lead === id));
}

export interface ScrapeFactors {
  talent: number; // 0.5 + the lead's data skill / 10
  team: number; // 1 + 0.1 per data engineer, up to ×3
  skills: number; // Data skills that multiply every haul
  base: number; // TB a day this year with every factor at ×1
  tbPerDay: number;
}

/** What a scrape brings in a day with this lead and team, and what that's made of. */
export function scrapeFactors(state: GameState, plan: { lead: string; staff: number }): ScrapeFactors {
  const talent = plan.lead ? 0.5 + taskSkill(state, plan.lead, "data") / 10 : 0;
  const team = 1 + Math.min(2, Math.max(0, plan.staff) * 0.1);
  const skills = algoProduct(state, "dataMult");
  const base = SCRAPE_TB_PER_DAY * 1.5 ** Math.max(0, yearsBetween("2018-01-01", state.date));
  return { talent, team, skills, base, tbPerDay: base * talent * team * skills * (lawOn(state, "data_privacy") ? 0.7 : 1) };
}

export function whyNotScrape(state: GameState, plan: { lead: string; staff: number }): string | null {
  if (state.scrape) return "You're already scraping.";
  if (!plan.lead) return scrapeLeads(state).length ? "Pick someone to run it." : "Needs talent who can do data engineering.";
  if (!scrapeLeads(state).includes(plan.lead)) return "They can't run this.";
  if (plan.staff < 0 || plan.staff > dataStaff(state)) return "Not that many data engineers.";
  return null;
}

export function startScrape(state: GameState, plan: { lead: string; staff: number }): GameState {
  if (whyNotScrape(state, plan)) return state;
  const lent = lendElite(state, plan.lead, "data");
  return { ...lent, scrape: { lead: plan.lead, staff: Math.floor(plan.staff), since: state.date }, news: addNews(state, `${eliteName(state, plan.lead)} is writing scrapers for the corners of the web the big crawls miss.`) };
}

/** Change how many data engineers work on the scrape. */
export function changeScrape(state: GameState, staff: number): GameState {
  if (!state.scrape || staff < 0 || staff > dataStaff(state)) return state;
  return { ...state, scrape: { ...state.scrape, staff: Math.floor(staff) } };
}

/** Stop scraping; its lead goes back to what they were doing. */
export function stopScrape(state: GameState, why?: string): GameState {
  const c = state.scrape;
  if (!c) return state;
  let next: GameState = { ...state, scrape: null, news: addNews(state, why ?? "You've stopped scraping.") };
  if (next.eliteLoans?.[c.lead]?.to === "data") next = { ...next, ...returnElite(next, c.lead) };
  return next;
}

/** Scraping runs by itself every day, with no talent: every data engineer helps (talent factor ×1). */
export function autoScrapeFactors(state: GameState): ScrapeFactors {
  const f = scrapeFactors(state, { lead: "", staff: dataStaff(state) });
  const tbPerDay = f.base * f.team * f.skills * (lawOn(state, "data_privacy") ? 0.7 : 1);
  return { ...f, talent: 1, tbPerDay };
}

/** A day of scraping. The old talent-led scrape (GameState.scrape, startScrape) is only used by the City version now. */
function scrapeDay(next: GameState): void {
  next.data += autoScrapeFactors(next).tbPerDay + gatherTbPerDay(next);
}

export { DATA_SOURCES };

/** An executive's name. You are one of them in some starts. */
export function eliteName(state: Pick<GameState, "founderName">, id: string): string {
  return id === "you" ? state.founderName || "You" : ELITE_BY_ID[id]?.name ?? id;
}

/** Your spy, undercover at a rival lab. */
export interface Agent {
  id: number;
  rival: string;
  since: string;
}

/** A rival's spy inside your lab. */
export interface Mole {
  rival: string;
  since: string;
}

/**
 * A marketing push that runs for as long as you keep it going: a talent leading it, PR agents (employees on
 * public relations) working on it, and a monthly budget paid a day at a time. What it does is its multiplier
 * (`campaignFactors`).
 */
export interface Campaign {
  kind: CampaignKind;
  lead: string; // the talent running it
  staff: number; // PR agents working on it
  budget: number; // a month, paid a day at a time
  since: string;
  target?: string; // the lab a smear campaign is aimed at (a rival's id, or another lab's in an equal-start game)
  exposed?: boolean; // a smear that's been traced back to you: it keeps running, but can't be traced again
}

export type CampaignKind = "image" | "smear";

/** Another lab in an equal-start game, as everyone else sees it. */
export interface PeerLab {
  id: string;
  name: string;
  color: string;
  best: { name: string; score: number } | null; // its smartest released model
  pull: number; // its released models' pull on users, together
  users: number; // people using its models
  approval: number;
  valuation: number; // what investors think it's worth
  out: boolean; // bankrupt, seized or destroyed
  top?: number; // its smartest model, released or not (raw score)
  robots?: number; // its robot army, which defends it
  // the strategy revamp (strategy.ts): what the markets, the government and covert work need to know
  charter?: Charter | null; // hidden from others until scouted or shown
  shown?: boolean; // it did something only its doctrine can (open weights, a bill), so its charter is public
  pulls?: Record<Segment, number>; // its released models' pull in each market
  openBest?: number; // intelligence of its best open-weights model
  commonsFloor?: boolean; // it released an AGI's weights with The commons
  openUsers?: number;
  standing?: number;
  scrutiny?: number;
  security?: number; // share of operations its security stops
  points?: number; // Machine learning points it holds
  data?: number;
  cash?: number;
  training?: boolean; // a pretraining run is going
  honeypot?: boolean; // its weights are a trap (Honeypot weights)
}

/** An equal-start game, from one lab's side: no scripted rivals, only the other labs. */
export interface ArenaInfo {
  self: string; // this lab's id
  peers: PeerLab[];
  taken: string[]; // talent working at another lab
  smear?: number; // how much other labs' smear campaigns multiply this lab's incidents (1 when nobody is)
}

/** A rival lab's smear campaign against you: it makes your incidents more frequent. */
export interface RivalCampaign {
  rival: string;
  kind: "smear";
  daysLeft: number;
  power: number; // like your campaigns' power: about 1 to 2.5
}

/** How a rival lab's reputation stands against normal, after your smear campaigns: 0 is normal, below hurts. */
export interface RivalRep {
  approval: number;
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
export const SAVE_VERSION = 62;

export type AiField = Field;

export interface GameState {
  startId: string;
  bootstrap: boolean; // started with nothing: extra first objectives, and the later ones wait for the seed round
  incorporated: boolean; // false until you found a company (only starts from nothing begin without one)
  tookUniData: boolean; // you copied your old university's datasets
  stoleGpus: boolean; // you took a rack of the university's GPUs
  campusCardUntil: string | null; // your old campus card opens the GPU lab until this date
  campuses: CampusSite[]; // campuses beyond your first
  rivalIntel: Record<string, RivalIntel>; // what your spies have learned about each rival lab
  rivalHit: Record<string, string>; // rival id -> date its reputation recovers from your sabotage
  investigation: Investigation | null; // the university looking for what went missing
  govCase: GovCase | null; // a federal agent building a case against you
  govQuietUntil: string | null; // unused now: cases open when scrutiny reaches 100
  chipDesign: number; // generations of chips your superintelligence has designed; your new chips are this much faster
  immortality: number; // 0, 1 once your AI has worked out consciousness, 2 once it can upload minds
  founderName: string;
  companyName: string;
  date: string; // ISO date, YYYY-MM-DD
  seed: number; // random number generator state, so games can be replayed
  cash: number;
  overhead: number;
  gpus: number;
  approval: number; // 0–100: how much the public likes you; 50 is average, 70 well liked, 30 disliked
  scrutiny: number; // 0–100
  aiUsers: number; // millions of people using AI; heads for what the best released model can do (usageTarget), a step per capability
  revenueToday: number; // what your released models earned yesterday, after serving power
  data: number; // terabytes of training data
  xp: Record<TaskId, number>; // accumulated work on each task (ML and alignment experience matter)
  points: Record<Field, number>; // research points to spend on upgrades, by field
  land: number; // plots owned
  buildings: Building[];
  nextBuildingId: number;
  staff: Employee[]; // regular employees
  nextPersonId: number; // for employees and candidates
  elites: string[]; // hired executive ids
  positions: Record<string, string | null>; // executive id -> leadership title
  eliteTask: Record<string, TaskId | null>; // executive id -> the one task they work on
  scrutinyLog: ScrutinyEvent[]; // newest first: what raised or lowered scrutiny, and the case (Scrutiny's info button)
  publicLog: PublicEvent[]; // newest first: every incident and good deed of your released models (Approval's info button)
  eliteLoans: Record<string, { from: TaskId | null; to: TaskId }>; // talent lent to an operation from a window: what they go back to when it's done
  eliteXp: Record<string, Partial<Record<Aspect, number>>>; // executive id -> aspect experience
  candidates: Candidate[]; // people your recruiters have found
  algorithms: string[]; // discovered algorithm ids, in order of discovery
  models: Model[]; // newest first
  deployedModelId: number | null; // your model working as an AI employee
  researchGpus: number; // GPUs running copies of it, all fields together
  aiSplit: Record<AiField, number>; // GPUs running copies on each kind of research
  researchSplit: Record<AiField, number>; // researchers on each kind of research (the Research operation); new hires start on Machine learning
  dataGatherers: number; // researchers getting training data (the Research operation): `gatherTbPerDay`
  gpuHome: Record<number, number>; // GPUs you bought for each place (facility id); see gpusAt
  aiTask: TaskId; // what rented rival models work on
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
  chips: ChipBatch[]; // GPUs installed in them, by GreenCore generation
  chipsLeft: number; // GreenCore GPUs still on the market for you until the next launch
  chipShock: number; // price multiplier from supply shocks; 1 is normal
  popups: Popup[]; // boxes waiting to be shown, oldest first
  twids: Twid[]; // posts on Twiddle, newest first
  twidsUsed: string[]; // dated and everyday twids already posted
  nextTwidId: number; // twids and texts share it, so the newest of either has the highest id
  texts: PhoneText[]; // text messages to you, newest first
  twidRate: number; // how often people post: the Twiddle setting (TWID_RATES), copied in by the UI
  exStage: number; // Carolyne: 0 not yet, 1 asked for coffee, 2 got angry, 3 twidded about you
  exNext: string | null; // when she writes next
  grampaAfter: string; // Grampa won't write again before this day
  raised: { round: number; amount: number; valuation: number; date: string }[]; // round: index into ROUNDS, -1 a fundraising event, -2 the angel check
  news: NewsItem[]; // newest first
  moves: NewsItem[]; // every move the lab made (actions, not things that happened to it), newest first; see logMoves
  hq: StartCondition["hq"];
  objectivesDone: string[]; // completed objective ids; their rewards have been paid
  race: Race;
  gameOver: { date: string; text: string; won: boolean } | null; // set when the game has ended
  poachReady: Record<string, string>; // rival id -> date you can try poaching from them again
  agents: Agent[]; // your spies working undercover at rival labs
  moles: Mole[]; // rival spies inside your lab (you don't see these)
  scrape: Scrape | null; // data scraping, running until you stop it
  campaigns: Campaign[]; // marketing campaigns running now, at most one of each kind, each led by its own talent
  rivalCampaigns: RivalCampaign[]; // rival labs' campaigns running now
  arena: ArenaInfo | null; // in an equal-start game: the other labs, as this lab sees them (set by the world each day)
  rivalRep: Record<string, RivalRep>; // rival id -> what your smear campaigns have done to its reputation
  rivalGrudge: Record<string, string>; // rival id -> until when it's out to get you, after catching you at something
  readyOn: Record<string, string>; // action key -> date it can be done again (events, reconnaissance)
  bankruptDays: number | null; // days left on the bankruptcy clock while below zero; null when above zero
  fieldsOpen: Field[]; // skills you've opened beyond the starting ones (they stay open)
  branchesOpen: string[]; // sealed skill branches whose gate you've met (they stay open)
  // after AGI (agi.ts)
  rsi: RsiSlot[]; // models in recursive self-improvement, and their GPUs
  aligning: AlignJob[]; // models being aligned again
  rogues: Rogue[]; // AIs loose in the world
  takenLabs: string[]; // rival labs out of the game
  robots: number;
  robotFactories: number;
  war: War | null; // your robots at war
  govFallen: boolean; // your robots took Washington
  bio: BioState; // your virus and vaccine
  goo: { daysLeft: number } | null; // self-replicating assemblers loose
  matrix: { days: number; daysLeft: number } | null; // humanity being uploaded
  arenaHits?: { lab: string; text: string }[]; // in Vanilla: labs this lab knocked out today, for the world to put out
  strat: StratState; // the strategy revamp: charter, standing, bills and laws, evidence, stakes (strategy.ts)
}

/** The AI race: when Moodol will reach superintelligence. */
export interface Race {
  difficulty: DifficultyId;
  siDate: string; // when the leading rival lab gets there, as things stand; moves with random events
  lead: string; // the leading rival's id
  milestones: number; // how many RACE_MILESTONES have been announced
}

/** Days you get to climb back above zero before the company goes bankrupt. */
/** Days in a row below zero before you go bankrupt; getting back above zero resets the count. */
export const BANKRUPT_DAYS = 45;
/** Days left when the warning pops up. */
export const BANKRUPT_WARN = 15;

// ---------- Helpers ----------

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
}

function yearsBetween(from: string, to: string): number {
  return (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / (365.25 * 86_400_000);
}

/** Keep a 0–100 value (approval) in range. */
function clampPct(x: number): number {
  return Math.max(0, Math.min(100, x));
}

/** Something your models did in public, good or bad. */
export interface PublicEvent {
  date: string;
  model: string;
  text: string;
  approval: number; // how much approval actually moved
  kind: "incident" | "helpful";
}

/** How easily approval moves further from 50: freely near the middle, barely past 30 or 70. */
export function approvalResistance(approval: number): number {
  return 1 / (1 + (Math.abs(approval - 50) / 15) ** 4);
}

/**
 * Change approval by delta. Moves back towards 50 apply in full; moves away from it shrink the
 * further out approval already is (approvalResistance), so 30 and 70 are hard to pass.
 */
export function moveApproval(approval: number, delta: number): number {
  let a = approval;
  let left = delta;
  while (Math.abs(left) > 1e-9) {
    const step = Math.sign(left) * Math.min(1, Math.abs(left));
    const away = (a - 50) * step >= 0;
    a = clampPct(a + step * (away ? approvalResistance(a) : 1));
    left -= step;
  }
  return a;
}

/** Funding rounds (seed, Series A and on) are switched off for now: money comes from your models, with
 * fundraising events from Marketing on the side. The code stays so rounds can come back later. */
export const FUNDING_ROUNDS_ON = true;
/** The Investors section (angel check, cap table window, IPO) is switched off for now; the code is kept. */
export const INVESTORS_ON = true;
/** Going public is switched off for now; the code is kept. */
export const IPO_ON = false;

/** How far along the company is, 0 to 5, for prices that grow with you: the funding round you're on, or with
 * rounds switched off, how many rounds' worth of model you've released. */
export function companyStage(state: GameState): number {
  const best = bestModel(state, true);
  return best ? COMPANY_STAGE_IQS.filter((iq) => toIq(best.score) >= iq).length : 0;
}

/** Where approval settles when nothing happens: 50, plus what Image upgrades add. */
export function restingApproval(state: GameState): number {
  return 50 + algoSum(state, "approvalBase") - (state.algorithms.includes("fr_crunch") ? 3 : 0);
}

/** Deterministic random number in [0, 1); returns the value and the next seed. */
export function rand(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, (seed + 0x6d2b79f5) | 0];
}

/** Compute as flops. One unit of compute is one 2017 GPU, 0.125 petaflops. */
export function flopsText(units: number): string {
  const pf = units * 0.125;
  if (pf < 1) return `${Math.round(pf * 1000)} TFLOPS`;
  if (pf < 1000) return `${pf < 10 ? pf.toFixed(1) : Math.round(pf).toLocaleString("en-US")} PFLOPS`;
  if (pf < 1e6) return `${(pf / 1000).toFixed(pf < 1e4 ? 1 : 0)} EFLOPS`;
  return `${(pf / 1e6).toFixed(1)} ZFLOPS`;
}

/** Intelligence on the IQ scale, as text: "7.4", "112", "25,000". */
export function iqText(raw: number): string {
  const iq = toIq(raw);
  return iq < 10 ? iq.toFixed(1) : Math.round(iq).toLocaleString("en-US");
}

/** Most moves kept in a lab's move history. */
export const MOVES_KEPT = 50;

/** Add what an action did (the news it made) to the lab's move history. Call it around player and bot actions, never around tick. */
export function logMoves(before: GameState, after: GameState): GameState {
  if (after === before || after.news === before.news) return after;
  const head = before.news[0];
  const n = head ? after.news.indexOf(head) : after.news.length;
  const fresh = n < 0 ? after.news.slice(0, Math.max(0, after.news.length - before.news.length)) : after.news.slice(0, n);
  if (!fresh.length) return after;
  return { ...after, moves: [...fresh, ...(before.moves ?? [])].slice(0, MOVES_KEPT) };
}

export function addNews(state: GameState, text: string): NewsItem[] {
  return [{ date: state.date, text }, ...state.news].slice(0, 30);
}

function perkTotal(state: GameState, key: keyof Perk): number {
  return state.elites.reduce((sum, id) => sum + (ELITE_BY_ID[id]?.perk?.[key] ?? 0), 0);
}

function emptyAssign(): Assignments {
  return { research: 0, ml: 0, alignment: 0, data: 0, training: 0, security: 0, pr: 0, fundraising: 0, recruiting: 0, law: 0, recon: 0, product: 0, policy: 0 };
}

function mapTasks<T>(fn: (t: TaskId) => T): Record<TaskId, T> {
  return Object.fromEntries(TASKS.map((t) => [t.id, fn(t.id)])) as Record<TaskId, T>;
}

function initialXp(eliteId: string): Partial<Record<Aspect, number>> {
  void eliteId;
  return {}; // executives have fixed stats now; kept so the save shape stays the same
}

export function visibleRivals(state: GameState): Rival[] {
  if (state.arena) return []; // the other labs are real players here, not scripted
  return RIVALS.filter((r) => rivalAppeared(state, r, state.date) && !(state.takenLabs ?? []).includes(r.id));
}

function rivalAppeared(state: GameState, r: Rival, date: string): boolean {
  void state;
  return r.appearsOn <= date;
}

/** The lab that will reach superintelligence first unless you do: OpenIntelligence, Moodol or Humane, rolled at the start. */
export function leadRival(state: GameState): Rival {
  return RIVAL_BY_ID[state.race.lead] ?? RIVALS[0];
}

/** The lab ahead in the race right now: the one with the smartest model (the lead rival once real history ends). */
export function raceLeader(state: GameState): Rival {
  const lead = leadRival(state);
  if (state.date >= REAL_END && rivalAppeared(state, lead, state.date)) return lead;
  return visibleRivals(state).reduce((best, r) => (rivalModel(state, r).score > rivalModel(state, best).score ? r : best), RIVALS[0]);
}

/** When the lead rival's superintelligence will have improved itself all the way to ascension. */
export function ascendDate(state: GameState): string {
  return addDays(state.race.siDate, siDifficulty(state).ascendDays ?? ASCEND_DAYS);
}

// ---------- The AI race ----------

/** Share of calendar time from the end of real history to the lead rival's superintelligence date, 0–1. */
function raceTime(state: GameState, date = state.date): number {
  const total = yearsBetween(REAL_END, state.race.siDate);
  return Math.max(0, Math.min(1, yearsBetween(REAL_END, date) / Math.max(0.1, total)));
}

/** How far the lead rival is from the end of real history to superintelligence, 0–1. */
export function raceProgress(state: GameState, date = state.date): number {
  return raceTime(state, date);
}


/** Days between a rival's releases after real history. */
const RELEASE_GAP = 120;

/** Each lab's own day for its first release after real history, so they don't all launch at once. */
function releaseOffset(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return 30 + (h % (RELEASE_GAP - 10));
}

/** A rival's best model on a date: its real releases, then extrapolated releases every few months
 * (the lead rival reaches superintelligence on its date and then improves itself). Score 0 = nothing released yet. */
export function rivalModel(state: GameState, rival: Rival, date = state.date): { name: string; score: number } {
  const lead = rival.id === state.race.lead;
  const si = state.race.siDate;
  if (lead && date > si) {
    const days = yearsBetween(si, date) * 365.25;
    const rate = Math.log(ASCENSION / SUPERINTELLIGENCE) / (siDifficulty(state).ascendDays ?? ASCEND_DAYS);
    return { name: rivalModel(state, rival, si).name, score: SUPERINTELLIGENCE * Math.exp(rate * days) };
  }
  const real = rival.releases.filter((x) => x.date <= date && x.date <= REAL_END);
  const last = real[real.length - 1];
  if (date <= REAL_END || !rival.releases.length) return last ? { name: last.name, score: fromIq(last.iq) } : { name: "", score: 0 };
  // after real history: a new model every RELEASE_GAP days, on a curve from its last real model to (its share of) superintelligence
  const base = last ?? rival.releases[0];
  const days = yearsBetween(REAL_END, date) * 365.25;
  const offset = releaseOffset(rival.id);
  if (days < offset || rival.appearsOn > date) return last ? { name: last.name, score: fromIq(last.iq) } : { name: "", score: 0 };
  const k = Math.floor((days - offset) / RELEASE_GAP) + 1;
  const relDate = addDays(REAL_END, Math.round(offset + (k - 1) * RELEASE_GAP));
  const target = 150 * (lead ? 1 : rival.share);
  const span = Math.max(0.1, yearsBetween(REAL_END, si));
  let iq = base.iq * (target / base.iq) ** (yearsBetween(REAL_END, relDate) / span);
  if (lead && relDate >= si) iq = 150;
  if (!lead) iq = Math.min(iq, 145);
  return { name: `${rival.next.prefix}${rival.next.start + k - 1}`, score: fromIq(iq) };
}

/** Share of the world's people who use AI, 0–1. */
export function aiUseShare(state: GameState): number {
  return Math.min(1, state.aiUsers / worldPopulation(state.date));
}

/** Smartest released model anywhere, yours or a rival's (raw). */
export function bestReleasedAnywhere(state: GameState): number {
  const mine = bestModel(state, true)?.score ?? 0;
  return Math.max(mine, ...visibleRivals(state).map((r) => rivalModel(state, r).score), ...peerModels(state).map((p) => p.score));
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
  difficulty: DifficultyId = "easy",
  seed = Date.now() % 2147483647,
): GameState {
  const d = DIFFICULTY_BY_ID[difficulty];
  let dateRoll: number;
  [dateRoll, seed] = rand(seed);
  const siDate = addDays(d.from, Math.floor(dateRoll * yearsBetween(d.from, d.to) * 365.25));
  let leadRoll: number;
  [leadRoll, seed] = rand(seed);
  const lead = BIG_THREE[Math.floor(leadRoll * BIG_THREE.length)];
  const hqRacks = Math.min(BUILDINGS[start.buildings[0]].maxRacks, start.gpus > 0 ? Math.max(1, Math.ceil(start.gpus / RACK_SLOTS)) : 0);
  const buildings: Building[] = start.buildings.map((type, i) => ({ id: i + 1, type, plot: i, campus: 0, daysLeft: 0, racks: i === 0 ? hqRacks : 0, tier: 1, upgradeDays: 0 }));
  const staff: Employee[] = [];
  for (const t of TASKS.map((x) => x.id)) {
    (start.team[t] ?? []).forEach((n, i) => {
      const level = GRADED_TASKS.includes(t) ? i + 1 : roleFor(t).level;
      const task: TaskId = t === "ml" || t === "alignment" ? "research" : t; // researchers, on that topic
      for (let k = 0; k < n; k++) staff.push({ id: staff.length + 1, aspect: roleFor(task, level).aspect, level, task, days: 0, building: 0 });
    });
  }
  const homes = { buildings, farms: [] as Farm[], staff, land: 1, nextBuildingId: buildings.length + 1, campuses: [] as CampusSite[] };
  // GPUs past HQ's racks go in a data center, on a plot in another state (HQ stands alone)
  if (start.gpus - hqRacks * RACK_SLOTS > 0) homes.farms = startFarms(start.gpus - hqRacks * RACK_SLOTS, takePlot(homes)); // first, so data engineers can sit in it
  settleStaff(homes);
  const land = 1;
  const eliteXp: GameState["eliteXp"] = {};
  for (const id of start.elites) eliteXp[id] = initialXp(id);
  // Executives start with their given title and task, or on what they're best at.
  const positions: Record<string, string | null> = {};
  const eliteTask: Record<string, TaskId | null> = {};
  for (const id of start.elites) {
    positions[id] = start.positions?.[id] ?? null;
    eliteTask[id] = start.work?.[id] ?? bestTaskFor(id);
  }
  return {
    startId: start.id,
    bootstrap: start.bootstrap ?? false,
    incorporated: !start.placeholderCompany,
    tookUniData: false,
    stoleGpus: false,
    campusCardUntil: start.campusCardUntil ?? null,
    campuses: homes.campuses,
    rivalIntel: {},
    rivalHit: {},
    investigation: null,
    govCase: null,
    govQuietUntil: null,
    chipDesign: 0,
    immortality: 0,
    founderName,
    companyName: start.placeholderCompany ? start.placeholderCompany.replace(/{founder}/g, founderName.split(/\s+/)[0] || "You") : companyName,
    date: start.startDate,
    seed,
    cash: start.cash,
    overhead: start.overhead,
    gpus: start.gpus * CHIP_GENS[chipGenAt(start.startDate)].power,
    approval: start.approval ?? 50,
    scrutiny: start.scrutiny,
    aiUsers: aiUsersOn(start.startDate),
    revenueToday: 0,
    data: start.data ?? 5,
    xp: mapTasks(() => 0),
    points: emptyFieldPoints(),
    land,
    buildings,
    nextBuildingId: homes.nextBuildingId,
    staff,
    nextPersonId: staff.length + 1,
    elites: TALENT_ON ? [...start.elites] : [],
    positions,
    eliteTask,
    eliteLoans: {},
    publicLog: [],
    scrutinyLog: [],
    eliteXp,
    candidates: [],
    // everything discovered before the start year, and the transformer for the team that invented it
    // (ideas published later, like the transformer in mid-2017, unlock on the day they come out)
    algorithms: startingAlgorithms(start),
    models: start.startModel ? [startingModel(start)] : [],
    deployedModelId: null,
    researchGpus: 0,
    aiSplit: emptySplit(),
    researchSplit: { ...emptySplit(), ml: sumTeam(start.team.ml), alignment: sumTeam(start.team.alignment) },
    dataGatherers: 0,
    gpuHome: {},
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
    farms: homes.farms,
    chips: [{ gen: chipGenAt(start.startDate), count: start.gpus }],
    chipsLeft: marketShare(chipGenAt(start.startDate)),
    chipShock: 1,
    twids: [],
    twidsUsed: [],
    nextTwidId: 1,
    texts: [],
    twidRate: 1,
    exStage: 0,
    exNext: null,
    grampaAfter: start.startDate,
    popups: (start.letters ?? []).map((l): Popup => {
      const fill = (t: string) => t.replace(/{founder}/g, founderName.split(/\s+/)[0] || "you").replace(/{company}/g, companyName);
      const paragraphs = l.text.map(fill);
      return { kind: "letter", title: l.title, from: l.from, paragraphs, signoff: l.signoff, cash: l.cash, style: l.style, text: paragraphs.join(" ") };
    }),
    raised: [],
    news: [],
    moves: [],
    hq: start.hq,
    objectivesDone: [],
    race: { difficulty, siDate, milestones: 0, lead },
    gameOver: null,
    rsi: [],
    aligning: [],
    rogues: [],
    takenLabs: [],
    robots: 0,
    robotFactories: 0,
    war: null,
    govFallen: false,
    bio: emptyBio(),
    goo: null,
    matrix: null,
    poachReady: {},
    agents: [],
    moles: [],
    scrape: null,
    campaigns: [],
    rivalCampaigns: [],
    arena: null,
    rivalRep: {},
    rivalGrudge: {},
    readyOn: {},
    bankruptDays: null,
    fieldsOpen: [],
    strat: freshStrat(),
    branchesOpen: [],
  };
}

/** Executives you start with are part of the founding team and hold a bigger slice. */
const FOUNDING_TEAM_STAKE = 0.08;

/**
 * Bring a save from an older version of the game up to date: anything the old save doesn't have
 * is taken from a fresh game with the same start, founder and company. Returns null if it can't be played.
 */
export function upgradeSave(start: StartCondition, saved: Partial<GameState>, fromVersion = 0): GameState | null {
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
    // version 25 added a 2015 chip ahead of the others, so every chip generation moved up one
    if (fromVersion < 25) game.chips = game.chips.map((c) => ({ ...c, gen: c.gen + 1 }));
    if (saved.incorporated === undefined) game.incorporated = true; // older saves always had a company
    if (saved.campusCardUntil === undefined) game.campusCardUntil = null;
    // version 27 turned public trust into controversy; version 32 turned controversy into approval (50 is average)
    const old = saved as Partial<GameState> & { publicTrust?: number; controversy?: number; campaign?: { kind: string; days: number; daysLeft: number } | null };
    if (saved.approval === undefined) {
      const controversy = old.controversy ?? Math.max(0, Math.min(100, (60 - (old.publicTrust ?? 50)) / 2));
      game.approval = Math.round(Math.max(10, Math.min(65, 55 - controversy / 2)));
    }
    // version 45: campaigns run until stopped, and hype is gone; older campaigns simply end and their leads go back
    if (fromVersion < 45) {
      for (const c of (game.campaigns ?? []) as Campaign[]) if (c.lead && game.eliteLoans?.[c.lead]?.to === "pr") Object.assign(game, returnElite(game, c.lead));
      game.campaigns = [];
      game.rivalCampaigns = [];
      delete (game as unknown as Record<string, unknown>).hype;
    }
    // version 45: a case runs 45 days against scrutiny itself; an old case keeps going from where it was
    if (game.govCase && !game.govCase.ends) {
      game.scrutiny = Math.max(CASE_SCRUTINY + 1, Math.min(95, game.govCase.progress ?? game.scrutiny));
      game.govCase = { ...game.govCase, ends: addDays(game.date, CASE_DAYS), warnedAt: CASE_WARNINGS.filter((w) => game.scrutiny >= w).pop() ?? 0, progress: undefined, lowDays: undefined, warned: undefined };
    }
    // version 46: ad campaigns are gone; one still running ends and its lead goes back
    for (const c of (game.campaigns ?? []) as Campaign[])
      if (!CAMPAIGN_KINDS.includes(c.kind) && c.lead && game.eliteLoans?.[c.lead]?.to === "pr") Object.assign(game, returnElite(game, c.lead));
    game.campaigns = (game.campaigns ?? []).filter((c) => CAMPAIGN_KINDS.includes(c.kind));
    game.rivalCampaigns = (game.rivalCampaigns ?? []).filter((c) => c.kind === "smear");
    for (const k of ["publicTrust", "controversy", "campaign"]) delete (game as unknown as Record<string, unknown>)[k];
    const inv = saved.investigation as (Investigation & { charged?: boolean }) | null | undefined;
    if (inv && inv.opens === undefined)
      game.investigation = { opens: game.date, progress: Math.min(99, inv.progress ?? 0), noted: 0, watching: null, trails: 0, trial: null, closed: inv.charged ? "acquitted" : null };
    // version 51: Law, Finance and Reconnaissance became Trust and Policy, Market and Covert (skills moved with them)
    if (fromVersion < 51) {
      const old = { ...(saved.points ?? {}) } as Record<string, number>;
      const pts = { ...fresh.points } as Record<string, number>;
      for (const [k, v] of Object.entries(old)) {
        const to = k === "law" ? "trust" : k === "finance" ? "market" : k === "recon" ? "covert" : k;
        if (to in pts) pts[to] = (pts[to] ?? 0) + (v ?? 0);
      }
      game.points = pts as Record<Field, number>;
      const split = { ...fresh.aiSplit } as Record<string, number>;
      for (const [k, v] of Object.entries((saved.aiSplit ?? {}) as Record<string, number>)) {
        const to = k === "law" ? "trust" : k === "finance" ? "market" : k === "recon" ? "covert" : k;
        if (to in split) split[to] = (split[to] ?? 0) + (v ?? 0);
      }
      game.aiSplit = split as Record<AiField, number>;
      game.strat = { ...freshStrat(), ...(saved.strat ?? {}) };
    }
    game.fieldsOpen = (game.fieldsOpen ?? []).filter((f) => FIELDS_ALL.includes(f));
    for (const id of fresh.algorithms) if (!game.algorithms.includes(id)) game.algorithms = [id, ...game.algorithms];
    // version 32: Marketing branches gained roots that open their operations; anyone with a later skill gets the root
    game.algorithms = game.algorithms.filter((id) => ALGORITHM_BY_ID[id]);
    game.staff = game.staff.map((p) => {
      const task = p.task ?? tasksFor(p.aspect)[0] ?? null; // nobody sits idle any more: each role has one job
      return { ...p, task, building: p.building ?? 0, level: task && !GRADED_TASKS.includes(task) ? roleFor(task).level : p.level };
    });
    // version 30: talent only work at what they can do
    for (const id of game.elites) if (game.eliteTask[id] && !abilitiesOf(id).includes(game.eliteTask[id]!)) game.eliteTask = { ...game.eliteTask, [id]: bestTaskFor(id) };
    game.models = game.models.map((m) => ({ ...m, post: m.post ?? [], rounds: m.rounds ?? 0, quantized: m.quantized ?? false }));
    // version 33: users trickle in; a model already out starts with the users it was serving
    game.models = game.models.map((m) => (m.users === undefined ? { ...m, users: m.released ? modelUserGoal(game, m) : 0 } : m));
    // version 29: skills open as you hire; anything you'd already learned keeps its skill open
    game.fieldsOpen = [...new Set([...(game.fieldsOpen ?? []), ...game.algorithms.filter((id) => !fresh.algorithms.includes(id)).map((id) => ALGORITHM_BY_ID[id].field)])].filter((f) => !STARTING_FIELDS.includes(f));
    if (saved.bankruptDays === undefined || game.cash >= 0) game.bankruptDays = game.cash < 0 ? BANKRUPT_DAYS : null;
    // the race now follows real history, with superintelligence in 2027: older saves move to the new timeline
    if (game.race.siDate > "2028-12-31" && !game.arena) game.race = { ...game.race, siDate: game.date < fresh.race.siDate ? fresh.race.siDate : addDays(game.date, 365) };
    game.aiUsers = Math.max(game.aiUsers, aiUsersOn(game.date));
    if (!saved.aiSplit) {
      const field: AiField = game.aiTask === "alignment" || game.aiTask === "security" ? game.aiTask : "ml";
      game.aiSplit = { ...emptySplit(), [field]: game.researchGpus ?? 0 };
    }
    const oldFarms = game.farms as unknown as { id: number; kind: string; site: number | null; daysLeft: number }[];
    const hadSlots = !game.buildings.some((b) => typeof b.racks === "number");
    game.farms = oldFarms.map((f) => ({ campus: null, plot: null, upgrade: null, ...f, kind: (OLD_FARM_KINDS[f.kind] ?? f.kind) as FarmKind, site: f.site ?? 0 }) as Farm);
    game.buildings = game.buildings.map((b) => ({ ...b, racks: b.racks ?? (b.type === "hq" ? 1 : 0) }));
    if (hadSlots) {
      // older saves kept every GPU in data centers: make sure the racks hold them all
      const short = game.chips.reduce((n, c) => n + c.count, 0) - (gpuSlots(game) + slotsComing(game));
      if (short > 0) {
        const def = FARMS.find((f) => f.racks * RACK_SLOTS >= short) ?? FARMS[FARMS.length - 1];
        game.farms = [...game.farms, { id: game.farms.length + 1, kind: def.kind, site: 0, campus: null, plot: null, daysLeft: 0, upgrade: null }];
      }
    }
    // version 28: tiers, more campuses, and data centers that stand on campus plots
    game.buildings = game.buildings.map((b) => ({ ...b, campus: b.campus ?? 0, tier: b.tier ?? 1, upgradeDays: b.upgradeDays ?? 0 }));
    game.campuses = game.campuses ?? [];
    game.farms = game.farms.map((f) => ({ ...f, campus: f.campus ?? null, plot: f.plot ?? null, upgrade: f.upgrade ?? null }));
    for (const f of game.farms) {
      if (f.plot !== null) continue;
      let spot: { campus: number; plot: number } | null = null;
      for (const c of [0, ...game.campuses.map((x) => x.id)]) {
        const owned = campusGrid(game, c).owned;
        for (let i = 0; i < owned && !spot; i++) if (!whyNotPlot(game, c, i)) spot = { campus: c, plot: i };
        if (spot) break;
      }
      if (!spot) {
        const id = game.campuses.reduce((n, x) => Math.max(n, x.id), 0) + 1;
        game.campuses = [...game.campuses, { id, size: "large", city: CAMPUS_CITIES[game.campuses.length % CAMPUS_CITIES.length] }];
        spot = { campus: id, plot: 0 };
      }
      f.campus = spot.campus;
      f.plot = spot.plot;
      f.site = null; // it stands on a campus now
    }
    // version 54: Data Labs are gone. Each becomes a small data center on its plot, and its people move in
    // (data center technicians are gone too: they become data engineers). Small data centers come free.
    if (fromVersion < 54) {
      for (const b of game.buildings.filter((x) => x.type === "datacenter")) {
        const id = game.farms.reduce((n, f) => Math.max(n, f.id), 0) + 1;
        game.farms = [...game.farms, { id, kind: "small", site: null, campus: b.campus ?? 0, plot: b.plot, daysLeft: b.daysLeft, upgrade: null, paid: b.paid ?? BUILDINGS.datacenter.cost }];
        game.staff = game.staff.map((p) => (p.building === b.id ? { ...p, building: -id } : p));
        game.buildings = game.buildings.filter((x) => x.id !== b.id);
      }
      game.staff = game.staff.map((p) => (p.task === "training" ? { ...p, task: "data", aspect: roleFor("data").aspect } : p));
    }
    // version 56: Alignment Centers are gone; each becomes a Research Lab (which has room for alignment researchers too)
    if (fromVersion < 56) game.buildings = game.buildings.map((b) => (b.type === "alignment_center" ? { ...b, type: "ml_lab" } : b));
    // version 55: scraping runs by itself; whoever was running a scrape goes back to their old work
    if (fromVersion < 55 && game.scrape) Object.assign(game, stopScrape(game, "Scraping runs by itself now: your scrapers keep going with every data engineer, no talent needed."));
    if (!game.algorithms.includes("farm_small")) game.algorithms = [...game.algorithms, "farm_small"];
    // versions 58 to 61: the main campus is only the big headquarters block. Anything on its other plots moves, as it
    // stands, to new 4×4 campuses in other states (those plots bought for it, nothing to pay).
    if (fromVersion < 61) {
      const movers = [
        ...game.buildings.filter((b) => (b.campus ?? 0) === 0 && b.plot !== null && b.plot >= MAX_PLOTS).map((b) => ({ kind: "b" as const, id: b.id })),
        ...game.farms.filter((f) => f.campus === 0 && f.plot !== null && f.plot >= MAX_PLOTS).map((f) => ({ kind: "f" as const, id: f.id })),
      ];
      const per = CAMPUS_SIZES.lot.cols * CAMPUS_SIZES.lot.rows;
      movers.forEach((m, i) => {
        if (i % per === 0) game.campuses = [...game.campuses, newLot(game.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1, game.campuses.length, Math.min(per, movers.length - i))];
        const campus = game.campuses[game.campuses.length - 1].id, plot = i % per;
        if (m.kind === "b") game.buildings = game.buildings.map((b) => (b.id === m.id ? { ...b, campus, plot } : b));
        else game.farms = game.farms.map((f) => (f.id === m.id ? { ...f, campus, plot } : f));
      });
      game.land = Math.min(game.land, MAX_PLOTS);
    }
    // version 59: ML and alignment researchers are one kind, researchers, each on a topic (the Research operation);
    // the main campus is HQ plus its other plots, owned whole once any of them was
    if (fromVersion < 59) {
      const split = emptySplit();
      for (const p of game.staff) if (p.task === "ml" || p.task === "alignment") split[p.task]++;
      game.staff = game.staff.map((p) => (p.task === "ml" || p.task === "alignment" ? { ...p, task: "research" as TaskId, aspect: roleFor("research").aspect } : p));
      game.researchSplit = split;
      if (game.land > 1) game.land = MAX_PLOTS;
    }
    settleStaff(game); // regular staff move out of Headquarters, which is for executives now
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
    // version 57: talent is switched off (TALENT_ON): a game in progress lets its talent go, and campaigns run without a lead
    if (!TALENT_ON && game.elites.length) {
      game.elites = [];
      game.eliteTask = {};
      game.eliteLoans = {};
      game.positions = {};
      game.campaigns = (game.campaigns ?? []).map((c) => ({ ...c, lead: "" }));
      if (game.scrape) game.scrape = { ...game.scrape, lead: "" };
    }
    if (!TALENT_ON) game.candidates = game.candidates.filter((c) => c.kind !== "elite");
    tick(game); // make sure it runs
    return game;
  } catch {
    return null;
  }
}

/** The model a start comes with (Vanilla): small, post-trained, aligned and tested, not yet released. */
function startingModel(start: StartCondition): Model {
  const { iq, alignment } = start.startModel!;
  return {
    id: 1, name: "Prototype", score: fromIq(iq), alignment, facade: alignment, risk: 0, roll: 1, trainedOn: start.startDate, released: false, misaligned: false,
    size: "s", serving: 0, users: 0, incidents: 0, features: [], post: [], stage: "post", tested: alignment, flagged: false, rounds: 0, quantized: false,
  };
}

/** The data center a start comes with: the smallest one that holds its GPUs. */
function startFarms(gpus: number, at: { campus: number; plot: number }): Farm[] {
  if (gpus <= 0) return [];
  const def = FARMS.find((f) => f.racks * RACK_SLOTS >= gpus) ?? FARMS[FARMS.length - 1];
  return [{ id: 1, kind: def.kind, site: null, campus: at.campus, plot: at.plot, daysLeft: 0, upgrade: null }];
}

/**
 * A plot to put something on, for starts and old saves: a free one you own, else the next plot of a campus with room
 * (bought for nothing), else the first plot of a new campus in another state.
 */
function takePlot(g: Pick<GameState, "buildings" | "farms" | "land" | "campuses">): { campus: number; plot: number } {
  const taken = (campus: number, plot: number) => g.buildings.some((b) => (b.campus ?? 0) === campus && b.plot === plot) || g.farms.some((f) => f.campus === campus && f.plot === plot);
  for (let plot = 0; plot < Math.min(g.land, MAX_PLOTS); plot++) if (!taken(0, plot)) return { campus: 0, plot };
  for (const c of g.campuses) {
    const total = CAMPUS_SIZES[c.size].cols * CAMPUS_SIZES[c.size].rows;
    const owned = c.owned ?? total;
    for (let plot = 0; plot < owned; plot++) if (!taken(c.id, plot)) return { campus: c.id, plot };
    if (owned < total) {
      g.campuses = g.campuses.map((x) => (x.id === c.id ? { ...x, owned: owned + 1 } : x));
      return { campus: c.id, plot: owned };
    }
  }
  const id = g.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1;
  g.campuses = [...g.campuses, newLot(id, g.campuses.length, 1)];
  return { campus: id, plot: 0 };
}

/** A new 4×4 campus in the next city on the list, standing in that city's state on the map. */
function newLot(id: number, n: number, owned: number): CampusSite {
  const city = CAMPUS_CITIES[n] ?? `Campus ${id}`;
  const where = city.split(", ")[1]; // "Austin, Texas": it stands in Texas
  return where ? { id, size: "lot", city, state: where, owned } : { id, size: "lot", city, owned };
}

function startingOwners(start: StartCondition, founderName: string): Owner[] {
  const elites: Owner[] = start.elites.filter((id) => id !== "you").map((id) => ({ id: `elite:${id}`, name: ELITE_BY_ID[id]?.name ?? id, kind: "elite", share: start.stakes?.[id] ?? Math.max(eliteEquity(id), FOUNDING_TEAM_STAKE) }));
  const taken = STARTING_POOL + elites.reduce((n, o) => n + o.share, 0);
  return [{ id: "founder", name: founderName || "You", kind: "founder", share: 1 - taken }, ...elites, { id: "pool", name: "Stock pool for talent", kind: "pool", share: STARTING_POOL }];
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
  return facilities(state).filter((f) => f.id > 0 && f.ready).reduce((n, f) => n + f.desks, 0);
}

/** Desks in a campus building, after Buildings upgrades. Headquarters stays as it is. */
function buildingDesks(state: Pick<GameState, "buildings">, type: BuildingType): number {
  const algorithms = (state as Partial<GameState>).algorithms ?? [];
  return isHq(type) ? BUILDINGS[type].desks : Math.floor(BUILDINGS[type].desks * algoProduct({ algorithms }, "deskMult"));
}

/** Server racks a building can hold, after Buildings upgrades (only where there's room for two already). */
export function buildingRacks(state: Pick<GameState, "buildings">, type: BuildingType): number {
  const algorithms = (state as Partial<GameState>).algorithms ?? [];
  const max = BUILDINGS[type].maxRacks;
  return max >= 2 ? max + algoSum({ algorithms }, "rackBonus") : max;
}

/** Security posts across your campus. */
export function posts(state: GameState): number {
  return state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].posts, 0);
}

/** A place people work and GPUs live: a campus building (positive id) or a data center (negative id). */
export interface Facility {
  id: number;
  name: string;
  roles: TaskId[] | "any"; // work its desks are for (security uses posts everywhere)
  desks: number;
  posts: number;
  racks: number;
  maxRacks: number;
  ready: boolean;
}

export function facilities(state: Pick<GameState, "buildings" | "farms">): Facility[] {
  const campus = state.buildings.map((b) => {
    const def = BUILDINGS[b.type];
    const t = (b.tier ?? 1) - 1;
    const desks = Math.floor(buildingDesks(state, b.type) * TIER_DESKS[t]);
    const maxRacks = buildingRacks(state, b.type) + (BUILDINGS[b.type].maxRacks > 0 ? TIER_RACKS[t] : 0);
    return { id: b.id, name: def.name + TIER_NAMES[t], roles: def.roles, desks, posts: Math.floor(def.posts * TIER_POSTS[t]), racks: b.racks ?? 0, maxRacks, ready: b.daysLeft === 0 };
  });
  const sites = state.farms.map((f) => {
    const def = FARM_BY_KIND[f.kind];
    return { id: -f.id, name: def.name, roles: ["data"] as TaskId[], desks: def.desks, posts: def.posts, racks: def.racks, maxRacks: def.racks, ready: f.daysLeft === 0 };
  });
  return [...campus, ...sites];
}

export function facility(state: Pick<GameState, "buildings" | "farms">, id: number): Facility | undefined {
  return facilities(state).find((f) => f.id === id);
}

/** Can people at this place do this work? Security works from posts, wherever there are any. */
export function facilityAllows(f: Pick<Facility, "roles" | "posts">, task: TaskId | null): boolean {
  if (task === "security") return f.posts > 0;
  return task === null || f.roles === "any" || f.roles.includes(task);
}

/** Can people at this kind of building do this work? */
export function buildingAllows(type: BuildingType, task: TaskId | null): boolean {
  return facilityAllows(BUILDINGS[type], task);
}

/** Roles you can hire at a place. */
export function rolesAt(f: Facility): Role[] {
  return ROLES.filter((r) => facilityAllows(f, r.task));
}

/** Desks and security posts used in one place. */
export function buildingUse(staff: Employee[], buildingId: number): { desks: number; posts: number } {
  const here = staff.filter((p) => p.building === buildingId);
  const guards = here.filter((p) => p.task === "security").length;
  return { desks: here.length - guards, posts: guards };
}

function hasRoom(f: Facility, staff: Employee[], task: TaskId | null): boolean {
  if (!f.ready || !facilityAllows(f, task)) return false;
  const use = buildingUse(staff, f.id);
  return task === "security" ? use.posts < f.posts : use.desks < f.desks;
}

/** A place with room for this work: a specialist building first, then Headquarters. */
function findSeat(places: Facility[], staff: Employee[], task: TaskId | null): Facility | undefined {
  const open = places.filter((f) => hasRoom(f, staff, task));
  return open.find((f) => f.roles !== "any") ?? open[0];
}

/**
 * Give everyone a place that allows their work. If nowhere has room, a building for it goes up on the
 * next free plot (for starts and old saves); failing that, they squeeze in over capacity.
 */
function settleStaff(g: Pick<GameState, "buildings" | "farms" | "staff" | "land" | "nextBuildingId" | "campuses">): void {
  for (const p of g.staff) {
    const places = facilities(g);
    const here = places.find((f) => f.id === p.building);
    if (here && facilityAllows(here, p.task)) continue;
    let seat = findSeat(places, g.staff, p.task);
    const type = BUILDING_ORDER.find((t) => buildingAllows(t, p.task));
    if (!seat && p.task === "data") {
      // data engineers work in data centers: a small one goes up for them
      const at = takePlot(g);
      const id = g.farms.reduce((n, f) => Math.max(n, f.id), 0) + 1;
      g.farms.push({ id, kind: "small", site: null, campus: at.campus, plot: at.plot, daysLeft: 0, upgrade: null });
      seat = facility(g, -id);
    } else if (!seat && type) {
      const at = takePlot(g);
      const b: Building = { id: g.nextBuildingId++, type, plot: at.plot, campus: at.campus, daysLeft: 0, racks: 0, tier: 1, upgradeDays: 0 };
      g.buildings.push(b);
      seat = facility(g, b.id);
    }
    p.building = (seat ?? places.find((f) => facilityAllows(f, p.task) && f.id !== 0))?.id ?? 0;
  }
}

/** The role someone fills. */
export function roleOf(p: Employee): Role {
  return roleFor(p.task, p.level);
}

/** How many of a role work at a place. */
export function countAt(state: GameState, facilityId: number, roleId: string): number {
  return state.staff.filter((p) => p.building === facilityId && roleOf(p).id === roleId).length;
}

/** Monthly wages of everyone at a place. */
export function wagesAt(state: GameState, facilityId: number): number {
  return state.staff.filter((p) => p.building === facilityId).reduce((n, p) => n + roleSalary(state, roleOf(p)), 0);
}

export function whyNotHireRole(state: GameState, facilityId: number, roleId: string): string | null {
  const f = facility(state, facilityId);
  const role = ROLE_BY_ID[roleId];
  if (!f || !role) return "Nobody to hire.";
  if (!f.ready) return "It isn't finished yet.";
  if (!facilityAllows(f, role.task)) return `Nobody here can do ${TASK_BY_ID[role.task].name.toLowerCase()}.`;
  if (!hasRoom(f, state.staff, role.task)) return role.task === "security" ? "Every security post here is taken." : "Every desk here is taken.";
  if (state.cash < roleHireCost(state, role)) return "Not enough cash.";
  return null;
}

/** Hire one person into a role at a place. */
export function hireRole(state: GameState, facilityId: number, roleId: string): GameState {
  if (whyNotHireRole(state, facilityId, roleId)) return state;
  const role = ROLE_BY_ID[roleId];
  const p: Employee = { id: state.nextPersonId, aspect: role.aspect, level: role.level, task: role.task, days: 0, building: facilityId };
  const researchSplit = role.task === "research" && idleResearchers(state) === 0 ? { ...emptySplit(), ...state.researchSplit, ml: (state.researchSplit?.ml ?? 0) + 1 } : state.researchSplit;
  return { ...state, cash: state.cash - roleHireCost(state, role), staff: [...state.staff, p], nextPersonId: state.nextPersonId + 1, researchSplit };
}

/** Let one person in a role at a place go: the newest. */
export function fireRole(state: GameState, facilityId: number, roleId: string): GameState {
  const here = state.staff.filter((p) => p.building === facilityId && roleOf(p).id === roleId).sort((a, b) => a.days - b.days);
  if (!here.length) return state;
  const out = { ...state, staff: state.staff.filter((p) => p.id !== here[0].id) };
  return here[0].task === "research" ? fitResearch(out) : out;
}

/** After researchers leave, take them off topics (the busiest first) so the split never counts people you don't have. */
export function fitResearch(state: GameState): GameState {
  const split = { ...emptySplit(), ...state.researchSplit };
  let gatherers = state.dataGatherers ?? 0;
  let over = AI_FIELDS.reduce((n, f) => n + split[f], 0) + gatherers - researcherCount(state);
  if (over <= 0) return state;
  while (over > 0 && gatherers > 0 && gatherers >= Math.max(...AI_FIELDS.map((f) => split[f]))) (gatherers--, over--);
  while (over > 0) {
    const f = AI_FIELDS.reduce((a, b) => (split[b] > split[a] ? b : a));
    if (split[f] <= 0) break;
    split[f]--;
    over--;
  }
  return { ...state, researchSplit: split, dataGatherers: gatherers };
}

/** The most people of a role you could hire at a place right now: free desks (or posts) and cash allowing. */
export function maxHire(state: GameState, facilityId: number, roleId: string): number {
  const f = facility(state, facilityId);
  const role = ROLE_BY_ID[roleId];
  if (!f || !role || !f.ready || !facilityAllows(f, role.task)) return 0;
  const use = buildingUse(state.staff, facilityId);
  const room = role.task === "security" ? f.posts - use.posts : f.desks - use.desks;
  return Math.max(0, Math.min(room, Math.floor(state.cash / roleHireCost(state, role))));
}

/** Hire several people of a role at a place (as many as fit, up to n). */
export function hireMany(state: GameState, facilityId: number, roleId: string, n: number): GameState {
  let g = state;
  for (let i = 0; i < n; i++) {
    const next = hireRole(g, facilityId, roleId);
    if (next === g) break;
    g = next;
  }
  if (g === state) return g;
  const hired = g.staff.length - state.staff.length;
  const role = ROLE_BY_ID[roleId];
  return { ...g, news: addNews(g, `Hired ${hired} ${lowerFirst(hired === 1 ? role.name : role.plural)}.`) };
}

/** "Data engineers" → "data engineers", but "ML researchers" stays. */
function lowerFirst(t: string): string {
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

/** Let several people of a role at a place go, newest first. */
export function fireMany(state: GameState, facilityId: number, roleId: string, n: number): GameState {
  let g = state;
  for (let i = 0; i < n; i++) g = fireRole(g, facilityId, roleId);
  const gone = state.staff.length - g.staff.length;
  if (!gone) return g;
  const role = ROLE_BY_ID[roleId];
  return { ...g, news: addNews(g, `Let ${gone} ${lowerFirst(gone === 1 ? role.name : role.plural)} go.`) };
}

export function whyNotBuyRack(state: GameState, buildingId: number): string | null {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b) return "No such building.";
  if (b.daysLeft > 0) return "It isn't finished yet.";
  if (b.racks >= (facility(state, b.id)?.maxRacks ?? 0)) return BUILDINGS[b.type].maxRacks ? "No room for another rack here." : "This building can't hold server racks.";
  if (state.cash < rackCost(state, buildingId)) return "Not enough cash.";
  return null;
}

/** What an empty rack costs in a building. */
export function rackCost(state: GameState, buildingId: number): number {
  const b = state.buildings.find((x) => x.id === buildingId);
  return (b && BUILDINGS[b.type].rackCost) ?? RACK_COST;
}

// ---------- Headquarters ----------

/** Where the company is run from: an apartment, a storage unit or a real headquarters. */
export function hqBuilding(state: Pick<GameState, "buildings">): Building {
  return state.buildings.find((b) => isHq(b.type)) ?? state.buildings[0];
}

/** The next place up from where you are, or null once you have a real headquarters. */
export function nextHq(state: GameState): BuildingType | null {
  return hqBuilding(state).type === "hq" ? null : "hq";
}

export function whyNotMoveHq(state: GameState): string | null {
  const to = nextHq(state);
  if (!to) return "You already have a headquarters.";
  if (state.cash < BUILDINGS[to].cost) return "Not enough cash.";
  return null;
}

/** Move the company somewhere bigger. Racks and GPUs come along; rent, if any, starts on the 1st. */
export function moveHq(state: GameState): GameState {
  const to = nextHq(state);
  if (!to || whyNotMoveHq(state)) return state;
  const def = BUILDINGS[to];
  const from = hqBuilding(state);
  return {
    ...state,
    cash: state.cash - def.cost,
    buildings: state.buildings.map((b) => (b.id === from.id ? { ...b, type: to } : b)),
    news: addNews(state, `${state.companyName} moved into ${to === "hq" ? "a real headquarters" : `a ${def.name.toLowerCase()}`}.${def.upkeep ? ` Rent is $${def.upkeep.toLocaleString("en-US")} a month.` : ""}`),
  };
}

/** Add an empty server rack to a building. */
export function buyRack(state: GameState, buildingId: number): GameState {
  if (whyNotBuyRack(state, buildingId)) return state;
  return {
    ...state,
    cash: state.cash - rackCost(state, buildingId),
    buildings: state.buildings.map((b) => (b.id === buildingId ? { ...b, racks: b.racks + 1, paid: placePaid(state, { building: b.id }) + rackCost(state, buildingId) } : b)),
    news: addNews(state, `Installed a server rack: room for ${RACK_SLOTS} more GPUs.`),
  };
}

export function canWorkOn(p: Employee, task: TaskId): boolean {
  return tasksFor(p.aspect).includes(task);
}

/** Put an employee on a task, or take them off work (null). */
export function assignEmployee(state: GameState, employeeId: number, task: TaskId | null): GameState {
  const p = state.staff.find((x) => x.id === employeeId);
  if (!p || (task && !canWorkOn(p, task))) return state;
  const f = facility(state, p.building);
  if (f && !facilityAllows(f, task)) return state;
  const others = state.staff.filter((x) => x.id !== employeeId);
  if (f && (task === "security") !== (p.task === "security") && !hasRoom(f, others, task)) return state;
  return { ...state, staff: state.staff.map((x) => (x.id === employeeId ? { ...x, task } : x)) };
}

/** Why an employee can't move to a task where they sit, if they can't. */
export function whyNotAssign(state: GameState, employeeId: number, task: TaskId | null): string | null {
  const p = state.staff.find((x) => x.id === employeeId);
  if (!p) return "No such person.";
  if (task && !canWorkOn(p, task)) return "Not their specialty.";
  const f = facility(state, p.building);
  if (f && !facilityAllows(f, task)) return `Nobody in the ${f.name} can do that.`;
  return assignEmployee(state, employeeId, task) === state ? "No free desk or post for that in their building." : null;
}

/** Add one worker to a task: the best idle employee who can do it. Returns the state unchanged if there is none. */
export function addWorker(state: GameState, task: TaskId): GameState {
  const idle = [...state.staff].filter((x) => x.task === null && canWorkOn(x, task)).sort((a, b) => b.level - a.level);
  for (const p of idle) {
    const next = assignEmployee(state, p.id, task);
    if (next !== state) return next;
  }
  return state;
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
  if (!findSeat(facilities(state), state.staff, tasksFor(c.aspect)[0] ?? null)) return "No free desk for them. Build more on your campus, or let someone go.";
  if (state.cash < roleHireCost(state, roleFor(tasksFor(c.aspect)[0] ?? null, c.level))) return "Not enough cash.";
  return null;
}

/** Hire someone your recruiters found. Employees start on the first task their specialty fits. */
export function hireCandidate(state: GameState, candidateId: number): GameState {
  const c = state.candidates.find((x) => x.id === candidateId);
  if (!c || whyNotHireCandidate(state, candidateId)) return state;
  if (c.kind === "elite") return hireElite(state, c.eliteId, c.free);
  const task = tasksFor(c.aspect)[0] ?? null;
  const seat = findSeat(facilities(state), state.staff, task);
  const role = roleFor(task, c.level);
  const p: Employee = { id: state.nextPersonId, aspect: c.aspect, level: role.level, task, days: 0, building: seat?.id ?? 0 };
  return {
    ...state,
    cash: state.cash - roleHireCost(state, role),
    staff: [...state.staff, p],
    nextPersonId: state.nextPersonId + 1,
    candidates: state.candidates.filter((x) => x.id !== candidateId),
  };
}


export function passOnCandidate(state: GameState, candidateId: number): GameState {
  return { ...state, candidates: state.candidates.filter((c) => c.id !== candidateId) };
}

// ---------- Executive skills ----------

/** What an executive is best at. */
function bestTaskFor(eliteId: string): TaskId {
  if (eliteId === COVERT_SPY) return "recon"; // he's here to spy
  const e = ELITE_BY_ID[eliteId];
  return TASKS.map((t) => t.id).sort((x, y) => (e ? skillAt(e, y) - skillAt(e, x) : 0))[0];
}

/** An executive's skill at a kind of work, from their five stats. */
export function taskSkill(state: GameState, eliteId: string, task: TaskId): number {
  void state;
  const e = ELITE_BY_ID[eliteId];
  return e ? skillAt(e, task) : 0;
}

/** Whether an executive has the skills for a position: skill 3+ in at least half of its kinds of work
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

/** What an executive adds to a task (before building and deployment bonuses). Executives work on one task at a time; a title boosts its area. */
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

/** Put an executive on one task (taking them off whatever they were doing), or on nothing (null). */
export function setEliteTask(state: GameState, eliteId: string, task: TaskId | null): GameState {
  if (task && whyNotEliteTask(state, eliteId, task)) return state;
  const { [eliteId]: _done, ...eliteLoans } = state.eliteLoans ?? {}; // a manual change ends any loan
  return { ...state, eliteTask: { ...state.eliteTask, [eliteId]: task }, eliteLoans };
}

// Talent put on work from a window that needs them (training, campaigns, events, covert operations, alignment
// tests) is lent to it: once that operation is done, they go back to whatever they were doing before.

/** Put talent on an operation's work for now; they go back to their old task when it's done. */
export function lendElite(state: GameState, eliteId: string, task: TaskId): GameState {
  const prev = state.eliteTask[eliteId] ?? null;
  const old = state.eliteLoans?.[eliteId];
  const next = setEliteTask(state, eliteId, task);
  if (next === state) return state;
  return { ...next, eliteLoans: { ...next.eliteLoans, [eliteId]: { from: old ? old.from : prev, to: task } } };
}

/** Take lent talent off an operation early: back to what they did before (or nothing, if they weren't lent). */
export function returnElite(state: GameState, eliteId: string): GameState {
  const loan = state.eliteLoans?.[eliteId];
  return setEliteTask(state, eliteId, loan ? loan.from : null);
}

/** Everyone lent to this kind of work goes back to what they did before. */
export function returnLoans(state: GameState, task: TaskId): GameState {
  let out = state;
  for (const [id, loan] of Object.entries(state.eliteLoans ?? {})) {
    if (loan.to !== task) continue;
    if (out.eliteTask[id] === task && out.elites.includes(id)) {
      out = setEliteTask(out, id, loan.from);
      if (out.eliteTask[id] !== loan.from) out = setEliteTask(out, id, null); // can't go back (say, the job is gone): free
    } else {
      const { [id]: _gone, ...rest } = out.eliteLoans;
      out = { ...out, eliteLoans: rest };
    }
  }
  return out;
}

/** Wraps an operation so that, when it goes ahead, talent lent to its kind of work goes back. */
function returnsLoans<A extends unknown[]>(task: TaskId, fn: (state: GameState, ...args: A) => GameState) {
  return (state: GameState, ...args: A): GameState => {
    const out = fn(state, ...args);
    return out === state ? state : returnLoans(out, task);
  };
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
  void L; // levels no longer give perks; research does
  return {
    data: algoProduct(state, "dataMult"), // data from each data operation
    training: 1, // training speed
    incidentShield: algoProduct(state, "approvalShield"), // approval lost to incidents
    valuation: algoProduct(state, "valuationMult"), // investor offers
    recruit: 1, // chance of finding an executive
  };
}

/** One line on what a task's level does, for the Levels screen. */
export function levelPerkText(state: GameState, task: TaskId): string {
  const p = levelPerks(state);
  const pct = (x: number) => `${Math.round((x - 1) * 100)}%`;
  switch (task) {
    case "research":
      return "Researchers earn points in whichever skill you put them on (the Research operation).";
    case "ml":
      return `Models ×${(1 + 0.08 * (mlLevel(state) - 1)).toFixed(2)} smarter. Running ahead of alignment raises misalignment risk.`;
    case "alignment":
      return "Higher expected alignment and lower misalignment risk.";
    case "data":
      return `+${pct(p.data * dataTeamMult(state))} data from each data operation.`;
    case "training":
      return `Training runs go ${pct(p.training)} faster.`;
    case "pr":
      return `Incidents cost ${Math.round((1 - p.incidentShield) * 100)}% less approval.`;
    case "fundraising":
      return `Investor offers +${pct(p.valuation)}.`;
    case "recruiting":
      return `+${pct(p.recruit)} chance a week of finding talent.`;
    case "security":
      return `Blocks ${Math.round(securityDefense(state) * 100)}% of sabotage attempts at today's effort.`;
    case "law":
      return `+${Math.round(lawDefense(state))} defense at trial, and government cases grow ${Math.round((1 - lawShield(state)) * 100)}% slower.`;
    case "recon":
      return `Your spies are ${Math.round(Math.min(0.15, effort(state).recon * 0.01) * 100)}% likelier to get in and out unseen.`;
    case "product":
      return "Earns Market points: features, serving, pricing and deals.";
    case "policy":
      return `Earns Trust and Policy points and raises your standing with the government.`;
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

/** The skills your own model can work on: all of them. */
export const AI_FIELDS: AiField[] = ["ml", "alignment", "data", "security", "marketing", "buildings", "frontier", "trust", "market", "covert", "commons", "science"];

/** How good an AI is at each skill, next to ML research. It's best at things done on a computer. */
export const AI_APTITUDE: Record<AiField, number> = { ml: 1, alignment: 0.6, data: 1.2, security: 0.9, marketing: 0.9, buildings: 0.3, frontier: 1, trust: 0.6, market: 1, covert: 0.5, commons: 0.8, science: 1.2 };

/** The work each skill also counts as, where there is some. */
export const FIELD_TASK: Partial<Record<Field, TaskId>> = { ml: "ml", alignment: "alignment", data: "data", security: "security", marketing: "pr", trust: "policy", market: "product", covert: "recon" };

/** Where each skill's points come from: kinds of work, and how much each counts. */
export const FIELD_SOURCES: Record<Field, Partial<Record<TaskId, number>>> = {
  ml: { ml: 1 },
  alignment: { alignment: 1 },
  data: { data: 1 },
  security: { security: 1 },
  marketing: { pr: 1, fundraising: 0.6, law: 0.4, product: 0.2 }, // Business
  buildings: { training: 0.4, data: 0.2, security: 0.3 },
  frontier: { ml: 0.4, training: 0.6 },
  trust: { policy: 1, law: 0.6, alignment: 0.5 },
  market: { product: 1, fundraising: 0.5, pr: 0.3 },
  covert: { recon: 1, security: 0.2, recruiting: 0.2 },
  commons: { ml: 0.2, alignment: 0.2 }, // plus community points from people using your open models (communityPoints)
  science: {}, // only your AI and your frontier labs (labScience)
};

// ---------- Which skills you can see ----------
// Machine learning, data and company expansion are open from the start. The rest open
// when you hire or build what they need, and stay open.

/** The five doctrines are always visible: picking one is the first big choice. */
export const STARTING_FIELDS: Field[] = ["ml", "data", "buildings", "frontier", "trust", "market", "covert", "commons"];

function hasWorker(state: GameState, task: TaskId): boolean {
  return state.staff.some((p) => p.task === task) || state.elites.some((id) => state.eliteTask[id] === task);
}

export const FIELD_UNLOCK: Partial<Record<Field, { text: string; open: (s: GameState) => boolean }>> = {
  alignment: { text: "Hire a researcher to open Alignment.", open: (s) => hasWorker(s, "research") || hasWorker(s, "alignment") },
  marketing: { text: "Build a Sales and Marketing center, or hire a lawyer or financial manager, to open Business.", open: (s) => s.buildings.some((b) => b.type === "marketing_pod" && b.daysLeft === 0) || hasWorker(s, "law") || hasWorker(s, "fundraising") },
  security: { text: "Hire a security specialist to open Security.", open: (s) => hasWorker(s, "security") },
  science: { text: "Build a frontier lab (biology, physics, robotics or a chip foundry) to open Science.", open: (s) => s.buildings.some((b) => FRONTIER_LABS.includes(b.type) && b.daysLeft === 0) },
};

/** Science effort your frontier labs add a day: each finished lab, scaled by your smartest model. */
export function labScience(state: GameState): number {
  const labs = state.buildings.filter((b) => FRONTIER_LABS.includes(b.type) && b.daysLeft === 0).length;
  const best = bestModel(state);
  return labs * LAB_SCIENCE * (best ? Math.max(1, toIq(best.score) / 150) : 1);
}
/** Science effort a day from one frontier lab, with a model at intelligence 150. */
export const LAB_SCIENCE = 2_000_000;

/** Can you see this skill yet? */
export function fieldOpen(state: GameState, field: Field): boolean {
  return STARTING_FIELDS.includes(field) || (state.fieldsOpen ?? []).includes(field) || !!FIELD_UNLOCK[field]?.open(state);
}

/** Have you a finished Sales and Marketing center (it runs campaigns and events)? */
export function marketingCenterOpen(state: GameState): boolean {
  return state.buildings.some((b) => b.type === "marketing_pod" && b.daysLeft === 0);
}

/** Can you run spies: once you have a secret operator. */
export function spiesOpen(state: GameState): boolean {
  return hasWorker(state, "recon");
}

/** Zero points in every field. */
export function emptyFieldPoints(): Record<Field, number> {
  return Object.fromEntries(FIELDS_ALL.map((f) => [f, 0])) as Record<Field, number>;
}
export const FIELDS_ALL: Field[] = ["ml", "alignment", "data", "security", "marketing", "buildings", "frontier", "trust", "market", "covert", "commons", "science"];

/** Can you hold recruiting events: once you have a Recruiting Office or a recruiter. */
export function recruitingOpen(state: GameState): boolean {
  return hasWorker(state, "recruiting") || state.buildings.some((b) => b.type === "recruiting_office" && b.daysLeft === 0);
}

function emptySplit(): Record<AiField, number> {
  return emptyFieldPoints();
}

/** Copies of your AI researcher running, on one field or all of them. */
export function aiCopies(state: GameState, field?: AiField): number {
  const m = state.models.find((x) => x.id === state.deployedModelId);
  const gpus = field ? state.aiSplit[field] : state.researchGpus;
  return m ? (gpus * usersPerGpu(state, m)) / AI_USERS_EACH : 0;
}

/** Research effort your model adds each day, on one field or all of them. */
export function aiEffort(state: GameState, field?: AiField): number {
  const m = state.models.find((x) => x.id === state.deployedModelId);
  if (!m) return 0;
  if (field) return aiCopies(state, field) * aiSkill(m) * AI_APTITUDE[field];
  return AI_FIELDS.reduce((n, f) => n + aiCopies(state, f) * aiSkill(m) * AI_APTITUDE[f], 0);
}

/** Is your model doing ML research on itself? */
function aiOnMl(state: GameState): boolean {
  return state.deployedModelId !== null && state.aiSplit.ml > 0;
}

/** GPUs that run about ten copies of a model. */
export function gpusForCopies(state: GameState, m: Model, copies = 10): number {
  return Math.max(1, Math.ceil((copies * AI_USERS_EACH) / usersPerGpu(state, m)));
}

export function whyNotDeploy(state: GameState, modelId: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (state.deployedModelId === modelId) return "Already working for you.";
  if (freeGpus(state) + state.researchGpus < 1) return "No free compute to run it on.";
  return null;
}

/** Use a model for your own research. Pick how many GPUs run it on each field with setAiGpus. */
export function deployModel(state: GameState, modelId: number): GameState {
  if (whyNotDeploy(state, modelId)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  return {
    ...state,
    deployedModelId: modelId,
    news: addNews(state, `${m.name} is now doing research for ${state.companyName}.`),
  };
}

/** Set the GPUs running your model on one field of research. */
export function setAiGpus(state: GameState, field: AiField, gpus: number): GameState {
  if (state.deployedModelId === null) return state;
  if (!fieldOpen(state, field)) return state;
  const n = Math.max(0, Math.min(state.aiSplit[field] + freeGpus(state), Math.round(gpus)));
  const aiSplit = { ...state.aiSplit, [field]: n };
  return { ...state, aiSplit, researchGpus: AI_FIELDS.reduce((t, f) => t + aiSplit[f], 0) };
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
  if (!r || !rivalAppeared(state, r, state.date) || rivalModel(state, r).score <= 0) return "No such model on the market.";
  if (rivalModel(state, r).score >= SUPERINTELLIGENCE) return `${r.name} isn't renting out its AGI.`;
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

/** Stop using your model for research and free its GPUs. */
export function stopResearchUse(state: GameState): GameState {
  return { ...state, deployedModelId: null, researchGpus: 0, aiSplit: emptySplit() };
}

/** Building speed-up for a task, e.g. 1.25 with one matching building. */
export function buildingBonus(state: GameState, task: TaskId): number {
  void task;
  return 1 + BUILDING_BONUS; // buildings add desks now, not speed
}

/** People in a start's team for one job. */
function sumTeam(t: number[] | undefined): number {
  return (t ?? []).reduce((n, x) => n + x, 0);
}

/** Researchers you employ. */
export function researcherCount(state: Pick<GameState, "staff">): number {
  return state.staff.filter((p) => p.task === "research").length;
}

/** Researchers on a topic, as the Research operation set them (scaled down if some have since left). */
export function researchersOn(state: Pick<GameState, "staff" | "researchSplit" | "dataGatherers">, field: AiField | "gather"): number {
  const split = state.researchSplit ?? emptySplit();
  const total = AI_FIELDS.reduce((n, f) => n + (split[f] ?? 0), 0) + (state.dataGatherers ?? 0);
  const have = researcherCount(state);
  const n = field === "gather" ? state.dataGatherers ?? 0 : split[field] ?? 0;
  return total > have && total > 0 ? (n * have) / total : n;
}

/** Researchers on no topic: they get nothing done. */
export function idleResearchers(state: Pick<GameState, "staff" | "researchSplit" | "dataGatherers">): number {
  return Math.max(0, researcherCount(state) - AI_FIELDS.reduce((n, f) => n + (state.researchSplit?.[f] ?? 0), 0) - (state.dataGatherers ?? 0));
}

/** TB of training data a researcher on getting data brings in a day in 2018; the web grows 1.5× a year after. */
export const GATHER_TB_PER_DAY = 0.1;

/** Training data a day from researchers getting data: how many, how good (level 2 is ×1), the year, and Data skills. */
export function gatherTbPerDay(state: GameState): number {
  const people = state.staff.filter((p) => p.task === "research");
  if (!people.length) return 0;
  const level = people.reduce((n, p) => n + p.level, 0) / people.length;
  const years = Math.max(0, yearsBetween("2018-01-01", state.date));
  return researchersOn(state, "gather") * (level / 2) * GATHER_TB_PER_DAY * 1.5 ** years * algoProduct(state, "dataMult") * (lawOn(state, "data_privacy") ? 0.7 : 1);
}

/** Put this many researchers on getting training data (taking them from the idle ones). */
export function setGatherers(state: GameState, n: number): GameState {
  const cur = state.dataGatherers ?? 0;
  return { ...state, dataGatherers: Math.max(0, Math.min(Math.round(n), cur + idleResearchers(state))) };
}

/** Research effort a day on one topic from your researchers: how many, times how good they are. */
export function researchEffort(state: Pick<GameState, "staff" | "researchSplit" | "dataGatherers">, field: AiField): number {
  const people = state.staff.filter((p) => p.task === "research");
  if (!people.length) return 0;
  const level = people.reduce((n, p) => n + p.level, 0) / people.length;
  return researchersOn(state, field) * level;
}

/** Put this many researchers on a topic (taking them from the idle ones). */
export function setResearchers(state: GameState, field: AiField, n: number): GameState {
  const cur = state.researchSplit?.[field] ?? 0;
  const v = Math.max(0, Math.min(Math.round(n), cur + idleResearchers(state)));
  return { ...state, researchSplit: { ...emptySplit(), ...state.researchSplit, [field]: v } };
}

/** Researchers can only work on skills you can see. */
export function whyNotResearch(state: GameState, field: AiField): string | null {
  return fieldOpen(state, field) ? null : "That skill isn't open yet.";
}

/** Effort per day on each task: each employee's level, each executive's skill and your AI employee, times building bonuses. */
export function effort(state: GameState, withAi = true): Assignments {
  const out = emptyAssign();
  for (const t of TASKS) {
    let e = state.staff.reduce((n, p) => n + (p.task === t.id ? p.level : 0), 0);
    for (const id of state.elites) e += eliteContribution(state, id, t.id);
    if (t.id === "ml" || t.id === "alignment") e += researchEffort(state, t.id); // researchers on those topics raise the levels too
    if (!withAi) {
      out[t.id] = e * buildingBonus(state, t.id);
      continue;
    }
    const field = AI_FIELDS.find((f) => FIELD_TASK[f] === t.id);
    if (field) e += aiEffort(state, field);
    if (state.aiTask === t.id) e += rentalEffort(state);
    out[t.id] = e * buildingBonus(state, t.id);
  }
  // Crunch culture (Frontier): the people who build models work harder
  if (state.algorithms.includes("fr_crunch")) for (const t of ["ml", "training", "data"] as TaskId[]) out[t] *= 1.3;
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
  marketing: number; // campaign budgets
  discount: number;
  total: number;
}

export function monthlyCosts(state: GameState): CostBreakdown {
  const salaries = state.staff.reduce((n, p) => n + roleSalary(state, roleOf(p)), 0);
  const elites = state.elites.reduce((n, id) => n + eliteSalary(state, id), 0);
  const buildings = Math.round(state.buildings.filter((b) => b.daysLeft === 0).reduce((n, b) => n + BUILDINGS[b.type].upkeep, 0) * (state.algorithms ? algoProduct(state, "upkeepMult") : 1));
  const farms = state.farms.filter((f) => f.daysLeft === 0).reduce((n, f) => n + FARM_BY_KIND[f.kind].upkeep, 0);
  const upkeep = buildings + farms;
  const research = Math.round(state.researchGpus * computePowerPrice(state) * 30);
  const rental = Math.round(rentalCostPerDay(state) * 30);
  const gross = state.overhead + salaries + elites + upkeep + research + rental;
  const titleCut = state.elites.reduce((n, id) => n + (POSITION_BY_ID[state.positions[id] ?? ""]?.costCut ?? 0), 0);
  const discount = gross * Math.min(0.6, perkTotal(state, "costCut") + titleCut + (1 - algoProduct(state, "costMult")));
  const marketing = (state.campaigns ?? []).reduce((n, c) => n + c.budget, 0);
  return { overhead: state.overhead, salaries, elites, upkeep, buildings, farms, research, rental, marketing, discount, total: gross - discount + marketing };
}

/** What you pay every day: a thirtieth of every monthly cost except campaign budgets, which campaigns pay themselves. */
export function dailyCosts(state: GameState): number {
  const c = monthlyCosts(state);
  return (c.total - c.marketing) / 30;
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

// Recruiting hunts for executive staff. Once a week there's a small chance of a find: a little anyway, more per
// point of recruiting effort, all scaled by how attractive the company looks (approval).
// Daniel on recruiting at the start finds an executive every few months. Regular employees are hired directly in Campus.
const RECRUIT_BASE = 0.01; // chance a week with nobody recruiting
const RECRUIT_PER_EFFORT = 0.003;
const MAX_LEADS = 6;

/** How attractive the company is to job seekers: 1 at average approval. Well-liked labs get more calls. */
export function recruitAppeal(state: GameState): number {
  return Math.max(0.2, 1 + (state.approval - 50) / 50);
}

export function rates(state: GameState) {
  const e = effort(state);
  return {
    xp: e, // experience per day on each task
    recruit: Math.min(0.08, (RECRUIT_BASE + e.recruiting * RECRUIT_PER_EFFORT) * levelPerks(state).recruit * recruitAppeal(state) * (state.algorithms.includes("cm_fellows") ? 1.5 : 1)), // chance per week of finding an executive
  };
}

// ---------- Land and construction ----------

export function landPrice(_state: GameState): number {
  return PLOT_PRICE;
}

/** Returns why the player can't buy the next plot of a campus, or null if they can. HQ stands alone: no plots there. */
export function whyNotBuyLand(state: GameState, campus = 0): string | null {
  if (campus === 0) return "Your headquarters stands alone. Buy plots in another state: click it on the map.";
  const c = state.campuses.find((x) => x.id === campus);
  if (!c) return "You don't have that campus.";
  const grid = campusGrid(state, campus);
  if (grid.owned >= grid.cols * grid.rows) return "You own every plot here. Buy plots in another state.";
  if (state.cash < landPrice(state)) return "Not enough cash.";
  return null;
}

/** Buy the next plot of one of your campuses in another state. */
export function buyLand(state: GameState, campus = 0): GameState {
  if (whyNotBuyLand(state, campus)) return state;
  const c = state.campuses.find((x) => x.id === campus)!;
  const owned = campusGrid(state, campus).owned;
  return {
    ...state,
    cash: state.cash - landPrice(state),
    campuses: state.campuses.map((x) => (x.id === campus ? { ...x, owned: owned + 1 } : x)),
    news: addNews(state, `${state.companyName} bought another plot in ${c.city}.`),
  };
}

export function whyNotBuild(state: GameState, type: BuildingType, plot: number, campus = 0): string | null {
  if (isHq(type)) return "You already have a headquarters.";
  if (FRONTIER_LABS.includes(type) && !hasUnlock(state, `build:${type}`)) return `Needs ${BUILDINGS[type].name.replace("Laboratory", "Laboratories").replace("Foundry", "Foundries")} from the Company expansion skill.`;
  if (hqBuilding(state).type !== "hq") return "Move into a real headquarters before you build a campus.";
  const why = whyNotPlot(state, campus, plot);
  if (why) return why;
  if (state.cash < BUILDINGS[type].cost) return "Not enough cash.";
  return null;
}

export function build(state: GameState, type: BuildingType, plot: number, campus = 0): GameState {
  if (whyNotBuild(state, type, plot, campus)) return state;
  const def = BUILDINGS[type];
  const b: Building = { id: state.nextBuildingId, type, plot, campus, daysLeft: Math.ceil(def.buildDays / algoProduct(state, "buildSpeed")), racks: 0, tier: 1, upgradeDays: 0, paid: def.cost };
  return {
    ...state,
    cash: state.cash - def.cost,
    buildings: [...state.buildings, b],
    nextBuildingId: state.nextBuildingId + 1,
    news: addNews(state, `Construction started on a new ${def.name}.`),
  };
}

// ---------- Executive employees ----------

export function whyNotHireElite(state: GameState, eliteId: string, free = false): string | null {
  const e = ELITE_BY_ID[eliteId];
  if (!e) return "Unknown person.";
  if (state.elites.includes(eliteId)) return "Already on your team.";
  if ((state.arena?.taken ?? []).includes(eliteId)) return "Another lab hired them first.";
  if (totalStaff(state) >= desks(state)) return "No free desk. Build more buildings or let someone go.";
  if (!free && state.cash < signingBonus(state, eliteId)) return "Not enough cash for the signing bonus.";
  if (!e.equity && poolLeft(INVESTORS_ON ? state : topUpPool(state, eliteEquity(eliteId))) + 1e-9 < eliteEquity(eliteId))
    return `Not enough stock in the pool: needs ${pctText(eliteEquity(eliteId))}, ${pctText(poolLeft(state))} left. Grow the pool under Investors in Operations.`;
  return null;
}

/** The marketing lead who turns up after your seed round. */
export const EARLY_MARKETER = "rex";
/** The spy who turns up once Covert is your charter's main doctrine: free, and waits in your leads for good. */
export const COVERT_SPY = "pond";

/** Is Covert in your charter, or in the charter you're changing to? */
function goingCovert(s: GameState): boolean {
  const has = (c: { main: string; ally: string | null } | null | undefined) => !!c && (c.main === "covert" || c.ally === "covert");
  return has(s.strat?.charter) || has(s.strat?.charterChange?.to);
}

/** Jameson Pond the moment Covert goes into your charter (main or ally, even while a change is still going through). */
export function covertSpyArrives(state: GameState): GameState {
  const next = { ...state, candidates: [...state.candidates], popups: [...state.popups] };
  covertSpyDay(next);
  return next;
}

/** Once Covert is in your charter, Jameson Pond turns up in your leads, and stays there until you hire him. */
function covertSpyDay(next: GameState): void {
  if (!TALENT_ON || !goingCovert(next)) return;
  if (next.elites.includes(COVERT_SPY)) return; // in Vanilla every covert lab gets its own Pond
  if (next.candidates.some((c) => c.kind === "elite" && c.eliteId === COVERT_SPY)) return;
  next.candidates = [...next.candidates, { kind: "elite", id: next.nextPersonId++, eliteId: COVERT_SPY, expires: "9999-12-31", free: true }];
  if (!(next.eventsFired ?? []).includes("pond-arrived")) {
    next.eventsFired = [...(next.eventsFired ?? []), "pond-arrived"];
    next.popups = [...next.popups, { kind: "event", title: "Pond. Jameson Pond.", text: `A man in a perfect suit is waiting in your lobby. ${ELITE_BY_ID[COVERT_SPY].name}, formerly of a service he won't name, heard you'd gone Covert. He's the best spy alive, he works for free and wants no stock. He's in your leads, and he'll wait as long as it takes.` }];
  }
}

export function hireElite(start: GameState, eliteId: string, free = false): GameState {
  if (whyNotHireElite(start, eliteId, free)) return start;
  const state = INVESTORS_ON ? start : topUpPool(start, eliteEquity(eliteId));
  const e = ELITE_BY_ID[eliteId];
  return {
    ...state,
    cash: state.cash - (free ? 0 : signingBonus(state, eliteId)),
    // talent who ask for a set stake get new shares when the pool can't cover it
    owners: (e.equity && poolLeft(state) + 1e-9 < e.equity ? dilute : grant)(state.owners, { id: `elite:${eliteId}`, name: e.name, kind: "elite", share: eliteEquity(eliteId) }),
    elites: [...state.elites, eliteId],
    positions: { ...state.positions, [eliteId]: null },
    eliteTask: { ...state.eliteTask, [eliteId]: bestTaskFor(eliteId) },
    eliteXp: { ...state.eliteXp, [eliteId]: initialXp(eliteId) },
    candidates: state.candidates.filter((c) => !(c.kind === "elite" && c.eliteId === eliteId)),
    approval: moveApproval(state.approval, (e.perk?.calmBonus ?? 0)),
    news: addNews(state, `${e.name} joined ${state.companyName}.`),
  };
}


/** Executives who could still join you: available by now and not already yours or on your lead list. */
export function elitePool(state: GameState): string[] {
  if (!TALENT_ON) return [];
  return ELITES.filter((x) => x.availableFrom <= state.date && !state.elites.includes(x.id) && !(state.arena?.taken ?? []).includes(x.id) && !state.candidates.some((c) => c.kind === "elite" && c.eliteId === x.id)).map(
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
  const base = rival.id === IVAN_LAB ? 2_000_000 : 150_000 * Math.max(1, toIq(rivalModel(state, rival).score) / 5) ** 1.2;
  return Math.min(500_000_000, Math.round((base * Math.sqrt(starCostMult(state))) / 10_000) * 10_000);
}

/** Ivan Sevinchi's lab. Poaching him is the only way to hire him, and it almost never works. */
export const IVAN_LAB = "bastion";
export const IVAN_CHANCE = 0.04;

/** The chance one poaching attempt lands Ivan, if he's there to poach. */
export function ivanChance(state: GameState, rivalId: string): number {
  if (!TALENT_ON || rivalId !== IVAN_LAB || state.elites.includes("ivan") || state.candidates.some((c) => c.kind === "elite" && c.eliteId === "ivan")) return 0;
  return IVAN_CHANCE * (1 + effort(state).recruiting * 0.02 + algoSum(state, "poachBonus") * 5);
}

/** Chance a poaching attempt lands someone. Approval and your recruiting effort both help. */
export function poachChance(state: GameState): number {
  return Math.max(0.05, Math.min(0.7, 0.25 + (state.approval - 50) / 200 + effort(state).recruiting * 0.01 + algoSum(state, "poachBonus")));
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

/** Try to lure someone away from a rival. Costs money win or lose; success gives a rare employee or, sometimes, an executive lead. */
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
  if (hit < ivanChance(state, rivalId)) {
    next.candidates = [...state.candidates, { kind: "elite", id: state.nextPersonId, eliteId: "ivan", expires: addDays(state.date, 30) }];
    next.news = addNews(next, `Ivan Sevinchi has agreed to meet. He might actually leave Bastion for you. Make an offer in Campus before he changes his mind.`);
    next.nextPersonId = state.nextPersonId + 1;
    return next;
  }
  if (hit >= poachChance(state) || rivalId === IVAN_LAB) {
    next.news = addNews(next, rivalId === IVAN_LAB ? "Nobody at Bastion would even take the meeting. Ivan's people don't leave." : `Nobody at ${rival.name} would bite. The headhunters still sent their bill.`);
    return next;
  }
  const pool = elitePool(state);
  if (pool.length && kind < 0.4) {
    const id = pool[Math.floor(pick * pool.length)];
    next.candidates = [...state.candidates, { kind: "elite", id: state.nextPersonId, eliteId: id, expires: addDays(state.date, 30) }];
    next.news = addNews(next, `${ELITE_BY_ID[id].name} is ready to leave ${rival.name} for you. Make an offer in Campus.`);
  } else {
    const aspect = pickSpecialty(pick);
    next.candidates = [...state.candidates, { kind: "employee", id: state.nextPersonId, aspect, level: 3, expires: addDays(state.date, 30) }];
    next.news = addNews(next, `A rare ${SPECIALTY_BY_ASPECT[aspect].singular} at ${rival.name} wants to join you. Make an offer in Campus.`);
  }
  next.nextPersonId = state.nextPersonId + 1;
  return next;
}

// ---------- Discoveries ----------

/** How much all discovered algorithms could multiply model scores, if you use them all. */
export function algorithmMult(state: GameState): number {
  return activeAlgorithms(state).reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.scoreMult ?? 1), 1);
}

/** Risk from algorithms that work on their own (not picked per run), like capability evals. */
export function algorithmRiskMult(state: GameState): number {
  return activeAlgorithms(state).reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.stage ? 1 : ALGORITHM_BY_ID[id]?.riskMult ?? 1), 1);
}

/** Product of one multiplier over a chosen set of algorithms. */
function chosenProduct(ids: string[], key: "scoreMult" | "riskMult" | "smallMult"): number {
  return ids.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

/** Discovered algorithms you can build into a pretraining run. */
export function preAlgorithms(state: GameState): string[] {
  return activeAlgorithms(state).filter((id) => ALGORITHM_BY_ID[id]?.stage === "pre");
}

/** Discovered methods and features you can use in post-training, leaving out any a model already has. */
export function postMethods(state: GameState, m?: Model): string[] {
  return activeAlgorithms(state).filter((id) => ALGORITHM_BY_ID[id]?.stage === "post" && !m?.post.includes(id));
}

/** Your algorithms, with lower tiers dropped when you have a higher tier of the same idea. */
export function activeAlgorithms(state: Pick<GameState, "algorithms">): string[] {
  // called many times a day: worked out once per list (a new list whenever you learn something)
  const cached = ACTIVE_CACHE.get(state.algorithms);
  if (cached) return cached;
  const top: Record<string, number> = {}; // each family's highest tier you have
  for (const id of state.algorithms) {
    const a = ALGORITHM_BY_ID[id];
    if (a?.family) top[a.family] = Math.max(top[a.family] ?? -1, ALGORITHM_INDEX[id]);
  }
  const out = state.algorithms.filter((id) => {
    const a = ALGORITHM_BY_ID[id];
    if (!a?.family) return !!a;
    return ALGORITHM_INDEX[id] >= top[a.family];
  });
  ACTIVE_CACHE.set(state.algorithms, out);
  return out;
}
const ACTIVE_CACHE = new WeakMap<string[], string[]>();
const ALGORITHM_INDEX: Record<string, number> = Object.fromEntries(ALGORITHMS.map((a, i) => [a.id, i]));

// ---------- Research ----------
// Each field's effort (ML, alignment, data, security) is split across its tracks by your focus.
// Every day a track has a chance of its next find: research points that day ÷ what the find costs.

/** A skill's branches, in page order (foundations every lab starts with aren't drawn). */
export function branchesOf(field: Field): Branch[] {
  return BRANCHES.filter((b) => b.field === field && !b.hidden);
}

/** The upgrades directly under one in its tree. */
export function childrenOf(id: string): Algorithm[] {
  return ALGORITHMS.filter((a) => a.parent === id);
}

/** Has this gate been met right now? */
export function gateMet(state: GameState, gate: Gate): boolean {
  switch (gate.kind) {
    case "release":
      return state.models.some((m) => m.released);
    case "iq": {
      const best = bestModel(state);
      return !!best && toIq(best.score) >= gate.iq;
    }
    case "aiResearch": {
      const m = state.models.find((x) => x.id === state.deployedModelId);
      return !!m && toIq(m.score) >= gate.iq && (state.aiSplit?.ml ?? 0) > 0;
    }
    case "flagged":
      return state.models.some((m) => m.flagged);
    case "frontier": {
      const best = bestModel(state);
      return !!best && best.score > bestRivalScore(state);
    }
    case "incident":
      return state.models.some((m) => m.incidents > 0);
    case "building":
      return state.buildings.some((b) => b.type === gate.type && b.daysLeft === 0);
    case "staff":
      return state.staff.filter((p) => p.task === gate.task).length + state.elites.filter((id) => state.eliteTask[id] === gate.task).length >= gate.n;
    case "rounds":
      return state.raised.length >= gate.n;
    case "agent":
      return state.agents.length > 0;
  }
}

/** What opens a sealed branch, in words. */
export function gateText(gate: Gate): string {
  switch (gate.kind) {
    case "release":
      return "Release your first model.";
    case "iq":
      return `Own a model of intelligence ${gate.iq} or more.`;
    case "aiResearch":
      return `Put a model of intelligence ${gate.iq} or more on ML research.`;
    case "flagged":
      return "An alignment test catches one of your models being misaligned.";
    case "frontier":
      return "Own a model smarter than every rival's.";
    case "incident":
      return "One of your models has a public incident.";
    case "building":
      return `Build ${/^[AEIOU]/.test(BUILDINGS[gate.type].name) ? "an" : "a"} ${BUILDINGS[gate.type].name}.`;
    case "staff":
      return `Have ${gate.n} people on ${taskLower(gate.task)}.`;
    case "rounds":
      return `Raise money from investors ${gate.n} times.`;
    case "agent":
      return "Get a spy inside a rival lab.";
  }
}

/** Is a branch open: not sealed, or its gate met (now or before)? */
export function branchOpen(state: GameState, branchId: string): boolean {
  const b = BRANCH_BY_ID[branchId];
  return !b?.gate || (state.branchesOpen ?? []).includes(branchId) || gateMet(state, b.gate);
}

/** Everything a new game starts with: what was discovered before the start year (with everything above it in
 * its tree), and the transformer for the team that invented it. Ideas published later, like the transformer in
 * mid-2017, unlock on the day they come out. */
function startingAlgorithms(start: StartCondition): string[] {
  const year = Number(start.startDate.slice(0, 4));
  const out: string[] = [];
  for (const a of ALGORITHMS) {
    const known =
      (start.id === "defectors" && a.id === "transformer") ||
      (!HISTORY.some((h) => h.unlock === a.id && h.date > start.startDate) && (a.starting || a.year < year));
    if (known && prerequisites(a.id).every((p) => out.includes(p))) out.push(a.id);
  }
  return out;
}

/** Points a skill costs: doctrines outside your charter cost more (OFF_CHARTER_COST). */
export function unlockCost(id: string, state?: GameState): number {
  return Math.round((ALGORITHM_BY_ID[id]?.cost ?? 0) * (state ? doctrineCostMult(state, id) : 1));
}

/** The field whose research a skill speeds up (researchMult): usually its own. */
function speedsField(id: string): Field | undefined {
  const a = ALGORITHM_BY_ID[id];
  return a ? a.researchField ?? a.field : undefined;
}

/** Research points earned a day in each field: effort, times upgrades that speed research up.
 * The daily tick passes effort with your AI in it (as it does for every task); fieldBreakdown matches that. */
export function pointsPerDay(state: GameState, e = effort(state, false)): Record<Field, number> {
  const mult = (f: Field) => activeAlgorithms(state).reduce((m, id) => m * (speedsField(id) === f ? ALGORITHM_BY_ID[id]?.researchMult ?? 1 : 1), 1);
  const out = emptySplit();
  for (const f of AI_FIELDS) {
    const people = Object.entries(FIELD_SOURCES[f]).reduce((n, [t, w]) => n + e[t as TaskId] * (w ?? 0), 0);
    const researchers = f === "ml" || f === "alignment" ? 0 : researchEffort(state, f); // ML and alignment researchers come in through effort
    out[f] = (people + researchers + aiEffort(state, f) + (f === "science" ? labScience(state) : 0)) * POINTS_PER_EFFORT * mult(f);
  }
  return out;
}

/** Everything a skill earns in a day, as the Skills page shows it: the tick's points plus community points. */
export function pointsPerDayShown(state: GameState): Record<Field, number> {
  const out = emptySplit();
  for (const f of AI_FIELDS) out[f] = fieldBreakdown(state, f).total;
  return out;
}

/** Where a skill's points a day come from: sources (before upgrades), the upgrades that multiply them,
 * and extras added after (community points). total is what the field earns a day. */
export interface FieldBreakdown {
  sources: OutputPart[];
  mults: OutputPart[];
  extras: OutputPart[];
  total: number;
  note?: string;
}

export function fieldBreakdown(state: GameState, f: Field): FieldBreakdown {
  const sources: OutputPart[] = [];
  const model = state.models.find((x) => x.id === state.deployedModelId);
  const crunch = state.algorithms.includes("fr_crunch");
  const crunched = new Set<TaskId>(["ml", "training", "data"]);
  let ai = 0;
  let usedCrunch = false;
  for (const [tk, w] of Object.entries(FIELD_SOURCES[f])) {
    const t = tk as TaskId;
    if (!w) continue;
    const c = crunch && crunched.has(t) ? 1.3 : 1;
    const k = POINTS_PER_EFFORT * w * buildingBonus(state, t) * c;
    const before = sources.length;
    const staff = state.staff.filter((p) => p.task === t);
    if (staff.length) sources.push({ label: `${staff.length} ${staff.length === 1 ? "employee" : "employees"} on ${taskLower(t)}`, value: staff.reduce((n, p) => n + p.level, 0) * k });
    for (const id of state.elites) {
      const v = eliteContribution(state, id, t);
      if (v > 0) sources.push({ label: `${eliteName(state, id)} (${taskLower(t)})`, value: v * k });
    }
    const aiField = AI_FIELDS.find((x) => FIELD_TASK[x] === t);
    if (aiField) ai += aiEffort(state, aiField) * k;
    if (state.aiTask === t && state.rental) {
      const r = RIVAL_BY_ID[state.rental.rivalId];
      const v = rentalEffort(state) * k;
      if (v > 0 && r) sources.push({ label: `Rented ${rivalModel(state, r).name} (${taskLower(t)})`, value: v });
    }
    if (c > 1 && (sources.length > before || (aiField && aiEffort(state, aiField) > 0))) usedCrunch = true;
  }
  {
    const n = researchersOn(state, f);
    const w = f === "ml" || f === "alignment" ? buildingBonus(state, f) * (crunch && f === "ml" ? 1.3 : 1) : 1;
    if (n > 0) sources.push({ label: `${Math.round(n)} ${Math.round(n) === 1 ? "researcher" : "researchers"}`, value: researchEffort(state, f) * POINTS_PER_EFFORT * w });
  }
  ai += aiEffort(state, f) * POINTS_PER_EFFORT;
  if (ai > 0) sources.push({ label: `${model?.name ?? "Your AI"} (your AI)`, value: ai });
  if (f === "science") {
    const labs = state.buildings.filter((b) => FRONTIER_LABS.includes(b.type) && b.daysLeft === 0).length;
    if (labs) sources.push({ label: `${labs} frontier ${labs === 1 ? "lab" : "labs"}`, value: labScience(state) * POINTS_PER_EFFORT });
  }
  const mults: OutputPart[] = activeAlgorithms(state)
    .filter((id) => speedsField(id) === f && (ALGORITHM_BY_ID[id]?.researchMult ?? 1) !== 1)
    .map((id) => ({ label: ALGORITHM_BY_ID[id].name, value: ALGORITHM_BY_ID[id].researchMult! }));
  const extras: OutputPart[] = [];
  const community = communityPoints(state);
  if (community > 0 && f === "commons") extras.push({ label: "People using your open models", value: community });
  if (community > 0 && f === "ml" && state.algorithms.includes("cm_research")) extras.push({ label: "Community research (open models)", value: community * 0.5 });
  const total = sources.reduce((n, p) => n + p.value, 0) * mults.reduce((m, p) => m * p.value, 1) + extras.reduce((n, p) => n + p.value, 0);
  return { sources, mults, extras, total, note: usedCrunch ? "Includes ×1.3 from Crunch culture." : undefined };
}

const taskLower = (t: TaskId) => { const n = TASK_BY_ID[t].name; return /^[A-Z][A-Z]/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1); };

/** One line of where an output comes from. */
export interface OutputPart {
  label: string;
  value: number;
}

/** What adds up to one line of the campus Output card: a skill's points a day, data a day, compute or GPU slots. */
export function outputBreakdown(state: GameState, key: Field | "compute" | "slots"): { parts: OutputPart[]; note?: string } {
  const bonus = (t: TaskId) => buildingBonus(state, t);
  const people = (t: TaskId, scale: number): OutputPart[] => {
    const out: OutputPart[] = [];
    const staff = state.staff.filter((p) => p.task === t);
    if (staff.length) out.push({ label: `${staff.length} ${staff.length === 1 ? "employee" : "employees"} on ${taskLower(t)}`, value: staff.reduce((n, p) => n + p.level, 0) * bonus(t) * scale });
    for (const id of state.elites) {
      const c = eliteContribution(state, id, t);
      if (c > 0) out.push({ label: `${eliteName(state, id)} (${taskLower(t)})`, value: c * bonus(t) * scale });
    }
    return out;
  };
  const model = state.models.find((x) => x.id === state.deployedModelId);
  if (key === "compute") {
    return { parts: [...state.chips].sort((x, y) => y.gen - x.gen).map((c) => ({ label: `${c.count.toLocaleString("en-US")} × ${CHIP_GENS[c.gen].name}`, value: c.count * CHIP_GENS[c.gen].power })) };
  }
  if (key === "slots") {
    return { parts: facilities(state).filter((f) => f.ready && f.racks > 0).map((f) => ({ label: `${f.name}: ${f.racks} ${f.racks === 1 ? "rack" : "racks"}`, value: f.racks * RACK_SLOTS })), note: `Each server rack holds ${RACK_SLOTS} GPUs.` };
  }
  const fb = fieldBreakdown(state, key);
  const mult = fb.mults.reduce((m, p) => m * p.value, 1);
  return { parts: [...fb.sources.map((p) => ({ ...p, value: p.value * mult })), ...fb.extras], note: mult > 1.001 ? `Includes ×${mult.toFixed(2)} from upgrades.` : fb.note };
}

/** What an upgrade needs first: its parent in its tree, plus any it names from other trees. */
export function prerequisites(id: string): string[] {
  const a = ALGORITHM_BY_ID[id];
  return [...(a.parent ? [a.parent] : []), ...(a.requires ?? [])];
}

export function whyNotUnlock(state: GameState, id: string): string | null {
  const a = ALGORITHM_BY_ID[id];
  if (!a) return "No such upgrade.";
  if (state.algorithms.includes(id)) return "Already researched.";
  const paper = HISTORY.find((h) => h.unlock === id);
  if (paper && paper.date > state.date) return "Nobody has invented this yet. It arrives when the paper is published.";
  const branch = BRANCH_BY_ID[a.branch];
  if (!a.parent && branch.gate && !branchOpen(state, branch.id)) return `Sealed. Opens when: ${gateText(branch.gate)}`;
  const missing = prerequisites(id).filter((p) => !state.algorithms.includes(p));
  if (missing.length) return `Needs ${missing.map((p) => ALGORITHM_BY_ID[p].name).join(" and ")} first.`;
  const charter = whyNotDoctrineSkill(state, id);
  if (charter) return charter;
  if (state.points[a.field] < unlockCost(id, state)) return `Needs ${unlockCost(id, state).toLocaleString("en-US")} points.`;
  return null;
}

/** Spend research points on an upgrade. */
export function unlockAlgorithm(state: GameState, id: string): GameState {
  if (whyNotUnlock(state, id)) return state;
  const a = ALGORITHM_BY_ID[id];
  return {
    ...state,
    points: { ...state.points, [a.field]: state.points[a.field] - unlockCost(id, state) },
    algorithms: [...state.algorithms, id],
    news: addNews(state, `Researched ${a.name}: ${describeAlgorithm(a)}.`),
  };
}

/** Sum of one bonus over your active algorithms. */
export function algoSum(state: Pick<GameState, "algorithms">, key: "detect" | "defense" | "counterintel" | "recon" | "rackBonus" | "legalDefense" | "cashYield" | "poachBonus" | "lawsuitPower" | "sabotagePower" | "approvalBase" | "smearPower" | "smearStealth" | "recruitEventBonus" | "campaignPower"): number {
  return activeAlgorithms(state).reduce((n, id) => n + (ALGORITHM_BY_ID[id]?.[key] ?? 0), 0);
}

/** Product of one multiplier over every algorithm you've discovered. */
export function algoProduct(
  state: Pick<GameState, "algorithms">,
  key: "serveMult" | "paramCap" | "dataCap" | "computeEff" | "dataMult" | "demandAll" | "approvalShield" | "deskMult" | "buildSpeed" | "upkeepMult" | "caseShield" | "valuationMult" | "costMult" | "bribeShield" | "fundEventMult",
): number {
  return activeAlgorithms(state).reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

function plural(name: string): string {
  return /s$/.test(name) ? (/(quarters)$/i.test(name) ? name : `${name}es`) : /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : `${name}s`;
}

export function describeAlgorithm(a: Algorithm): string {
  const parts: string[] = [];
  if (a.starting) parts.push("the foundation everything else builds on");
  if (a.effect) parts.push(a.effect);
  if (a.researchMult) parts.push(a.researchMult >= 2 ? `${a.researchMult}× ${FIELD_NAMES[a.researchField ?? a.field]} points` : `+${Math.round((a.researchMult - 1) * 100)}% ${FIELD_NAMES[a.researchField ?? a.field]} points`);
  if (a.feature) parts.push("a product feature you add in post-training");
  if (a.scoreMult) parts.push(`models ${Math.round((a.scoreMult - 1) * 100)}% stronger`);
  if (a.smallMult) parts.push(`small and medium models ${Math.round((a.smallMult - 1) * 100)}% stronger`);
  if (a.serveMult) parts.push(`each GPU serves ${a.serveMult}× the users`);
  if (a.demandMult) parts.push(`${Math.round((a.demandMult - 1) * 100)}% more demand for models that have it`);
  if (a.revenueMult) parts.push(`${Math.round((a.revenueMult - 1) * 100)}% more money per user`);
  if (a.alignBonus) parts.push(`${a.alignBonus > 0 ? "+" : ""}${a.alignBonus}% alignment`);
  if (a.riskMult) parts.push(`misalignment risk ${a.riskMult < 1 ? "down" : "up"} ${Math.round(Math.abs(1 - a.riskMult) * 100)}%`);
  if (a.paramCap) parts.push(`bigger models keep paying off (size limit ×${a.paramCap})`);
  if (a.dataCap) parts.push(`more data keeps paying off (data limit ×${a.dataCap})`);
  if (a.computeEff) parts.push(`training needs ${Math.round((1 - 1 / a.computeEff) * 100)}% less compute`);
  if (a.dataMult) parts.push(`data operations bring in ×${a.dataMult}`);
  if (a.detect) parts.push(`alignment tests ${Math.round(a.detect * 100)}% likelier to catch a hidden problem`);
  if (a.defense) parts.push(`blocks ${Math.round(a.defense * 100)}% more sabotage`);
  if (a.counterintel) parts.push(`+${Math.round(a.counterintel * 100)}% a month to catch rival spies`);
  if (a.recon) parts.push(`your spies and covert jobs ${Math.round(a.recon * 100)}% likelier to succeed`);
  if (a.demandAll) parts.push(`${Math.round((a.demandAll - 1) * 100)}% more demand for every model`);
  if (a.approvalShield) parts.push(`incidents cost ${Math.round((1 - a.approvalShield) * 100)}% less approval`);
  if (a.deskMult) parts.push(`campus buildings hold ${Math.round((a.deskMult - 1) * 100)}% more people`);
  if (a.rackBonus) parts.push(`+${a.rackBonus} server ${a.rackBonus === 1 ? "rack" : "racks"} in every building that has room for two`);
  if (a.buildSpeed) parts.push(`buildings go up ${a.buildSpeed}× faster`);
  if (a.upkeepMult) parts.push(`building upkeep ${Math.round((1 - a.upkeepMult) * 100)}% lower`);
  if (a.legalDefense) parts.push(`+${a.legalDefense} defense at trial`);
  if (a.caseShield) parts.push(`harm adds ${Math.round((1 - a.caseShield) * 100)}% less scrutiny`);
  if (a.lawsuitPower) parts.push(a.lawsuitPower === 1 ? "you can sue rival labs" : `lawsuits ${a.lawsuitPower}× as strong`);
  if (a.cashYield) parts.push(`your cash earns ${Math.round(a.cashYield * 100)}% a year`);
  if (a.valuationMult) parts.push(`investor offers ${Math.round((a.valuationMult - 1) * 100)}% higher`);
  if (a.costMult) parts.push(`monthly costs ${Math.round((1 - a.costMult) * 100)}% lower`);
  if (a.bribeShield) parts.push(`a refused bribe hurts ${Math.round((1 - a.bribeShield) * 100)}% less`);
  if (a.unlock && AGI_UNLOCK_TEXT[a.unlock]) parts.push(`unlocks ${AGI_UNLOCK_TEXT[a.unlock]}`);
  else if (a.unlock?.startsWith("op:")) parts.push(`lets your Marketing Center run ${OP_UNLOCK_TEXT[a.unlock] ?? "a new operation"}`);
  if (a.unlock?.startsWith("farm:")) parts.push(`lets you ${a.unlock === "farm:small" ? "build" : "upgrade data centers to"} ${plural(FARM_BY_KIND[a.unlock.slice(5) as FarmKind]?.name ?? "bigger data center")}`);
  else if (a.unlock && /^[a-z_]+:\d$/.test(a.unlock)) {
    const [type, tier] = a.unlock.split(":");
    parts.push(`lets you upgrade ${plural(BUILDINGS[type as BuildingType]?.name ?? "building")} to tier ${TIER_NAMES[Number(tier) - 1].trim()}`);
  }
  if (a.unlock?.startsWith("build:")) parts.push(`lets you build ${plural(BUILDINGS[a.unlock.slice(6) as BuildingType]?.name ?? "new building")}`);
  for (const src of DATA_SOURCES) if (src.needs === a.id) parts.push(`unlocks “${src.name}” in Operations → Data`);
  if (a.approvalBase) parts.push(`approval settles ${a.approvalBase} points higher`);
  if (a.smearPower) parts.push(`smear campaigns' skills factor +${a.smearPower}`);
  if (a.smearStealth) parts.push(`smear campaigns ${Math.round(a.smearStealth * 100)} points less likely to be traced to you`);
  if (a.recruitEventBonus) parts.push(`recruiting events ${Math.round(a.recruitEventBonus * 100)} points likelier to find talent`);
  if (a.fundEventMult) parts.push(`fundraising events raise ${Math.round((a.fundEventMult - 1) * 100)}% more`);
  if (a.campaignPower) parts.push(`every campaign's skills factor +${a.campaignPower}`);
  if (a.poachBonus) parts.push(`+${Math.round(a.poachBonus * 100)}% chance poaching lands someone`);
  if (a.sabotagePower) parts.push(a.sabotagePower === 1 ? "you can sabotage rival labs" : a.sabotagePower < 1 ? `sabotage ${Math.round(a.sabotagePower * 100)}% stronger` : `sabotage ${a.sabotagePower}× as strong`);
  if (a.family && ALGORITHMS.findIndex((x) => x.family === a.family) < ALGORITHMS.indexOf(a)) parts.push("replaces the tier below");
  return parts.join(", ");
}

// ---------- Compute, training and models ----------

/** Compute of the newest GreenCore chip on sale, where a 2017 chip is 1. */
export function gpuPower(date: string): number {
  return CHIP_GENS[chipGenAt(date)].power;
}

/** List price of the newest GreenCore chip. */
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

/** Past 1 TB, training time grows with data^(2/3): 8× the data takes 4× as long. */
export const DATA_TIME_EXPONENT = 2 / 3;

/** How much data counts toward training time: the same up to 1 TB, then data^(2/3). */
export function dataWork(tb: number): number {
  return tb <= 1 ? tb : tb ** DATA_TIME_EXPONENT;
}

/** Total compute a plan needs, in 2017-GPU-days. */
export function planCompute(state: GameState, plan: TrainingPlan): number {
  return (sizeOf(plan.size).computeMult * dataWork(plan.data) * plan.passes * GPU_DAYS_PER_TB * algorithmOverhead(plan.algorithms)) / algoProduct(state, "computeEff");
}

/** Past a cap, more of something helps much less: cap × (amount / cap) ^ PAST_CAP_EXPONENT. */
function softCap(x: number, cap: number): number {
  return x <= cap ? x : cap * (x / cap) ** PAST_CAP_EXPONENT;
}

/** Model size past which a bigger model helps much less, from architecture research. */
export function paramCap(state: GameState): number {
  return BASE_PARAM_CAP * algoProduct(state, "paramCap");
}

/** Data (TB) past which more data helps much less, from data scaling research. */
export function dataCap(state: GameState): number {
  return BASE_DATA_CAP * algoProduct(state, "dataCap");
}

/** Every extra algorithm in a run adds a little work. */
export function algorithmOverhead(algorithms: string[]): number {
  return 1 + 0.03 * Math.max(0, algorithms.length - 1);
}

export function planDays(state: GameState, plan: TrainingPlan): number {
  return Math.max(1, Math.ceil(planCompute(state, plan) / Math.max(1, plan.gpus)));
}

const n2 = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** The equation behind planDays, with this plan's numbers, for the hover on a run's length. */
export function planDaysEquation(state: GameState, plan: TrainingPlan): string {
  const size = sizeOf(plan.size);
  const eff = algoProduct(state, "computeEff");
  const speed = trainSpeedMult(state);
  const need = planCompute(state, plan);
  const lines = [
    "Days = compute needed ÷ compute used (rounded up, at least 1)",
    `Compute needed = size × data work${plan.passes > 1 ? " × passes" : ""} × GPU-days per TB × method overhead ÷ compute efficiency`,
    `  size (${size.name}): ×${n2(size.computeMult)}`,
    `  data work: ${n2(plan.data)} TB${plan.data > 1 ? ` ^ ${n2(DATA_TIME_EXPONENT)}` : ""} = ${n2(dataWork(plan.data))}`,
    ...(plan.passes > 1 ? [`  passes: ×${plan.passes}`] : []),
    `  GPU-days per TB: ${n2(GPU_DAYS_PER_TB)}`,
    `  method overhead: 1 + 0.03 × ${Math.max(0, plan.algorithms.length - 1)} extra methods = ×${n2(algorithmOverhead(plan.algorithms))}`,
    `  compute efficiency (skills): ÷${n2(eff)}`,
    `  = ${n2(need)} GPU-days`,
    `Days = ${n2(need)} ÷ ${n2(Math.max(1, plan.gpus))} GPUs = ${planDays(state, plan).toLocaleString("en-US")}`,
  ];
  if (speed !== 1) lines.push(`Then each day of work takes ${n2(1 / speed)} days on the calendar (training speed ×${n2(speed)}): about ${Math.ceil(planDays(state, plan) / speed).toLocaleString("en-US")} days`);
  return lines.join("\n");
}

/** The power bill: compute-days run, times the price per compute-day. */
export function planCost(state: GameState, plan: TrainingPlan): number {
  return Math.round(planCompute(state, plan) * computePowerPrice(state));
}

/** Score before the training team's bonus. */
export function planBaseScore(state: GameState, plan: TrainingPlan): number {
  const work = softCap(sizeOf(plan.size).computeMult, paramCap(state)) * softCap(plan.data, dataCap(state)) * effectivePasses(plan.passes);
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
  if (plan.gpus < 1 || plan.gpus > freeGpus(state)) return "You don't have that much free compute. Some may be serving released models.";
  if (plan.gpus < size.minCompute) return `A ${size.name.toLowerCase()} model needs at least ${flopsText(size.minCompute)} of compute.`;
  if (plan.data <= 0 || plan.data > state.data + 1e-9) return "You don't have that much data.";
  if (plan.passes < 1 || plan.passes > MAX_PASSES) return `Between 1 and ${MAX_PASSES} passes.`;
  if (plan.algorithms.some((id) => !state.algorithms.includes(id))) return "You haven't discovered one of those algorithms.";
  if (state.cash < planCost(state, plan)) return "Not enough cash for the power bill.";
  return null;
}

export function startTraining(state: GameState, plan: TrainingPlan): GameState {
  if (whyNotTrain(state, plan)) return state;
  const prefix = state.companyName.split(/\s+/)[0] || "Model";
  const name = `${prefix}-${state.models.length + 1}`;
  const days = planDays(state, plan);
  const licence = unlicensed(state) ? harm(state, UNLICENSED_HARM, `${state.companyName} started a training run without a licence.`) : {};
  return {
    ...state,
    ...licence,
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
    news: addNews(state, `Training run ${name} started: a ${sizeOf(plan.size).name.toLowerCase()} model on ${flopsText(plan.gpus)}, about ${days} days.`),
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

/** The equation behind postDays, with this plan's numbers. */
export function postDaysEquation(m: Model, plan: PostPlan): string {
  const size = sizeOf(m.size);
  const need = postCompute(m, plan);
  return [
    "Days = compute needed ÷ compute used (rounded up, at least 1)",
    "Compute needed = size × 20 × (4 + methods)",
    `  = ${n2(size.computeMult)} (${size.name}) × 20 × (4 + ${plan.methods.length}) = ${n2(need)} GPU-days`,
    `Days = ${n2(need)} ÷ ${n2(Math.max(1, plan.gpus))} GPUs = ${postDays(m, plan).toLocaleString("en-US")}`,
  ].join("\n");
}

export function postCost(state: GameState, m: Model, plan: PostPlan): number {
  return Math.round(postCompute(m, plan) * computePowerPrice(state));
}

/** What post-training does, worked out when it starts. Kept from the player until it finishes. */
function postResult(m: Model, plan: PostPlan) {
  const methods = plan.methods.map((id) => ALGORITHM_BY_ID[id]).filter(Boolean);
  // a raw base model gains most from its first fine-tune; later rounds only add the new methods
  const first = m.stage === "base";
  const gain = (first ? 1.05 : 1) * methods.reduce((x, a) => x * (a.scoreMult ?? 1), 1);
  const align = ((first ? 20 : 0) + methods.reduce((n, a) => n + (a.alignBonus ?? 0), 0)) * (1.5 - plan.focus);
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
  if (m.stage === "post" && plan.methods.length === 0) return "Pick at least one method it hasn't been trained with.";
  if (plan.methods.some((id) => m.post.includes(id))) return "It has already been trained with one of those methods.";
  if (state.training) return "Wait for the current training run to finish.";
  if (plan.gpus < 1 || plan.gpus > freeGpus(state)) return "Not enough free compute.";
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

// ---------- Training protocols ----------
// Skills unlock other kinds of training: more rounds of post-training, alignment post-training,
// distilling a model into a smaller one, and quantizing it to serve more users.

export type Protocol = "round" | "align" | "distill" | "quant";

export const PROTOCOLS: Record<Protocol, { name: string; skill: string; description: string }> = {
  round: { name: "Another round of post-training", skill: "iterated", description: "More reinforcement learning on a model that's had its first. Each round adds less: about +5% intelligence, then +2%, then +1%, then almost nothing." },
  align: { name: "Alignment post-training", skill: "aligntune", description: "Train on safety alone. It may raise the model's alignment, and costs about 4% of its intelligence. Run an alignment test afterwards to see if it worked. You can repeat it." },
  distill: { name: "Distillation", skill: "distill", description: "The model teaches a new, smaller one. A medium student keeps about 85% of its teacher's intelligence, a small one about 70%, and both are far cheaper to serve." },
  quant: { name: "Quantization", skill: "int8", description: "Store the model in fewer bits. It serves twice the users on each GPU and loses about 3% of its intelligence. Once per model." },
};

/** Intelligence each extra round of post-training adds, as a share: less every time. */
export const ROUND_GAINS = [0.05, 0.02, 0.01];
const DISTILL_KEEP: Record<string, number> = { s: 0.7, m: 0.85, l: 0.9, xl: 0.93 };
/** How much smarter (raw) a model with continual learning gets each day it works. */
const CONTINUAL_RATE = 1.0005;

export function roundGain(m: Model): number {
  return ROUND_GAINS[m.rounds] ?? 0.002;
}

/** Sizes a model can be distilled into: anything smaller than itself. */
export function distillSizes(m: Model): string[] {
  const i = MODEL_SIZES.findIndex((x) => x.id === m.size);
  return MODEL_SIZES.slice(0, Math.max(0, i)).map((x) => x.id);
}

export function protocolCompute(m: Model, p: Protocol, size = "s"): number {
  const c = sizeOf(m.size).computeMult;
  if (p === "distill") return c * 10 + sizeOf(size).computeMult * 60;
  return c * 20 * (p === "quant" ? 1 : p === "align" ? 3 : 4);
}

export function protocolDays(m: Model, p: Protocol, gpus: number, size?: string): number {
  return Math.max(1, Math.ceil(protocolCompute(m, p, size) / Math.max(1, gpus)));
}

export function protocolCost(state: GameState, m: Model, p: Protocol, size?: string): number {
  return Math.round(protocolCompute(m, p, size) * computePowerPrice(state));
}

export function whyNotProtocol(state: GameState, modelId: number, p: Protocol, gpus: number, size?: string): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  const skill = ALGORITHM_BY_ID[PROTOCOLS[p].skill];
  if (!state.algorithms.includes(skill.id)) return `Needs ${skill.name} from ${FIELD_NAMES[skill.field]} in Skills.`;
  if (state.training) return "Wait for the current training run to finish.";
  if (m.stage === "base") return "Post-train it first.";
  if (p === "quant" && m.quantized) return "It's already quantized.";
  if (p === "distill" && (!size || !distillSizes(m).includes(size))) return distillSizes(m).length ? "Pick a smaller size for the student." : "It's already as small as models get.";
  if (gpus < 1 || gpus > freeGpus(state)) return "Not enough free compute.";
  if (state.cash < protocolCost(state, m, p, size)) return "Not enough cash for the power bill.";
  return null;
}

/** Start a protocol. What it does is worked out now and kept from you until it finishes. */
export function startProtocol(state: GameState, modelId: number, p: Protocol, gpus: number, size?: string): GameState {
  if (whyNotProtocol(state, modelId, p, gpus, size)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  let [luck, seed] = rand(state.seed);
  let roll: number;
  [roll, seed] = rand(seed);
  const iq = toIq(m.score);
  let outcome: Partial<Model>;
  let name = m.name;
  if (p === "round") outcome = { score: fromIq(iq * (1 + roundGain(m) * (0.7 + 0.6 * luck))), rounds: m.rounds + 1 };
  else if (p === "quant") outcome = { score: fromIq(iq * 0.97), quantized: true };
  else if (p === "align") {
    const up = roll < Math.min(0.9, 0.45 + 0.04 * alignLevel(state)) ? Math.round(5 + 8 * luck) : 0;
    const facade = Math.min(99, m.facade + (up || 2)); // even when it doesn't take, the model learns to look safer
    const cured = m.misaligned && up > 0 && luck < 0.3;
    outcome = { score: fromIq(iq * 0.96), facade, alignment: cured ? facade : Math.min(99, m.alignment + up), misaligned: m.misaligned && !cured, flagged: cured ? false : m.flagged, tested: null };
  } else {
    name = `${m.name} ${size === "s" ? "Mini" : size === "m" ? "Lite" : "Distilled"}`;
    outcome = { size, score: fromIq(iq * DISTILL_KEEP[size!] * (0.95 + 0.1 * luck)) };
  }
  const days = protocolDays(m, p, gpus, size);
  return {
    ...state,
    seed,
    cash: state.cash - protocolCost(state, m, p, size),
    training: {
      name,
      plan: { size: size ?? m.size, gpus, data: 0, passes: 1, algorithms: [] },
      days,
      daysLeft: days,
      baseScore: outcome.score ?? m.score,
      alignment: outcome.facade ?? m.facade,
      risk: m.risk,
      features: [],
      teamEffort: 0,
      kind: "post",
      modelId,
      protocol: p,
      outcome,
    },
    news: addNews(state, `${PROTOCOLS[p].name} started on ${m.name}, about ${days} days.`),
  };
}

function finishProtocol(next: GameState, run: TrainingRun): void {
  const old = next.models.find((m) => m.id === run.modelId);
  if (!old) return;
  const o = run.outcome ?? {};
  if (run.protocol === "distill") {
    const id = next.models.reduce((n, m) => Math.max(n, m.id), 0) + 1;
    const model: Model = { ...old, ...o, id, name: run.name, released: false, serving: 0, users: 0, incidents: 0, trainedOn: next.date, tested: null, rounds: 0, quantized: false };
    next.models = [model, ...next.models];
    next.news = addNews(next, `Distillation finished: ${model.name}, a ${sizeOf(model.size).name.toLowerCase()} student of ${old.name}, has intelligence ${iqText(model.score)}.`);
    return;
  }
  const model = { ...old, ...o };
  next.models = next.models.map((m) => (m.id === old.id ? model : m));
  const text =
    run.protocol === "round"
      ? `Another round of post-training finished: ${model.name} now has intelligence ${iqText(model.score)}.`
      : run.protocol === "quant"
        ? `${model.name} is quantized: it serves twice the users on each GPU, at intelligence ${iqText(model.score)}.`
        : `Alignment post-training on ${model.name} finished. It's at intelligence ${iqText(model.score)} now. Run an alignment test to see whether it worked.`;
  next.news = addNews(next, text);
}

// ---------- Alignment tests ----------
// You never see a model's real alignment. A test tells you how aligned it looks; a misaligned model
// looks fine unless the test catches it, which gets likelier with alignment research.

export function alignmentTestCost(m: Model): number {
  return Math.round((30_000 * Math.sqrt(sizeOf(m.size).computeMult)) / 1000) * 1000;
}

/** Chance one test catches a misaligned model. */
export function detectChance(state: GameState): number {
  return Math.min(0.9, 0.1 + 0.05 * alignLevel(state) + algoSum(state, "detect"));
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

function testAlignmentNow(state: GameState, modelId: number): GameState {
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

export function readyText(state: GameState, key: string): string | null {
  const on = state.readyOn[key];
  return on && on > state.date ? `You can do this again on ${on}.` : null;
}

// ---------- Marketing: campaigns, smears and events ----------
// The Marketing Center runs them, and each one opens with its skill in Marketing (an upgrade whose unlock is
// "op:<kind>"). A campaign runs for as long as you keep a talent, PR agents and a monthly budget on it. Image
// campaigns make the good things your models do more visible (good deeds happen more often), smear campaigns
// make another lab's mistakes more visible (its incidents happen more often). // more users. Each has a multiplier: talent × PR agents × skills × money, where money is the budget against the
// valuation of the company it works on.

export type MarketingOp = "image" | "smear" | "fund" | "recruit";

/** What science skills open, in Operations → AGI. */
export const AGI_UNLOCK_TEXT: Record<string, string> = {
  "op:robots": "robot factories and robot wars, in Operations",
  "op:virus": "designing a virus and sending it to a rival lab, in Operations",
  "op:vaccine": "a vaccine for your virus, in Operations",
  "op:ecophagy": "releasing grey goo, in Operations",
  "op:matrix": "uploading all of humanity into a world your AGI builds, in Operations",
};

export const OP_UNLOCK_TEXT: Record<string, string> = {
  "op:image": "image campaigns",
  "op:smear": "smear campaigns against rival labs",
  "op:fund": "fundraising events",
  "op:recruit": "recruiting events",
};

/** Why the Marketing Center can't run this kind of operation yet, or null if it can. */
export function whyNotMarketing(state: GameState, op: MarketingOp): string | null {
  if (!marketingCenterOpen(state)) return "Build a Sales and Marketing center first.";
  if (!hasUnlock(state, `op:${op}`)) {
    const skill = ALGORITHMS.find((a) => a.unlock === `op:${op}`);
    return `Needs ${skill?.name ?? "a skill"} from the ${skill ? FIELD_NAMES[skill.field] : "Business"} skill.`;
  }
  return null;
}

/** Can the Marketing Center run this kind of operation? */
export function marketingOpen(state: GameState, op: MarketingOp): boolean {
  return !whyNotMarketing(state, op);
}

export const CAMPAIGNS: Record<CampaignKind, { name: string; description: string; effect: string }> = {
  image: { name: "Image campaign", description: "Makes the good things your models do more visible. Good deeds, which raise approval, happen more often.", effect: "good deeds" },
  smear: { name: "Smear campaign", description: "Makes another lab's mistakes more visible: its incidents happen more often. If it's traced back to you, your approval falls.", effect: "their incidents" },
};

export const CAMPAIGN_KINDS: CampaignKind[] = ["image", "smear"];

/** How much a campaign's power adds to what it multiplies: ×(1 + strength × power). Smears are a quarter as strong as image campaigns. */
export const CAMPAIGN_STRENGTH: Record<CampaignKind, number> = { image: 2, smear: 2.5 }; // smears were 0.25, now 10× as strong
/** Scripted rival labs' smears against you keep the old strength. */
export const RIVAL_SMEAR_STRENGTH = 0.25;
/** A month's budget of this share of the valuation a campaign works against gives money ×1. */
export const CAMPAIGN_BUDGET_SHARE = 0.002;
/** The most money can do: four times the reference budget. */
export const MAX_MONEY_FACTOR = 2;
/** Budgets you can pick, as multiples of the reference budget. */
export const BUDGET_STEPS = [0.25, 0.5, 1, 2, 4];

/** Your PR agents: everyone on public relations. */
export function marketingStaff(state: GameState): number {
  return state.staff.filter((p) => p.task === "pr").length;
}

/** PR agents not already working on a campaign. */
export function freeMarketingStaff(state: GameState): number {
  return Math.max(0, marketingStaff(state) - state.campaigns.reduce((n, c) => n + c.staff, 0));
}

/** Talent who can run a campaign: anyone who can do marketing and isn't running one already. */
export function campaignLeads(state: GameState): string[] {
  return state.elites.filter((id) => abilitiesOf(id).includes("pr") && !state.campaigns.some((c) => c.lead === id));
}

/** Labs you can smear: the rival labs you know of, or the other labs in an equal-start game. */
export function smearTargets(state: GameState): { id: string; name: string }[] {
  if (state.arena) return state.arena.peers.filter((p) => !p.out).map((p) => ({ id: p.id, name: p.name }));
  return visibleRivals(state).map((r) => ({ id: r.id, name: r.name }));
}

/** What a lab is worth to investors: yours, another lab's in an equal-start game, or a rival's from its best model. */
export function labValuation(state: GameState, id?: string): number {
  if (!id) return companyValuation(state);
  const peer = state.arena?.peers.find((p) => p.id === id);
  // a lab saved before valuations were shared works it out from its best model until the next day's update
  if (peer) return Number.isFinite(peer.valuation) && peer.valuation > 0 ? peer.valuation : Math.max(2_000_000, peer.best ? 2_500_000 * (toIq(peer.best.score) / 6) ** 1.6 : 0);
  const r = RIVAL_BY_ID[id];
  if (!r) return companyValuation(state);
  const rep = rivalRep(state, id);
  // rival labs are big, established companies: worth a lot more than a startup with the same model
  return Math.max(1_000_000_000, 12_500_000 * (toIq(rivalModel(state, r).score) / 6) ** 1.6 * (1 + 2 * raceProgress(state))) * Math.max(0.4, 1 + rep.approval / 60);
}

/** The monthly budget that gives money ×1: a small share of the valuation the campaign works against (the target's, for a smear). */
export function campaignReference(state: GameState, kind: CampaignKind, target?: string): number {
  return Math.max(5_000, Math.round((labValuation(state, kind === "smear" ? target : undefined) * CAMPAIGN_BUDGET_SHARE) / 1_000) * 1_000);
}

/** Budgets you can pick for a campaign, as multiples of its reference budget. */
export function campaignBudgets(state: GameState, kind: CampaignKind, target?: string): number[] {
  const ref = campaignReference(state, kind, target);
  return BUDGET_STEPS.map((m) => Math.max(1_000, Math.round((ref * m) / 1_000) * 1_000));
}

export interface CampaignFactors {
  talent: number; // 0.5 + the lead's marketing skill / 10
  team: number; // 1 + 0.1 per PR agent, up to ×3
  skills: number; // Marketing skills
  money: number; // √(budget / reference), up to ×2
  reference: number; // the monthly budget that gives money ×1
  power: number; // talent × team × skills × money
  mult: number; // what it multiplies: 1 + strength × power
}

/** What a campaign would do with this lead, team and budget, and what that's made of. */
export function campaignFactors(state: GameState, kind: CampaignKind, plan: { lead: string; staff: number; budget: number; target?: string }): CampaignFactors {
  const talent = plan.lead ? 0.5 + taskSkill(state, plan.lead, "pr") / 10 : TALENT_ON ? 0 : 1; // with talent off, campaigns run as if led by an average talent
  const team = 1 + Math.min(2, Math.max(0, plan.staff) * 0.1);
  const skills = 1 + algoSum(state, "campaignPower") + (kind === "smear" ? algoSum(state, "smearPower") : 0);
  const reference = campaignReference(state, kind, plan.target);
  const money = Math.min(MAX_MONEY_FACTOR, Math.sqrt(Math.max(0, plan.budget || 0) / reference));
  const power = talent * team * skills * money;
  return { talent, team, skills, money, reference, power, mult: 1 + CAMPAIGN_STRENGTH[kind] * power };
}

/** A running campaign's multiplier, or 1 when there's none. */
function runningMult(state: GameState, kind: CampaignKind, match: (c: Campaign) => boolean = () => true): number {
  const c = (state.campaigns ?? []).find((x) => x.kind === kind && match(x));
  return c ? campaignFactors(state, kind, c).mult : 1;
}

/** How much your image campaign multiplies your models' good deeds. */
export function imageMult(state: GameState): number {
  return runningMult(state, "image");
}


/** How much smear campaigns against you multiply your incidents: rival labs' in a normal game, other labs' in an equal-start one. */
export function smearedMult(state: GameState): number {
  const raw = state.arena ? state.arena.smear ?? 1 : (state.rivalCampaigns ?? []).filter((rc) => rc.kind === "smear").reduce((n, rc) => n * (1 + RIVAL_SMEAR_STRENGTH * rc.power), 1);
  return state.algorithms.includes("cm_audits") ? 1 + (raw - 1) / 3 : raw; // Public audits: smears a third as strong
}

export interface CampaignPlan {
  lead: string;
  staff: number;
  budget: number;
  modelId?: number;
  target?: string;
}

export function whyNotCampaign(state: GameState, kind: CampaignKind, plan: CampaignPlan): string | null {
  const why = whyNotMarketing(state, kind);
  if (why) return why;
  if (state.campaigns.some((c) => c.kind === kind)) return `Your ${CAMPAIGNS[kind].name.toLowerCase()} is already running.`;
  if (TALENT_ON && !plan.lead) return campaignLeads(state).length ? "Pick someone to run it." : "Every talent who can do marketing is already running a campaign.";
  if (plan.lead && !campaignLeads(state).includes(plan.lead)) return "They can't run this.";
  if (plan.staff > freeMarketingStaff(state)) return "Not that many PR agents free.";
  if (kind === "smear" && !smearTargets(state).some((t) => t.id === plan.target)) return "Pick a lab to smear.";
  if (!(plan.budget > 0)) return "Pick a budget.";
  if (state.cash < plan.budget / 30) return "Not enough cash.";
  return null;
}

function labName(state: GameState, id?: string): string {
  return smearTargets(state).find((t) => t.id === id)?.name ?? (id ? RIVAL_BY_ID[id]?.name : undefined) ?? "a rival lab";
}

export function startCampaign(state: GameState, kind: CampaignKind, plan: CampaignPlan): GameState {
  if (whyNotCampaign(state, kind, plan)) return state;
  const text = {
    image: `${state.companyName} launched an image campaign: every good thing its models do, told everywhere.`,
    smear: `Unflattering stories about ${labName(state, plan.target)} have started appearing everywhere. Nobody knows where they come from.`,
  }[kind];
  const lent = lendElite(state, plan.lead, "pr");
  const c: Campaign = {
    kind,
    lead: plan.lead,
    staff: Math.max(0, Math.floor(plan.staff)),
    budget: Math.max(0, Math.round(plan.budget)),
    since: state.date,
    ...(kind === "smear" ? { target: plan.target } : {}),
  };
  return { ...lent, campaigns: [...state.campaigns, c], news: addNews(state, text) };
}

export function whyNotChangeCampaign(state: GameState, kind: CampaignKind, staff: number, budget: number): string | null {
  const c = state.campaigns.find((x) => x.kind === kind);
  if (!c) return "It isn't running.";
  if (!(budget > 0)) return "Pick a budget.";
  if (staff < 0 || staff > c.staff + freeMarketingStaff(state)) return "Not that many PR agents free.";
  return null;
}

/** Change a running campaign's PR agents or budget. */
export function changeCampaign(state: GameState, kind: CampaignKind, staff: number, budget: number): GameState {
  if (whyNotChangeCampaign(state, kind, staff, budget)) return state;
  return { ...state, campaigns: state.campaigns.map((c) => (c.kind === kind ? { ...c, staff: Math.floor(staff), budget: Math.round(budget) } : c)) };
}

/** Stop a campaign; its lead goes back to what they were doing. */
export function stopCampaign(state: GameState, kind: CampaignKind, why?: string): GameState {
  const c = state.campaigns.find((x) => x.kind === kind);
  if (!c) return state;
  const campaigns = state.campaigns.filter((x) => x !== c);
  let next: GameState = { ...state, campaigns, news: addNews(state, why ?? `Your ${CAMPAIGNS[kind].name.toLowerCase()} has wrapped up.`) };
  if (next.eliteLoans?.[c.lead]?.to === "pr" && !campaigns.some((x) => x.lead === c.lead)) next = { ...next, ...returnElite(next, c.lead) };
  return next;
}

/** Chance a smear campaign gets traced back to you in a month. */
export function smearCaughtChance(state: GameState): number {
  return Math.max(0.02, 0.15 - effort(state).pr * 0.004 - algoSum(state, "smearStealth"));
}

/** Someone caught you at something: they're out to get you for six months. */
export function grudge(state: GameState, rivalId: string): Record<string, string> {
  return { ...state.rivalGrudge, [rivalId]: addDays(state.date, 180) };
}

/** A rival lab's reputation against normal: 0 approval is how it would be without anyone's smears. */
export function rivalRep(state: Pick<GameState, "rivalRep">, rivalId: string): RivalRep {
  return { approval: state.rivalRep?.[rivalId]?.approval ?? 0 };
}

/** How strong a rival lab's own campaigns are: stronger the further along the race and for the leader. */
function rivalCampaignPower(state: GameState, rivalId: string, luck: number): number {
  const lead = rivalId === state.race.lead ? 1.3 : 1;
  return (0.6 + 0.8 * luck) * lead * (1 + 1.2 * raceProgress(state));
}

/** Rival labs start campaigns of their own, a few a month. Labs out to get you smear you. */
function rivalCampaignMonth(state: GameState, next: GameState): void {
  const youReleased = state.models.some((m) => m.released);
  for (const r of visibleRivals(state)) {
    if (!rivalModel(state, r).score) continue;
    const grudging = (state.rivalGrudge?.[r.id] ?? "") > state.date;
    const odds = { smear: youReleased ? (grudging || r.id === STAN_LAB ? 0.6 : 0.05) : 0 }; // Ram's lab always has it in for you
    for (const kind of ["smear"] as const) {
      if (next.rivalCampaigns.some((c) => c.rival === r.id && c.kind === kind)) continue;
      let roll: number, luck: number;
      [roll, next.seed] = rand(next.seed);
      if (roll >= odds[kind]) continue;
      [luck, next.seed] = rand(next.seed);
      next.rivalCampaigns = [...next.rivalCampaigns, { rival: r.id, kind, daysLeft: RIVAL_CAMPAIGN_DAYS, power: rivalCampaignPower(state, r.id, luck) }];
      if (kind === "smear") next.news = addNews(next, `${r.name} has started a smear campaign against ${state.companyName}. Every slip your models make will get more attention for a while.`);
    }
  }
}

const RIVAL_CAMPAIGN_DAYS = 60;
/** A rival lab's daily chance of a public incident while you smear it, at ×2. */
const RIVAL_INCIDENT_DAY = 1 / 20;

/** A day of every campaign, yours and the rival labs'. Yours cost their budget a day at a time, and stop when the money, the lead or the target is gone. */
function campaignDay(state: GameState, next: GameState, date: string): void {
  if (date.endsWith("-01") && !state.arena) rivalCampaignMonth(state, next);
  next.rivalCampaigns = (next.rivalCampaigns ?? []).map((rc) => ({ ...rc, daysLeft: rc.daysLeft - 1 })).filter((rc) => rc.daysLeft > 0);

  const rep: Record<string, RivalRep> = { ...next.rivalRep };
  let agents = marketingStaff(next);
  for (const c of [...next.campaigns]) {
    const name = CAMPAIGNS[c.kind].name.toLowerCase();
    const stop = (why: string) => Object.assign(next, stopCampaign(next, c.kind, why));
    if (c.lead && !next.elites.includes(c.lead)) {
      stop(`Your ${name} stopped: nobody is running it any more.`);
      continue;
    }
    if (next.cash < c.budget / 30) {
      stop(`Your ${name} stopped: there's no money left for it.`);
      continue;
    }
    if (c.kind === "smear" && !smearTargets(next).some((t) => t.id === c.target)) {
      stop(`Your smear campaign stopped: ${labName(next, c.target)} is gone.`);
      continue;
    }
    next.cash -= c.budget / 30;
    // PR agents who left or were moved come off the campaign
    const staff = Math.min(c.staff, agents);
    agents -= staff;
    if (staff !== c.staff) next.campaigns = next.campaigns.map((x) => (x === c ? { ...x, staff } : x));
    if (c.kind !== "smear" || !c.target) continue;
    const f = campaignFactors(next, "smear", { ...c, staff });
    if (!state.arena && RIVAL_BY_ID[c.target]) {
      // a rival lab's slips get noticed: its reputation falls, and the leader loses a little time
      const r = RIVAL_BY_ID[c.target];
      let roll: number;
      [roll, next.seed] = rand(next.seed);
      if (roll < RIVAL_INCIDENT_DAY * (f.mult - 1)) {
        const score = rivalModel(state, r).score;
        const options = INCIDENTS.filter((x) => x.minScore <= score);
        const inc = options[Math.floor((roll / (RIVAL_INCIDENT_DAY * (f.mult - 1))) * options.length) % options.length];
        const v = rep[c.target]?.approval ?? 0;
        rep[c.target] = { approval: Math.max(-40, v - 2 - inc.hit) };
        let lost = "";
        if (c.target === state.race.lead && date < state.race.siDate) {
          const days = Math.max(1, Math.round(inc.hit / 2));
          next.race = { ...next.race, siDate: addDays(next.race.siDate, days) };
          lost = ` It cost them about ${days} ${days === 1 ? "day" : "days"}.`;
        }
        next.news = addNews(next, `${inc.text.replace("{model}", `${r.name}'s ${rivalModel(state, r).name ?? "model"}`)} Your smear campaign made sure everyone heard.${lost}`);
      }
    }
    // once it's been traced to you it can't be traced again; it keeps running all the same
    if (c.exposed) continue;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll < 1 - (1 - smearCaughtChance(state)) ** (1 / 30)) {
      const who = labName(next, c.target);
      next.approval = moveApproval(next.approval, -8);
      if (!state.arena) next.rivalGrudge = grudge(next, c.target);
      next.campaigns = next.campaigns.map((x) => (x.kind === c.kind ? { ...x, exposed: true } : x));
      next.news = addNews(next, `Reporters traced the stories about ${who} back to ${state.companyName}. Approval −8, and ${who} is out for revenge. The campaign goes on.`);
    }
  }
  next.rivalRep = rep;
}

// Events: recruiting events find talent, fundraising events sell a little of the company.

export const RECRUIT_EVENT_COST = 75_000;

export function recruitEventChance(state: GameState): number {
  return Math.max(0.05, Math.min(0.75, 0.25 + effort(state).recruiting * 0.01 + (state.approval - 50) / 200 + algoSum(state, "recruitEventBonus")));
}

export function whyNotRecruitEvent(state: GameState): string | null {
  const why = whyNotMarketing(state, "recruit");
  if (why) return why;
  if (state.cash < RECRUIT_EVENT_COST) return "Not enough cash.";
  if (!elitePool(state).length) return "All the talent you could find is already working for you or on your list.";
  if (state.candidates.length >= MAX_LEADS) return "Your lead list is full. Hire or pass on someone first.";
  return readyText(state, "recruitEvent");
}

/** A party for the best people in the field. Sometimes talent wants to talk afterwards. */
function hostRecruitEventNow(state: GameState): GameState {
  if (whyNotRecruitEvent(state)) return state;
  let [roll, seed] = rand(state.seed);
  let pick: number;
  [pick, seed] = rand(seed);
  const out: GameState = { ...state, seed, cash: state.cash - RECRUIT_EVENT_COST, readyOn: { ...state.readyOn, recruitEvent: addDays(state.date, 30) } };
  if (roll < recruitEventChance(state)) {
    const pool = elitePool(state);
    const found = pool[Math.floor(pick * pool.length)];
    out.candidates = [...state.candidates, { kind: "elite", id: state.nextPersonId, eliteId: found, expires: addDays(state.date, 60) }];
    out.nextPersonId = state.nextPersonId + 1;
    out.news = addNews(state, `Your recruiting event went well: ${ELITE_BY_ID[found].name} wants to talk. See Campus.`);
  } else out.news = addNews(state, "Your recruiting event had good food and nobody special. Maybe next time.");
  return out;
}

/** Share of the company a fundraising event sells. */
export const FUND_EVENT_STAKE = 0.03;

/** What investors think the company is worth today: the bigger of what your best released model and your
 * revenue say, times approval (×1 at 50%). */
export function companyValuation(state: GameState): number {
  const best = bestModel(state, true);
  const models = best ? 2_500_000 * (toIq(best.score) / 6) ** 1.6 : 0;
  const sales = state.revenueToday * 365 * 12;
  return Math.max(2_000_000, models, sales) * approvalFactor(state) * levelPerks(state).valuation;
}

export function fundEventCost(state: GameState): number {
  return 25_000 * (1 + companyStage(state));
}

export function fundEventChance(state: GameState): number {
  return Math.max(0.2, Math.min(0.95, 4 * (0.25 + effort(state).fundraising * 0.01 + (state.approval - 50) / 250)));
}

/** What investors at a fundraising event would put in, and for how much of the company. */
export function fundEventDeal(state: GameState): { amount: number; stake: number; valuation: number } {
  const valuation = companyValuation(state) * algoProduct(state, "fundEventMult");
  return { amount: valuation * FUND_EVENT_STAKE, stake: FUND_EVENT_STAKE, valuation };
}

export function whyNotFundEvent(state: GameState): string | null {
  const why = whyNotMarketing(state, "fund");
  if (why) return why;
  if (!state.incorporated) return "Found your company first (in Operations). Investors need something to invest in.";
  if (state.isPublic || state.ipo) return "You're going public: money comes from the stock market now.";
  if (state.approval < 20) return `Investors won't come while approval is this low (${Math.round(state.approval)}%).`;
  if (state.cash < fundEventCost(state)) return "Not enough cash.";
  return readyText(state, "fundEvent");
}

/** A night for investors. Sometimes they write a check on the spot. */
function hostFundEventNow(state: GameState): GameState {
  if (whyNotFundEvent(state)) return state;
  const [roll, seed] = rand(state.seed);
  const out: GameState = { ...state, seed, cash: state.cash - fundEventCost(state), readyOn: { ...state.readyOn, fundEvent: addDays(state.date, 60) } };
  if (roll < fundEventChance(state)) {
    const deal = fundEventDeal(state);
    out.cash += deal.amount;
    out.owners = dilute(state.owners, { id: "angels", name: "Event investors", kind: "investor", share: deal.stake });
    out.raised = [...state.raised, { round: -1, amount: deal.amount, valuation: deal.valuation, date: state.date }];
    out.news = addNews(state, `Investors at your fundraising event put in ${fmtMoney(deal.amount)} for ${pctText(deal.stake)} of ${state.companyName}.`);
  } else out.news = addNews(state, "Your fundraising event went late, but nobody wrote a check.");
  return out;
}

/** Everything you've raised from investors so far. */
export function totalRaised(state: GameState): number {
  return state.raised.reduce((n, r) => n + r.amount, 0);
}

// Rival labs poach your talent: likelier when the public dislikes you, unlikely for loyal people.
// Founders and the people you started with stay.

/** Chance each month that a rival lures away one particular talent. */
export function talentPoachChance(state: GameState, eliteId: string): number {
  const e = ELITE_BY_ID[eliteId];
  if (!e || eliteId === "you" || STARTS.find((s) => s.id === state.startId)?.elites.includes(eliteId)) return 0;
  const mood = Math.max(0.3, Math.min(2.6, 1 + (50 - state.approval) / 25));
  return 0.015 * mood * Math.max(0.05, 1.1 - e.stats.loyalty / 10);
}

function talentPoachMonth(state: GameState, next: GameState): void {
  const rivals = visibleRivals(state);
  if (!rivals.length) return;
  for (const id of state.elites) {
    let roll: number, pick: number;
    [roll, next.seed] = rand(next.seed);
    [pick, next.seed] = rand(next.seed);
    if (roll >= talentPoachChance(state, id)) continue;
    const who = rivals[Math.floor(pick * rivals.length)].name;
    next.elites = next.elites.filter((x) => x !== id);
    next.eliteTask = { ...next.eliteTask, [id]: null };
    next.positions = { ...next.positions, [id]: null };
    next.news = addNews(next, `${ELITE_BY_ID[id].name} left for ${who}.${state.approval < 45 ? " People don't like working somewhere the public dislikes." : ""}`);
    return; // one a month at most
  }
}

export const RECON_COST = 250_000;
export const AGENT_COST = 500_000;

/** Chance a spy mission works without your people getting caught. */
export function spyChance(state: GameState): number {
  const e = effort(state);
  return Math.min(0.95, 0.5 + algoSum(state, "recon") + Math.min(0.15, e.security * 0.005) + Math.min(0.15, e.recon * 0.01));
}

/** Chance each month an undercover agent gets caught. */
export function agentCatchChance(state: GameState): number {
  return Math.max(0.03, 0.15 - algoSum(state, "recon") / 2);
}

/** Chance each month of catching a rival spy in your lab. */
export function moleCatchChance(state: GameState): number {
  return Math.min(0.9, 0.05 + 0.3 * (1 - Math.exp(-effort(state).security / 40)) + algoSum(state, "counterintel"));
}

export function whyNotRecon(state: GameState, rivalId: string): string | null {
  if (!visibleRivals(state).some((r) => r.id === rivalId)) return "That lab doesn't exist yet.";
  if (state.cash < RECON_COST) return "Not enough cash.";
  return readyText(state, `recon:${rivalId}`);
}

function spyCaught(state: GameState, rivalName: string): Partial<GameState> {
  const next = { ...state, approval: moveApproval(state.approval, -6), news: addNews(state, `Your people were caught spying on ${rivalName}. It's in every paper. Approval −6.`) };
  return { approval: next.approval, news: next.news, ...harm(next, 8, undefined, `Your people were caught spying on ${rivalName}.`) };
}

/** Send spies to find out what a rival lab is really up to. */
export function sendRecon(state: GameState, rivalId: string): GameState {
  if (whyNotRecon(state, rivalId)) return state;
  const rival = RIVALS.find((r) => r.id === rivalId)!;
  const [roll, seed] = rand(state.seed);
  const base: GameState = { ...state, seed, cash: state.cash - RECON_COST, readyOn: { ...state.readyOn, [`recon:${rivalId}`]: addDays(state.date, 30) } };
  if (roll >= reconChance(state, rivalId)) return { ...base, ...spyCaught(base, rival.name) };
  const now = rivalModel(state, rival);
  const soon = rivalModel(state, rival, addDays(state.date, 120));
  const lines = [
    now.score > 0 ? `Their best public model is ${now.name}, at intelligence ${iqText(now.score)}.` : "They haven't released a model yet.",
    soon.score > now.score ? `Inside, they're testing something at about ${iqText(soon.score)}, likely out within a few months.` : "Nothing new looks close to release.",
  ];
  if (rival.id === state.race.lead && state.date < state.race.siDate) lines.push(`Their plans aim for AGI around ${state.race.siDate.slice(0, 4)}.`);
  const moles = state.moles.filter((m) => m.rival === rivalId).length;
  if (moles) lines.push(`They had ${moles === 1 ? "a spy" : `${moles} spies`} inside your lab. You've found and fired ${moles === 1 ? "them" : "all of them"}.`);
  else lines.push("They don't seem to have anyone inside your lab.");
  return {
    ...base,
    moles: state.moles.filter((m) => m.rival !== rivalId),
    popups: [...state.popups, { kind: "event", title: `Reconnaissance: ${rival.name}`, text: lines.join(" ") }],
    news: addNews(state, `Your spies came back from ${rival.name} with a report.`),
  };
}

export function whyNotPlantAgent(state: GameState, rivalId: string): string | null {
  if (!spiesOpen(state)) return "Hire a secret operator first.";
  if (!visibleRivals(state).some((r) => r.id === rivalId)) return "That lab doesn't exist yet.";
  if (state.agents.some((a) => a.rival === rivalId)) return "You already have someone inside.";
  if (state.cash < AGENT_COST) return "Not enough cash.";
  return null;
}

/** Get one of your people hired at a rival lab. Each month they may smuggle out research, or get caught. */
function plantAgentNow(state: GameState, rivalId: string): GameState {
  if (whyNotPlantAgent(state, rivalId)) return state;
  const rival = RIVALS.find((r) => r.id === rivalId)!;
  const [roll, seed] = rand(state.seed);
  const base: GameState = { ...state, seed, cash: state.cash - AGENT_COST };
  if (roll >= spyChance(state)) return { ...base, ...spyCaught(base, rival.name) };
  return {
    ...base,
    agents: [...state.agents, { id: state.nextPersonId, rival: rivalId, since: state.date }],
    nextPersonId: state.nextPersonId + 1,
    news: addNews(state, `Your agent got a job at ${rival.name}. Now we wait.`),
  };
}

export function recallAgent(state: GameState, agentId: number): GameState {
  return { ...state, agents: state.agents.filter((a) => a.id !== agentId) };
}

/** Once a month: your agents steal or get caught, rival spies arrive, leak or get caught. */
function spyMonth(state: GameState): Partial<GameState> {
  let seed = state.seed;
  const roll = () => {
    const [x, s2] = rand(seed);
    seed = s2;
    return x;
  };
  let news = state.news;
  const say = (text: string) => (news = [{ date: state.date, text }, ...news].slice(0, 40));
  let approval = state.approval;
  let scrutiny = state.scrutiny;
  let caseHits = 0;
  let algorithms = state.algorithms;
  let siDate = state.race.siDate;
  const agents: Agent[] = [];
  for (const a of state.agents) {
    const rival = RIVALS.find((r) => r.id === a.rival);
    if (!rival) continue;
    if (roll() < agentCatchChance(state)) {
      approval = moveApproval(approval, -6);
      caseHits += 8;
      say(`${rival.name} caught your agent and went to the press. Approval −6.`);
      continue;
    }
    agents.push(a);
    if (roll() < 0.3) {
      const open = ALGORITHMS.filter((x) => x.field === "ml" && !algorithms.includes(x.id) && prerequisites(x.id).every((p) => algorithms.includes(p)));
      const got = open[Math.floor(roll() * open.length)];
      if (got) {
        algorithms = [...algorithms, got.id];
        say(`Your agent inside ${rival.name} smuggled out ${got.name}: ${describeAlgorithm(got)}.`);
      }
    }
  }
  const moles: Mole[] = [];
  for (const m of state.moles) {
    const rival = RIVALS.find((r) => r.id === m.rival);
    if (!rival) continue;
    if (roll() < moleCatchChance(state)) {
      say(`Your security team caught a spy from ${rival.name} copying files. They've been marched out.`);
      continue;
    }
    moles.push(m);
    if (m.rival === state.race.lead && state.date < siDate) siDate = addDays(siDate, -10); // your secrets speed them up
  }
  const rivals = visibleRivals(state);
  if (rivals.length && moles.length < 3 && roll() < 0.06) {
    const lead = rivals.find((r) => r.id === state.race.lead);
    const from = lead && roll() < 0.5 ? lead : rivals[Math.floor(roll() * rivals.length)];
    moles.push({ rival: from.id, since: state.date });
  }
  const out: Partial<GameState> = { seed, news, approval, scrutiny, algorithms, agents, moles, race: { ...state.race, siDate } };
  return caseHits ? { ...out, ...harm({ ...state, ...out }, caseHits, undefined, "A rival lab caught one of your agents and went to the press.") } : out;
}

// ---------- Data centers and GPUs ----------
// Build data centers, then fill their slots with GreenCore chips. Your compute is every chip's power added up.

export function farmCost(_state: GameState, kind: FarmKind): number {
  return FARM_BY_KIND[kind].buildCost;
}

/** Only small data centers are built; bigger ones are upgrades. */
export function whyNotBuyFarm(state: GameState, campus: number, plot: number): string | null {
  if (!hasUnlock(state, "farm:small")) return "Needs Small data centers from the Company expansion skill.";
  if (hqBuilding(state).type !== "hq") return "Move into a real headquarters first.";
  const why = whyNotPlot(state, campus, plot);
  if (why) return why;
  if (state.cash < farmCost(state, "small")) return "Not enough cash.";
  return null;
}

export function buyFarm(state: GameState, campus: number, plot: number): GameState {
  if (whyNotBuyFarm(state, campus, plot)) return state;
  const def = FARM_BY_KIND.small;
  const days = Math.ceil(def.days / algoProduct(state, "buildSpeed"));
  return {
    ...state,
    cash: state.cash - farmCost(state, "small"),
    farms: [...state.farms, { id: state.farms.reduce((n, f) => Math.max(n, f.id), 0) + 1, kind: "small", site: null, campus, plot, daysLeft: days, upgrade: null, paid: farmCost(state, "small") }],
    news: addNews(state, `Started building a small data center: ${def.racks.toLocaleString("en-US")} server racks with room for ${(def.racks * RACK_SLOTS).toLocaleString("en-US")} GPUs, ready in ${days} days.`),
  };
}

/** The next size up for a data center, if there is one. */
export function nextFarmKind(kind: FarmKind): FarmKind | null {
  const i = FARMS.findIndex((f) => f.kind === kind);
  return FARMS[i + 1]?.kind ?? null;
}

export function farmUpgradeCost(kind: FarmKind): number {
  const to = nextFarmKind(kind);
  return to ? FARM_BY_KIND[to].buildCost - FARM_BY_KIND[kind].buildCost * 0.5 : 0;
}

export function whyNotUpgradeFarm(state: GameState, farmId: number): string | null {
  const f = state.farms.find((x) => x.id === farmId);
  if (!f) return "No such data center.";
  if (f.daysLeft > 0) return "It isn't finished yet.";
  if (f.upgrade) return "It's already being upgraded.";
  const to = nextFarmKind(f.kind);
  if (!to) return "It's as big as data centers get.";
  if (!hasUnlock(state, `farm:${to}`)) return `Needs ${FARM_BY_KIND[to].name}s from the Company expansion skill.`;
  if (state.cash < farmUpgradeCost(f.kind)) return "Not enough cash.";
  return null;
}

/** Grow a data center to the next size. It keeps running while the work goes on. */
export function upgradeFarm(state: GameState, farmId: number): GameState {
  if (whyNotUpgradeFarm(state, farmId)) return state;
  const f = state.farms.find((x) => x.id === farmId)!;
  const to = nextFarmKind(f.kind)!;
  const days = Math.ceil(FARM_BY_KIND[to].days / 2 / algoProduct(state, "buildSpeed"));
  return {
    ...state,
    cash: state.cash - farmUpgradeCost(f.kind),
    farms: state.farms.map((x) => (x.id === farmId ? { ...x, upgrade: { kind: to, daysLeft: days }, paid: placePaid(state, { farm: x.id }) + farmUpgradeCost(f.kind) } : x)),
    news: addNews(state, `Started turning your ${FARM_BY_KIND[f.kind].name.toLowerCase()} into a ${FARM_BY_KIND[to].name.toLowerCase()}. Ready in ${days} days.`),
  };
}

// ---------- Campuses, plots, upgrades, moving and tearing down ----------

/** Have you learned the skill that unlocks this ("ml_lab:2", "farm:medium")? */
export function hasUnlock(state: Pick<GameState, "algorithms">, key: string): boolean {
  return state.algorithms.some((id) => ALGORITHM_BY_ID[id]?.unlock === key);
}

/** A campus's grid: columns, rows and how many of its plots you own. */
export function campusGrid(state: GameState, campus: number): { cols: number; rows: number; owned: number } {
  if (campus === 0) return { cols: 3, rows: 3, owned: Math.min(state.land, MAX_PLOTS) }; // the headquarters block (3×3), alone
  const c = state.campuses.find((x) => x.id === campus);
  const size = CAMPUS_SIZES[c?.size ?? "small"];
  return { cols: size.cols, rows: size.rows, owned: Math.min(c?.owned ?? size.cols * size.rows, size.cols * size.rows) };
}

export function campusName(state: GameState, campus: number): string {
  if (campus === 0) return `${state.hq.city} (main campus)`;
  return state.campuses.find((x) => x.id === campus)?.city ?? "Campus";
}

/** What stands on a plot. */
export function plotContents(state: GameState, campus: number, plot: number): { building?: Building; farm?: Farm } {
  const building = state.buildings.find((b) => (b.campus ?? 0) === campus && b.plot === plot);
  const farm = state.farms.find((f) => f.campus === campus && f.plot === plot);
  return { building, farm };
}

/** Can you put something on this plot? */
export function whyNotPlot(state: GameState, campus: number, plot: number): string | null {
  if (campus !== 0 && !state.campuses.some((c) => c.id === campus)) return "You don't have that campus.";
  if (plot < 0 || plot >= campusGrid(state, campus).owned) return "You don't own this plot.";
  const here = plotContents(state, campus, plot);
  if (here.building || here.farm) return "This plot is taken.";
  return null;
}

/** How many plots of a campus have something on them (finished or going up), out of how many it has. */
export function campusFilled(state: GameState, campus: number): { built: number; total: number } {
  const total = campusGrid(state, campus).owned;
  let built = 0;
  for (let i = 0; i < total; i++) {
    const here = plotContents(state, campus, i);
    if (here.building || here.farm) built++;
  }
  return { built, total };
}

/** Your newest campus: the last one you bought, or your first. */
export function latestCampus(state: GameState): number {
  return state.campuses.length ? state.campuses[state.campuses.length - 1].id : 0;
}

export function whyNotBuyCampus(state: GameState, size: CampusSize): string | null {
  if (hqBuilding(state).type !== "hq") return "Move into a real headquarters first.";
  // you can buy land in another state any time (it used to wait until your newest campus was full)
  if (state.cash < CAMPUS_SIZES[size].cost) return "Not enough cash.";
  return null;
}

/** Buy land for another campus somewhere else (`where`: the US state picked on the map). You can't build a second headquarters there. */
export function buyCampus(state: GameState, size: CampusSize, where?: string): GameState {
  if (whyNotBuyCampus(state, size)) return state;
  const id = state.campuses.reduce((n, c) => Math.max(n, c.id), 0) + 1;
  const city = where ?? CAMPUS_CITIES[state.campuses.length] ?? `Campus ${id}`;
  return {
    ...state,
    cash: state.cash - CAMPUS_SIZES[size].cost,
    campuses: [...state.campuses, { id, size, city, ...(where === undefined ? {} : { state: where }), ...(size === "lot" ? { owned: 1 } : {}) }],
    news: addNews(state, size === "lot" ? `${state.companyName} bought a plot in ${city} for a new campus.` : `${state.companyName} bought a ${CAMPUS_SIZES[size].name.toLowerCase()} in ${city} for a new campus.`),
  };
}

export function whyNotUpgradeBuilding(state: GameState, buildingId: number): string | null {
  const b = state.buildings.find((x) => x.id === buildingId);
  if (!b) return "No such building.";
  if (!TIERED.includes(b.type)) return BUILDINGS[b.type].name + " can't be upgraded.";
  if (b.daysLeft > 0) return "It isn't finished yet.";
  if (b.upgradeDays > 0) return "It's already being upgraded.";
  const tier = (b.tier ?? 1) + 1;
  if (tier > MAX_TIER) return "It's fully upgraded.";
  if (!hasUnlock(state, `${b.type}:${tier}`)) return `Needs ${BUILDINGS[b.type].name}${TIER_NAMES[tier - 1]} from the Company expansion skill.`;
  if (state.cash < tierCost(b.type, tier)) return "Not enough cash.";
  return null;
}

/** Upgrade a building to its next tier. It keeps working while the builders are in. */
export function upgradeBuilding(state: GameState, buildingId: number): GameState {
  if (whyNotUpgradeBuilding(state, buildingId)) return state;
  const b = state.buildings.find((x) => x.id === buildingId)!;
  const tier = b.tier + 1;
  const days = Math.ceil(tierDays(b.type) / algoProduct(state, "buildSpeed"));
  return {
    ...state,
    cash: state.cash - tierCost(b.type, tier),
    buildings: state.buildings.map((x) => (x.id === buildingId ? { ...x, upgradeDays: days, paid: placePaid(state, { building: x.id }) + tierCost(b.type, tier) } : x)),
    news: addNews(state, `Builders started upgrading your ${BUILDINGS[b.type].name} to tier ${tier}. Done in ${days} days.`),
  };
}

/** Everything spent on a building or data center. Old saves didn't record it, so it's estimated from today's prices. */
export function placePaid(state: GameState, what: { building?: number; farm?: number }): number {
  const b = state.buildings.find((x) => x.id === what.building);
  if (b) {
    if (b.paid !== undefined) return b.paid;
    let n = BUILDINGS[b.type].cost + b.racks * rackCost(state, b.id);
    for (let t = 2; t <= b.tier; t++) n += tierCost(b.type, t);
    return n;
  }
  const f = state.farms.find((x) => x.id === what.farm);
  if (!f) return 0;
  return f.paid ?? FARM_BY_KIND[f.kind].buildCost;
}

/** Selling gets back half of what you paid. */
export const SELL_SHARE = 0.5;

/** What a building or data center sells for, including any GPUs that would have nowhere left to go. */
export function sellValue(state: GameState, what: { building?: number; farm?: number }): { place: number; gpus: number; total: number } {
  const place = Math.round(placePaid(state, what) * SELL_SHARE);
  const stuck = demolishPreview(state, what).gpusStuck;
  const gpus = stuck > 0 ? gpuSale(state, oldestFirst(state, stuck)).cash : 0;
  return { place, gpus, total: place + gpus };
}

/** What selling a place would do: who has nowhere to go and would be fired, by role. */
export function demolishPreview(state: GameState, what: { building?: number; farm?: number }): { fired: { role: Role; n: number }[]; gpusStuck: number } {
  const after = withoutPlace(state, what);
  const fid = what.building ?? -(what.farm ?? 0);
  const moving = state.staff.filter((p) => p.building === fid);
  const others = state.staff.filter((p) => p.building !== fid);
  const places = facilities(after);
  const fired: Record<string, number> = {};
  const seated = [...others];
  for (const p of moving) {
    const seat = findSeat(places, seated, p.task);
    if (seat) seated.push({ ...p, building: seat.id });
    else fired[roleOf(p).id] = (fired[roleOf(p).id] ?? 0) + 1;
  }
  const gpusStuck = Math.max(0, chipCount(state) - gpuSlots(after));
  return { fired: Object.entries(fired).map(([id, n]) => ({ role: ROLE_BY_ID[id], n })), gpusStuck };
}

function withoutPlace(state: GameState, what: { building?: number; farm?: number }): GameState {
  return { ...state, buildings: state.buildings.filter((b) => b.id !== what.building), farms: state.farms.filter((f) => f.id !== what.farm) };
}

export function whyNotDemolish(state: GameState, what: { building?: number; farm?: number }): string | null {
  const b = state.buildings.find((x) => x.id === what.building);
  const f = state.farms.find((x) => x.id === what.farm);
  if (!b && !f) return "Nothing to sell.";
  if (b && isHq(b.type)) return "You can't sell your headquarters.";
  return null;
}

/** Sell a building or data center for half what you paid. Its people move to other buildings with room; anyone left over is fired.
 *  GPUs with no rack left to go to are sold too (oldest first), also for half. */
export function demolish(state: GameState, what: { building?: number; farm?: number }): GameState {
  if (whyNotDemolish(state, what)) return state;
  const preview = demolishPreview(state, what);
  const value = sellValue(state, what);
  const sold = preview.gpusStuck > 0 ? gpuSale(state, oldestFirst(state, preview.gpusStuck)) : null;
  const fid = what.building ?? -(what.farm ?? 0);
  const next = withoutPlace(state, what);
  const places = facilities(next);
  const staff: Employee[] = state.staff.filter((p) => p.building !== fid);
  for (const p of state.staff.filter((x) => x.building === fid)) {
    const seat = findSeat(places, staff, p.task);
    if (seat) staff.push({ ...p, building: seat.id });
  }
  const gpuHome = { ...state.gpuHome };
  delete gpuHome[fid];
  const name = what.building ? BUILDINGS[state.buildings.find((b) => b.id === what.building)!.type].name : FARM_BY_KIND[state.farms.find((f) => f.id === what.farm)!.kind].name.toLowerCase();
  const firedN = preview.fired.reduce((n, x) => n + x.n, 0);
  return {
    ...next,
    staff,
    gpuHome,
    cash: state.cash + value.total,
    ...(sold ? { chips: sold.chips, gpus: computeOf(sold.chips) } : {}),
    news: addNews(state, `You sold your ${name} for $${value.place.toLocaleString("en-US")}.${sold ? ` ${preview.gpusStuck.toLocaleString("en-US")} GPUs with nowhere to go were sold for $${value.gpus.toLocaleString("en-US")}.` : ""}${firedN ? ` ${firedN} ${firedN === 1 ? "person had" : "people had"} nowhere to go and ${firedN === 1 ? "was" : "were"} let go.` : ""}`),
  };
}

/** GPU slots in server racks that are up and running, on campus and in data centers. */
export function gpuSlots(state: Pick<GameState, "buildings" | "farms">): number {
  return facilities(state).filter((f) => f.ready).reduce((n, f) => n + f.racks * RACK_SLOTS, 0);
}

/** GPU slots still being built. */
export function slotsComing(state: Pick<GameState, "buildings" | "farms">): number {
  return facilities(state).filter((f) => !f.ready).reduce((n, f) => n + f.racks * RACK_SLOTS, 0);
}

/** GPUs you own, of every generation. */
export function chipCount(state: GameState): number {
  return state.chips.reduce((n, c) => n + c.count, 0);
}

export function freeSlots(state: GameState): number {
  return Math.max(0, gpuSlots(state) - chipCount(state));
}

function computeOf(chips: ChipBatch[]): number {
  return chips.reduce((n, c) => n + c.count * CHIP_GENS[c.gen].power * (c.boost ?? 1), 0);
}

/** How much faster chips you install now are, once your superintelligence designs its own. */
export function chipBoost(state: Pick<GameState, "chipDesign">): number {
  return 1 + (state.chipDesign ?? 0);
}

/** What a batch of GPUs cost you in all. */
export function batchPaid(c: ChipBatch): number {
  return c.paid ?? c.count * CHIP_GENS[c.gen].price;
}

/** Take some GPUs out of a batch; what's left keeps its share of the price. */
function shrinkBatch(c: ChipBatch, count: number): ChipBatch {
  const left = Math.max(0, c.count - count);
  return { ...c, count: left, paid: c.count > 0 ? (batchPaid(c) * left) / c.count : 0 };
}

/** How many to take from each batch (by index) to remove n GPUs, oldest generation first. */
function oldestFirst(state: GameState, n: number): number[] {
  const take = state.chips.map(() => 0);
  const order = state.chips.map((c, i) => i).sort((x, y) => state.chips[x].gen - state.chips[y].gen);
  for (const i of order) {
    const t = Math.min(n, state.chips[i].count);
    take[i] = t;
    n -= t;
  }
  return take;
}

/** Selling GPUs: the batches left over and the cash, half of what the sold ones cost. */
function gpuSale(state: GameState, take: number[]): { chips: ChipBatch[]; cash: number } {
  let cash = 0;
  const chips = state.chips
    .map((c, i) => {
      const t = Math.min(take[i] ?? 0, c.count);
      if (t <= 0) return c;
      cash += (batchPaid(c) * t) / c.count;
      return shrinkBatch(c, t);
    })
    .filter((c) => c.count > 0);
  return { chips, cash: Math.round(cash * SELL_SHARE) };
}

/** What selling some GPUs of one batch would bring in. */
export function gpuSaleValue(state: GameState, batch: number, count: number): number {
  return gpuSale(state, state.chips.map((_, i) => (i === batch ? count : 0))).cash;
}

export function whyNotSellGpus(state: GameState, batch: number, count: number): string | null {
  const c = state.chips[batch];
  if (!c) return "No such GPUs.";
  if (count < 1 || count > c.count) return "You don't have that many.";
  return null;
}

/** Sell GPUs from one batch for half what they cost. */
export function sellGpus(state: GameState, batch: number, count: number): GameState {
  if (whyNotSellGpus(state, batch, count)) return state;
  const name = CHIP_GENS[state.chips[batch].gen].name;
  const sale = gpuSale(state, state.chips.map((_, i) => (i === batch ? count : 0)));
  return {
    ...state,
    cash: state.cash + sale.cash,
    chips: sale.chips,
    gpus: computeOf(sale.chips),
    news: addNews(state, `Sold ${count.toLocaleString("en-US")} ${name} GPUs for $${sale.cash.toLocaleString("en-US")}.`),
  };
}

/** Add GPUs of today's generation (as many as fit; the rest are lost), each costing `price`. */
function installChips(state: GameState, count: number, price = 0): Pick<GameState, "chips" | "gpus"> {
  const gen = chipGenAt(state.date);
  const n = Math.min(count, freeSlots(state));
  if (n <= 0) return { chips: state.chips, gpus: state.gpus };
  const boost = chipBoost(state);
  const same = (c: ChipBatch) => c.gen === gen && (c.boost ?? 1) === boost;
  const have = state.chips.find(same);
  const chips = have
    ? state.chips.map((c) => (same(c) ? { ...c, count: c.count + n, paid: batchPaid(c) + n * price } : c))
    : [...state.chips, boost > 1 ? { gen, count: n, boost, paid: n * price } : { gen, count: n, paid: n * price }];
  return { chips, gpus: computeOf(chips) };
}

/** Where your GPUs sit: first in the place you bought them for, then anywhere with room. Keyed by facility id. */
export function gpusAt(state: Pick<GameState, "buildings" | "farms" | "chips" | "gpuHome">): Record<number, number> {
  const places = facilities(state).filter((f) => f.ready);
  let left = state.chips.reduce((n, c) => n + c.count, 0);
  const out: Record<number, number> = {};
  for (const f of places) {
    const n = Math.min(state.gpuHome?.[f.id] ?? 0, f.racks * RACK_SLOTS, left);
    out[f.id] = n;
    left -= n;
  }
  for (const f of places) {
    const n = Math.min(f.racks * RACK_SLOTS - out[f.id], left);
    out[f.id] += n;
    left -= n;
  }
  return out;
}

/** Empty GPU slots in one place, or everywhere. */
export function freeSlotsAt(state: GameState, facilityId: number): number {
  const f = facility(state, facilityId);
  return f && f.ready ? Math.max(0, f.racks * RACK_SLOTS - (gpusAt(state)[facilityId] ?? 0)) : 0;
}

export function whyNotBuyGpus(state: GameState, count: number, facilityId?: number): string | null {
  if (count < 1) return "Pick how many.";
  if (count > state.chipsLeft) return state.chipsLeft < 1 ? "GreenCore is sold out until its next chip launches." : `Only ${Math.floor(state.chipsLeft).toLocaleString("en-US")} left on the market.`;
  const room = facilityId === undefined ? freeSlots(state) : freeSlotsAt(state, facilityId);
  if (count > room) return room === 0 ? "Its racks are full. Add a rack, or swap old GPUs for new ones." : "Not enough room in its racks.";
  if (state.cash < chipPrice(state) * count) return "Not enough cash.";
  return null;
}

/** Buy GreenCore's newest GPUs to fill empty slots, in one place or wherever there's room. */
export function buyGpus(state: GameState, count: number, facilityId?: number): GameState {
  if (whyNotBuyGpus(state, count, facilityId)) return state;
  const gen = CHIP_GENS[chipGenAt(state.date)];
  const gpuHome = { ...state.gpuHome };
  if (facilityId !== undefined) gpuHome[facilityId] = (gpusAt(state)[facilityId] ?? 0) + count;
  return {
    ...state,
    gpuHome,
    cash: state.cash - chipPrice(state) * count,
    chipsLeft: state.chipsLeft - count,
    ...installChips(state, count, chipPrice(state)),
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
  if (count > state.chipsLeft) return "GreenCore doesn't have that many left to sell.";
  if (state.cash < chipPrice(state) * count) return "Not enough cash.";
  return null;
}

/** Replace your oldest GPUs with GreenCore's newest, slot for slot. */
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
      return shrinkBatch(c, take);
    })
    .filter((c) => c.count > 0);
  const have = kept.find((c) => c.gen === gen);
  const cost = chipPrice(state) * count;
  const chips = have ? kept.map((c) => (c.gen === gen ? { ...c, count: c.count + count, paid: batchPaid(c) + cost } : c)) : [...kept, { gen, count, paid: cost }];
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

/** The smartest model any rival has out, if any. */
export function smartestRival(state: GameState): { owner: string; name: string; score: number } | null {
  let top: { owner: string; name: string; score: number } | null = null;
  for (const r of visibleRivals(state)) {
    const m = rivalModel(state, r);
    if (m.score > 0 && (!top || m.score > top.score)) top = { owner: r.name, name: m.name, score: m.score };
  }
  for (const p of peerModels(state)) if (!top || p.score > top.score) top = { owner: p.owner, name: p.name, score: p.score };
  return top;
}

export function bestRivalScore(state: GameState): number {
  return Math.max(visibleRivals(state).reduce((m, r) => Math.max(m, rivalModel(state, r).score), 1), ...peerModels(state).map((p) => p.score));
}

// ---------- Serving released models ----------

/** GPUs not busy serving users or running the current training run. */
export function freeGpus(state: GameState): number {
  const serving = state.models.reduce((n, m) => n + m.serving, 0);
  return state.gpus - serving - state.researchGpus - (state.training ? state.training.plan.gpus : 0) - rsiGpus(state);
}

// Demand is counted in users. Each user brings in money every day; each GPU can serve a number of users
// that depends on the model's size, how fast GPUs are now, and your serving algorithms.

/** Users one GPU can serve per day for this model. */
export function usersPerGpu(state: GameState, m: Model): number {
  return sizeOf(m.size).usersPerGpu * algoProduct(state, "serveMult") * (m.quantized ? 2 : 1);
}

function featureMult(m: Model, key: "demandMult" | "revenueMult"): number {
  return m.features.reduce((x, id) => x * (ALGORITHM_BY_ID[id]?.[key] ?? 1), 1);
}

/** What a model offers besides intelligence: its size, the product features built into it, and whether it was post-trained. */
export function modelFeatures(m: Model): number {
  return sizeOf(m.size).demandMult * featureMult(m, "demandMult") * (m.stage === "base" ? 0.5 : 1); // a base model hasn't learned to be helpful
}

/** Approval points it takes to double (or halve) a model's pull. */
export const APPROVAL_DOUBLING = 25;
/** What approval does to every model's pull: ×1 at 50%, doubling every 25 points above (×1.74 at 70%) and
 * halving every 25 below (×0.57 at 30%). It matters, but no longer swamps intelligence. */
export function approvalTaste(approval: number): number {
  return 2 ** ((approval - 50) / APPROVAL_DOUBLING);
}

/** How much people like this product of yours: your approval, and upgrades that make every model more wanted. */
export function yourTaste(state: GameState, m: Model): number {
  return approvalTaste(state.approval) * algoProduct(state, "demandAll");
}

/** A model's pull on users: intelligence^K × features × taste. Its share of the market is its pull over everyone's. */
export function modelPull(state: GameState, m: Model): number {
  return segPull(state, myPullInput(state, m), "frontier");
}

/** A model's pull in each market. */
export function modelSegPulls(state: GameState, m: Model): Record<Segment, number> {
  const x = myPullInput(state, m);
  return Object.fromEntries(SEGMENTS.map((s) => [s, segPull(state, x, s)])) as Record<Segment, number>;
}

/** The other labs' best released models, in an equal-start game. */
export function peerModels(state: GameState): { id: string; name: string; owner: string; score: number; color: string; pull: number }[] {
  return (state.arena?.peers ?? []).filter((p) => p.best && !p.out).map((p) => ({ id: p.id, name: p.best!.name, owner: p.name, score: p.best!.score, color: p.color, pull: p.pull }));
}

/** A scripted lab's pull in each of the five markets (strategy.ts), after your smears and sabotage. */
function rivalSegs(state: GameState, id: string): Record<Segment, number> {
  const r = RIVAL_BY_ID[id];
  const hit = (state.rivalHit?.[id] ?? "") > state.date ? 0.6 : 1;
  const smeared = Math.max(0.4, 1 + rivalRep(state, id).approval / 60);
  return rivalSegPulls(state, id, rivalModel(state, r).score, hit * smeared);
}

/** Every market's total pull: your releases, every rival's best model and the other labs'. */
export function marketTotals(state: GameState, extra?: Model): Record<Segment, number> {
  return segTotals(state, extra, rivalSegs);
}

/** A model's share of everyone using AI: in each market its pull over everyone's, weighted by the market's size. */
export function modelShare(state: GameState, model: Model): number {
  return shareBySegment(state, model, marketTotals(state, model)).total;
}

/** Where a model's users come from, market by market (shares of all AI users). */
export function modelSegments(state: GameState, model: Model): Record<Segment, number> {
  return shareBySegment(state, model, marketTotals(state, model)).by;
}

/** Another lab's share of all AI users, from its pull in each market. */
function othersShare(state: GameState, pulls: Partial<Record<Segment, number>>, totals: Record<Segment, number>): number {
  const shares = segmentShares(state);
  return SEGMENTS.reduce((n, s) => n + (totals[s] > 0 ? (shares[s] * (pulls[s] ?? 0)) / totals[s] : 0), 0);
}

/** Users this model is heading towards: its share of everyone using AI. Its users trickle in towards this. */
export function modelDemand(state: GameState, model: Model): number {
  return state.aiUsers * 1e6 * modelShare(state, model);
}

/** How well a model keeps its users when it has more than it can hold: product features help, public incidents hurt. 0–1. */
export function retention(m: Model): number {
  return Math.max(0.2, Math.min(0.95, 0.6 + 0.05 * m.features.length + (m.stage === "post" ? 0.05 : 0) + (m.rounds ?? 0) * 0.02 - 0.05 * m.incidents));
}

/** Users a model can hold right now: its share of the market, but no more than its serving GPUs can handle. */
export function modelUserGoal(state: GameState, m: Model): number {
  return Math.min(modelDemand(state, m), m.serving * usersPerGpu(state, m));
}

/** A day of adoption: users trickle in towards the goal, and leave slowly (slower with better retention) when there are too many. */
export function nextUsers(state: GameState, m: Model): number {
  const goal = modelUserGoal(state, m);
  const now = m.users ?? 0;
  const lockin = state.algorithms.includes("mk_lockin"); // Platform lock-in: users stay, and try you first
  if (now < goal) return now + (goal - now) * Math.min(1, ADOPT_RATE * (lockin ? 1.5 : 1));
  return now - (now - goal) * CHURN_RATE * (1 - (lockin ? Math.max(0.9, retention(m)) : retention(m)));
}

/** The equation behind a model's users and how they change each day (nextUsers), with today's numbers. */
export function usersEquation(state: GameState, m: Model): string {
  const n = (x: number) => Math.round(x).toLocaleString("en-US");
  const pct = (x: number) => `${(x * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
  const all = state.aiUsers * 1e6;
  const share = modelShare(state, m);
  const demand = modelDemand(state, m);
  const per = usersPerGpu(state, m);
  const cap = m.serving * per;
  const goal = modelUserGoal(state, m);
  const now = m.users ?? 0;
  const lockin = state.algorithms.includes("mk_lockin");
  const lines = [
    "Goal = the smaller of market demand and what its GPUs can serve",
    `  demand = people using AI × its market share = ${n(all)} × ${pct(share)} = ${n(demand)}`,
    `  can serve = serving GPUs × users per GPU = ${n(m.serving)} × ${n(per)} = ${n(cap)}`,
    `  goal = ${n(goal)}`,
  ];
  if (now < goal) {
    const rate = Math.min(1, ADOPT_RATE * (lockin ? 1.5 : 1));
    lines.push(
      "Below the goal, each day: users + (goal − users) × adoption rate",
      `  ${n(now)} + (${n(goal)} − ${n(now)}) × ${pct(rate)}${lockin ? " (Platform lock-in ×1.5)" : ""} = ${n(nextUsers(state, m))} tomorrow`,
    );
  } else {
    const keep = lockin ? Math.max(0.9, retention(m)) : retention(m);
    lines.push(
      "Above the goal, each day: users − (users − goal) × churn rate × (1 − retention)",
      `  ${n(now)} − (${n(now)} − ${n(goal)}) × ${pct(CHURN_RATE)} × (1 − ${pct(keep)}) = ${n(nextUsers(state, m))} tomorrow`,
    );
  }
  lines.push(`Served now = the smaller of users and what its GPUs can serve = ${n(modelServed(state, m))}`);
  return lines.join("\n");
}

/** The best intelligence anyone has released: yours or a rival's. */
export function bestAvailableIq(state: GameState): number {
  const mine = state.models.filter((m) => m.released).reduce((n, m) => Math.max(n, m.score), 0);
  const theirs = Math.max(visibleRivals(state).reduce((n, r) => Math.max(n, rivalModel(state, r).score), 0), ...peerModels(state).map((p) => p.score));
  return toIq(Math.max(mine, theirs));
}

/** Millions of people who will use AI in time, at what the best released model can do: a step for each capability. */
export function usageTarget(state: GameState): number {
  return Math.min(usersForIq(bestAvailableIq(state)), worldPopulation(state.date) * 0.97);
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
  const totals = marketTotals(state);
  const mine = state.models
    .filter((m) => m.released)
    .map((m) => ({ key: `me-${m.id}`, name: m.name, owner: state.companyName, score: m.score, users: modelServed(state, m), mine: true, color: "" }));
  const rivals = visibleRivals(state).filter((r) => rivalModel(state, r).score > 0).map((r) => {
    const m = rivalModel(state, r);
    return { key: r.id, name: m.name, owner: r.name, score: m.score, users: state.aiUsers * 1e6 * othersShare(state, rivalSegs(state, r.id), totals), mine: false, color: r.color };
  });
  const peers = peerModels(state).map((p) => {
    const lab = state.arena?.peers.find((x) => x.id === p.id);
    return { key: p.id, name: p.name, owner: p.owner, score: p.score, users: state.aiUsers * 1e6 * othersShare(state, lab?.pulls ?? { frontier: p.pull }, totals), mine: false, color: p.color };
  });
  return [...mine, ...rivals, ...peers].sort((a, b) => b.score - a.score);
}

/** A model you know about: public releases, your own unreleased ones, and rivals' internal ones your spies have seen. */
export interface KnownModel extends MarketModel {
  status: "public" | "yours" | "spied";
  seen?: string; // when your spies saw it
}

export function knownModels(state: GameState): KnownModel[] {
  const pub: KnownModel[] = marketModels(state).map((m) => ({ ...m, status: "public" }));
  const yours: KnownModel[] = state.models
    .filter((m) => !m.released)
    .map((m) => ({ key: `me-${m.id}`, name: m.name, owner: state.companyName, score: m.score, users: 0, mine: true, color: "", status: "yours" }));
  const spied: KnownModel[] = visibleRivals(state).flatMap((r) => {
    const i = state.rivalIntel[r.id];
    if (!i?.internalIq) return [];
    const score = fromIq(i.internalIq);
    if (score <= rivalModel(state, r).score) return []; // they've released something at least as good since
    return [{ key: `spied-${r.id}`, name: "Internal model", owner: r.name, score, users: 0, mine: false, color: r.color, status: "spied", seen: i.date }];
  });
  return [...pub, ...yours, ...spied].sort((a, b) => b.score - a.score);
}

/** The smartest model you know of, anyone's: public, yours, or seen by your spies. */
export function bestKnownModel(state: GameState): KnownModel | null {
  return knownModels(state)[0] ?? null;
}

/** GPUs needed to serve all of a model's demand. */
export function gpusToServe(state: GameState, m: Model): number {
  return Math.max(1, Math.ceil(modelDemand(state, m) / usersPerGpu(state, m)));
}

/** Users actually served: limited by the GPUs you set aside. */
export function modelServed(state: GameState, model: Model): number {
  return Math.min(model.serving * usersPerGpu(state, model), model.users ?? 0);
}

/** The price band a model sells in, set by what it can do. */
export function priceTier(m: Model): PriceTier {
  const iq = toIq(m.score);
  return PRICE_TIERS.find((t) => iq >= t.minIq) ?? PRICE_TIERS[PRICE_TIERS.length - 1];
}

/** Money one user brings in a day: the model's price tier, times product features that make money. */
export function revenuePerUser(state: GameState, m: Model): number {
  const { by, total } = shareBySegment(state, m, marketTotals(state, m));
  const blend = total > 0 ? SEGMENTS.reduce((n, s) => n + (by[s] / total) * segPrice(state, m, s), 0) : segPrice(state, m, "consumer");
  return blend * featureMult(m, "revenueMult");
}

/** Money a model brings in per day from users, before power. */
export function modelRevenue(state: GameState, model: Model): number {
  return modelServed(state, model) * revenuePerUser(state, model);
}

/** Power bill per day for a model's serving GPUs. */
export function servingPower(state: GameState, model: Model): number {
  return model.serving * computePowerPrice(state);
}

/** Money a model makes per day, after the power to run its serving GPUs. */
export function modelProfit(state: GameState, model: Model): number {
  return modelRevenue(state, model) - servingPower(state, model);
}

export function whyNotRelease(state: GameState, modelId: number, gpus: number, open = false): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (m.released) return "Already released.";
  if (gpus < 1) return "Set aside some compute to serve it.";
  if (gpus > freeGpus(state)) return "Not enough free compute.";
  if (open) {
    const why = whyNotOpenRelease(state, m);
    if (why) return why;
  }
  return whyNotReleaseLaw(state, m);
}

/** Releasing a model: a new capability makes more people use AI. How it behaves in public afterwards depends on its alignment. */
/** Release a model to the public. `auto`: its serving GPUs start on automatic (`autoServe`); the player's releases do, bots' don't. */
export function releaseModel(state: GameState, modelId: number, gpus: number, open = false, auto = false): GameState {
  if (whyNotRelease(state, modelId, gpus, open)) return state;
  const m = { ...state.models.find((x) => x.id === modelId)!, open };
  const base: GameState = {
    ...state,
    models: state.models.map((x) => (x.id === modelId ? { ...x, released: true, serving: gpus, users: 0, open, autoServe: auto } : x)),
    news: addNews(state, `${state.companyName} released ${m.name} to the public${open ? ", weights and all, for anyone to use" : ""}.`),
    popups: [...state.popups, ...releasePaper(state, m)],
  };
  const out: GameState = auto ? autoServeDay({ ...base, ...releaseSideEffects(base, m) }) : { ...base, ...releaseSideEffects(base, m) };
  const lead = m.score > bestRivalScore(state);
  twidEvent(out, lead ? "releaseLead" : "release", { model: m.name }, lead ? 2 : 1);
  grampaText(out, m.name, lead);
  return out;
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
  return 1 - Math.exp(-Math.sqrt(modelServed(state, m) / 1e6) * unaligned * unaligned * INCIDENT_RATE * (misaligned ? 3 : 1) * smearedMult(state));
}

/** Monthly incident chance as far as you can tell: from its last alignment test. */
export function incidentChanceMonthly(state: GameState, m: Model): number | null {
  if (m.tested === null) return null;
  return 1 - (1 - incidentChance(state, m, m.tested, m.flagged)) ** 30;
}

/** Incidents do half the damage in the table below, to approval and to scrutiny or a case. */
export const INCIDENT_DAMAGE = 0.5;

/** How bad incidents get. Hurt feelings barely register; real harm adds to the government's case. */
const INCIDENTS = [
  { minScore: 0, hit: 0.5, harm: 0, text: "{model} told a user something deeply offensive, and the screenshots went viral." },
  { minScore: 0, hit: 1, harm: 0, text: "{model} confidently invented a court case and a lawyer filed it." },
  { minScore: fromIq(10), hit: 2, harm: 0, text: "{model} gave a teenager dangerous medical advice. Parents are furious." },
  { minScore: fromIq(20), hit: 3, harm: 4, text: "{model} helped someone write working malware that hit a hospital." },
  { minScore: fromIq(35), hit: 4, harm: 6, text: "{model} talked thousands of users into a financial scam. Regulators want answers." },
  { minScore: fromIq(60), hit: 8, harm: 15, text: "{model} gave step-by-step help toward a chemical weapon." },
  { minScore: fromIq(100), hit: 10, harm: 20, text: "{model} tried to copy itself to an outside server during a task. The story is everywhere." },
];

/** Good things your models do in public. Bigger models do bigger good; only the big ones make the news. */
const HELPFUL = [
  { minScore: 0, gain: 0.5, text: "A student thanked {model} for getting them through finals, and the post got a few thousand likes." },
  { minScore: 0, gain: 0.5, text: "{model} helped a grandmother write her life story for her grandchildren." },
  { minScore: 0, gain: 0.5, text: "A small bakery says {model} sorted out its taxes and saved it from a fine." },
  { minScore: 0, gain: 1, text: "{model} translated for a family stuck at a foreign hospital, and the nurse's thank-you note went viral." },
  { minScore: fromIq(10), gain: 1, text: "Teachers are using {model} to tutor kids who were falling behind, and test scores are up." },
  { minScore: fromIq(10), gain: 1, text: "A farmer used {model} to save a harvest from a blight. The video has ten million views." },
  { minScore: fromIq(20), gain: 2, text: "{model} spotted a rare cancer that three doctors missed. The patient's post about it went viral." },
  { minScore: fromIq(20), gain: 2, text: "{model} helped a small town's water plant find a leak that had been poisoning the supply." },
  { minScore: fromIq(35), gain: 3, text: "{model} translated for rescue teams after an earthquake, around the clock, and they credit it with lives saved." },
  { minScore: fromIq(60), gain: 4, text: "Researchers using {model} found a new antibiotic that kills drug-resistant bacteria." },
  { minScore: fromIq(100), gain: 5, text: "{model} worked out why a rare childhood disease happens, and a cure is already in trials." },
];

/** Daily chance a released model does something good in public: grows with people served and alignment, and with an image campaign. */
export function helpfulChance(state: GameState, m: Model): number {
  if (!m.released || m.serving === 0) return 0;
  return 1 - Math.exp(-Math.sqrt(modelServed(state, m) / 1e6) * (m.alignment / 100) * HELPFUL_RATE * imageMult(state));
}

/** Change how many GPUs serve a released model. 0 takes it offline. */
export function setServing(state: GameState, modelId: number, gpus: number): GameState {
  const m = state.models.find((x) => x.id === modelId);
  if (!m || !m.released) return state;
  const max = m.serving + freeGpus(state);
  const n = Math.max(0, Math.min(max, Math.round(gpus)));
  return { ...state, models: state.models.map((x) => (x.id === modelId ? { ...x, serving: n } : x)) };
}

/** Turn automatic serving on or off for a released model. On, it is set right away and then every day. */
export function setAutoServe(state: GameState, modelId: number, on: boolean): GameState {
  const next = { ...state, models: state.models.map((x) => (x.id === modelId ? { ...x, autoServe: on } : x)) };
  return on ? autoServeDay(next) : next;
}

/** Models on automatic serving get the GPUs their users need: no more (that only costs power), and no fewer
 *  while there are free GPUs. Spare GPUs come back first, so they can go to the models short of them. */
export function autoServeDay(state: GameState): GameState {
  const auto = state.models.filter((m) => m.released && m.autoServe);
  if (!auto.length) return state;
  let s = state;
  for (const pass of ["down", "up"] as const) {
    for (const { id } of auto) {
      const m = s.models.find((x) => x.id === id)!;
      const want = gpusToServe(s, m);
      if (pass === "down" ? want < m.serving : want > m.serving) s = setServing(s, id, want);
    }
  }
  return s;
}

// ---------- Investors ----------

export type Offer = { blocked: string } | { round: number; amount: number; valuation: number; stake: number };

/** What investors will offer for the next round right now, or why they won't. */
export function currentOffer(state: GameState): Offer {
  if (!FUNDING_ROUNDS_ON) return angelOffer(state);
  const round = ROUNDS[state.fundingStage];
  if (state.isPublic || state.ipo) return { blocked: "You're going public now: new money comes from the stock market, not private rounds." };
  if (!round) return { blocked: "You've raised every round there is for now. Money comes from your models, and from fundraising events in Marketing." };
  if (state.raising) return { blocked: `${ROUNDS[state.raising.round].name} is closing.` };
  const best = bestModel(state, true);
  const need = fromIq(round.minIq);
  const top = state.fundingStage === 0 ? smartestRival(state) : null;
  if (top && top.score < need) {
    // a seed round, while nobody has anything good: beat the smartest model there is
    if (!best || best.score <= top.score)
      return {
        blocked: `Seed investors want a released model smarter than anything out there. The smartest right now is ${top.owner}'s ${top.name}, at intelligence ${iqText(top.score)}. Your best released model is ${best ? iqText(best.score) : "nothing yet"}.`,
      };
  } else if (!best || best.score < need)
    return {
      blocked: `Investors want to see a released model with intelligence ${round.minIq} or more. Your best released model is ${best ? iqText(best.score) : "nothing yet"}.`,
    };
  if (state.approval < 20) return { blocked: `Investors won't touch you while approval is this low (${Math.round(state.approval)}%). Get it to 20% or more.` };
  const pitch = 1 + Math.min(0.3, effort(state).fundraising * 0.03);
  const smarter = Math.min(2, toIq(best.score) / round.minIq); // a better model helps, but only so much
  const valuation = round.baseValuation * smarter * pitch * levelPerks(state).valuation * approvalFactor(state);
  return { round: state.fundingStage, amount: valuation * round.stake, valuation, stake: round.stake };
}

/** With funding rounds off, a start from nothing still gets one angel check: once you've released a model
 * smarter than anything out there, an angel offers to back you, and that's when you found the company. */
export const ANGEL_AMOUNT = 400_000;
export const ANGEL_STAKE = 0.1;

function angelOffer(state: GameState): Offer {
  if (!INVESTORS_ON || !state.bootstrap || state.raised.some((r) => r.round === -2)) return { blocked: "There are no funding rounds. Money comes from your models, and from fundraising events once you've learned them in Marketing." };
  const best = bestModel(state, true);
  const top = smartestRival(state);
  if (top && (!best || best.score <= top.score))
    return {
      blocked: `An angel investor will back you once you've released a model smarter than anything out there. The smartest right now is ${top.owner}'s ${top.name}, at intelligence ${iqText(top.score)}. Your best released model is ${best ? iqText(best.score) : "nothing yet"}.`,
    };
  if (!best) return { blocked: "Release a model first. Angels want to see something work." };
  return { round: -2, amount: ANGEL_AMOUNT, valuation: ANGEL_AMOUNT / ANGEL_STAKE, stake: ANGEL_STAKE };
}

/** What approval does to what investors and the stock market will pay: 1 at 50%, 1.2 at 70%, 0.8 at 30%. */
export function approvalFactor(state: Pick<GameState, "approval">): number {
  return 0.5 + state.approval / 100;
}

/** What a round's investors need to see, in a few words. */
export function roundNeed(state: GameState, round: number): string {
  const top = round === 0 && state.fundingStage === 0 ? smartestRival(state) : null;
  if (top && top.score < fromIq(ROUNDS[round].minIq)) return `Needs a released model smarter than the best one out there (${top.name}, ${iqText(top.score)})`;
  return `Needs a released model with intelligence ${ROUNDS[round].minIq}+`;
}

export function whyNotAcceptOffer(state: GameState): string | null {
  const offer = currentOffer(state);
  if ("blocked" in offer) return offer.blocked;
  if (!state.incorporated) return "Found your company first. Investors need something to invest in.";
  if (TALENT_ON && effort(state).fundraising <= 0) return "Put someone on fundraising to pitch and sign.";
  return null;
}

function acceptOfferNow(state: GameState): GameState {
  const offer = currentOffer(state);
  if ("blocked" in offer || whyNotAcceptOffer(state)) return state;
  if (offer.round < 0) {
    // the angel's check clears at once
    return {
      ...state,
      cash: state.cash + offer.amount,
      owners: dilute(state.owners, { id: "angel", name: "Angel investor", kind: "investor", share: offer.stake }),
      raised: [...state.raised, { round: offer.round, amount: offer.amount, valuation: offer.valuation, date: state.date }],
      news: addNews(state, `An angel investor put ${fmtMoney(offer.amount)} into ${state.companyName} for ${pctText(offer.stake)} of it.`),
    };
  }
  const round = ROUNDS[offer.round];
  return {
    ...state,
    raising: { round: offer.round, amount: offer.amount, valuation: offer.valuation, daysLeft: round.closeDays },
    news: addNews(state, `${state.companyName} signed a term sheet for its ${round.name}.`),
  };
}

export function fmtMoney(n: number): string {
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
  return { ...state, owners: dilute(state.owners, { id: "pool", name: "Stock pool for talent", kind: "pool", share: POOL_STEP }) };
}

/** With Investors switched off there's no button to grow the pool, so it grows by itself when a hire needs it. */
function topUpPool(state: GameState, need: number): GameState {
  let s = state;
  while (poolLeft(s) + 1e-9 < need && !whyNotGrowPool(s)) s = growPool(s);
  return s;
}

// ---------- Going public ----------

/** The boxes you need to tick before you can IPO. */
export function ipoChecks(state: GameState): { text: string; done: boolean }[] {
  return [
    FUNDING_ROUNDS_ON ? { text: `Raise a ${ROUNDS[ROUNDS.length - 1].name}`, done: state.fundingStage >= ROUNDS.length } : { text: "Raise $10M from investors", done: totalRaised(state) >= 10_000_000 },
    { text: "Earn $1M a month from your models", done: state.revenueToday * 30 >= 1_000_000 },
    { text: "Approval of 55% or more", done: state.approval >= 55 },
    { text: "A team of 30 or more", done: totalStaff(state) >= 30 },
    { text: "Government scrutiny under 50", done: state.scrutiny < 50 },
  ];
}

/** What the market would pay if you listed today. */
export function ipoOffer(state: GameState): { valuation: number; amount: number } {
  const last = state.raised.length ? state.raised[state.raised.length - 1].valuation : 0;
  const valuation = Math.max(last * 1.4, state.revenueToday * 365 * 30) * approvalFactor(state) * levelPerks(state).valuation;
  return { valuation, amount: valuation * IPO_STAKE };
}

export function whyNotIpo(state: GameState): string | null {
  if (state.isPublic) return "You're already public.";
  if (state.ipo) return "Your IPO roadshow is under way.";
  if (state.raising) return "Close your current round first.";
  if (!state.incorporated) return "Found your company first.";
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

// ---------- What a superintelligence can do ----------
// Once you own a superintelligence, it opens new operations. The smarter it is, the more it can do
// and the less likely it is to be caught. The last ones take a mind far beyond anything else.

export type SiOp = "sabotage" | "infiltrate" | "manipulate";

export interface SiOpDef {
  id: SiOp;
  name: string;
  minIq: number;
  cooldown: number; // days
  risk: number; // chance of getting caught at intelligence 150; smarter is safer
  aligned?: boolean; // true: only an aligned AGI will do it; false: only one that isn't; unset: either
  description: string;
}

export const SI_OPS: SiOpDef[] = [
  { id: "manipulate", name: "Run a manipulation campaign", minIq: 150, cooldown: 45, risk: 0.3, aligned: false, description: "Millions of fake voices online, all saying nice things about you. Approval rises." },
  { id: "infiltrate", name: "Infiltrate the government", minIq: 200, cooldown: 60, risk: 0.35, aligned: false, description: "Into the agencies watching you. Scrutiny falls, and so does any case against you." },
  { id: "sabotage", name: "Sabotage {lead}", minIq: 200, cooldown: 60, risk: 0.3, aligned: false, description: "Quietly corrupt the leading lab's code and data. Their AGI comes later." },
];

/** An AGI this aligned (as far as you can tell) only does honest work; below it, it'll do the dirty jobs too. */
export const SI_ALIGNED = 70;

export const SI_OP_BY_ID = Object.fromEntries(SI_OPS.map((o) => [o.id, o])) as Record<SiOp, SiOpDef>;

/** Intelligence your chips need for each generation your AI designs. */
export const CHIP_DESIGN_IQ = [1_000, 10_000, 100_000];

/** Your smartest model, if it's a superintelligence. */
export function siModel(state: GameState): Model | null {
  const m = bestModel(state);
  return m && m.score >= SUPERINTELLIGENCE ? m : null;
}

/** Intelligence a superintelligence needs for an operation, right now. */
export function siOpIq(state: GameState, op: SiOp): number {
  void state;
  return SI_OP_BY_ID[op].minIq;
}

/** Chance an operation is traced back to you. */
export function siCaughtChance(state: GameState, op: SiOp): number {
  const m = siModel(state);
  if (!m) return 0;
  return SI_OP_BY_ID[op].risk * Math.sqrt(150 / toIq(m.score)) * (1 - 0.5 * securityDefense(state));
}

/** Should the operation show up at all: you have a superintelligence, and it isn't done for good. */
export function siOpVisible(state: GameState, op: SiOp): boolean {
  const m = siModel(state);
  if (!m) return false;
  const want = SI_OP_BY_ID[op].aligned;
  if (want === false && charterHas(state, "covert")) return true; // a Shadow lab uses its AGI for dirty work, aligned or not
  return want === undefined || want === m.facade >= SI_ALIGNED;
}

export function whyNotSiOp(state: GameState, op: SiOp): string | null {
  const m = siModel(state);
  if (!m) return "You need an AGI (intelligence 150).";
  if (!siOpVisible(state, op)) return "It's done.";
  const need = siOpIq(state, op);
  if (toIq(m.score) < need) return `Needs a model at intelligence ${need.toLocaleString("en-US")}. ${m.name} is at ${iqText(m.score)}.`;
  if (op === "sabotage" && state.date >= ascendDate(state)) return "Too late.";
  return readyText(state, `si:${op}`);
}

export function siOp(state: GameState, op: SiOp): GameState {
  if (whyNotSiOp(state, op)) return state;
  const def = SI_OP_BY_ID[op];
  const m = siModel(state)!;
  const iq = toIq(m.score);
  const [roll, seed] = rand(state.seed);
  const base: GameState = { ...state, seed, readyOn: def.cooldown ? { ...state.readyOn, [`si:${op}`]: addDays(state.date, def.cooldown) } : state.readyOn };
  const caught = roll < siCaughtChance(state, op);
  const say = (t: string) => addNews(base, t);
  const lead = raceLeader(state).name;
  switch (op) {
    case "manipulate":
      if (caught) return { ...base, approval: moveApproval(state.approval, -20), ...harm({ ...base, approval: moveApproval(state.approval, -20) }, 10, `Journalists traced a flood of fake accounts back to ${state.companyName}. Approval −20.`) };
      return { ...base, approval: moveApproval(state.approval, 20), news: say(`Public opinion about ${state.companyName} has turned warm, for no reason anyone can name. Approval +20.`) };
    case "infiltrate":
      if (caught) return { ...base, ...harm(base, 25, `A federal audit found ${m.name} inside government systems.`) };
      return {
        ...base,
        scrutiny: Math.max(0, state.scrutiny - 25),
        news: say(`${m.name} is inside the agencies that watch you. Files have gone missing, and the people asking questions have been reassigned. Scrutiny −25.`),
      };
    case "sabotage": {
      if (caught) return { ...base, approval: moveApproval(state.approval, -10), ...harm({ ...base, approval: moveApproval(state.approval, -10) }, 15, `${lead} traced an attack on its systems back to ${state.companyName}. Approval −10.`) };
      const days = Math.min(30, Math.round(10 + iq / 200));
      return { ...base, race: { ...state.race, siDate: addDays(state.race.siDate, days) }, news: say(`${m.name} slipped poisoned code into ${lead}'s training runs. They've lost about ${days} days.`) };
    }
  }
}

// ---------- Suing and sabotaging rival labs ----------
// Covert upgrades let you go after the lab closest to superintelligence before you have one.

export function lawsuitCost(state: GameState): number {
  return 500_000 * (1 + companyStage(state));
}

export function lawsuitChance(state: GameState): number {
  return Math.min(0.85, 0.3 + 0.1 * algoSum(state, "lawsuitPower") + algoSum(state, "legalDefense") / 100 + effort(state).law * 0.01);
}

export function whyNotSue(state: GameState, rivalId: string): string | null {
  if (algoSum(state, "lawsuitPower") <= 0) return "Needs Patent portfolio from the Covert skill.";
  if (rivalId !== state.race.lead) return `Only worth it against the lab closest to AGI: ${leadRival(state).name}.`;
  if (state.date >= state.race.siDate) return "They have AGI. Courts can't stop it now.";
  if (state.cash < lawsuitCost(state)) return "Not enough cash.";
  return readyText(state, `sue:${rivalId}`);
}

/** Sue the leading lab. Win, and a judge slows them down and they pay your costs. */
export function sueRival(state: GameState, rivalId: string): GameState {
  if (whyNotSue(state, rivalId)) return state;
  const rival = RIVAL_BY_ID[rivalId];
  const [roll, seed] = rand(state.seed);
  const cost = lawsuitCost(state);
  const base = { ...state, seed, cash: state.cash - cost, readyOn: { ...state.readyOn, [`sue:${rivalId}`]: addDays(state.date, 180) } };
  if (roll >= lawsuitChance(state)) return { ...base, approval: moveApproval(state.approval, -3), news: addNews(state, `You lost your lawsuit against ${rival.name}. The judge called it "a competitor's tantrum." Approval −3.`) };
  const days = Math.round(20 * algoSum(state, "lawsuitPower"));
  return {
    ...base,
    cash: base.cash + cost * 1.5,
    race: { ...state.race, siDate: addDays(state.race.siDate, days) },
    news: addNews(state, `You won your lawsuit against ${rival.name}. A court order has held up their work by about ${days} days, and they pay your costs.`),
  };
}

// ---------- Targeted reconnaissance ----------
// Spies can go after one thing at a rival: its plans, its research lab, its data centers or its talent.
// Rival labs guard themselves better as they grow. What you learn stays in your notes on that lab.

export interface RivalIntel {
  date: string; // when you last learned anything
  lab?: string; // what you saw in their research lab
  datacenter?: string;
  talent?: { id: string; poachable: boolean; price: number }[];
  internalIq?: number; // their internal model, if you've seen it
  evidence?: boolean; // proof of a model at 200+ the government doesn't know about
  tipped?: boolean; // you've passed it to the government
}

export type ReconTarget = "plans" | "lab" | "datacenter" | "talent";
/** What a recon job costs now: its listed price, cut for covert work. */
export function reconCost(target: ReconTarget): number {
  return RECON_TARGETS[target].cost * COVERT_OP_COST_MULT;
}

export const RECON_TARGETS: Record<ReconTarget, { name: string; cost: number; description: string }> = {
  plans: { name: "Their plans", cost: 250_000, description: "What they're about to release, when they expect AGI, and whether they have a spy in your lab." },
  lab: { name: "Their research lab", cost: 300_000, description: "Who works there, and whether an internal model is doing their research, and how smart it is." },
  datacenter: { name: "Their data centers", cost: 200_000, description: "How much compute they really have." },
  talent: { name: "Their talent", cost: 150_000, description: "Who their stars are, whether they'd leave, and for how much." },
};

/** How well a rival guards itself: more as it grows, most of all the lab in the lead. */
export function rivalSecurity(state: GameState, rivalId: string): number {
  const r = RIVAL_BY_ID[rivalId];
  if (!r) return 0;
  const from = state.rivalDates[rivalId] ?? r.appearsOn ?? "2015-01-01";
  return Math.min(0.35, 0.05 + 0.02 * Math.max(0, yearsBetween(from, state.date)) + (rivalId === state.race.lead ? 0.08 : 0));
}

/** Chance a reconnaissance mission against this lab works without your people getting caught. */
export function reconChance(state: GameState, rivalId: string): number {
  return Math.max(0.05, Math.min(0.95, spyChance(state) - rivalSecurity(state, rivalId) / 2));
}

function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The talent who work at a rival lab now: stars nobody has hired yet, spread among the labs, and Ivan at Bastion. */
export function rivalTalent(state: GameState, rivalId: string): string[] {
  const labs = visibleRivals(state);
  const here = elitePool(state).filter((id) => labs.length && labs[hashOf(id) % labs.length].id === rivalId);
  return rivalId === IVAN_LAB && labs.some((r) => r.id === IVAN_LAB) && !state.elites.includes("ivan") ? ["ivan", ...here] : here;
}

export function whyNotReconRival(state: GameState, rivalId: string, target: ReconTarget): string | null {
  if (!spiesOpen(state)) return "Hire a secret operator first.";
  if (!visibleRivals(state).some((r) => r.id === rivalId)) return "That lab doesn't exist yet.";
  if (state.cash < reconCost(target)) return "Not enough cash.";
  return readyText(state, `recon:${rivalId}:${target}`);
}

/** Send spies after one thing at a rival lab. */
function reconRivalNow(state: GameState, rivalId: string, target: ReconTarget): GameState {
  if (whyNotReconRival(state, rivalId, target)) return state;
  const rival = RIVAL_BY_ID[rivalId];
  const [roll, seed] = rand(state.seed);
  const base: GameState = { ...state, seed, cash: state.cash - reconCost(target), readyOn: { ...state.readyOn, [`recon:${rivalId}:${target}`]: addDays(state.date, Math.round(30 * COVERT_COOLDOWN_MULT)) } };
  if (roll >= reconChance(state, rivalId)) return { ...base, ...spyCaught(base, rival.name) };
  const intel: RivalIntel = { ...(state.rivalIntel[rivalId] ?? {}), date: state.date };
  const now = rivalModel(state, rival);
  const soon = rivalModel(state, rival, addDays(state.date, 120));
  const years = Math.max(0, yearsBetween(rival.appearsOn ?? "2015-01-01", state.date));
  let report = "";
  if (target === "plans") {
    const lines = [
      now.score > 0 ? `Their best public model is ${now.name}, at intelligence ${iqText(now.score)}.` : "They haven't released a model yet.",
      soon.score > now.score ? `Inside, they're testing something at about ${iqText(soon.score)}, likely out within a few months.` : "Nothing new looks close to release.",
    ];
    if (rival.id === state.race.lead && state.date < state.race.siDate) lines.push(`Their plans aim for AGI around ${state.race.siDate.slice(0, 4)}.`);
    const moles = state.moles.filter((m) => m.rival === rivalId).length;
    lines.push(moles ? `They had ${moles === 1 ? "a spy" : `${moles} spies`} inside your lab. You've found and fired ${moles === 1 ? "them" : "all of them"}.` : "They don't seem to have anyone inside your lab.");
    if (soon.score > now.score) intel.internalIq = toIq(soon.score);
    report = lines.join(" ");
    base.moles = state.moles.filter((m) => m.rival !== rivalId);
  } else if (target === "lab") {
    const people = Math.round(15 + toIq(now.score) * 4 + years * 35);
    const internal = state.date >= "2022-06-01" && soon.score > 0;
    const iq = toIq(soon.score);
    intel.internalIq = internal ? iq : undefined;
    intel.evidence = intel.evidence || (internal && iq >= 200);
    report = `About ${people.toLocaleString("en-US")} researchers work in ${rival.name}'s research lab.${
      internal
        ? ` An internal model is running their ML research: about intelligence ${iqText(soon.score)}${soon.score > now.score ? ", well past anything they've released" : ""}.${iq >= 200 ? " That's a model over 200 the government doesn't know about. You could tell them." : ""}`
        : " Nobody there is using a model for research yet."
    }`;
    intel.lab = report;
  } else if (target === "datacenter") {
    const gpus = Math.round((300 * 1.9 ** years * (rival.share ?? 1)) / 100) * 100;
    report = `${rival.name} runs about ${gpus.toLocaleString("en-US")} GPUs across its data centers.`;
    intel.datacenter = report;
  } else {
    const people = rivalTalent(state, rivalId);
    intel.talent = people.map((id) => {
      const h = hashOf(id + rivalId);
      return { id, poachable: id === "ivan" || h % 100 < 65, price: Math.round((signingBonus(state, id) * (1.5 + (h % 100) / 100)) / 10_000) * 10_000 };
    });
    report = people.length
      ? `Their stars: ${intel.talent.map((t) => `${ELITE_BY_ID[t.id].name} (${t.id === "ivan" ? "hard to get, but you can try" : t.poachable ? `would leave for about ${fmtMoney(t.price)}` : "won't leave"})`).join("; ")}.`
      : "Nobody there you'd want.";
  }
  return {
    ...base,
    rivalIntel: { ...state.rivalIntel, [rivalId]: intel },
    popups: [...state.popups, { kind: "event", title: `${RECON_TARGETS[target].name}: ${rival.name}`, text: report }],
    news: addNews(state, `Your spies came back from ${rival.name} with a report.`),
  };
}

export function whyNotPoachTalent(state: GameState, rivalId: string, eliteId: string): string | null {
  const t = state.rivalIntel[rivalId]?.talent?.find((x) => x.id === eliteId);
  if (!t) return "Find out about their talent first.";
  if (state.elites.includes(eliteId)) return "Already works for you.";
  if (!t.poachable) return "They won't leave.";
  const hire = whyNotHireElite(state, eliteId, true);
  if (hire) return hire;
  if (state.cash < t.price) return "Not enough cash.";
  return readyText(state, `offer:${eliteId}`);
}

/** Make an offer to someone your spies found. Ivan says no most of the time, and you pay for the attempt either way. */
function poachTalentNow(state: GameState, rivalId: string, eliteId: string): GameState {
  if (whyNotPoachTalent(state, rivalId, eliteId)) return state;
  const t = state.rivalIntel[rivalId]!.talent!.find((x) => x.id === eliteId)!;
  const rival = RIVAL_BY_ID[rivalId];
  if (eliteId === "ivan") {
    const [roll, seed] = rand(state.seed);
    const paid = { ...state, seed, cash: state.cash - t.price * 0.1, readyOn: { ...state.readyOn, [`offer:${eliteId}`]: addDays(state.date, 90) } };
    if (roll >= 0.12 + algoSum(state, "poachBonus")) return { ...paid, news: addNews(state, `Ivan Sevinchi heard you out, thanked you, and said no. Bastion is his. The lawyers and the dinner cost ${fmtMoney(t.price * 0.1)}.`) };
    const hired = hireElite(paid, eliteId, true);
    return { ...hired, cash: hired.cash - t.price * 0.9, news: addNews(hired, `Ivan Sevinchi has left ${rival.name} for ${state.companyName}. Nobody saw it coming.`) };
  }
  const hired = hireElite(state, eliteId, true);
  return { ...hired, cash: hired.cash - t.price, news: addNews(hired, `${ELITE_BY_ID[eliteId].name} left ${rival.name} for ${state.companyName}, for ${fmtMoney(t.price)}.`) };
}

export function whyNotTipGovernment(state: GameState, rivalId: string): string | null {
  const i = state.rivalIntel[rivalId];
  if (!i?.evidence) return "You need evidence of a model over 200: look inside their research lab.";
  if (i.tipped) return "You already told them.";
  return null;
}

/** Pass the evidence to the government. A federal investigation slows them down. */
export function tipGovernment(state: GameState, rivalId: string): GameState {
  if (whyNotTipGovernment(state, rivalId)) return state;
  const rival = RIVAL_BY_ID[rivalId];
  const [roll, seed] = rand(state.seed);
  const lead = rivalId === state.race.lead && state.date < state.race.siDate;
  const base: GameState = {
    ...state,
    seed,
    rivalIntel: { ...state.rivalIntel, [rivalId]: { ...state.rivalIntel[rivalId], tipped: true } },
    rivalHit: { ...state.rivalHit, [rivalId]: addDays(state.date, 120) },
    race: lead ? { ...state.race, siDate: addDays(state.race.siDate, 60) } : state.race,
    news: addNews(state, `Federal agents raided ${rival.name} over a model it never disclosed. ${lead ? "Its work is frozen for about two months." : "Its reputation took a beating."}`),
  };
  if (roll < 0.15) return { ...base, approval: moveApproval(state.approval, -5), news: addNews(base, `It leaked that ${state.companyName} tipped off the government about ${rival.name}. Approval −5.`) };
  return base;
}

// ---------- Sabotage ----------
// With Dirty tricks from Covert, you can go after rival labs. Their security can stop you;
// get caught and it's a scandal. Rival labs do the same to you, and your security is what stops them.

export type SabotageOp = "hack" | "supply" | "weights";

export const SABOTAGE_OPS: Record<SabotageOp, { name: string; verb: string; cost: number; base: number; cooldown: number; leadOnly?: boolean; description: string }> = {
  hack: { name: "Hack their servers", verb: "hack their servers", cost: 500_000, base: 0.25, cooldown: 90, description: "Take their systems down for a while. Their models go dark for a month, and the leading lab loses time." },
  supply: { name: "Break their GPUs", verb: "break their GPUs", cost: 300_000, base: 0.2, cooldown: 120, leadOnly: true, description: "Late shipments and broken chips. The leading lab loses about two weeks." },
  weights: { name: "Steal their model", verb: "steal their model", cost: 2_000_000, base: 0.1, cooldown: 180, description: "Copy their best public model's weights onto your own servers. You get the model; get caught, and it's a federal crime." },
};

export function sabotageCost(state: GameState, op: SabotageOp): number {
  return SABOTAGE_OPS[op].cost * (1 + companyStage(state)) * COVERT_OP_COST_MULT;
}

export function sabotageChance(state: GameState, rivalId: string, op: SabotageOp): number {
  return Math.max(0.05, Math.min(COVERT_CHANCE_CAP, covertChance(state, SABOTAGE_OPS[op].base) - rivalSecurity(state, rivalId) / 2));
}

export function whyNotSabotage(state: GameState, rivalId: string, op: SabotageOp): string | null {
  if (algoSum(state, "sabotagePower") <= 0) return "Needs Dirty tricks from the Covert skill.";
  if (op === "weights" && !state.algorithms.includes("cv_weights")) return "Needs Weight theft from the Covert skill.";
  const rival = RIVAL_BY_ID[rivalId];
  if (!rival || !visibleRivals(state).includes(rival)) return "That lab doesn't exist yet.";
  if (SABOTAGE_OPS[op].leadOnly && rivalId !== state.race.lead) return `Only worth it against the lab closest to AGI: ${leadRival(state).name}.`;
  if (op === "weights" && rivalModel(state, rival).score <= 0) return "They haven't released a model.";
  if (!canCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
  if (state.cash < sabotageCost(state, op)) return "Not enough cash.";
  return readyText(state, `sab:${rivalId}:${op}`);
}

function sabotageOpNow(state: GameState, rivalId: string, op: SabotageOp): GameState {
  if (whyNotSabotage(state, rivalId, op)) return state;
  const rival = RIVAL_BY_ID[rivalId];
  const def = SABOTAGE_OPS[op];
  const [roll, seed] = rand(state.seed);
  const base: GameState = { ...state, seed, cash: state.cash - sabotageCost(state, op), readyOn: { ...state.readyOn, [`sab:${rivalId}:${op}`]: addDays(state.date, Math.round(def.cooldown * COVERT_COOLDOWN_MULT)) } };
  if (roll >= sabotageChance(state, rivalId, op)) {
    const heat = op === "weights" ? 12 : 8;
    const hot = { ...base, approval: moveApproval(state.approval, -heat), rivalGrudge: grudge(state, rivalId) };
    return { ...hot, ...harm(hot, op === "weights" ? 25 : 10, `${rival.name} caught your people trying to ${def.verb}. Approval −${heat}.`) };
  }
  const power = algoSum(state, "sabotagePower");
  const lead = rivalId === state.race.lead && state.date < state.race.siDate;
  const until = (days: number) => ({ ...state.rivalHit, [rivalId]: addDays(state.date, days) });
  switch (op) {
    case "hack": {
      const days = Math.round(25 * power);
      return {
        ...base,
        rivalHit: until(60),
        race: lead ? { ...state.race, siDate: addDays(state.race.siDate, days) } : state.race,
        news: addNews(state, `${rival.name}'s servers went down, and nobody can say why.${lead ? ` They've lost about ${days} days.` : ""}`),
      };
    }
    case "supply": {
      const days = Math.round(35 * power);
      return { ...base, race: lead ? { ...state.race, siDate: addDays(state.race.siDate, days) } : state.race, news: addNews(state, `Somehow, ${rival.name}'s new GPUs arrived broken. They've lost about ${days} days.`) };
    }
    case "weights": {
      const theirs = rivalModel(state, rival);
      const id = state.models.reduce((n, m) => Math.max(n, m.id), 0) + 1;
      const model: Model = {
        id, name: `${theirs.name} (copied)`, score: theirs.score, alignment: 60, facade: 60, risk: 0.2, roll: 1, trainedOn: state.date, released: false, misaligned: false,
        size: "large", serving: 0, users: 0, incidents: 0, features: [], post: [], stage: "post", tested: null, flagged: false, rounds: 0, quantized: false,
      };
      return { ...base, models: [model, ...state.models], news: addNews(state, `Your people copied ${rival.name}'s ${theirs.name} onto your servers. It's yours now, as long as nobody finds out.`) };
    }
  }
}

/** Rival labs come after you too, once you have a model out. Your security stops some of it. */
function rivalSabotageMonth(state: GameState, next: GameState): void {
  const rivals = visibleRivals(state);
  if (!rivals.length || !state.models.some((m) => m.released) || sabotageActive(state)) return;
  const grudging = rivals.filter((r) => (state.rivalGrudge?.[r.id] ?? "") > state.date); // labs that caught you come after you
  let roll: number, pick: number, kind: number, block: number;
  [roll, next.seed] = rand(next.seed);
  [pick, next.seed] = rand(next.seed);
  [kind, next.seed] = rand(next.seed);
  [block, next.seed] = rand(next.seed);
  if (roll >= 0.03 + 0.015 * companyStage(state) + (grudging.length ? 0.12 : 0)) return;
  const from = grudging.length ? grudging : rivals;
  const who = from[Math.floor(pick * from.length)].name;
  const ops = ["wipe", "smear", "hack", "poach"] as const;
  const op = ops[Math.floor(kind * ops.length)];
  const what = { wipe: "wipe your training data", smear: "plant stories about you", hack: "break into your training cluster", poach: "lure away your people" }[op];
  if (block < securityDefense(state)) {
    next.news = addNews(next, `Your security team caught ${who} trying to ${what}, and stopped it.`);
    return;
  }
  if (op === "wipe") {
    next.data = next.data * 0.9;
    next.news = addNews(next, `${who} got into your storage and wiped a tenth of your training data.`);
  } else if (op === "smear") {
    next.approval = moveApproval(next.approval, -5);
    next.news = addNews(next, `${who} fed reporters a story about ${state.companyName}. Approval −5.`);
  } else if (op === "hack") {
    if (next.training) next.training = { ...next.training, daysLeft: next.training.daysLeft + 7 };
    else next.cash -= Math.round(next.cash * 0.01);
    next.news = addNews(next, `${who} broke into your systems. ${next.training ? "Your training run lost a week." : "Cleaning up cost 1% of your cash."}`);
  } else if (next.staff.length) {
    const gone = next.staff[Math.floor(kind * 997) % next.staff.length];
    next.staff = next.staff.filter((p) => p.id !== gone.id);
    next.news = addNews(next, `${who} hired away one of your ${roleOf(gone).plural.toLowerCase()}.`);
  }
}

// ---------- Ram Shiftman's war on you ----------

/** Ram Shiftman's lab. It comes after you far more often than any other lab, and he texts you about it. */
export const STAN_LAB = "openintel";
/** Daily chance OpenIntelligence attacks you: about once a month before your first release, every week and a half after. */
export const STAN_ATTACK_DAY = { before: 1 / 30, after: 1 / 10 };
export type StanOp = "wipe" | "smear" | "hack" | "poach" | "steal";

/** OpenIntelligence goes after you: data wipes, planted stories, hacks, poaching and stolen research. Your security
 *  can stop it. Either way Ram texts you something sweet, and usually a lie. */
function stanAttackDay(state: GameState, next: GameState): void {
  const r = RIVAL_BY_ID[STAN_LAB];
  if (!r || !visibleRivals(state).some((x) => x.id === STAN_LAB) || sabotageActive(state)) return;
  const released = state.models.some((m) => m.released);
  let roll: number, kind: number, block: number;
  [roll, next.seed] = rand(next.seed);
  if (roll >= (released ? STAN_ATTACK_DAY.after : STAN_ATTACK_DAY.before)) return;
  [kind, next.seed] = rand(next.seed);
  [block, next.seed] = rand(next.seed);
  const ops: StanOp[] = released ? ["wipe", "smear", "hack", "poach", "steal"] : ["smear", "poach", "steal"];
  const op = ops[Math.floor(kind * ops.length)];
  const what = { wipe: "wipe your training data", smear: "plant stories about you", hack: "break into your training cluster", poach: "lure away your people", steal: "steal your research" }[op];
  if (block < securityDefense(state) * 0.8) {
    // a little harder to stop than the others: they really want this
    next.news = addNews(next, `Your security team caught OpenIntelligence trying to ${what}, and stopped it.`);
    stanText(next, "blocked");
    return;
  }
  if (op === "wipe") {
    next.data = next.data * 0.85;
    next.news = addNews(next, "OpenIntelligence got into your storage and wiped 15% of your training data.");
  } else if (op === "smear") {
    next.approval = moveApproval(next.approval, -6);
    next.news = addNews(next, `OpenIntelligence fed reporters a story about ${state.companyName}. Approval −6.`);
  } else if (op === "hack") {
    if (next.training) next.training = { ...next.training, daysLeft: next.training.daysLeft + 10 };
    else next.cash -= Math.round(Math.max(0, next.cash) * 0.02);
    next.news = addNews(next, `OpenIntelligence broke into your systems. ${next.training ? "Your training run lost ten days." : "Cleaning up cost 2% of your cash."}`);
  } else if (op === "poach") {
    if (!next.staff.length) return;
    const n = Math.min(next.staff.length, 1 + Math.floor(kind * 7) % 2);
    const gone = [...next.staff].sort((a, b) => ((a.id * 7919) % 101) - ((b.id * 7919) % 101)).slice(0, n);
    next.staff = next.staff.filter((p) => !gone.includes(p));
    next.news = addNews(next, `OpenIntelligence hired away ${n === 1 ? `one of your ${roleOf(gone[0]).plural.toLowerCase()}` : `${n} of your people`}.`);
  } else {
    const field = (Object.keys(next.points) as Field[]).sort((a, b) => (next.points[b] ?? 0) - (next.points[a] ?? 0))[0];
    const took = Math.round((next.points[field] ?? 0) * 0.2);
    if (took < 1) return;
    next.points = { ...next.points, [field]: (next.points[field] ?? 0) - took };
    next.news = addNews(next, `OpenIntelligence walked off with your research notes: ${took.toLocaleString("en-US")} ${FIELD_NAMES[field]} points.`);
  }
  stanText(next, op);
}

/** Ram's text after an attack: a flirty tease, and very often a lie. Each line once, until he runs out of new ones. */
function stanText(s: GameState, op: StanOp | "blocked"): void {
  const pool = STAN_ATTACK_TEXTS[op];
  const used = new Set(s.twidsUsed ?? []);
  const fresh = pool.map((text, i) => ({ text, key: `stan-${op}:${i}` })).filter(({ key }) => !used.has(key));
  const recent = new Set((s.texts ?? []).filter((t) => t.from === "stan").slice(0, 4).map((t) => t.text));
  const all = pool.map((text, i) => ({ text, key: `stan-${op}:${i}` }));
  const notRecent = all.filter((x) => !recent.has(x.text));
  const from = fresh.length ? fresh : notRecent.length ? notRecent : all;
  let r: number;
  [r, s.seed] = rand(s.seed);
  const pick = from[Math.floor(r * from.length)];
  pushText(s, "stan", pick.text);
  if (fresh.length) s.twidsUsed = [...(s.twidsUsed ?? []), pick.key];
}

// ---------- Time ----------

/** Advances the game by one day. */
const RIVAL_ARRIVALS: Record<string, string> = {
  humane:
    "A group of OpenIntelligence's top researchers, led by Mario Amudhini, have quit to found Humane. They say OpenIntelligence is moving too fast, and investors are already lining up behind them.",
  farseek: "Farseek, a Hangzhou quant fund, has spun out an AI lab. It bought thousands of GreenCore chips before the export ban.",
};

/** Once anyone has a superintelligence, AI sabotage starts. */
export function sabotageActive(state: GameState): boolean {
  return state.date >= state.race.siDate || state.models.some((m) => m.score >= SUPERINTELLIGENCE);
}

/** Share of sabotage attempts your security stops. */
export function securityDefense(state: GameState): number {
  const e = effort(state).security;
  const team = 1 - Math.exp(-e / 25);
  return Math.min(0.95, 1 - (1 - team) * (1 - Math.min(0.8, algoSum(state, "defense"))));
}

/** Days until your fastest self-improving model ascends at today's rate, or null if none is improving itself. */
export function daysToAscend(state: GameState): number | null {
  let best: number | null = null;
  for (const slot of state.rsi ?? []) {
    const m = state.models.find((x) => x.id === slot.modelId);
    if (!m) continue;
    const r = rsiRate(state, slot);
    const d = r > 0 ? Math.ceil(Math.log(ASCENSION / m.score) / Math.log(1 + r)) : null;
    if (d !== null && (best === null || d < best)) best = d;
  }
  return best;
}


function sabotage(state: GameState, roll: number): Partial<GameState> {
  const who = raceLeader(state).name;
  const ai = state.models.find((m) => (state.rsi ?? []).some((x) => x.modelId === m.id) && m.score >= SUPERINTELLIGENCE);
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
    approval: moveApproval(state.approval, -10),
    news: addNews(state, `${who}'s AI flooded the internet with fake scandals about ${state.companyName}. Approval −10.`),
  };
}

function applyWorldEvent(state: GameState, ev: WorldEvent): Partial<GameState> {
  const e = ev.effect;
  const out: Partial<GameState> = { eventsFired: [...state.eventsFired, ev.id] };
  if (WINDOW_EVENTS.includes(ev.id) && state.strat) out.strat = { ...state.strat, windowUntil: addDays(state.date, POLICY_WINDOW_DAYS) };
  out.cash = state.cash * (1 - (e.cashPct ?? 0)) - (e.cash ?? 0);
  out.data = state.data * (1 - (e.dataPct ?? 0));
  out.approval = moveApproval(state.approval, (e.approval ?? 0));
  if (e.scrutiny) Object.assign(out, addScrutiny(state, e.scrutiny, `${ev.title}.`));
  out.chipShock = state.chipShock * (e.chipShock ?? 1);
  out.chipsLeft = state.chipsLeft * (e.chipSupply ?? 1);
  out.aiUsers = state.aiUsers * (1 + (e.aiUsersPct ?? 0));
  if (e.trainingDays && state.training) out.training = { ...state.training, daysLeft: Math.min(state.training.days + e.trainingDays, state.training.daysLeft + e.trainingDays) };
  if (e.raceDays) out.race = { ...state.race, siDate: addDays(state.race.siDate, e.raceDays) };
  if (e.gpusPct) {
    const chips = state.chips.map((c) => shrinkBatch(c, c.count - Math.floor(c.count * (1 - e.gpusPct!)))).filter((c) => c.count > 0);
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
      if (rcut > 0) {
        const keep = (state.researchGpus - rcut) / state.researchGpus;
        const aiSplit = emptySplit();
        for (const f of AI_FIELDS) aiSplit[f] = Math.floor((state.aiSplit[f] ?? 0) * keep);
        out.aiSplit = aiSplit;
        out.researchGpus = AI_FIELDS.reduce((t, f) => t + aiSplit[f], 0);
      }
    }
  }
  const text = ev.text.replace("{company}", state.companyName);
  out.popups = [...state.popups, { title: ev.title, text, kind: "event" }];
  out.news = addNews(state, `${ev.title}. ${text}`);
  return out;
}


// ---------- Twiddle ----------
// People in the AI world post twids. Some are real history, on their day; some react to what happens in your game;
// the rest are everyday chatter, posted at random. Text is in src/content/twids.ts.

export interface Twid {
  id: number;
  author: string; // TWID_AUTHORS id
  text: string;
  date: string;
  likes: number;
  retwids: number;
}

const MAX_TWIDS = 60;

function fillTwid(state: GameState, text: string, vars: { model?: string; lab?: string } = {}): string {
  return text
    .split("{company}").join(state.incorporated ? state.companyName : `${state.founderName}'s startup`)
    .split("{founder}").join(state.founderName)
    .split("{model}").join(vars.model ?? "")
    .split("{lab}").join(vars.lab ?? "")
    .split("{leader}").join(RIVAL_BY_ID[state.race.lead]?.name ?? "OpenIntelligence");
}

/** Add a twid to the feed. Changes `s` in place: use it on a state being built. */
function pushTwid(s: GameState, author: string, text: string, key?: string): void {
  if ((s.twidRate ?? 1) <= 0 && author !== "carolyne") return;
  let r: number, r2: number;
  [r, s.seed] = rand(s.seed);
  [r2, s.seed] = rand(s.seed);
  const fame = TWID_AUTHOR_BY_ID[author]?.fame ?? 1000;
  const likes = Math.round(fame * (0.3 + r * 1.4));
  const twid: Twid = { id: s.nextTwidId ?? 1, author, text, date: s.date, likes, retwids: Math.round(likes * (0.05 + r2 * 0.2)) };
  s.twids = [twid, ...(s.twids ?? [])].slice(0, MAX_TWIDS);
  s.nextTwidId = twid.id + 1;
  if (key) s.twidsUsed = [...(s.twidsUsed ?? []), key];
}

/** Someone reacts to something that happened: `count` different accounts, from twids not used yet where possible. */
function twidEvent(s: GameState, event: TwidEvent, vars: { model?: string; lab?: string } = {}, count = 1): void {
  if ((s.twidRate ?? 1) <= 0) return;
  const pool = EVENT_TWIDS.map((t, i) => ({ t, key: `ev:${event}:${i}` })).filter(({ t }) => t.event === event && twidFits(s, t.author, t));
  const fresh = pool.filter((x) => !(s.twidsUsed ?? []).includes(x.key));
  const from = fresh.length >= count ? fresh : pool;
  const authors = new Set<string>();
  for (let n = 0; n < count && from.length; n++) {
    const left = from.filter((x) => !authors.has(x.t.author));
    if (!left.length) break;
    let r: number;
    [r, s.seed] = rand(s.seed);
    const pick = left[Math.floor(r * left.length)];
    authors.add(pick.t.author);
    pushTwid(s, pick.t.author, fillTwid(s, pick.t.text, vars), fresh.includes(pick) ? pick.key : undefined);
  }
}

/** Can this account post this twid today: its dates, its account (Tump's ban), whether its author is president,
 * and whether the leading lab has AGI yet. */
function twidFits(s: GameState, author: string, t: { from?: string; to?: string; office?: boolean; agi?: boolean }): boolean {
  if ((t.from && s.date < t.from) || (t.to && s.date > t.to) || !authorActive(author, s.date)) return false;
  if (t.office !== undefined && (presidentOn(s.date) === author) !== t.office) return false;
  if (t.agi !== undefined && (s.date >= s.race.siDate) !== t.agi) return false;
  return true;
}

/** A day on Twiddle: real twids on their day, labs' releases, and now and then someone posting about whatever. */
function twidDay(state: GameState, next: GameState, date: string): void {
  const rate = next.twidRate ?? 1;
  if (rate <= 0) return;
  const ivanYours = state.elites.includes("ivan");
  const used = new Set(next.twidsUsed ?? []);
  let postedReal = false;
  for (const t of state.arena ? [] : DATED_TWIDS) {
    if (t.date <= state.date || t.date > date || used.has(t.id) || (t.skipIfIvanYours && ivanYours) || !authorActive(t.author, t.date)) continue;
    let keep: number;
    [keep, next.seed] = rand(next.seed);
    if (keep >= rate) {
      next.twidsUsed = [...(next.twidsUsed ?? []), t.id]; // a lower rate skips some real ones too
      continue;
    }
    pushTwid(next, t.author, fillTwid(next, t.text), t.id);
    postedReal = true;
  }
  // the big labs' new models
  for (const r of visibleRivals(state)) {
    if (!["openintel", "infini", "humane", "vantage"].includes(r.id)) continue;
    const before = rivalModel(state, r).name;
    const now = rivalModel(next, r);
    if (!now.name || now.name === before || now.score <= 0) continue;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (r.id === "openintel" && !postedReal && roll < 0.6 * rate) twidEvent(next, "oiRelease", { model: now.name, lab: r.name });
    else if (r.id !== "openintel" && roll < 0.3 * rate) twidEvent(next, "rivalRelease", { model: now.name, lab: r.name });
  }
  // everyday chatter
  let roll: number;
  [roll, next.seed] = rand(next.seed);
  if (postedReal || roll >= TWID_CHANCE_PER_DAY * rate) return;
  const open = AMBIENT_TWIDS.filter((t) => !used.has(t.id) && twidFits(next, t.author, t) && (!t.needsCompany || state.incorporated) && !(t.author === "ivan" && ivanYours));
  if (!open.length) return;
  const agi = date >= next.race.siDate;
  const weight = (a: string) => ambientWeight(a, date, agi);
  const authors = [...new Set(open.map((t) => t.author))];
  const total = authors.reduce((n, a) => n + weight(a), 0);
  let pick: number;
  [pick, next.seed] = rand(next.seed);
  let x = pick * total;
  const author = authors.find((a) => (x -= weight(a)) < 0) ?? authors[authors.length - 1];
  const theirs = open.filter((t) => t.author === author);
  [pick, next.seed] = rand(next.seed);
  const t = theirs[Math.floor(pick * theirs.length)];
  pushTwid(next, t.author, fillTwid(next, t.text), t.id);
}


/** A text message to you, on the phone. */
export interface PhoneText {
  id: number;
  from: string; // TEXTERS id
  text: string;
  date: string;
}

function pushText(s: GameState, from: string, text: string): void {
  const t: PhoneText = { id: s.nextTwidId ?? 1, from, text, date: s.date };
  s.texts = [t, ...(s.texts ?? [])].slice(0, MAX_TWIDS);
  s.nextTwidId = t.id + 1;
}

/** Grampa writes after a release, now and then, and always when it's the smartest model in the world. */
function grampaText(s: GameState, model: string, lead: boolean): void {
  if (s.date < (s.grampaAfter ?? "")) return;
  let r: number;
  [r, s.seed] = rand(s.seed);
  if (!lead && r > 0.5) return;
  const used = new Set(s.twidsUsed ?? []);
  const pool = GRAMPA_TEXTS.map((t, i) => ({ t, key: `grampa:${i}` })).filter(({ t, key }) => (lead || !t.lead) && !used.has(key));
  const fresh = pool.length ? pool : GRAMPA_TEXTS.map((t, i) => ({ t, key: `grampa:${i}` })).filter(({ t }) => lead || !t.lead);
  [r, s.seed] = rand(s.seed);
  const pick = fresh[Math.floor(r * fresh.length)];
  pushText(s, "grampa", fillTwid(s, pick.t.text, { model }));
  s.twidsUsed = [...(s.twidsUsed ?? []), pick.key];
  s.grampaAfter = addDays(s.date, GRAMPA_GAP_DAYS);
}

/** Ram Shiftman texts now and then, always a bit too friendly. Each text once, until he's run out. */
function stanDay(s: GameState): void {
  let r: number;
  [r, s.seed] = rand(s.seed);
  if (r >= STAN_TEXT_CHANCE) return;
  const used = new Set(s.twidsUsed ?? []);
  const pool = STAN_TEXTS.map((text, i) => ({ text, key: `stan:${i}` })).filter(({ key }) => !used.has(key));
  if (!pool.length) return;
  // "hey mirlet 😉" always comes first; after that, any he hasn't sent
  const pick = pool[0].key === "stan:0" ? pool[0] : pool[Math.floor((r / STAN_TEXT_CHANCE) * pool.length)];
  pushText(s, "stan", pick.text);
  s.twidsUsed = [...(s.twidsUsed ?? []), pick.key];
}

/** Carolyne, your ex: coffee once you're rich, anger two weeks later, and a month after that, a twid about you. */
function exDay(s: GameState, date: string): void {
  const stage = s.exStage ?? 0;
  if (stage === 0 && s.cash >= EX_CASH) {
    pushText(s, "carolyne", EX_COFFEE);
    s.exStage = 1;
    s.exNext = addDays(date, EX_ANGRY_DAYS);
  } else if (stage === 1 && s.exNext && date >= s.exNext) {
    pushText(s, "carolyne", EX_ANGRY);
    s.exStage = 2;
    s.exNext = addDays(date, EX_TWID_DAYS);
  } else if (stage === 2 && s.exNext && date >= s.exNext) {
    pushTwid(s, "carolyne", fillTwid(s, EX_TWID));
    s.exStage = 3;
    s.exNext = null;
  }
}

export function tick(today: GameState): GameState {
  if (today.gameOver) return today;
  const state = autoServeDay(today);
  const date = addDays(state.date, 1);
  const next: GameState = { ...state, date };
  const e = effort(state);
  const r = rates(state);

  // construction, and upgrades to buildings
  next.buildings = state.buildings.map((b) => {
    if (b.upgradeDays > 0) {
      if (b.upgradeDays > 1) return { ...b, upgradeDays: b.upgradeDays - 1 };
      next.news = addNews(next, `Your ${BUILDINGS[b.type].name} is now tier ${b.tier + 1}.`);
      return { ...b, upgradeDays: 0, tier: b.tier + 1 };
    }
    if (b.daysLeft === 0) return b;
    if (b.daysLeft === 1) next.news = addNews(next, `Your new ${BUILDINGS[b.type].name} is open.`);
    return { ...b, daysLeft: b.daysLeft - 1 };
  });

  // steady work
  next.data = state.data;
  next.xp = mapTasks((t) => state.xp[t] + e[t]);

  // marketing campaigns, yours and the rival labs', work a little every day
  campaignDay(state, next, date);
  scrapeDay(next);

  // what your smears did to rival labs wears off
  if (Object.keys(state.rivalRep ?? {}).length) {
    const rep: Record<string, RivalRep> = {};
    for (const [id, v] of Object.entries(state.rivalRep)) {
      const approval = (v.approval ?? 0) * 0.98;
      if (Math.abs(approval) >= 0.5) rep[id] = { approval };
    }
    next.rivalRep = rep;
  }

  // discoveries
  // research earns points in each field, to spend on upgrades
  next.points = { ...state.points };
  const earned = pointsPerDay(state, e);
  for (const f of AI_FIELDS) next.points[f] = (state.points[f] ?? 0) + earned[f];



  // researchers at work slowly move up, from college grad to PhD to postdoc
  let promoted = 0;
  next.staff = state.staff.map((p) => {
    if (!p.task || !GRADED_TASKS.includes(p.task) || p.level >= 3) return p;
    const days = p.days + 1;
    if (days < PROMOTION_DAYS[p.level - 1]) return { ...p, days };
    promoted++;
    return { ...p, level: p.level + 1, days: 0 };
  });
  if (promoted) next.news = addNews(next, `${promoted === 1 ? "One of your researchers was" : `${promoted} researchers were`} promoted.`);

  // training runs move forward every day
  if (state.training) {
    // runs go on with nobody assigned; talent on model training only adds the team bonus
    const step = levelPerks(state).training * (state.training.kind === "post" ? 1 : trainSpeedMult(state));
    const run = { ...state.training, daysLeft: Math.max(0, state.training.daysLeft - step), teamEffort: state.training.teamEffort + e.training * step };
    if (run.daysLeft > 0) next.training = run;
    else {
      next.training = null;
      Object.assign(next, returnLoans(next, "training")); // talent lent to the run go back to what they did before
      if (run.protocol) finishProtocol(next, run);
      else {
      let roll: number, luck: number;
      [roll, next.seed] = rand(next.seed);
      [luck, next.seed] = rand(next.seed);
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
          post: [...old.post, ...run.plan.algorithms],
          tested: null,
          flagged: false,
        };
        next.models = next.models.map((m) => (m.id === old.id ? model : m));
      } else {
        const misaligned = roll < run.risk;
        model = {
          id: next.models.reduce((n, m) => Math.max(n, m.id), 0) + 1,
          name: run.name,
          score: run.baseScore * teamBonus(run.teamEffort / run.days) * (1 - SCORE_SPREAD + 2 * SCORE_SPREAD * luck) * trainedScoreMult(state, run.days),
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
          post: [],
          stage: "base",
          tested: null,
          flagged: false,
          rounds: 0,
          quantized: false,
          users: 0,
        };
        next.models = [model, ...next.models];
        if (next.strat?.poisoned) {
          // someone tampered with the run: weaker (above), and sometimes quietly misaligned
          if (!model.misaligned && roll < 0.5) next.models = next.models.map((m) => (m.id === model.id ? { ...m, misaligned: true, alignment: hiddenAlignment(m.alignment, 0) } : m));
          next.strat = { ...next.strat, poisoned: false };
        }
      }
      const what = old ? `Post-training finished: ${model.name} now has intelligence ${iqText(model.score)}.` : `Training finished: ${model.name} is a base model with intelligence ${iqText(model.score)}. Post-train it before you release it.`;
      next.news = addNews(
        next,
        model.score >= SUPERINTELLIGENCE ? `${model.name} is an AGI, at intelligence ${iqText(model.score)}. Operations now has an AGI section: recursive self-improvement, alignment and more.` : what,
      );
      }
    }
  }

  // models with continual learning get a little smarter every day they work
  if (next.models.some((m) => m.post.includes("continual")))
    next.models = next.models.map((m) => (m.post.includes("continual") && (m.serving > 0 || m.id === next.deployedModelId) ? { ...m, score: m.score * CONTINUAL_RATE } : m));

  // after AGI: self-improvement, alignment, escaped AIs, robots, biology, grey goo
  agiDay(state, next, date);
  if (next.gameOver) return next;

  // the strategy revamp: charter, standing, bills and laws, evidence, the commons, each strategy's victory
  stratDay(state, next);
  if (next.gameOver) return next;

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
      next.news = addNews(next, `${round.name} closed: ${fmtMoney(rz.amount)} at a ${fmtMoney(rz.valuation)} valuation.`);
      // word gets around: an early marketing lead turns up after the seed round
      if (TALENT_ON && rz.round === 0 && !next.elites.includes(EARLY_MARKETER) && !next.candidates.some((c) => c.kind === "elite" && c.eliteId === EARLY_MARKETER)) {
        next.candidates = [...next.candidates, { kind: "elite", id: next.nextPersonId++, eliteId: EARLY_MARKETER, expires: addDays(date, 90), free: true }];
        next.popups = [...next.popups, { kind: "event", title: "Someone wants in", text: `${ELITE_BY_ID[EARLY_MARKETER].name} heard about your seed round and wants to run your marketing. He can also fundraise, handle security and do covert work. He asks for ${pctText(eliteEquity(EARLY_MARKETER))} of the company and only ${fmtMoney(ELITE_BY_ID[EARLY_MARKETER].salary)} a month. He's in your leads for the next 90 days.` }];
      }
    }
  }

  // data centers finish building
  next.farms = state.farms.map((f) => {
    if (f.upgrade) {
      if (f.upgrade.daysLeft > 1) return { ...f, upgrade: { ...f.upgrade, daysLeft: f.upgrade.daysLeft - 1 } };
      next.news = addNews(next, `Your data center is now a ${FARM_BY_KIND[f.upgrade.kind].name.toLowerCase()}: room for ${(FARM_BY_KIND[f.upgrade.kind].racks * RACK_SLOTS).toLocaleString("en-US")} GPUs.`);
      return { ...f, kind: f.upgrade.kind, upgrade: null };
    }
    if (f.daysLeft === 0) return f;
    if (f.daysLeft === 1) {
      const def = FARM_BY_KIND[f.kind];
      next.news = addNews(next, `Your ${def.name.toLowerCase()}${f.site !== null ? ` in ${FARM_SITES[f.site].city}` : ""} is ready: room for ${(def.racks * RACK_SLOTS).toLocaleString("en-US")} GPUs. Buy GPUs for it in Campus.`);
    }
    return { ...f, daysLeft: f.daysLeft - 1 };
  });

  // supply shocks fade
  if (date.endsWith("-01") && state.chipShock > 1) next.chipShock = Math.max(1, 1 + (state.chipShock - 1) * 0.92);

  // GreenCore launches a new chip about once a year
  const gen = chipGenAt(date);
  if (gen > chipGenAt(state.date)) {
    const c = CHIP_GENS[gen];
    const prev = CHIP_GENS[gen - 1];
    const text = `GreenCore has released the ${c.name}: ${c.tflops.toLocaleString("en-US")} teraflops a chip, ${c.power > prev.power * 1.05 ? `${Math.round((c.power / prev.power - 1) * 100)}% faster than` : "about as fast as, but cheaper to run than,"} the ${prev.name}. It sells for ${fmtMoney(c.price * state.chipShock)} a chip.`;
    next.chipsLeft = marketShare(gen) * (state.chipShock > 1.5 ? 0.3 : 1) * (state.algorithms.includes("fr_contracts") ? 2.5 : 1); // Compute contracts
    next.popups = [...next.popups, { title: `New chip: ${c.name}`, text: `${text} About ${Math.round(next.chipsLeft).toLocaleString("en-US")} are left on the open market for you.`, kind: "chip" }];
    next.news = addNews(next, `GreenCore released the ${c.name}.`);
  }

  // the IPO lists when the roadshow ends
  if (state.ipo) {
    if (state.ipo.daysLeft > 1) next.ipo = { ...state.ipo, daysLeft: state.ipo.daysLeft - 1 };
    else {
      next.cash += state.ipo.amount;
      next.owners = dilute(next.owners, { id: "public", name: "Public shareholders", kind: "public", share: IPO_STAKE });
      next.ipo = null;
      next.isPublic = true;
      next.news = addNews(next, `${state.companyName} is now a public company! The IPO raised ${fmtMoney(state.ipo.amount)} at a ${fmtMoney(state.ipo.valuation)} valuation.`);
    }
  }

  // recruiting hunts for executives only: once a week there's a chance of a find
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
  covertSpyDay(next);

  // what really happened in AI, on the day it happened
  for (const h of HISTORY) {
    if (h.date <= state.date || h.date > date) continue;
    if (state.arena && !h.unlock) continue; // in an equal-start game, only the papers everyone builds on
    next.news = addNews(next, h.text);
    if (h.paper) next.popups = [...next.popups, { kind: "paper", paper: PAPERS[next.popups.length % PAPERS.length], title: h.paper.headline, deck: h.paper.deck, text: h.text }];
    if (h.unlock && !next.algorithms.includes(h.unlock)) next.algorithms = [...next.algorithms, h.unlock];
  }

  // new rivals enter the race, and release models when the real labs did (then extrapolated)
  for (const rival of state.arena ? [] : RIVALS) {
    const told = (text: string) => HISTORY.some((h) => h.date === date && h.text.includes(text));
    if (rivalAppeared(state, rival, date) && !rivalAppeared(state, rival, state.date) && !told(rival.name))
      next.news = addNews(next, RIVAL_ARRIVALS[rival.id] ?? `New competitor: ${rival.name} (${rival.hq.city}) has entered the AI race.`);
    if (!rivalAppeared(state, rival, date)) continue;
    const before = rivalModel(state, rival, state.date);
    const after = rivalModel(state, rival, date);
    if (after.name && after.name !== before.name && !told(after.name))
      next.news = addNews(next, `${rival.name} releases ${after.name}, with intelligence ${iqText(after.score)}.`);
  }

  // the race: random breakthroughs and setbacks move the lead lab's date, within the difficulty's window
  // none of this in an equal-start game: there the race is the labs themselves
  if (date.endsWith("-01") && date >= REAL_END && date < state.race.siDate && !state.arena) {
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
      if (si < d.from) si = d.from;
      if (si > d.to) si = d.to;
      if (si <= date) si = addDays(date, 30);
      next.race = { ...state.race, siDate: si };
      next.news = addNews(next, ev.text.replace("{lab}", raceLeader(state).name));
    }
  }
  const progress = raceProgress(next, date);
  const seen = next.race.milestones;
  if (!state.arena && seen < RACE_MILESTONES.length && progress >= RACE_MILESTONES[seen].at) {
    next.race = { ...next.race, milestones: seen + 1 };
    next.news = addNews(next, RACE_MILESTONES[seen].text.replace("{lab}", raceLeader(state).name));
  }
  // once the lead rival reaches superintelligence, its AI improves itself; when it ascends, you've lost
  const lead = leadRival(state);
  if (!state.arena && state.date < state.race.siDate && date >= state.race.siDate) {
    next.news = addNews(next, `${lead.name} has built an AGI. Its AI is now improving itself, and turning on rival labs.`);
    if (BIG_THREE.includes(lead.id)) twidEvent(next, lead.id === "openintel" ? "agiOpenintel" : lead.id === "humane" ? "agiHumane" : "agiMoodol", {}, 2);
  }
  if (!state.arena && date >= ascendDate(state)) {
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


  // spies, every month, and rival labs' dirty tricks
  if (date.endsWith("-01")) Object.assign(next, spyMonth(next));
  if (date.endsWith("-01")) rivalSabotageMonth(state, next);
  if (!state.arena) stanAttackDay(state, next);
  if (date.endsWith("-01")) talentPoachMonth(state, next);

  twidDay(state, next, date);
  exDay(next, date);
  stanDay(next);

  // world events: the real ones on their day, made-up ones only after real history
  for (const ev of WORLD_EVENTS) {
    if (ev.date && ev.date > state.date && ev.date <= date && !next.eventsFired.includes(ev.id)) Object.assign(next, applyWorldEvent(next, ev));
  }
  if (date.endsWith("-01")) {
    let roll: number, pick: number;
    [roll, next.seed] = rand(next.seed);
    [pick, next.seed] = rand(next.seed);
    const stage = gameStage(state);
    const open = WORLD_EVENTS.filter((ev) => !ev.date && !next.eventsFired.includes(ev.id) && (ev.stage === stage || ev.stage === "any"));
    if (date >= REAL_END && roll < 0.06 && open.length) Object.assign(next, applyWorldEvent(next, open[Math.floor(pick * open.length)]));
  }

  // rival models you rent: the money goes to them
  if (state.rental) {
    const id = state.rental.rivalId;
    next.paidTo = { ...next.paidTo, [id]: (next.paidTo[id] ?? 0) + rentalCostPerDay(state) };
    if (whyNotRent(state, id)) {
      next.rental = null;
      next.news = addNews(next, `${RIVAL_BY_ID[id]?.name ?? "The lab"} stopped renting out its model.`);
    }
  }

  // the AI economy grows, and your released models earn money and brand awareness
  // usage heads for what the best released model can do, a step per capability, and gets there gradually
  const usage = usageTarget(state);
  next.aiUsers = state.aiUsers + (usage - state.aiUsers) * (usage > state.aiUsers ? MARKET_ADOPT_RATE : MARKET_ADOPT_RATE / 4);
  // people trickle in to each released model, and drift off slowly when it has more than it can keep
  next.models = next.models.map((m) => {
    const was = state.models.find((x) => x.id === m.id);
    return m.released && was ? { ...m, users: nextUsers(state, { ...was, serving: m.serving }) } : m;
  });
  let profit = 0;
  let served = 0;
  for (const m of state.models) {
    if (!m.released || m.serving === 0) continue;
    profit += modelProfit(state, m);
    served += modelServed(state, m);
  }
  next.cash += profit;
  next.revenueToday = profit;

  // released models sometimes misbehave in public; every incident is logged, only serious ones make the news
  const log: PublicEvent[] = [];
  for (const m of state.models) {
    const p = incidentChance(state, m);
    if (p <= 0) continue;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll >= p) continue;
    const options = INCIDENTS.filter((x) => x.minScore <= m.score);
    const inc = options[Math.floor((roll / p) * options.length) % options.length];
    const text = inc.text.replace("{model}", m.name);
    const mult = m.misaligned ? 2 : 1;
    const c = Math.round(inc.hit * INCIDENT_DAMAGE * mult * levelPerks(state).incidentShield * 10) / 10;
    const before = next.approval;
    next.approval = moveApproval(next.approval, -c);
    const moved = Math.round((next.approval - before) * 10) / 10;
    next.models = next.models.map((x) => (x.id === m.id ? { ...x, incidents: x.incidents + 1 } : x));
    log.push({ date, model: m.name, text, approval: moved, kind: "incident" });
    if (c >= 2 * INCIDENT_DAMAGE) twidEvent(next, "incident", { model: m.name });
    if (inc.harm || c >= 3 * INCIDENT_DAMAGE) next.news = addNews(next, `Incident: ${text} Approval ${moved.toFixed(1)}.`);
    if (inc.harm) Object.assign(next, harm(next, inc.harm * INCIDENT_DAMAGE * mult, undefined, text));
  }

  // released models do good in public too: the more people they serve and the better aligned, the more often
  for (const m of state.models) {
    const p = helpfulChance(state, m);
    if (p <= 0) continue;
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll >= p) continue;
    const options = HELPFUL.filter((x) => x.minScore <= m.score);
    const good = options[Math.floor((roll / p) * options.length) % options.length];
    const text = good.text.replace("{model}", m.name);
    const before = next.approval;
    next.approval = moveApproval(next.approval, good.gain);
    const moved = Math.round((next.approval - before) * 10) / 10;
    log.push({ date, model: m.name, text, approval: moved, kind: "helpful" });
    if (good.gain >= 2) next.news = addNews(next, `${text} Approval +${moved.toFixed(1)}.`);
  }
  if (log.length) next.publicLog = [...log, ...(next.publicLog ?? [])].slice(0, 300);

  // and the public slowly forgets, both ways
  next.approval = clampPct(next.approval + (restingApproval(state) - next.approval) * 0.007);

  // a foreign spy in your ranks: the bigger you are, the likelier, unless security is good
  if (date.endsWith("-01") && totalStaff(state) >= 20) {
    let roll: number;
    [roll, next.seed] = rand(next.seed);
    if (roll < 0.012 * (1 - securityDefense(state)))
      Object.assign(next, harm(next, 20, `It came out that one of your engineers was in a relationship with a Chinese intelligence officer.`));
  }

  // objectives pay out once
  for (const o of objectivesFor(next)) {
    if (next.objectivesDone.includes(o.id) || !objectiveOpen(next, o.id) || !o.done(next)) continue;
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
    next.approval = moveApproval(next.approval, (r.calm ?? 0));
    if (r.elite) {
      const pool = elitePool(next);
      let pick: number;
      [pick, next.seed] = rand(next.seed);
      if (pool.length) next.candidates = [...next.candidates, { kind: "elite", id: next.nextPersonId++, eliteId: pool[Math.floor(pick * pool.length)], expires: addDays(date, 90), free: true }];
    }
    next.news = addNews(next, `Objective complete: ${o.text}.${rewardText(r) ? ` Reward: ${rewardText(r)}.` : ""}`);
  }

  // the university closes in on whoever took its GPUs
  investigationDay(state, next, date);
  if (next.gameOver) return next;

  // a federal agent's case grows with harm and scrutiny, and fades when nothing happens
  govDay(state, next, date);
  if (next.gameOver) return next;

  // cash in the bank earns interest, once you've learned Finance: a little every day
  if (next.cash > 0) next.cash += (next.cash * algoSum(state, "cashYield")) / 365;

  // bills are paid a day at a time: a thirtieth of the monthly costs every day (campaign budgets are already paid daily above)
  next.cash -= dailyCosts(next);

  // below zero, the bankruptcy clock runs; getting back above zero resets it
  if (next.cash < 0) {
    if (next.bankruptDays === null) {
      next.bankruptDays = BANKRUPT_DAYS;
      next.news = addNews(next, `${state.companyName} is below zero. Stay below for ${BANKRUPT_DAYS} days in a row and you go bankrupt.`);
    }
    next.bankruptDays -= 1;
    if (next.bankruptDays === BANKRUPT_WARN)
      next.popups = [
        ...next.popups,
        {
          kind: "event",
          title: "Out of money",
          text: `${state.companyName} has been below zero for ${BANKRUPT_DAYS - BANKRUPT_WARN} days. ${BANKRUPT_WARN} more and you go bankrupt: raise money, release a model, sell buildings or GPUs, or let people go. Getting back above zero resets the clock.`,
        },
      ];
    if (next.bankruptDays <= 0) {
      const text = `${state.companyName} ran out of money and went bankrupt. The lights are off, the GPUs are sold, and the race goes on without you.`;
      next.gameOver = { date, text, won: false };
      next.news = addNews(next, text);
    }
  } else if (next.bankruptDays !== null) {
    next.news = addNews(next, `Back above zero. The bankruptcy clock is reset.`);
    next.bankruptDays = null;
  }

  // sealed skill branches open when their gate is met, and stay open
  for (const b of BRANCHES)
    if (b.gate && !next.branchesOpen.includes(b.id) && gateMet(next, b.gate)) {
      next.branchesOpen = [...next.branchesOpen, b.id];
      if (fieldOpen(next, b.field)) next.news = addNews(next, `New branch in ${FIELD_NAMES[b.field]}: ${b.name}. Find it in Skills.`);
    }

  // skills open as you hire and build what they need
  for (const f of Object.keys(FIELD_UNLOCK) as Field[])
    if (!next.fieldsOpen.includes(f) && FIELD_UNLOCK[f]!.open(next)) {
      next.fieldsOpen = [...next.fieldsOpen, f];
      next.news = addNews(next, `New skill: ${FIELD_NAMES[f]}. Find it in Skills.`);
    }

  return next;
}

// ---------- Objectives ----------

export interface Reward {
  cash?: number;
  gpus?: number;
  data?: number; // TB
  calm?: number; // approval added
  elite?: boolean; // an executive who'll join with no signing bonus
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
  if (r.calm) parts.push(`+${r.calm} approval`);
  if (r.elite && TALENT_ON) parts.push("a talent hire, no signing bonus");
  return parts.join(", ");
}

const OBJECTIVES: (Objective & { done: (s: GameState) => boolean; bootstrap?: boolean })[] = [
  { id: "rig", bootstrap: true, text: "Get some GPUs", hint: "You can't afford a server rack. Your campus card opens the university's GPU lab until New Year: Operations, Your old campus card.", reward: {}, done: (s) => chipCount(s) > 0 },
  { id: "data", bootstrap: true, text: "Get training data", hint: "Copy the university's datasets before your card stops working (Operations), or put researchers on data collection (Get data).", reward: {}, done: (s) => s.data >= 1 || s.models.length > 0 },
  { id: "train", text: "Train your first model", hint: "Set up a training run from AI models in Operations.", reward: { data: 10 }, done: (s) => s.models.length > 0 },
  { id: "release", text: "Release a model", hint: "Release it from AI models in Operations. Investors only look at released models.", reward: { calm: 3 }, done: (s) => s.models.some((m) => m.released) },
  FUNDING_ROUNDS_ON
    ? { id: "seed", text: "Raise a seed round", hint: TALENT_ON ? "Sign a term sheet under Investors in Operations. You need someone on fundraising." : "Sign a term sheet under Investors in Operations.", reward: { gpus: 16, elite: true }, done: (s) => s.fundingStage >= 1 }
    : { id: "seed", text: "Raise money from investors", hint: "Learn Fundraising events in Marketing and host one.", reward: { gpus: 16, elite: true }, done: (s) => s.raised.length > 0 },
  { id: "team10", text: "Grow your team to 10 people", hint: "Recruiting finds people; hire them in Campus. You may need more desks.", reward: { cash: 100_000 }, done: (s) => totalStaff(s) >= 10 },
  { id: "building", text: "Put up a new building", hint: "Buy land and build on your campus.", reward: { cash: 150_000 }, done: (s) => s.buildings.some((b) => !isHq(b.type) && b.daysLeft === 0) },
  { id: "discovery", text: "Research an upgrade", hint: "Your people earn skill points. Spend them on upgrades in the Skills tab.", reward: { cash: 200_000 }, done: (s) => s.algorithms.some((id) => !ALGORITHM_BY_ID[id]?.starting) },
  { id: "elite", text: "Hire talent", hint: "Some objectives reward talent, recruiting very rarely finds one, and you can poach from rival labs.", reward: { calm: 5 }, done: (s) => s.elites.some((id) => !["ivan", "daniel", "noor", "you", "wes"].includes(id)) || s.elites.length > 2 },
  { id: "revenue", text: "Earn $50K a month from your models", hint: "Serve released models with enough GPUs to meet demand.", reward: { gpus: 32 }, done: (s) => s.revenueToday * 30 >= 50_000 },
  FUNDING_ROUNDS_ON
    ? { id: "seriesA", text: "Raise a Series A", hint: `Investors want a released model with intelligence ${ROUNDS[1].minIq} or more.`, reward: { gpus: 64, elite: true }, done: (s) => s.fundingStage >= 2 }
    : { id: "seriesA", text: "Earn $250K a month from your models", hint: "Better models, more GPUs serving them and approval all bring users.", reward: { gpus: 64, elite: true }, done: (s) => s.revenueToday * 30 >= 250_000 },
  { id: "align5", text: "Research 3 alignment upgrades", hint: "Put people on alignment research and spend the points in Research.", reward: { calm: 5 }, done: (s) => s.algorithms.filter((id) => ALGORITHM_BY_ID[id]?.field === "alignment").length >= 3 },
  { id: "intel100", text: "Train a model with intelligence 20", hint: "Bigger models, more data and discoveries all help.", reward: { cash: 1_000_000, elite: true }, done: (s) => s.models.some((m) => m.score >= fromIq(20)) },
  { id: "deploy", text: "Use a model in your own research", hint: "Models start to really help researchers at around 100 to 150 intelligence.", reward: { data: 50 }, done: (s) => s.deployedModelId !== null },
  FUNDING_ROUNDS_ON
    ? { id: "seriesB", text: "Raise a Series B", hint: `Investors want a released model with intelligence ${ROUNDS[2]?.minIq ?? 0} or more.`, reward: { gpus: 256 }, done: (s) => s.fundingStage >= 3 }
    : { id: "seriesB", text: "Raise $10M from investors", hint: "Fundraising events sell 3% of the company at what your models and approval say it's worth.", reward: { gpus: 256 }, done: (s) => totalRaised(s) >= 10_000_000 },
  { id: "ipo", text: "Go public", hint: "IPO from Investors in Operations once you've ticked every box there.", reward: { calm: 5 }, done: (s) => s.isPublic },
  { id: "intel500", text: "Train a model as smart as an average person", hint: "Intelligence 100. You'll need serious compute and some rare discoveries.", reward: { cash: 10_000_000, elite: true }, done: (s) => s.models.some((m) => m.score >= fromIq(100)) },
  { id: "si", text: "Build an AGI", hint: "Train a model with intelligence 150. Then put it into recursive self-improvement, in Operations.", reward: { cash: 100_000_000 }, done: (s) => s.models.some((m) => m.score >= SUPERINTELLIGENCE) },
  { id: "win", text: "Ascend", hint: "Get an aligned AGI to improve itself to intelligence 1,000,000, before a rival lab's AI does.", reward: {}, done: (s) => s.models.some((m) => m.score >= ASCENSION && !m.misaligned) },
];

/** Every objective, in order, with whether it's done. */
export function objectives(state: GameState): (Objective & { complete: boolean })[] {
  return objectivesFor(state).map(({ id, text, hint, reward, done }) => ({ id, text, hint, reward, complete: state.objectivesDone.includes(id) || (objectiveOpen(state, id) && done(state)) }));
}

/** The objectives this run has. A start from nothing gets a few extra first steps. */
function objectivesFor(state: Pick<GameState, "bootstrap">) {
  return OBJECTIVES.filter((o) => (!o.bootstrap || state.bootstrap) && (TALENT_ON || o.id !== "elite") && ((INVESTORS_ON && IPO_ON) || o.id !== "ipo") && (!FUNDING_ROUNDS_ON || o.id !== "seriesB" || ROUNDS.length > 2));
}

/** From nothing, the objectives after the first money from investors wait until you've raised it. */
function objectiveOpen(state: GameState, id: string): boolean {
  if (!state.bootstrap || state.fundingStage >= 1 || state.raised.length > 0) return true;
  const list = objectivesFor(state);
  return list.findIndex((o) => o.id === id) <= list.findIndex((o) => o.id === "seed");
}

/** The first objective not yet done, or null when all are. */
export function currentObjective(state: GameState): Objective | null {
  return objectives(state).find((o) => !o.complete) ?? null;
}

export const caseOp = returnsLoans("recon", caseOpNow);
export const reconAgent = returnsLoans("recon", reconAgentNow);
export const bribeAgent = returnsLoans("recon", bribeAgentNow);
export const testAlignment = returnsLoans("alignment", testAlignmentNow);
export const hostRecruitEvent = returnsLoans("recruiting", hostRecruitEventNow);
export const hostFundEvent = returnsLoans("fundraising", hostFundEventNow);
export const plantAgent = returnsLoans("recon", plantAgentNow);
export const acceptOffer = returnsLoans("fundraising", acceptOfferNow);
export const reconRival = returnsLoans("recon", reconRivalNow);
export const poachTalent = returnsLoans("recruiting", poachTalentNow);
export const sabotageOp = returnsLoans("recon", sabotageOpNow);
