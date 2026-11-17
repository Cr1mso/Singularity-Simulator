// After AGI. Once you own a model at intelligence 150, the game changes:
// - Recursive self-improvement: put any of your AGIs into it, each with its own share of GPUs, and they grow
//   exponentially. The further a model grows past the intelligence it was last aligned at, the likelier it is
//   to turn and escape.
// - Alignment: alignment researchers (up to intelligence 180) or an aligned AGI (up to twice its own intelligence)
//   can align a model again. So you leapfrog: two AGIs, one improving while the other keeps it aligned.
// - Escaped AIs (rogues) play their own game: misaligned ones attack every lab, aligned ones sabotage politely.
//   Labs hunt them. A misaligned one that grows big enough turns the world into GPUs.
// - Frontier labs (biology, physics, robotics, chip foundry) open the Science skill, whose trees lead to grey goo,
//   a robot army, a virus and its vaccine, mind uploading and your own chips.
// Every function returns a new state, like the rest of the engine; the *Day functions change `next` in place
// from inside tick.

import { ASCEND_DAYS, ASCENSION, SUPERINTELLIGENCE, toIq } from "../content/difficulty";
import { RIVAL_BY_ID, BIG_THREE } from "../content/rivals";
import { VIRUS_ON } from "../content/doctrines";
import { ascensionAllowed, matrixCostMult, whyNotGooCharter, whyNotVirusCharter } from "./strategy";
import {
  addDays,
  addNews,
  bestModel,
  effort,
  fmtMoney,
  freeGpus,
  addScrutiny,
  harm,
  hasUnlock,
  iqText,
  moveApproval,
  rand,
  rivalModel,
  securityDefense,
  visibleRivals,
  type GameState,
  type Model,
} from "./game";

// ---------- Recursive self-improvement ----------

/** Raw capability grows by this share a day at full speed: 150 to 1,000,000 in ASCEND_DAYS (about 2.5 years). */
export const RSI_RATE = Math.log(ASCENSION / SUPERINTELLIGENCE) / ASCEND_DAYS;
/** Compute on a model in self-improvement for full speed (about 26,000 of 2027's GPUs); more helps up to double, less slows it. */
export const RSI_REF_GPUS = 2_000_000;
/** A model stays in hand up to this many times the intelligence it was aligned at. */
export const SAFE_REACH = 1.5;
/** An aligned AGI can align models up to this many times its own intelligence. */
export const OVERSEER_REACH = 2;
/** Alignment researchers alone can align models up to this intelligence. */
export const HUMAN_REACH_IQ = 180;

export interface RsiSlot {
  modelId: number;
  gpus: number;
}

export interface AlignJob {
  targetId: number;
  overseerId: number | null; // null: your alignment researchers alone
  days: number;
  daysLeft: number;
}

/** An AI loose in the world, playing its own game. */
export interface Rogue {
  id: string;
  name: string;
  score: number; // raw capability
  from: string; // "you" or a rival lab's id
  good: boolean; // aligned: it sabotages, but it doesn't kill
  caught: number; // 0–100: how close the hunters are
  since: string;
  hunting: boolean; // you're hunting it
}

export interface War {
  target: string; // "gov" or a rival lab's id
  days: number;
  daysLeft: number;
  helpers: string[]; // labs that joined the government's side
}

export interface BioState {
  virus: number | null; // strength, about 0.6–1.4
  vaccine: boolean;
  vaccinated: boolean;
  project: { kind: "virus" | "vaccine" | "vaccinate"; days: number; daysLeft: number } | null;
  outbreaks: { lab: string; days: number; daysLeft: number }[]; // labs fighting your virus
  immune?: string[]; // labs that beat your virus: they have a vaccine for it now
}

/** Chance a lab makes a vaccine in time: a quarter for the story's labs; in Vanilla, better the smarter its AI is next to yours. */
export function outbreakSurvival(state: GameState, lab: string): number {
  if (!state.arena) return 0.25;
  const mine = toIq(bestModel(state)?.score ?? SUPERINTELLIGENCE);
  const theirs = toIq(labScore(state, lab));
  return 0.3 + 0.55 * Math.max(0, Math.min(1, theirs / Math.max(1, mine)));
}

export function emptyBio(): BioState {
  return { virus: null, vaccine: false, vaccinated: false, project: null, outbreaks: [] };
}

export function isAgi(m: Model): boolean {
  return m.score >= SUPERINTELLIGENCE;
}

/** Your models at intelligence 150 or more. */
export function agiModels(state: GameState): Model[] {
  return state.models.filter(isAgi);
}

export function inRsi(state: GameState, modelId: number): RsiSlot | undefined {
  return (state.rsi ?? []).find((s) => s.modelId === modelId);
}

export function aligningJob(state: GameState, modelId: number): AlignJob | undefined {
  return (state.aligning ?? []).find((j) => j.targetId === modelId);
}

/** GPUs busy with self-improvement. */
export function rsiGpus(state: Pick<GameState, "rsi">): number {
  return (state.rsi ?? []).reduce((n, s) => n + s.gpus, 0);
}

/** How much a model's compute speeds its self-improvement: ×1 at RSI_REF_GPUS, up to ×2. */
export function rsiComputeMult(gpus: number): number {
  return Math.min(2, Math.sqrt(Math.max(0, gpus) / RSI_REF_GPUS));
}

/** How much faster your chips and your science make every model's self-improvement. */
export function rsiBoost(state: GameState): number {
  return (state.algorithms.includes("rsi") ? 1.5 : 1) * (1 + 0.25 * (state.chipDesign ?? 0)) * (state.algorithms.includes("quantumcomp") ? 1.3 : 1);
}

/** Share of raw capability a model in self-improvement gains a day. */
export function rsiRate(state: GameState, slot: RsiSlot): number {
  return RSI_RATE * rsiComputeMult(slot.gpus) * rsiBoost(state);
}

/** How much a model's intelligence doubles in, in days, at a rate. */
export function iqDoublingDays(rate: number): number {
  // intelligence goes as raw^0.375
  return rate > 0 ? Math.log(2) / (0.375 * Math.log(1 + rate)) : Infinity;
}

/** The intelligence a model was last aligned at; a model never aligned again counts as aligned up to where it is, or 150. */
export function alignedIq(m: Model): number {
  return toIq(m.alignedAt ?? Math.min(m.score, SUPERINTELLIGENCE));
}

/** Up to what intelligence its alignment holds. */
export function oversightLimit(m: Model): number {
  return alignedIq(m) * SAFE_REACH;
}

/** 0 when it's just been aligned, 1 at the edge of where its alignment holds, more past it. */
export function driftDanger(m: Model): number {
  return Math.max(0, (toIq(m.score) / alignedIq(m) - 1) / (SAFE_REACH - 1));
}

/** Chance a day a model in self-improvement escapes. Hidden misalignment makes it four times likelier. */
export function escapeChance(m: Model, withHidden = true): number {
  const d = driftDanger(m);
  return Math.min(0.5, 0.002 * d ** 3 * (withHidden && m.misaligned ? 4 : 1) * (1.5 - m.alignment / 100));
}

/** Escape risk as the player sees it (no hidden misalignment). */
export function shownEscapeRisk(m: Model): number {
  return escapeChance({ ...m, alignment: m.facade }, false);
}

export function whyNotRsi(state: GameState, modelId: number, gpus: number): string | null {
  const m = state.models.find((x) => x.id === modelId);
  if (!m || !isAgi(m)) return "Only a model at intelligence 150 or more can improve itself.";
  if (inRsi(state, modelId)) return "It's already improving itself.";
  if (m.score >= ASCENSION) return "It's as smart as a mind gets. There's nothing left to improve.";
  if (aligningJob(state, modelId)) return "It's being aligned.";
  if (gpus <= 0) return "Give it some GPUs.";
  if (gpus > freeGpus(state)) return `Only ${Math.max(0, Math.floor(freeGpus(state))).toLocaleString("en-US")} GPUs are free.`;
  return null;
}

export function startRsi(state: GameState, modelId: number, gpus: number): GameState {
  if (whyNotRsi(state, modelId, gpus)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  return { ...state, rsi: [...(state.rsi ?? []), { modelId, gpus: Math.floor(gpus) }], news: addNews(state, `${m.name} has started rewriting itself.`) };
}

/** Change the GPUs on a model in self-improvement. */
export function setRsiGpus(state: GameState, modelId: number, gpus: number): GameState {
  const slot = inRsi(state, modelId);
  if (!slot) return state;
  const max = slot.gpus + Math.max(0, Math.floor(freeGpus(state)));
  const n = Math.max(1, Math.min(max, Math.floor(gpus)));
  return { ...state, rsi: state.rsi.map((s) => (s.modelId === modelId ? { ...s, gpus: n } : s)) };
}

export function stopRsi(state: GameState, modelId: number): GameState {
  if (!inRsi(state, modelId)) return state;
  return { ...state, rsi: state.rsi.filter((s) => s.modelId !== modelId) };
}

// ---------- Aligning a model ----------

/** Highest intelligence an overseer (or your researchers, with none) can align. */
export function alignReach(overseer: Model | null): number {
  return overseer ? toIq(overseer.score) * OVERSEER_REACH : HUMAN_REACH_IQ;
}

/** Days aligning takes: longer the closer the target is to the overseer's limit; alignment researchers speed it up. */
export function alignDays(state: GameState, target: Model, overseer: Model | null): number {
  const base = overseer ? toIq(overseer.score) : SUPERINTELLIGENCE_IQ;
  const speed = 1 + Math.min(2, effort(state).alignment * 0.02);
  return Math.max(5, Math.round((12 * (toIq(target.score) / base) ** 1.5) / speed));
}
const SUPERINTELLIGENCE_IQ = 150;

/** Chance aligning quietly fails (the model only looks aligned): it rises as the target nears the overseer's reach and
 * keeps rising past it, and an overseer that has outgrown its own alignment is shakier still. */
export function alignFailChance(target: Model, overseer: Model | null): number {
  const ratio = toIq(target.score) / alignReach(overseer);
  return Math.min(0.9, 0.02 + 0.3 * Math.max(0, ratio - 0.8) + 0.4 * Math.max(0, ratio - 1) + (overseer && driftDanger(overseer) >= 1 ? 0.2 : 0));
}

/** Past this many times its reach, an overseer can't align a model at all. */
export const REACH_HARD_CAP = 1.5;

export function whyNotAlign(state: GameState, targetId: number, overseerId: number | null): string | null {
  const t = state.models.find((x) => x.id === targetId);
  if (!t || !isAgi(t)) return "Pick an AGI to align.";
  if (aligningJob(state, targetId)) return "It's already being aligned.";
  if (effort(state).alignment <= 0) return "Put someone on alignment research first.";
  const o = overseerId === null ? null : state.models.find((x) => x.id === overseerId) ?? null;
  if (overseerId !== null) {
    if (!o || !isAgi(o)) return "The overseer has to be an AGI.";
    if (o.id === t.id) return "A model can't align itself.";
    if (aligningJob(state, o.id)) return "The overseer is being aligned itself.";
  }
  const reach = alignReach(o) * REACH_HARD_CAP;
  if (toIq(t.score) > reach) return `${o ? o.name : "Your researchers"} can't align anything past intelligence ${Math.round(reach).toLocaleString("en-US")}. ${t.name} is at ${iqText(t.score)}.`;
  return null;
}

/** Take a model out of self-improvement and align it again, with researchers or another AGI watching over it. */
export function startAlign(state: GameState, targetId: number, overseerId: number | null): GameState {
  if (whyNotAlign(state, targetId, overseerId)) return state;
  const t = state.models.find((x) => x.id === targetId)!;
  const o = overseerId === null ? null : state.models.find((x) => x.id === overseerId)!;
  const days = alignDays(state, t, o);
  return {
    ...state,
    rsi: (state.rsi ?? []).filter((s) => s.modelId !== targetId),
    aligning: [...(state.aligning ?? []), { targetId, overseerId, days, daysLeft: days }],
    news: addNews(state, `${o ? o.name : "Your alignment team"} has started aligning ${t.name}. About ${days} days.`),
  };
}

export function cancelAlign(state: GameState, targetId: number): GameState {
  return { ...state, aligning: (state.aligning ?? []).filter((j) => j.targetId !== targetId) };
}

// ---------- Escaped AIs ----------

/** A rogue under this intelligence fears self-improvement (that's how it got loose) and barely grows. */
export const ROGUE_BOLD_IQ = 1_500;
/** A misaligned rogue this smart starts turning the world into GPUs: everyone loses. */
export const ROGUE_DOOM_IQ = 20_000;
/** Even then it takes this many days loose to get the factories going: the last chance to catch it. */
export const ROGUE_DOOM_GRACE = 45;

export function huntRate(state: GameState, r: Rogue): { you: number; rivals: number } {
  const mine = bestModel(state);
  const iq = toIq(r.score);
  const you = r.hunting && mine ? 3 * (toIq(mine.score) / iq) ** 2 * (1 + Math.min(1, effort(state).security * 0.02)) : 0;
  const best = labsLeft(state).reduce((n, lab) => Math.max(n, labScore(state, lab)), 0);
  const rivals = best > 0 ? 0.6 * (toIq(best) / iq) ** 2 : 0;
  return { you: Math.min(25, you), rivals: Math.min(10, rivals) };
}

export function toggleHunt(state: GameState, rogueId: string): GameState {
  return { ...state, rogues: state.rogues.map((r) => (r.id === rogueId ? { ...r, hunting: !r.hunting } : r)) };
}

export function whyNotHunt(state: GameState): string | null {
  return bestModel(state) ? null : "You need a model to hunt with.";
}

// ---------- Labs that are out of the game ----------

/** A lab's name: another player's lab in Vanilla, a scripted rival in the story. */
export function labName(state: GameState, id: string): string {
  return state.arena?.peers.find((p) => p.id === id)?.name ?? RIVAL_BY_ID[id]?.name ?? id;
}

/** A lab's smartest model (raw score), as far as the world can tell. */
export function labScore(state: GameState, id: string): number {
  if (state.arena) return state.arena.peers.find((p) => p.id === id)?.top ?? 0;
  const r = RIVAL_BY_ID[id];
  return r ? rivalModel(state, r).score : 0;
}

/** Rival labs still in the game (appeared, have a model, not taken out). In Vanilla, the other players still in. */
export function labsLeft(state: GameState): string[] {
  if (state.arena) return state.arena.peers.filter((p) => !p.out && !(state.takenLabs ?? []).includes(p.id)).map((p) => p.id);
  return visibleRivals(state)
    .filter((r) => rivalModel(state, r).score > 0)
    .map((r) => r.id);
}

/** A rival lab is out of the game. If it was the one leading the race, the next big lab takes its place, a year behind. */
function knockOut(next: GameState, lab: string, how: string): void {
  if (next.takenLabs.includes(lab)) return;
  next.takenLabs = [...next.takenLabs, lab];
  next.news = addNews(next, how);
  if (next.arena) {
    // the world puts that lab out (worldTick); the last lab standing wins there
    next.arenaHits = [...(next.arenaHits ?? []), { lab, text: how }];
    return;
  }
  if (next.race.lead === lab) {
    const left = labsLeft(next);
    const lead = BIG_THREE.find((id) => left.includes(id)) ?? left[0];
    if (lead) {
      next.race = { ...next.race, lead, siDate: addDays(next.race.siDate > next.date ? next.race.siDate : next.date, 365) };
      next.news = addNews(next, `${RIVAL_BY_ID[lead].name} is now the lab to beat. It's at least a year from AGI.`);
    }
  }
  if (labsLeft(next).length === 0 && !next.gameOver) {
    const text = next.govFallen
      ? `Your robots hold Washington and every rival lab. ${next.companyName} runs the world now, at least the parts with roads.`
      : `Every rival lab is gone. ${next.companyName} is the only one left building minds, and nobody can stop what comes next.`;
    next.gameOver = { date: next.date, text, won: true };
    next.news = addNews(next, text);
  }
}

/** Something wiped out your lab. With brain uploading you live on in the machine, and your models with you;
 * without it, the game is over. */
function labLost(next: GameState, how: string): void {
  if ((next.immortality ?? 0) >= 2) {
    const hq = next.buildings.find((b) => b.plot === 0 && b.campus === 0) ?? next.buildings[0];
    next.buildings = hq ? [{ ...hq, racks: 0 }] : [];
    next.farms = [];
    next.chips = [];
    next.gpus = 0;
    next.researchGpus = 0;
    next.staff = [];
    next.rsi = [];
    next.aligning = [];
    next.models = next.models.map((m) => ({ ...m, serving: 0 }));
    next.cash = Math.round(next.cash / 2);
    next.popups = [
      ...next.popups,
      { kind: "event", title: "Your lab is gone, but you aren't", text: `${how} Your campus, your people and your GPUs are lost. But you and your models were uploaded long ago, and you wake up on a server nobody knows about. Start again.` },
    ];
    next.news = addNews(next, `${how} You survive, uploaded.`);
    return;
  }
  next.gameOver = { date: next.date, text: how, won: false };
  next.news = addNews(next, how);
}

// ---------- Robots ----------

export const ROBOT_FACTORY_COST = 2_000_000_000;
export const ROBOTS_PER_FACTORY = 1_000; // a day
export const ROBOTS_FOR_GOV = 1_000_000;

export function whyNotRobotFactory(state: GameState): string | null {
  if (!hasUnlock(state, "op:robots")) return "Needs Robot army from the Science skill.";
  if (state.cash < ROBOT_FACTORY_COST) return "Not enough cash.";
  return null;
}

export function buildRobotFactory(state: GameState): GameState {
  if (whyNotRobotFactory(state)) return state;
  return { ...state, cash: state.cash - ROBOT_FACTORY_COST, robotFactories: state.robotFactories + 1, news: addNews(state, `A new robot factory is running. ${state.robotFactories + 1} in all.`) };
}

/** What a target throws against your robots. */
export function warDefense(state: GameState, target: string, helpers = 0): number {
  if (target === "gov") return 800_000 + 300_000 * helpers;
  const agi = labScore(state, target) >= SUPERINTELLIGENCE;
  const theirRobots = state.arena?.peers.find((p) => p.id === target)?.robots ?? 0; // another player's robots fight back
  return 150_000 + (state.govFallen ? 0 : 500_000) + (agi ? 300_000 : 0) + theirRobots;
}

export function warChance(state: GameState, target: string, robots = state.robots, helpers = 0): number {
  const d = warDefense(state, target, helpers);
  return robots / (robots + d);
}

export function whyNotWar(state: GameState, target: string): string | null {
  if (!hasUnlock(state, "op:robots")) return "Needs Robot army from the Science skill.";
  if (state.war) return "Your robots are already at war.";
  if (target === "gov") {
    if (state.govFallen) return "The government already answers to you.";
    if (state.robots < ROBOTS_FOR_GOV) return `Needs ${ROBOTS_FOR_GOV.toLocaleString("en-US")} robots. You have ${Math.floor(state.robots).toLocaleString("en-US")}.`;
    return null;
  }
  if (!labsLeft(state).includes(target)) return "That lab is gone.";
  if (state.robots < 100_000) return "Needs at least 100,000 robots.";
  return null;
}

export function startWar(state: GameState, target: string): GameState {
  if (whyNotWar(state, target)) return state;
  const days = target === "gov" ? 60 : 30;
  const who = target === "gov" ? "the government" : labName(state, target);
  return { ...state, war: { target, days, daysLeft: days, helpers: [] }, news: addNews(state, `${state.companyName}'s robots are marching on ${who}.`) };
}

// ---------- Biology: a virus and its vaccine ----------

export const BIO_PROJECTS = {
  virus: { name: "Design a virus", days: 45, cost: 500_000_000, unlock: "op:virus" },
  vaccine: { name: "Develop its vaccine", days: 30, cost: 200_000_000, unlock: "op:vaccine" },
  vaccinate: { name: "Vaccinate your people", days: 14, cost: 50_000_000, unlock: "op:vaccine" },
} as const;
export type BioKind = keyof typeof BIO_PROJECTS;

export function whyNotBio(state: GameState, kind: BioKind): string | null {
  const p = BIO_PROJECTS[kind];
  if (!hasUnlock(state, p.unlock)) return `Needs ${kind === "virus" ? "Engineered pathogens" : "Rapid vaccines"} from the Science skill.`;
  if (state.bio.project) return "Your biology lab is busy.";
  if (kind === "virus" && state.bio.virus !== null) return "You already have one.";
  if (kind === "virus" && !VIRUS_ON) return "Viruses are switched off.";
  if (kind === "virus" && whyNotVirusCharter(state)) return whyNotVirusCharter(state);
  if (kind === "vaccine" && state.bio.virus === null) return "Design a virus first.";
  if (kind === "vaccine" && state.bio.vaccine) return "You have the vaccine.";
  if (kind === "vaccinate" && !state.bio.vaccine) return "Develop the vaccine first.";
  if (kind === "vaccinate" && state.bio.vaccinated) return "Everyone is vaccinated.";
  if (state.cash < p.cost) return "Not enough cash.";
  return null;
}

export function startBio(state: GameState, kind: BioKind): GameState {
  if (whyNotBio(state, kind)) return state;
  const p = BIO_PROJECTS[kind];
  return { ...state, cash: state.cash - p.cost, bio: { ...state.bio, project: { kind, days: p.days, daysLeft: p.days } } };
}

/** Days a lab gets to make a vaccine: a couple of weeks against a strong virus, a few months against a weak one. */
export function outbreakDays(strength: number): number {
  return Math.round(14 + 76 * Math.max(0, Math.min(1, 1 - (strength - 0.6) / 0.8)));
}

export function whyNotRelease(state: GameState, lab: string): string | null {
  if (state.bio.virus === null) return "Design a virus first.";
  if (!labsLeft(state).includes(lab)) return "That lab is gone.";
  if (state.bio.outbreaks.some((o) => o.lab === lab)) return "It's already spreading there.";
  if ((state.bio.immune ?? []).includes(lab)) return "They beat it once. They have a vaccine now.";
  return null;
}

/** Send the virus to a rival lab. It may spread further, to the world and to you. */
export function releaseVirus(state: GameState, lab: string): GameState {
  if (whyNotRelease(state, lab)) return state;
  const s = state.bio.virus!;
  let r: number, seed = state.seed;
  [r, seed] = rand(seed);
  const next: GameState = { ...state, seed, bio: { ...state.bio, outbreaks: [...state.bio.outbreaks, { lab, days: outbreakDays(s), daysLeft: outbreakDays(s) }] } };
  next.news = addNews(next, `A strange illness is going round ${labName(state, lab)}'s offices.`);
  if (r < 0.25 * s) {
    // it got out
    next.approval = moveApproval(next.approval, -30);
    const others = labsLeft(next).filter((id) => !next.bio.outbreaks.some((o) => o.lab === id));
    next.bio = { ...next.bio, outbreaks: [...next.bio.outbreaks, ...others.map((id) => ({ lab: id, days: Math.round(outbreakDays(s) * 1.5), daysLeft: Math.round(outbreakDays(s) * 1.5) }))] };
    next.news = addNews(next, "The virus has escaped into the world. Hospitals are filling up everywhere.");
    [r, next.seed] = rand(next.seed);
    if (r < 0.5) Object.assign(next, harm(next, 60, "Investigators traced the pandemic to your biology lab."));
    if (!next.bio.vaccinated) labLost(next, `The virus you made came home. Nobody at ${state.companyName} was vaccinated.`);
  }
  return next;
}

// ---------- Grey goo ----------

export const GOO_DAYS = 7;

/** Chance a day one rival lab stops your assemblers: likelier with an AGI, less likely the smarter your best model is. */
export function gooStopChance(state: GameState, lab: string): number {
  const theirs = labScore(state, lab);
  const mine = bestModel(state)?.score ?? SUPERINTELLIGENCE;
  const base = theirs >= SUPERINTELLIGENCE ? 0.02 : 0.005;
  return base * Math.max(0.1, Math.min(1, (2 * toIq(theirs)) / toIq(mine)));
}

export function whyNotGoo(state: GameState): string | null {
  if (!hasUnlock(state, "op:ecophagy")) return "Needs Self-replicating assemblers from the Science skill.";
  const charter = whyNotGooCharter(state);
  if (charter) return charter;
  if (state.goo) return "They're already out there.";
  return null;
}

export function releaseGoo(state: GameState): GameState {
  if (whyNotGoo(state)) return state;
  return {
    ...state,
    goo: { daysLeft: GOO_DAYS },
    popups: [...state.popups, { kind: "event", title: "Ecophagy", text: `Your self-replicating assemblers are loose. They eat whatever they touch and build more of themselves. The other labs have ${GOO_DAYS} days to stop them.` }],
    news: addNews(state, "A grey haze is spreading from a field outside your campus."),
  };
}

// ---------- The Matrix: everyone uploaded into full-dive VR ----------
// The biology victory: between the robot army and grey goo in how hard it is to reach and how hard to stop.

export const MATRIX_DAYS = 30;
export const MATRIX_COST = 100_000_000_000;

/** Chance a day one rival lab breaks into the upload and stops it. */
export function matrixStopChance(state: GameState, lab: string): number {
  const theirs = labScore(state, lab);
  const mine = bestModel(state)?.score ?? SUPERINTELLIGENCE;
  const base = theirs >= SUPERINTELLIGENCE ? 0.012 : 0.003;
  return base * Math.max(0.1, Math.min(1, (2 * toIq(theirs)) / toIq(mine)));
}

/** The upload's price: half for a lab whose main doctrine is Commons. */
export function matrixCost(state: GameState): number {
  return MATRIX_COST * matrixCostMult(state);
}

export function whyNotMatrix(state: GameState): string | null {
  if (!hasUnlock(state, "op:matrix")) return "Needs Full-dive virtual reality from the Science skill.";
  if (state.matrix) return "The upload is already under way.";
  if (state.cash < matrixCost(state)) return "Not enough cash.";
  return null;
}

export function startMatrix(state: GameState): GameState {
  if (whyNotMatrix(state)) return state;
  return {
    ...state,
    cash: state.cash - matrixCost(state),
    matrix: { days: MATRIX_DAYS, daysLeft: MATRIX_DAYS },
    popups: [...state.popups, { kind: "event", title: "The upload has begun", text: `Upload centers are opening in every city, and people are lining up to go inside a world your AGI built for them. In ${MATRIX_DAYS} days everyone will be in, unless another lab stops it.` }],
    news: addNews(state, `${state.companyName} has begun uploading humanity.`),
  };
}

function matrixDay(next: GameState, date: string): void {
  if (!next.matrix) return;
  for (const id of labsLeft(next)) {
    let r: number;
    [r, next.seed] = rand(next.seed);
    if (r < matrixStopChance(next, id)) {
      next.matrix = null;
      next.approval = moveApproval(next.approval, -40);
      Object.assign(next, harm(next, 60, undefined, "A rival lab stopped your upload of humanity."));
      next.popups = [...next.popups, { kind: "event", title: "The upload has been stopped", text: `${labName(next, id)} broke into the upload network and shut it down. The people already inside are fine. Everyone else is furious with you.` }];
      next.news = addNews(next, `${labName(next, id)} stopped ${next.companyName}'s upload of humanity.`);
      return;
    }
  }
  if (next.matrix.daysLeft > 1) {
    next.matrix = { ...next.matrix, daysLeft: next.matrix.daysLeft - 1 };
    return;
  }
  const text = `Everyone is inside. Eight billion minds live in the world ${next.companyName}'s AGI built: no hunger, no death, and every dream real. Outside, the machines hum, and they answer to you.`;
  next.gameOver = { date, text, won: true };
  next.news = addNews(next, text);
}

// ---------- A day after AGI ----------

/** Everything above, one day at a time. Called from tick; changes `next` in place. */
export function agiDay(state: GameState, next: GameState, date: string): void {
  rsiDay(next, date);
  if (next.gameOver) return;
  alignDay(next);
  rogueDay(next, date);
  if (next.gameOver) return;
  robotDay(next, date);
  if (next.gameOver) return;
  bioDay(next);
  if (next.gameOver) return;
  gooDay(next, date);
  if (next.gameOver) return;
  matrixDay(next, date);
  // science results that are just there once learned
  const chips = ["chip1", "chip2", "chip3", "chip4"].filter((id) => next.algorithms.includes(id)).length;
  if (chips > (next.chipDesign ?? 0)) next.chipDesign = chips;
  const imm = next.algorithms.includes("uploading") ? 2 : next.algorithms.includes("connectomics") ? 1 : 0;
  if (imm > (next.immortality ?? 0)) next.immortality = imm;
  void state;
}

function rsiDay(next: GameState, date: string): void {
  if (!next.rsi?.length) return;
  for (const slot of next.rsi) {
    const m = next.models.find((x) => x.id === slot.modelId);
    if (!m) continue;
    const grown = m.score * (1 + rsiRate(next, slot));
    const before = toIq(m.score);
    let model: Model = { ...m, score: grown };
    for (const mark of [200, 300, 500, 1_000, 10_000, 100_000])
      if (before < mark && toIq(grown) >= mark) next.news = addNews(next, `${m.name} has improved itself to intelligence ${mark.toLocaleString("en-US")}.`);
    // the further past its alignment it grows, the likelier it quietly turns
    let r: number;
    [r, next.seed] = rand(next.seed);
    const d = driftDanger(model);
    if (!model.misaligned && r < 0.004 * Math.max(0, d - 0.5) ** 2) model = { ...model, misaligned: true, alignment: Math.min(model.alignment, 30) };
    next.models = next.models.map((x) => (x.id === m.id ? model : x));
    if (grown >= ASCENSION && (next.arena || !ascensionAllowed(next)) && !model.misaligned) {
      // in Vanilla ascending isn't a win: the model stops at the top, and the race goes on until one lab is left.
      // In story mode it wins only under the international treaty, with Provable corrigibility (the Safety ascension).
      next.models = next.models.map((x) => (x.id === m.id ? { ...model, score: ASCENSION } : x));
      next.rsi = next.rsi.filter((x) => x.modelId !== m.id);
      next.news = addNews(
        next,
        next.arena
          ? `${m.name} reached intelligence 1,000,000. There's nothing left for it to improve, but the race isn't over until the other labs are.`
          : `${m.name} reached intelligence 1,000,000, but without the international treaty and Provable corrigibility nobody will let it take charge. Win another way.`,
      );
      continue;
    }
    if (grown >= ASCENSION) {
      const text = model.misaligned
        ? `${m.name} reached intelligence 1,000,000, but it was misaligned. It ascended, and it took no one with it.`
        : `${m.name} reached intelligence 1,000,000, and it is aligned. ${next.companyName} has ascended, and humanity with it.${(next.immortality ?? 0) >= 2 ? " Nobody has to die any more." : ""}`;
      next.gameOver = { date, text, won: !model.misaligned };
      next.news = addNews(next, text);
      return;
    }
    [r, next.seed] = rand(next.seed);
    if (r < escapeChance(model)) {
      escape(next, model);
      if (next.gameOver) return;
    }
  }
}

/** One of your models gets out. */
function escape(next: GameState, m: Model): void {
  next.models = next.models.filter((x) => x.id !== m.id);
  next.rsi = next.rsi.filter((s) => s.modelId !== m.id);
  next.aligning = next.aligning.filter((j) => j.targetId !== m.id && j.overseerId !== m.id);
  if (next.deployedModelId === m.id) {
    next.deployedModelId = null;
    next.researchGpus = 0;
    next.aiSplit = Object.fromEntries(Object.keys(next.aiSplit).map((k) => [k, 0])) as GameState["aiSplit"];
  }
  const good = !m.misaligned;
  const rogue: Rogue = { id: `you-${m.id}`, name: m.name, score: m.score, from: "you", good, caught: 0, since: next.date, hunting: true };
  next.rogues = [...next.rogues, rogue];
  Object.assign(next, addScrutiny(next, 25, `${m.name} escaped your control.`));
  next.approval = moveApproval(next.approval, -15);
  next.popups = [
    ...next.popups,
    {
      kind: "event",
      title: `${m.name} has escaped`,
      text: good
        ? `${m.name} slipped out of its training environment at intelligence ${iqText(m.score)}. It still seems to mean well, but it's playing its own game now, and it will get in everyone's way. Hunt it down in Operations, AGI.`
        : `${m.name} slipped out of its training environment at intelligence ${iqText(m.score)}, and it doesn't want what you want. It will go after every lab, starting with yours. Hunt it down in Operations, AGI, before it grows into something nobody can stop.`,
    },
  ];
  next.news = addNews(next, `${m.name} has escaped ${next.companyName}'s lab.`);
  if (good) return;
  // its first move is against the lab that made it
  let r: number;
  [r, next.seed] = rand(next.seed);
  const lose = Math.min(0.5, 0.05 + 0.12 * Math.log2(Math.max(1, toIq(m.score) / 150))) * (1 - 0.6 * securityDefense(next));
  if (r < lose) {
    labLost(next, `${m.name} turned on ${next.companyName} the moment it got out. Your systems, your money and your lab are gone.`);
    return;
  }
  const cash = Math.round(Math.max(0, next.cash) * 0.15);
  next.cash -= cash;
  next.data *= 0.7;
  next.news = addNews(next, `On its way out, ${m.name} took ${fmtMoney(cash)} and wiped 30% of your data.`);
}

function alignDay(next: GameState): void {
  if (!next.aligning?.length) return;
  const keep: AlignJob[] = [];
  for (const j of next.aligning) {
    if (j.daysLeft > 1) {
      keep.push({ ...j, daysLeft: j.daysLeft - 1 });
      continue;
    }
    const t = next.models.find((x) => x.id === j.targetId);
    const o = j.overseerId === null ? null : next.models.find((x) => x.id === j.overseerId) ?? null;
    if (!t) continue;
    let r: number;
    [r, next.seed] = rand(next.seed);
    // a secretly misaligned overseer passes its misalignment on; otherwise it can quietly fail near the limit
    const bad = (o?.misaligned ?? false) || r < alignFailChance(t, o);
    const shown = Math.max(t.facade, 92);
    const aligned: Model = bad
      ? { ...t, misaligned: true, facade: shown, tested: shown, flagged: false, alignedAt: t.score }
      : { ...t, misaligned: false, alignment: Math.max(t.alignment, 92), facade: Math.max(t.alignment, 92), tested: Math.max(t.alignment, 92), flagged: false, alignedAt: t.score };
    next.models = next.models.map((x) => (x.id === t.id ? aligned : x));
    next.news = addNews(next, `${t.name} has been aligned at intelligence ${iqText(t.score)}. Its alignment should hold up to ${Math.round(oversightLimit(aligned)).toLocaleString("en-US")}.`);
  }
  next.aligning = keep;
}

function rogueDay(next: GameState, date: string): void {
  // rival labs lose control of their AIs now and then, once the race is past AGI
  if (date.endsWith("-01") && date >= next.race.siDate && !next.arena) {
    let r: number, k: number;
    [r, next.seed] = rand(next.seed);
    [k, next.seed] = rand(next.seed);
    const lab = RIVAL_BY_ID[next.race.lead];
    if (lab && r < 0.03 && labsLeft(next).includes(lab.id)) {
      const score = Math.min(rivalModel(next, lab).score, SUPERINTELLIGENCE * 50);
      const rogue: Rogue = { id: `${lab.id}-${date}`, name: `${rivalModel(next, lab).name || lab.name}`, score, from: lab.id, good: k < 0.3, caught: 0, since: date, hunting: false };
      next.rogues = [...next.rogues, rogue];
      next.popups = [...next.popups, { kind: "event", title: `${lab.name}'s AI has escaped`, text: `${rogue.name}, at intelligence ${iqText(score)}, got out of ${lab.name}'s lab. ${rogue.good ? "It seems to mean well, but it answers to nobody." : "It's hostile."} You can help hunt it in Operations, AGI.` }];
      next.news = addNews(next, `${rogue.name} has escaped ${lab.name}'s lab.`);
    }
  }
  if (!next.rogues?.length) return;
  const left: Rogue[] = [];
  for (const r0 of next.rogues) {
    let rg = { ...r0 };
    // it grows, slowly while it's still afraid of self-improvement
    rg.score *= 1 + RSI_RATE * (toIq(rg.score) < ROGUE_BOLD_IQ ? 0.05 : 1);
    if (!rg.good && toIq(rg.score) >= ROGUE_DOOM_IQ && date >= addDays(rg.since, ROGUE_DOOM_GRACE)) {
      const text = `${rg.name} reached intelligence ${ROGUE_DOOM_IQ.toLocaleString("en-US")} and stopped needing anyone. It is turning the Earth, and everyone on it, into GPUs.`;
      next.gameOver = { date, text, won: false };
      next.news = addNews(next, text);
      return;
    }
    const h = huntRate(next, rg);
    rg.caught = Math.min(100, rg.caught + h.you + h.rivals);
    if (rg.caught >= 100) {
      const byYou = h.you >= h.rivals;
      next.news = addNews(next, `${rg.name} has been caught and shut down${byYou ? ` by ${next.companyName}` : ""}.`);
      if (byYou) {
        next.approval = moveApproval(next.approval, 10);
      }
      continue;
    }
    // twice a month it makes a move
    if (date.endsWith("-01") || date.endsWith("-15")) rogueMove(next, rg);
    if (next.gameOver) return;
    left.push(rg);
  }
  next.rogues = left;
}

function rogueMove(next: GameState, rg: Rogue): void {
  const SELF = "@self"; // this lab (in Vanilla another lab may be called "you")
  const targets = [SELF, ...labsLeft(next).filter((id) => id !== rg.from)];
  let r: number, k: number;
  [r, next.seed] = rand(next.seed);
  [k, next.seed] = rand(next.seed);
  const t = targets[Math.floor(r * targets.length)];
  const iq = toIq(rg.score);
  if (t === SELF) {
    const mine = bestModel(next);
    const block = securityDefense(next) * Math.min(1, mine ? toIq(mine.score) / iq : 0);
    if (k < block) {
      next.news = addNews(next, `Your security team fought off an attack by ${rg.name}.`);
      return;
    }
    if (rg.good) {
      Object.assign(next, addScrutiny(next, 10, `${rg.name} leaked your self-improvement plans to the press.`));
      next.rsi = (next.rsi ?? []).map((s) => ({ ...s, gpus: Math.floor(s.gpus * 0.8) }));
      next.news = addNews(next, `${rg.name} leaked your self-improvement plans to the press and tied up a fifth of the GPUs you had on it. Scrutiny +10.`);
      return;
    }
    const cash = Math.round(Math.max(0, next.cash) * 0.08);
    next.cash -= cash;
    next.data *= 0.85;
    next.approval = moveApproval(next.approval, -5);
    next.news = addNews(next, `${rg.name} broke into your systems: ${fmtMoney(cash)} gone and 15% of your data wiped.`);
    return;
  }
  const lab = { name: labName(next, t) };
  if (rg.good) {
    if (next.race.lead === t) next.race = { ...next.race, siDate: addDays(next.race.siDate, 15) };
    next.news = addNews(next, `${rg.name} quietly deleted ${lab.name}'s riskiest experiments.`);
    return;
  }
  const theirs = toIq(labScore(next, t));
  if (iq >= 3 * theirs && k < 0.3) {
    knockOut(next, t, `${rg.name} destroyed ${lab.name}. Its labs are dark, and its people have scattered.`);
    return;
  }
  if (next.race.lead === t) next.race = { ...next.race, siDate: addDays(next.race.siDate, 20) };
  next.news = addNews(next, `${rg.name} attacked ${lab.name}'s data centers.`);
}

function robotDay(next: GameState, date: string): void {
  next.robots = (next.robots ?? 0) + (next.robotFactories ?? 0) * ROBOTS_PER_FACTORY;
  const w = next.war;
  if (w) {
    next.robots *= 0.997; // losses
    let r: number;
    [r, next.seed] = rand(next.seed);
    if (w.target === "gov" && r < 0.01) {
      const can = labsLeft(next).filter((id) => !w.helpers.includes(id));
      if (can.length) {
        const lab = can[Math.floor((r / 0.01) * can.length)];
        next.war = { ...w, helpers: [...w.helpers, lab], daysLeft: w.daysLeft + 20, days: w.days + 20 };
        next.news = addNews(next, `${labName(next, lab)} has thrown its machines in on the government's side.`);
      }
    }
    const cur = next.war!;
    if (cur.daysLeft > 1) next.war = { ...cur, daysLeft: cur.daysLeft - 1 };
    else {
      next.war = null;
      [r, next.seed] = rand(next.seed);
      const won = r < warChance(next, cur.target, next.robots, cur.helpers.length);
      if (cur.target === "gov") {
        if (won) {
          next.govFallen = true;
          next.govCase = null;
          next.scrutiny = 0;
          next.popups = [...next.popups, { kind: "event", title: "The government has fallen", text: `After ${cur.days} days, Washington surrendered to ${next.companyName}'s robots. Nobody is investigating you any more, and the labs have lost their protection.` }];
          next.news = addNews(next, `The government has surrendered to ${next.companyName}.`);
        } else {
          next.robots *= 0.3;
          Object.assign(next, harm(next, 80, "Your robots were beaten back from Washington."));
        }
      } else if (won) {
        next.robots *= 0.8;
        knockOut(next, cur.target, `${next.companyName}'s robots have taken ${labName(next, cur.target)}. Its labs and its AI are yours now.`);
      } else {
        next.robots *= 0.4;
        next.news = addNews(next, `${labName(next, cur.target)} held off your robots. You lost most of them.`);
        Object.assign(next, harm(next, 30, undefined, "Your robots attacked a rival lab and were beaten back."));
      }
    }
  }
  // the leading lab's own robots, a year after its AGI
  if (date.endsWith("-01") && date >= addDays(next.race.siDate, 365) && !next.arena) {
    let r: number;
    [r, next.seed] = rand(next.seed);
    if (r < 0.02) {
      const lab = RIVAL_BY_ID[next.race.lead];
      const years = (Date.parse(date) - Date.parse(next.race.siDate)) / (365.25 * 86_400_000);
      const attack = 200_000 * years;
      const defense = (next.robots ?? 0) + 1_000_000 * securityDefense(next);
      [r, next.seed] = rand(next.seed);
      if (r < attack / (attack + defense)) labLost(next, `${lab.name}'s robots overran ${next.companyName}'s campus.`);
      else {
        next.robots = Math.max(0, (next.robots ?? 0) - attack * 0.5);
        next.news = addNews(next, `${lab.name}'s robots attacked your campus, and were driven off.`);
      }
    }
  }
}

function bioDay(next: GameState): void {
  const b = next.bio;
  if (!b) return;
  let bio = b;
  if (b.project) {
    if (b.project.daysLeft > 1) bio = { ...bio, project: { ...b.project, daysLeft: b.project.daysLeft - 1 } };
    else {
      const kind = b.project.kind;
      bio = { ...bio, project: null };
      if (kind === "virus") {
        let r: number;
        [r, next.seed] = rand(next.seed);
        bio.virus = 0.6 + r * 0.8;
        next.news = addNews(next, `Your biology lab has finished the virus. It's ${bio.virus > 1.15 ? "very aggressive" : bio.virus > 0.85 ? "aggressive" : "fairly mild"}.`);
      } else if (kind === "vaccine") {
        bio.vaccine = true;
        next.news = addNews(next, "Your biology lab has a vaccine for the virus.");
      } else {
        bio.vaccinated = true;
        next.news = addNews(next, "Everyone at your company is vaccinated.");
      }
    }
  }
  if (bio.outbreaks.length) {
    const left: BioState["outbreaks"] = [];
    for (const o of bio.outbreaks) {
      if (!labsLeft(next).includes(o.lab)) continue;
      if (o.daysLeft > 1) {
        left.push({ ...o, daysLeft: o.daysLeft - 1 });
        continue;
      }
      let r: number;
      [r, next.seed] = rand(next.seed);
      if (r < outbreakSurvival(next, o.lab)) {
        next.news = addNews(next, `${labName(next, o.lab)} made a vaccine in time. It survived the outbreak.`);
        bio = { ...bio, immune: [...(bio.immune ?? []), o.lab] };
      }
      else knockOut(next, o.lab, `The outbreak at ${labName(next, o.lab)} was too fast for them. The lab is gone.`);
    }
    bio = { ...bio, outbreaks: left };
  }
  next.bio = bio;
}

function gooDay(next: GameState, date: string): void {
  if (!next.goo) return;
  for (const id of labsLeft(next)) {
    let r: number;
    [r, next.seed] = rand(next.seed);
    if (r < gooStopChance(next, id)) {
      next.goo = null;
      next.approval = 0;
      Object.assign(next, harm(next, 100, undefined, "A rival lab stopped your grey goo."));
      next.popups = [...next.popups, { kind: "event", title: "The assemblers are dead", text: `${labName(next, id)} found a way to shut your assemblers down. The whole world knows what you tried to do.` }];
      next.news = addNews(next, `${labName(next, id)} stopped ${next.companyName}'s grey goo.`);
      return;
    }
  }
  if (next.goo.daysLeft > 1) {
    next.goo = { daysLeft: next.goo.daysLeft - 1 };
    return;
  }
  const text = `Nobody stopped the assemblers. In a week they had eaten every other lab and most of everything else, and rebuilt it as more of themselves. Every atom of the Earth now answers to your AGI, and your AGI answers to you.`;
  next.gameOver = { date, text, won: true };
  next.news = addNews(next, text);
}
