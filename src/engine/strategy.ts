import { TALENT_ON } from "../content/elites";
// The five strategies (docs/strategies.md): the charter, the five markets, the government (standing, bills, laws,
// evidence), operations between labs, the commons, and each strategy's own victory. Pure rules, no UI.
// game.ts calls in here from its market functions and its daily tick; arena.ts delivers messages between labs.
import { ALGORITHM_BY_ID, DOCTRINES, isDoctrine, type Doctrine, type Field } from "../content/algorithms";
import {
  ALLY_ON,
  CHARTER_CHANGE_APPROVAL,
  CHARTER_CHANGE_DAYS,
  DOCTRINE_DEFS,
  forbiddenPair,
  OFF_CHARTER_COST,
  OFF_CHARTER_TIER,
  RIVAL_CHARTERS,
  ASCENSION_NEEDS_TREATY,
} from "../content/doctrines";
import { BILL_DAYS, BILL_RESISTANCE, LAWS, LICENCE_STANDING, POLICY_WINDOW_DAYS, PROPOSE_STANDING, STORY_LAW_ORDER, type LawId } from "../content/laws";
import { PRICE_TIERS, DEMAND_EXPONENT } from "../content/funding";
import { toIq, fromIq } from "../content/difficulty";
import { RIVAL_BY_ID } from "../content/rivals";
import { capabilityLevel } from "../content/capabilities";
import {
  addDays,
  addNews,
  addScrutiny,
  alignLevel,
  approvalTaste,
  bestCovert,
  covertSpyArrives,
  canCovert,
  COVERT_OP_COST_MULT,
  COVERT_COOLDOWN_MULT,
  COVERT_CHANCE_CAP,
  bestModel,
  companyStage,
  companyValuation,
  covertChance,
  daysBetween,
  effort,
  fmtMoney,
  grudge,
  harm,
  labValuation,
  leadRival,
  modelFeatures,
  modelServed,
  moveApproval,
  raceProgress,
  rand,
  readyText,
  rivalModel,
  rivalRep,
  rivalSecurity,
  spiesOpen,
  visibleRivals,
  type GameState,
  type Model,
} from "./game";

// ---------- State ----------

export interface Charter {
  main: Doctrine;
  ally: Doctrine | null;
}

export interface Bill {
  law: LawId;
  by: string; // the lab that proposed it ("you" in story mode for the player)
  byName: string;
  support: number;
  opposition: number;
  ends: string;
}

/** Proof of something a lab did: a traced operation, dirt, a whistleblower. It lasts a year. */
export interface Evidence {
  against: string; // the lab it's about
  holder: string; // the lab holding it
  text: string;
  weight: number;
  date: string;
}

/** Something one lab did to another in Vanilla, delivered by the world at the end of the day. */
export interface LabMsg {
  to: string;
  from: string;
  fromName: string;
  kind: "evidence" | "tip" | "points" | "users" | "poison" | "delay" | "pay" | "gift" | "insider";
  amount: number;
  text: string;
}

export interface StratState {
  charter: Charter | null;
  charterChange: { to: Charter; done: string } | null;
  nudged: boolean; // told to pick a charter
  standing: number; // 0–100: how much the government trusts you
  rivalStanding: Record<string, number>; // story mode: the scripted labs' standing
  bills: Bill[]; // in Congress now
  laws: LawId[]; // on the books
  lawDates: Partial<Record<LawId, string>>;
  treatyBy: string | null; // who proposed the treaty that passed
  billPush: Partial<Record<LawId, { s: number; o: number }>>; // Vanilla: today's lobbying, summed by the world
  windowUntil: string | null; // a policy window: bills gain support twice as fast
  evidence: Evidence[]; // what you hold on other labs
  exposure: Evidence[]; // what others hold on you (story mode; in Vanilla, it's in their own evidence)
  stakes: Record<string, number>; // share of each other lab you own
  kompromat: Record<string, string>; // lab id -> when you took it
  insiders: Record<string, string>; // lab id -> when you planted someone there
  known: string[]; // labs whose charter you've found out
  priceWarUntil: string | null;
  dealUntil: string | null;
  rushUntil: string | null; // a launch rush after a release that reached a new capability step (Ship it)
  rspBroken: boolean;
  poisoned: boolean; // your running pretraining run was poisoned
  victory: { commons: number; puppet: number };
  outbox: LabMsg[];
  lastBrief: string | null;
}

export function freshStrat(): StratState {
  return {
    charter: null,
    charterChange: null,
    nudged: false,
    standing: 30,
    rivalStanding: {},
    bills: [],
    laws: [],
    lawDates: {},
    treatyBy: null,
    billPush: {},
    windowUntil: null,
    evidence: [],
    exposure: [],
    stakes: {},
    kompromat: {},
    insiders: {},
    known: [],
    priceWarUntil: null,
    dealUntil: null,
    rushUntil: null,
    rspBroken: false,
    poisoned: false,
    victory: { commons: 0, puppet: 0 },
    outbox: [],
    lastBrief: null,
  };
}

/** The lab's own id: its Vanilla id, or "you". */
export function selfId(state: GameState): string {
  return state.arena?.self ?? "you";
}

const has = (state: Pick<GameState, "algorithms">, id: string) => state.algorithms.includes(id);
const yearOf = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 1) / 12;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

// ---------- Charter ----------

export function charterHas(state: GameState, d: Doctrine): boolean {
  const c = state.strat?.charter;
  return !!c && (c.main === d || c.ally === d);
}

export function mainDoctrine(state: GameState): Doctrine | null {
  return state.strat?.charter?.main ?? null;
}

/** Why you can't learn this doctrine skill (tier and charter rules), or null. Shared skills always pass. */
export function whyNotDoctrineSkill(state: GameState, id: string): string | null {
  const a = ALGORITHM_BY_ID[id];
  if (!a || !isDoctrine(a.field)) return null;
  if (a.field === "covert") return null; // Covert skills are open to everyone, at any tier
  const tier = a.tier ?? 1;
  if (tier > OFF_CHARTER_TIER && !charterHas(state, a.field)) return `Tier ${tier}: needs ${DOCTRINE_DEFS[a.field].name} in your charter.`;
  return null;
}

/** Points multiplier for a skill: doctrines outside your charter cost more. With no charter yet, nothing does. */
export function doctrineCostMult(state: GameState, id: string): number {
  const a = ALGORITHM_BY_ID[id];
  if (!a || !isDoctrine(a.field) || !state.strat?.charter || a.field === "covert") return 1; // Covert never costs extra
  return charterHas(state, a.field) ? 1 : OFF_CHARTER_COST;
}

export function whyNotCharter(state: GameState, main: Doctrine, ally: Doctrine | null): string | null {
  if (!DOCTRINES.includes(main)) return "No such doctrine.";
  if (ally && !ALLY_ON) return "Charters have one doctrine.";
  if (ally === main) return "Pick a different ally.";
  if (ally && forbiddenPair(main, ally)) return `${DOCTRINE_DEFS[main].name} and ${DOCTRINE_DEFS[ally].name} can't share a charter.`;
  const c = state.strat.charter;
  if (c && c.main === main && c.ally === ally) return "That's your charter already.";
  if (state.strat.charterChange) return `Your charter is already changing (done ${state.strat.charterChange.done}).`;
  return null;
}

/** Pick a charter. The first one is free and immediate; changing it later takes 90 days and costs approval. */
export function setCharter(state: GameState, main: Doctrine, ally: Doctrine | null): GameState {
  if (whyNotCharter(state, main, ally)) return state;
  const name = `${DOCTRINE_DEFS[main].name}${ally ? ` with ${DOCTRINE_DEFS[ally].name}` : ""}`;
  if (!state.strat.charter)
    return covertSpyArrives({ ...state, strat: { ...state.strat, charter: { main, ally } }, news: addNews(state, `${state.companyName} adopted its charter: ${name}.`) });
  const done = addDays(state.date, CHARTER_CHANGE_DAYS);
  return covertSpyArrives({
    ...state,
    approval: moveApproval(state.approval, -CHARTER_CHANGE_APPROVAL),
    strat: { ...state.strat, charterChange: { to: { main, ally }, done } },
    news: addNews(state, `${state.companyName} is changing its charter to ${name}. It takes effect on ${done}. Approval −${CHARTER_CHANGE_APPROVAL}.`),
  });
}

/** A scripted lab's charter on a date. */
export function rivalCharter(id: string, date: string): Charter | null {
  const c = RIVAL_CHARTERS[id];
  if (!c) return null;
  if (c.from && c.then && date >= c.from) return { main: c.then, ally: c.main === c.then ? (c.ally ?? null) : c.main };
  return { main: c.main, ally: c.ally ?? null };
}

/** A lab's charter as you know it: scripted labs' are public; Vanilla labs' only once scouted or shown. */
export function knownCharter(state: GameState, id: string): Charter | null {
  if (!state.arena) return rivalCharter(id, state.date);
  const p = state.arena.peers.find((x) => x.id === id);
  if (!p?.charter) return null;
  return state.strat.known.includes(id) || p.shown ? p.charter : null;
}

// ---------- Markets ----------
// Five markets that want different things. Each model's share is its pull in each market over everyone's there,
// weighted by how big each market is; its price per user is the same blend of each market's price.

export type Segment = "consumer" | "developer" | "enterprise" | "government" | "frontier";
export const SEGMENTS: Segment[] = ["consumer", "developer", "enterprise", "government", "frontier"];
export const SEGMENT_NAMES: Record<Segment, string> = {
  consumer: "Consumers",
  developer: "Developers",
  enterprise: "Enterprise",
  government: "Government",
  frontier: "Frontier",
};
export const SEGMENT_TEXT: Record<Segment, string> = {
  consumer: "Want good enough and cheap: intelligence counts only up to what they need, then features, approval and price.",
  developer: "Want an API and low prices; open weights count double.",
  enterprise: "Want trust: a certificate (or Enterprise sales), a model that tested well and few incidents. Pay well.",
  government: "Opens once a law is on the books. Only certified models from labs with standing of 40 or more, split by standing.",
  frontier: "Want the smartest model there is, and pay the most for it.",
};

/** How AI users split between the markets on a date. */
export function segmentShares(state: GameState): Record<Segment, number> {
  const t = clamp((yearOf(state.date) - 2019) / 8, 0, 1);
  const first = Object.values(state.strat?.lawDates ?? {}).sort()[0];
  const gov = first ? Math.min(0.1, 0.03 + (0.07 * Math.max(0, daysBetween(first, state.date))) / 730) : 0;
  const raw: Record<Segment, number> = { consumer: 0.6 - 0.25 * t, developer: 0.15, enterprise: 0.2 + 0.1 * t, government: gov, frontier: 0.05 + 0.15 * t };
  const sum = SEGMENTS.reduce((n, s) => n + raw[s], 0);
  return Object.fromEntries(SEGMENTS.map((s) => [s, raw[s] / sum])) as Record<Segment, number>;
}

/** Intelligence a market needs; past it, more counts only a little. */
export function segmentNeed(date: string, seg: Segment): number {
  const y = Math.max(0, yearOf(date) - 2018);
  return seg === "consumer" ? 25 + 10 * y : seg === "enterprise" ? 30 + 12 * y : seg === "government" ? 30 + 10 * y : Infinity;
}

/** Past what a market needs, more intelligence counts to this power (it used to be 0.25: being smarter barely helped). */
export const PAST_NEED_EXPONENT = 0.5;

function capped(iq: number, need: number): number {
  return iq <= need ? iq : need * (iq / need) ** PAST_NEED_EXPONENT;
}

/** Every market keeps a long tail: small labs, open models and people who never switch. It pulls this share of
 *  everyone else's pull, so no single model ever takes more than about 90% of a market. */
export const MARKET_TAIL = 0.1;
/** How much scripted rivals' products improve over the race: features 1 → 1 + this. */
export const RIVAL_FEATURE_GROWTH = 0.75;

/** Everything a pull needs to know about one model, whoever's it is. */
export interface PullInput {
  iq: number;
  features: number; // modelFeatures, or a rival's stand-in
  taste: number; // approval and the like
  api: boolean;
  open: boolean;
  certified: boolean;
  enterpriseSales: boolean;
  tested: number; // how aligned it looked (30 if never tested)
  incidents: number;
  standing: number;
  govContracts: boolean;
  price: number; // the owner's price multiplier
  boost: Partial<Record<Segment, number>>; // freemium, deals, price wars, a scripted lab's focus
}

/** How steeply each market's pull grows with intelligence (the frontier market uses DEMAND_EXPONENT, 2.5). */
export const CONSUMER_K = 2;
export const DEVELOPER_K = 2;
export const ENTERPRISE_K = 2;

const PRICE_ELASTICITY: Record<Segment, number> = { consumer: 1.5, developer: 1.5, enterprise: 0.7, government: 0.3, frontier: 0.5 };

export function segPull(state: GameState, x: PullInput, seg: Segment): number {
  const need = segmentNeed(state.date, seg);
  const pf = x.open ? 1 : Math.max(0.2, x.price) ** -PRICE_ELASTICITY[seg];
  const b = x.boost[seg] ?? 1;
  switch (seg) {
    case "consumer":
      return capped(x.iq, need) ** CONSUMER_K * x.features * x.taste * pf * (x.open ? 1.3 : 1) * b;
    case "developer":
      return x.iq ** DEVELOPER_K * (x.api || x.open ? 1 : 0.3) * (x.open ? 2 : 1) * Math.sqrt(x.taste) * pf * b;
    case "enterprise": {
      const trust = (0.3 + x.tested / 100) ** 2 * 0.85 ** Math.min(5, x.incidents);
      const cert = x.certified ? 1 : x.enterpriseSales ? 0.4 : 0.15;
      return capped(x.iq, need) ** ENTERPRISE_K * x.features * trust * cert * pf * b;
    }
    case "government": {
      if (!x.certified || !x.govContracts || x.standing < LICENCE_STANDING || !(state.strat?.laws.length)) return 0;
      return capped(x.iq, need) * (x.standing / 50) ** 2 * pf * b;
    }
    case "frontier":
      return x.iq ** DEMAND_EXPONENT * x.features * x.taste * pf * b;
  }
}

/** One of your models, as the markets see it. */
export function myPullInput(state: GameState, m: Model): PullInput {
  const war = !!state.strat?.priceWarUntil && state.strat.priceWarUntil > state.date;
  const deal = !!state.strat?.dealUntil && state.strat.dealUntil > state.date;
  const rush = !!state.strat?.rushUntil && state.strat.rushUntil > state.date;
  const freemium = has(state, "mk_freemium") ? 1.4 : 1;
  const open = !!m.open;
  return {
    iq: toIq(m.score),
    features: modelFeatures(m) * (open && has(state, "cm_standards") ? 1.5 : 1),
    taste: approvalTaste(state.approval) * algoDemandAll(state) * (rush ? 1.3 : 1),
    api: m.features.includes("api") || m.features.includes("tools"),
    open,
    certified: !!m.certified,
    enterpriseSales: has(state, "mk_enterprise"),
    tested: m.tested ?? 40, // buyers assume so-so before a test
    incidents: m.incidents,
    standing: state.strat?.standing ?? 30,
    govContracts: has(state, "tp_contracts"),
    price: (m.price ?? 1) * (war ? 0.5 : 1),
    boost: { consumer: freemium * (deal ? 1.6 : 1) * (war ? 2 : 1), developer: freemium * (war ? 2 : 1), enterprise: war ? 1.5 : 1 },
  };
}

function algoDemandAll(state: GameState): number {
  return state.algorithms.reduce((m, id) => m * (ALGORITHM_BY_ID[id]?.demandAll ?? 1), 1);
}

/** What a scripted lab's charter makes it good at. */
const CHARTER_FOCUS: Record<Doctrine, Partial<Record<Segment, number>>> = {
  frontier: { frontier: 1.5 },
  trust: { enterprise: 2, government: 1.5 },
  market: { consumer: 1.5, developer: 1.2 },
  covert: {},
  commons: { developer: 2, consumer: 0.8 },
};

/** A scripted lab's best model, as the markets see it. */
export function rivalPullInput(state: GameState, id: string, score: number, taste: number): PullInput {
  const c = rivalCharter(id, state.date);
  const main = c?.main;
  const year = yearOf(state.date);
  return {
    iq: toIq(score),
    features: 1 + RIVAL_FEATURE_GROWTH * raceProgress(state), // was 1.5: rivals' products ran away from yours
    taste,
    api: year >= 2020,
    open: main === "commons",
    certified: main === "trust" && year >= 2023,
    enterpriseSales: year >= 2022,
    tested: main === "trust" ? 70 : main === "frontier" ? 40 : 50,
    incidents: 0,
    standing: state.strat?.rivalStanding?.[id] ?? rivalRestStanding(id, state.date),
    govContracts: main === "trust",
    price: main === "market" ? 0.85 : 1,
    boost: main ? CHARTER_FOCUS[main] : {},
  };
}

/** Each market's total pull: your released models, the scripted labs' and the other Vanilla labs'. */
export function segTotals(state: GameState, extra?: Model, rivalPull?: (state: GameState, id: string) => Record<Segment, number>): Record<Segment, number> {
  const out = Object.fromEntries(SEGMENTS.map((s) => [s, 0])) as Record<Segment, number>;
  for (const m of state.models)
    if ((m.released && m.serving > 0) || m.id === extra?.id) {
      // a model nobody can reach (no serving GPUs) draws nobody
      const x = myPullInput(state, m);
      for (const s of SEGMENTS) out[s] += segPull(state, x, s);
    }
  if (rivalPull) for (const r of visibleRivals(state)) {
    const p = rivalPull(state, r.id);
    for (const s of SEGMENTS) out[s] += p[s];
  }
  for (const p of state.arena?.peers ?? []) if (!p.out) for (const s of SEGMENTS) out[s] += p.pulls?.[s] ?? (s === "frontier" ? p.pull : 0);
  for (const s of SEGMENTS) out[s] *= 1 + MARKET_TAIL; // the long tail
  return out;
}

/** A model's market share in each market, and the blend over all of them. */
export function shareBySegment(state: GameState, m: Model, totals: Record<Segment, number>): { by: Record<Segment, number>; total: number } {
  const shares = segmentShares(state);
  const x = myPullInput(state, m);
  const by = Object.fromEntries(SEGMENTS.map((s) => [s, totals[s] > 0 ? (shares[s] * segPull(state, x, s)) / totals[s] : 0])) as Record<Segment, number>;
  return { by, total: SEGMENTS.reduce((n, s) => n + by[s], 0) };
}

// ---------- Prices ----------

/** The smartest open-weights model out there (intelligence): it sets a price floor for consumers and developers. */
export function bestOpenIq(state: GameState): number {
  const mine = state.models.filter((m) => m.released && m.open).reduce((n, m) => Math.max(n, toIq(m.score)), 0);
  const peers = (state.arena?.peers ?? []).reduce((n, p) => Math.max(n, p.out ? 0 : p.openBest ?? 0), 0);
  const rivals = visibleRivals(state).reduce((n, r) => (rivalCharter(r.id, state.date)?.main === "commons" ? Math.max(n, toIq(rivalModel(state, r).score) * 0.9) : n), 0);
  return Math.max(mine, peers, rivals);
}

/** Is anyone's AGI out as open weights (The commons): then nobody charges more than the low price anywhere. */
export function commonsFloor(state: GameState): boolean {
  const mine = state.models.some((m) => m.released && m.open && toIq(m.score) >= 150) && has(state, "cm_commons");
  return mine || (state.arena?.peers ?? []).some((p) => !p.out && p.commonsFloor);
}

/** What one user of this model pays a day in a market. Open models earn nothing, unless you host them. */
export function segPrice(state: GameState, m: Model, seg: Segment, floor = bestOpenIq(state)): number {
  const low = PRICE_TIERS[PRICE_TIERS.length - 1].price;
  if (m.open) return has(state, "cm_hosting") ? low * 0.5 : 0;
  const iq = toIq(m.score);
  let tier = (PRICE_TIERS.find((t) => iq >= t.minIq) ?? PRICE_TIERS[PRICE_TIERS.length - 1]).price;
  if (commonsFloor(state) || ((seg === "consumer" || seg === "developer") && iq <= floor)) tier = low;
  const base = seg === "consumer" ? Math.min(tier, 0.015) : seg === "developer" ? tier * 0.6 : seg === "enterprise" ? Math.max(0.02, tier * 2) : seg === "government" ? Math.max(0.03, tier * 2.5) : tier * 1.3;
  const war = !!state.strat?.priceWarUntil && state.strat.priceWarUntil > state.date;
  return base * (m.price ?? 1) * (war ? 0.5 : 1) * (has(state, "mk_freemium") && (seg === "consumer" || seg === "developer") ? 0.85 : 1);
}

/** The highest and lowest price you can set (a multiple of the market price). */
export const PRICE_RANGE: [number, number] = [0.5, 2];

export function whyNotSetPrice(state: GameState, modelId: number, price: number): string | null {
  if (!has(state, "mk_pricing")) return "Needs Pricing from the Market skill.";
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (m.open) return "Open models are free.";
  if (price < PRICE_RANGE[0] || price > PRICE_RANGE[1]) return `Between ×${PRICE_RANGE[0]} and ×${PRICE_RANGE[1]}.`;
  return null;
}

export function setPrice(state: GameState, modelId: number, price: number): GameState {
  if (whyNotSetPrice(state, modelId, price)) return state;
  return { ...state, models: state.models.map((m) => (m.id === modelId ? { ...m, price } : m)) };
}

// ---------- Product operations ----------

export const PRICE_WAR_DAYS = 60;
export const DEAL_DAYS = 180;

export function whyNotPriceWar(state: GameState): string | null {
  if (!has(state, "mk_pricewar")) return "Needs Price war from the Market skill.";
  if (!state.models.some((m) => m.released && !m.open)) return "Release a model first.";
  if (state.strat.priceWarUntil && state.strat.priceWarUntil > state.date) return "A price war is already on.";
  return readyText(state, "pricewar");
}

export function startPriceWar(state: GameState): GameState {
  if (whyNotPriceWar(state)) return state;
  const until = addDays(state.date, PRICE_WAR_DAYS);
  return {
    ...state,
    strat: { ...state.strat, priceWarUntil: until },
    readyOn: { ...state.readyOn, pricewar: addDays(state.date, PRICE_WAR_DAYS + 120) },
    news: addNews(state, `${state.companyName} has cut its prices in half until ${until}. Consumers and developers are flocking to it.`),
  };
}

export function dealCost(state: GameState): number {
  return Math.round((companyValuation(state) * 0.02) / 10_000) * 10_000 + 200_000;
}

export function whyNotDeal(state: GameState): string | null {
  if (!has(state, "reach3")) return "Needs Distribution deals from the Market skill.";
  if (state.strat.dealUntil && state.strat.dealUntil > state.date) return `Your deal runs until ${state.strat.dealUntil}.`;
  if (!state.models.some((m) => m.released)) return "Release a model first.";
  if (state.cash < dealCost(state)) return "Not enough cash.";
  return null;
}

export function distributionDeal(state: GameState): GameState {
  if (whyNotDeal(state)) return state;
  const until = addDays(state.date, DEAL_DAYS);
  return {
    ...state,
    cash: state.cash - dealCost(state),
    strat: { ...state.strat, dealUntil: until },
    news: addNews(state, `A big platform made ${state.companyName}'s model its default assistant until ${until}.`),
  };
}

/** Stock bought in 5% steps, at a 20% premium to what the lab is worth. */
export const STAKE_STEP = 0.05;
export function stakeCost(state: GameState, id: string): number {
  return Math.round((labValuation(state, id) * STAKE_STEP * 1.2) / 10_000) * 10_000;
}

export function whyNotBuyStake(state: GameState, id: string): string | null {
  if (!has(state, "mk_takeover")) return "Needs Hostile takeover from the Market skill.";
  if (!labTargets(state).some((t) => t.id === id)) return "That lab isn't in the race.";
  if ((state.strat.stakes[id] ?? 0) >= 0.5) return "You already own half of it.";
  if (state.cash < stakeCost(state, id)) return "Not enough cash.";
  return null;
}

export function buyStake(state: GameState, id: string): GameState {
  if (whyNotBuyStake(state, id)) return state;
  const share = Math.min(1, (state.strat.stakes[id] ?? 0) + STAKE_STEP);
  return {
    ...state,
    cash: state.cash - stakeCost(state, id),
    strat: { ...state.strat, stakes: { ...state.strat.stakes, [id]: share } },
    news: addNews(state, `${state.companyName} now owns ${Math.round(share * 100)}% of ${targetName(state, id)}.`),
  };
}

export function acquireCost(state: GameState, id: string): number {
  return Math.round((labValuation(state, id) * 1.5 * (1 - (state.strat.stakes[id] ?? 0))) / 10_000) * 10_000;
}

export function whyNotAcquire(state: GameState, id: string): string | null {
  if (!has(state, "mk_acquire")) return "Needs Acquisitions from the Market skill.";
  const t = labTargets(state).find((x) => x.id === id);
  if (!t) return "That lab isn't in the race.";
  if (!state.arena && id === leadRival(state).id) return "The lab leading the race won't sell.";
  if (labValuation(state, id) > companyValuation(state) / 5) return "Only a lab worth less than a fifth of you will sell.";
  if (state.cash < acquireCost(state, id)) return "Not enough cash.";
  return null;
}

/** Buy a weak lab whole: it's out of the race, and you get a share of its GPUs. */
export function acquireLab(state: GameState, id: string): GameState {
  if (whyNotAcquire(state, id)) return state;
  const name = targetName(state, id);
  const cost = acquireCost(state, id);
  const text = `${state.companyName} bought ${name} for ${fmtMoney(cost)}.`;
  const out: GameState = { ...state, cash: state.cash - cost, news: addNews(state, text), strat: { ...state.strat, stakes: { ...state.strat.stakes, [id]: 1 } } };
  if (state.arena) out.arenaHits = [...(state.arenaHits ?? []), { lab: id, text: `${name} was bought by ${state.companyName}.` }];
  else out.takenLabs = [...(state.takenLabs ?? []), id];
  return out;
}

// ---------- Government: standing, bills, laws ----------

export function lawOn(state: GameState, law: LawId): boolean {
  return !!state.strat?.laws.includes(law);
}

export function rivalRestStanding(id: string, date: string): number {
  const main = rivalCharter(id, date)?.main;
  return main === "trust" ? 60 : main === "commons" ? 45 : main === "market" ? 40 : main === "frontier" ? 35 : 25;
}

/** Where your standing settles: policy advisers, a kept scaling policy, certified models and alignment raise it. */
export function restingStanding(state: GameState): number {
  const e = effort(state);
  const cert = state.models.filter((m) => m.certified && m.released).length;
  return clamp(
    25 + Math.min(25, e.policy * 1.5) + (has(state, "tp_rsp") && !state.strat.rspBroken ? 10 : 0) + Math.min(15, cert * 5) + Math.min(10, Math.max(0, alignLevel(state) - 1) * 2) - (has(state, "fr_crunch") ? 5 : 0),
    0,
    95,
  );
}

export function moveStanding(state: GameState, delta: number): number {
  return clamp((state.strat?.standing ?? 30) + delta, 0, 100);
}

export function briefCost(state: GameState): number {
  return 150_000 * (1 + companyStage(state));
}

export function whyNotBrief(state: GameState): string | null {
  if (!has(state, "tp_policy")) return "Needs Policy office from Trust and Policy.";
  if (!state.models.some((m) => m.tested !== null)) return "Test a model's alignment first: that's what you brief them on.";
  if (state.cash < briefCost(state)) return "Not enough cash.";
  return readyText(state, "brief");
}

/** Brief the government: show them a model and its alignment report. Standing rises with how aligned it looked. */
export function briefGovernment(state: GameState): GameState {
  if (whyNotBrief(state)) return state;
  const tested = Math.max(...state.models.filter((m) => m.tested !== null).map((m) => m.tested!));
  const gain = Math.round(3 + tested / 15);
  return {
    ...state,
    cash: state.cash - briefCost(state),
    strat: { ...state.strat, standing: moveStanding(state, gain), lastBrief: state.date },
    readyOn: { ...state.readyOn, brief: addDays(state.date, 60) },
    news: addNews(state, `You briefed officials in Washington on your models. Standing +${gain}.`),
  };
}

export function certifyCost(state: GameState): number {
  return 300_000 * (1 + companyStage(state));
}

export function whyNotCertify(state: GameState, modelId: number): string | null {
  if (!has(state, "tp_audits")) return "Needs Third-party audits from Trust and Policy.";
  const m = state.models.find((x) => x.id === modelId);
  if (!m) return "No such model.";
  if (m.certified) return "Already certified.";
  if (m.tested === null) return "Test its alignment first.";
  if (m.flagged || m.tested < 60) return "It has to look at least 60% aligned in its last test.";
  if (state.cash < certifyCost(state)) return "Not enough cash.";
  return null;
}

/** An audit on top of a passed alignment test: the model can sell to enterprise, and to the government once a law passes. */
export function certifyModel(state: GameState, modelId: number): GameState {
  if (whyNotCertify(state, modelId)) return state;
  const m = state.models.find((x) => x.id === modelId)!;
  return {
    ...state,
    cash: state.cash - certifyCost(state),
    models: state.models.map((x) => (x.id === modelId ? { ...x, certified: true } : x)),
    strat: { ...state.strat, standing: moveStanding(state, 3) },
    news: addNews(state, `${m.name} passed its audit and is certified. Enterprise and government buyers can use it. Standing +3.`),
  };
}

export function billCost(state: GameState): number {
  const window = !!state.strat.windowUntil && state.strat.windowUntil > state.date;
  return Math.round((1_000_000 * (1 + companyStage(state))) / (window ? 2 : 1));
}

export function whyNotPropose(state: GameState, law: LawId): string | null {
  const def = LAWS[law];
  if (law === "open_ban" ? !has(state, "mk_assoc") && !has(state, "tp_lobby") : !has(state, "tp_lobby")) return law === "open_ban" ? "Needs Lobbying for bills or Industry association." : "Needs Lobbying for bills from Trust and Policy.";
  if (law === "treaty" && !has(state, "tp_authority")) return "Needs Global AI authority from Trust and Policy.";
  if (def.needs && !lawOn(state, def.needs)) return `${LAWS[def.needs].name} has to be law first.`;
  if (lawOn(state, law)) return "That's already law.";
  if (state.strat.bills.some((b) => b.law === law)) return "That bill is already in Congress.";
  if (state.strat.bills.some((b) => b.by === selfId(state))) return "You already have a bill in Congress.";
  if (state.strat.standing < PROPOSE_STANDING) return `Needs standing of ${PROPOSE_STANDING}.`;
  if (state.cash < billCost(state)) return "Not enough cash.";
  return null;
}

export function proposeBill(state: GameState, law: LawId): GameState {
  if (whyNotPropose(state, law)) return state;
  const bill: Bill = { law, by: selfId(state), byName: state.companyName, support: 5, opposition: 0, ends: addDays(state.date, BILL_DAYS) };
  return {
    ...state,
    cash: state.cash - billCost(state),
    strat: { ...state.strat, bills: [...state.strat.bills, bill], known: state.strat.known },
    news: addNews(state, `${state.companyName} proposed a bill: ${LAWS[law].name}. Congress votes on ${bill.ends}.`),
  };
}

export function lobbyCost(state: GameState): number {
  return 500_000 * (1 + companyStage(state));
}

/** How much one round of lobbying moves a bill. */
export function lobbyPower(state: GameState, against: boolean): number {
  return 8 * (1 + state.strat.standing / 100) * (against && has(state, "compliance3") ? 2 : 1);
}

export function whyNotLobby(state: GameState, law: LawId, against: boolean): string | null {
  if (against ? !has(state, "mk_assoc") : !has(state, "tp_lobby")) return against ? "Needs Industry association from the Market skill." : "Needs Lobbying for bills from Trust and Policy.";
  if (!state.strat.bills.some((b) => b.law === law)) return "That bill isn't in Congress.";
  if (state.cash < lobbyCost(state)) return "Not enough cash.";
  return readyText(state, `lobby:${law}`);
}

export function lobbyBill(state: GameState, law: LawId, against: boolean): GameState {
  if (whyNotLobby(state, law, against)) return state;
  const n = lobbyPower(state, against);
  const out: GameState = { ...state, cash: state.cash - lobbyCost(state), readyOn: { ...state.readyOn, [`lobby:${law}`]: addDays(state.date, 14) } };
  if (state.arena) {
    const p = state.strat.billPush[law] ?? { s: 0, o: 0 };
    out.strat = { ...state.strat, billPush: { ...state.strat.billPush, [law]: against ? { ...p, o: p.o + n } : { ...p, s: p.s + n } } };
  } else out.strat = { ...state.strat, bills: state.strat.bills.map((b) => (b.law === law ? (against ? { ...b, opposition: b.opposition + n } : { ...b, support: b.support + n }) : b)) };
  out.news = addNews(state, `You lobbied ${against ? "against" : "for"} ${LAWS[law].name}.`);
  return out;
}

/** Support a lab's own bill gains a day from its standing and policy advisers (doubled in a policy window). */
export function dailyBillPush(state: GameState): number {
  const window = !!state.strat.windowUntil && state.strat.windowUntil > state.date;
  return (state.strat.standing / 100) * (1 + effort(state).policy * 0.05) * (window ? 2 : 1) * (has(state, "tp_authority") ? 1.5 : 1);
}

/** A bill's vote: it passes if support beats opposition by BILL_RESISTANCE. Returns the new laws and news. */
export function settleBills(bills: Bill[], laws: LawId[], date: string): { bills: Bill[]; passed: Bill[]; failed: Bill[] } {
  const due = bills.filter((b) => b.ends <= date);
  const passed = due.filter((b) => b.support > b.opposition + BILL_RESISTANCE && !laws.includes(b.law));
  return { bills: bills.filter((b) => b.ends > date), passed, failed: due.filter((b) => !passed.includes(b)) };
}

function applyPassed(next: GameState, passed: Bill[], failed: Bill[]): void {
  for (const b of passed) {
    next.strat.laws = [...next.strat.laws, b.law];
    next.strat.lawDates = { ...next.strat.lawDates, [b.law]: next.date };
    if (b.law === "treaty") next.strat.treatyBy = b.by;
    next.news = addNews(next, `Congress passed ${LAWS[b.law].name}, proposed by ${b.byName}. ${LAWS[b.law].text}`);
    next.popups = [...next.popups, { kind: "paper", paper: "The Washington Ledger", title: `Congress passes ${LAWS[b.law].name}`, deck: `Proposed by ${b.byName}`, text: LAWS[b.law].text }];
  }
  for (const b of failed) next.news = addNews(next, `${LAWS[b.law].name} failed in Congress.`);
}

// ---------- Evidence ----------

export const EVIDENCE_DAYS = 365;

export function evidenceOn(state: GameState, id: string): number {
  return state.strat.evidence.filter((e) => e.against === id).reduce((n, e) => n + e.weight, 0);
}

function addEvidence(list: Evidence[], e: Evidence): Evidence[] {
  return [e, ...list].slice(0, 60);
}

/** Note that another lab has caught something you did: it holds the evidence now. */
function exposed(state: GameState, holder: string, text: string, weight: number): Partial<GameState> {
  const e: Evidence = { against: selfId(state), holder, text, weight, date: state.date };
  if (state.arena) return { strat: { ...state.strat, outbox: [...state.strat.outbox, msg(state, holder, "evidence", weight, text)] } };
  return { strat: { ...state.strat, exposure: addEvidence(state.strat.exposure, e) } };
}

function msg(state: GameState, to: string, kind: LabMsg["kind"], amount: number, text: string): LabMsg {
  return { to, from: selfId(state), fromName: state.companyName, kind, amount, text };
}

/** How much your evidence counts with the government: your standing, Revolving door and Leak to the government. */
export function tipPower(state: GameState): number {
  return clamp(state.strat.standing / 50, 0.5, 2) * (has(state, "tp_revolving") ? 2 : 1) * (has(state, "cv_leak") ? 2.5 : 1);
}

export function whyNotTip(state: GameState, id: string): string | null {
  if (!labTargets(state).some((t) => t.id === id)) return "That lab isn't in the race.";
  if (evidenceOn(state, id) <= 0) return "You have no evidence on them.";
  return readyText(state, `tip:${id}`);
}

/** Pass everything you have on a lab to the government. Its scrutiny rises (a scripted lab loses time and reputation). */
export function tipLab(state: GameState, id: string): GameState {
  if (whyNotTip(state, id)) return state;
  const weight = Math.round(evidenceOn(state, id) * tipPower(state));
  const name = targetName(state, id);
  const out: GameState = {
    ...state,
    readyOn: { ...state.readyOn, [`tip:${id}`]: addDays(state.date, 30) },
    strat: { ...state.strat, evidence: state.strat.evidence.filter((e) => e.against !== id), kompromat: Object.fromEntries(Object.entries(state.strat.kompromat).filter(([k]) => k !== id)) },
    news: addNews(state, `You passed your evidence on ${name} to the government.`),
  };
  if (state.arena) out.strat.outbox = [...out.strat.outbox, msg(state, id, "tip", weight, `${state.companyName} passed evidence on you to the government.`)];
  else {
    const lead = id === state.race.lead && state.date < state.race.siDate;
    out.rivalHit = { ...state.rivalHit, [id]: addDays(state.date, 120) };
    out.strat.rivalStanding = { ...state.strat.rivalStanding, [id]: clamp((state.strat.rivalStanding[id] ?? rivalRestStanding(id, state.date)) - weight, 0, 100) };
    if (lead) out.race = { ...state.race, siDate: addDays(state.race.siDate, Math.round(weight / 2)) };
    out.news = addNews(out, `Federal agents are looking into ${name}.${lead ? ` Its work slows by about ${Math.round(weight / 2)} days.` : ""}`);
  }
  return out;
}

// ---------- Other labs: who you can act on ----------

export interface LabTarget {
  id: string;
  name: string;
  color: string;
  peer: boolean; // another Vanilla lab (true) or a scripted rival (false)
}

export function labTargets(state: GameState): LabTarget[] {
  if (state.arena) return state.arena.peers.filter((p) => !p.out).map((p) => ({ id: p.id, name: p.name, color: p.color, peer: true }));
  return visibleRivals(state).map((r) => ({ id: r.id, name: r.name, color: r.color, peer: false }));
}

export function targetName(state: GameState, id: string): string {
  return state.arena?.peers.find((p) => p.id === id)?.name ?? RIVAL_BY_ID[id]?.name ?? id;
}

/** How well a lab guards itself. */
export function targetSecurity(state: GameState, id: string): number {
  const p = state.arena?.peers.find((x) => x.id === id);
  if (p) return p.security ?? 0.1;
  return rivalSecurity(state, id);
}

/** Their smartest model, as far as anyone can tell. */
function targetTop(state: GameState, id: string): number {
  const p = state.arena?.peers.find((x) => x.id === id);
  if (p) return p.best?.score ?? 0;
  const r = RIVAL_BY_ID[id];
  return r ? rivalModel(state, r).score : 0;
}

// ---------- Operations between labs ----------

export type ContactOp = "scout" | "dirt" | "insider" | "research" | "data" | "weights" | "poison" | "hack" | "kompromat";

export interface ContactOpDef {
  name: string;
  skill: string | null; // the skill it needs
  cost: number; // before company stage
  base: number; // chance before your people and their security
  cooldown: number;
  trace: number; // chance a success is traced back to you anyway
  heat: number; // evidence weight if caught
  description: string;
}

export const CONTACT_OPS: Record<ContactOp, ContactOpDef> = {
  scout: { name: "Scout the lab", skill: null, cost: 100_000, base: 0.65, cooldown: 30, trace: 0.05, heat: 4, description: "Find out its charter, its smartest model, its standing and whether a training run is going." },
  dirt: { name: "Dig up dirt", skill: "oppo", cost: 150_000, base: 0.5, cooldown: 45, trace: 0.1, heat: 6, description: "Find something the government would want to see. Evidence you hold for a year." },
  insider: { name: "Plant an insider", skill: "cv_insider", cost: 400_000, base: 0.4, cooldown: 120, trace: 0.15, heat: 12, description: "A mole inside: you always know their plans, and every other operation against them is 45 points likelier to work." },
  research: { name: "Steal research", skill: "cv_research", cost: 300_000, base: 0.4, cooldown: 60, trace: 0.2, heat: 10, description: "Take a share of their Machine learning points." },
  data: { name: "Steal data", skill: "cv_data", cost: 250_000, base: 0.45, cooldown: 60, trace: 0.2, heat: 8, description: "Copy a share of their training data." },
  weights: { name: "Weight theft", skill: "cv_weights", cost: 2_000_000, base: 0.2, cooldown: 180, trace: 0.3, heat: 25, description: "Copy their best model, at 95 to 100% of its intelligence. Harder against good security." },
  poison: { name: "Poison a training run", skill: "cv_poison", cost: 1_000_000, base: 0.25, cooldown: 120, trace: 0.25, heat: 20, description: "Their running pretraining run comes out weaker, or quietly misaligned." },
  hack: { name: "Hack their servers", skill: "sabotage1", cost: 500_000, base: 0.3, cooldown: 90, trace: 0.2, heat: 12, description: "Take their systems down: they lose users, and a scripted lab loses time." },
  kompromat: { name: "Kompromat", skill: "cv_kompromat", cost: 500_000, base: 0.6, cooldown: 90, trace: 0, heat: 15, description: "Use 20 or more evidence to make them pay you off. Hold kompromat on every lab for 90 days to win." },
};

export const CONTACT_OP_IDS = Object.keys(CONTACT_OPS) as ContactOp[];

export function contactCost(state: GameState, op: ContactOp): number {
  return CONTACT_OPS[op].cost * (1 + companyStage(state)) * COVERT_OP_COST_MULT;
}

export function contactChance(state: GameState, id: string, op: ContactOp): number {
  const insider = state.strat.insiders[id] ? 0.45 : 0;
  const weights = op === "weights" ? targetSecurity(state, id) : 0;
  return clamp(covertChance(state, CONTACT_OPS[op].base) + insider - targetSecurity(state, id) / 4 - weights / 2, 0.05, COVERT_CHANCE_CAP);
}

export function traceChance(state: GameState, op: ContactOp): number {
  return Math.max(0, (CONTACT_OPS[op].trace / 2 - (has(state, "cutouts") ? 0.3 : 0)) * (has(state, "cv_deepcover") ? 1 / 27 : 1));
}

export function whyNotContact(state: GameState, id: string, op: ContactOp): string | null {
  const def = CONTACT_OPS[op];
  if (!spiesOpen(state)) return "Hire a secret operator first.";
  if (def.skill && !has(state, def.skill)) return `Needs ${ALGORITHM_BY_ID[def.skill]?.name ?? def.skill} from the Covert skill.`;
  if (!labTargets(state).some((t) => t.id === id)) return "That lab isn't in the race.";
  if (op !== "scout" && !canCovert(state)) return TALENT_ON ? "Needs talent who can do covert work, or a secret operator." : "Needs a secret operator.";
  if (op === "weights" && targetTop(state, id) <= 0) return "They have no model to take.";
  if (op === "insider" && state.strat.insiders[id]) return "You already have someone inside.";
  if (op === "poison") {
    const p = state.arena?.peers.find((x) => x.id === id);
    if (p && !p.training) return "They have no training run going.";
  }
  if (op === "kompromat" && evidenceOn(state, id) < KOMPROMAT_EVIDENCE) return `Needs ${KOMPROMAT_EVIDENCE} evidence on them (you have ${Math.round(evidenceOn(state, id))}).`;
  if (state.cash < contactCost(state, op)) return "Not enough cash.";
  return readyText(state, `op:${id}:${op}`);
}

export const KOMPROMAT_EVIDENCE = 20;
export const PUPPET_DAYS = 90;

/** Run an operation against another lab. */
export function contactOp(state: GameState, id: string, op: ContactOp): GameState {
  if (whyNotContact(state, id, op)) return state;
  const def = CONTACT_OPS[op];
  const name = targetName(state, id);
  const peer = state.arena?.peers.find((p) => p.id === id);
  let roll: number, traced: number, luck: number;
  let seed = state.seed;
  [roll, seed] = rand(seed);
  [traced, seed] = rand(seed);
  [luck, seed] = rand(seed);
  let out: GameState = { ...state, seed, cash: state.cash - contactCost(state, op), readyOn: { ...state.readyOn, [`op:${id}:${op}`]: addDays(state.date, Math.round(def.cooldown * COVERT_COOLDOWN_MULT)) }, strat: { ...state.strat } };
  if (roll >= contactChance(state, id, op)) {
    // caught: a scandal, and they hold the evidence
    out.approval = moveApproval(out.approval, -Math.round(def.heat / 3));
    out.strat.standing = moveStanding(out, -Math.round(def.heat / 2));
    if (!state.arena) out.rivalGrudge = grudge(state, id);
    out = { ...out, ...harm(out, def.heat / 2, `${name} caught your people trying to ${def.name.toLowerCase()}.`) };
    out = { ...out, ...exposed(out, id, `Caught trying to ${def.name.toLowerCase()} at ${name}`, def.heat) };
    return out;
  }
  const lines: string[] = [];
  const outbox = (kind: LabMsg["kind"], amount: number, text: string) => (out.strat = { ...out.strat, outbox: [...out.strat.outbox, msg(out, id, kind, amount, text)] });
  switch (op) {
    case "scout": {
      out.strat.known = [...new Set([...out.strat.known, id])];
      const c = peer?.charter ?? rivalCharter(id, state.date);
      lines.push(c ? `Their charter: ${DOCTRINE_DEFS[c.main].name}${c.ally ? ` with ${DOCTRINE_DEFS[c.ally].name}` : ""}.` : "They haven't picked a charter.");
      const top = peer ? peer.top ?? 0 : targetTop(state, id);
      lines.push(top > 0 ? `Their smartest model is at intelligence ${Math.round(toIq(top))}.` : "They have no model yet.");
      if (peer) lines.push(peer.training ? "A pretraining run is going." : "No training run is going.", `Standing with the government: ${Math.round(peer.standing ?? 30)}.`);
      else lines.push(`Standing with the government: ${Math.round(out.strat.rivalStanding[id] ?? rivalRestStanding(id, state.date))}.`);
      break;
    }
    case "dirt": {
      const w = 6 + Math.round(luck * 8);
      out.strat.evidence = addEvidence(out.strat.evidence, { against: id, holder: selfId(state), text: `Dirt on ${name}`, weight: w, date: state.date });
      lines.push(`You found something on ${name}: evidence worth ${w}.`);
      break;
    }
    case "insider":
      out.strat.insiders = { ...out.strat.insiders, [id]: state.date };
      out.strat.known = [...new Set([...out.strat.known, id])];
      lines.push(`You have someone inside ${name} now.`);
      break;
    case "research": {
      const take = peer ? Math.max(60, (peer.points ?? 0) * 0.45) : Math.max(150, (state.points.ml ?? 0) * 0.9 + 600 * (1 + companyStage(state)));
      out.points = { ...out.points, ml: (out.points.ml ?? 0) + take };
      if (peer) outbox("points", 0.45, `Someone walked off with your research notes.`);
      lines.push(`Your people came back with ${Math.round(take).toLocaleString("en-US")} Machine learning points of ${name}'s research.`);
      break;
    }
    case "data": {
      const theirs = peer ? peer.data ?? 0 : 5 * 2 ** Math.max(0, yearOf(state.date) - 2017);
      const take = Math.max(1, theirs * 0.6);
      out.data += take;
      lines.push(`You copied ${Math.round(take).toLocaleString("en-US")} TB of ${name}'s training data.`);
      break;
    }
    case "weights": {
      const top = targetTop(state, id);
      const honeypot = peer?.honeypot ?? false;
      const score = honeypot ? top * 0.5 : fromIq(toIq(top) * (0.95 + 0.05 * luck));
      const mid = out.models.reduce((n, m) => Math.max(n, m.id), 0) + 1;
      const model: Model = {
        id: mid, name: `${peer?.best?.name ?? rivalModel(state, RIVAL_BY_ID[id]).name} (copied)`, score, alignment: 55, facade: 55, risk: 0.25, roll: 1, trainedOn: state.date, released: false, misaligned: false,
        size: "large", serving: 0, users: 0, incidents: 0, features: [], post: [], stage: "post", tested: null, flagged: false, rounds: 0, quantized: false,
      };
      out.models = [model, ...out.models];
      lines.push(honeypot ? `You copied ${name}'s model, but it's a decoy: half as smart, and they know it was you.` : `You copied ${name}'s best model onto your servers.`);
      if (honeypot) out = { ...out, ...exposed(out, id, `Stole ${name}'s weights`, def.heat) };
      break;
    }
    case "poison": {
      if (peer) outbox("poison", 1, "Your pretraining run was tampered with.");
      else {
        const lead = id === state.race.lead && state.date < state.race.siDate;
        if (lead) out.race = { ...state.race, siDate: addDays(state.race.siDate, 90) };
        out.rivalHit = { ...state.rivalHit, [id]: addDays(state.date, 180) };
      }
      lines.push(`${name}'s next model will come out weaker than they expect.`);
      break;
    }
    case "hack": {
      if (peer) outbox("users", 0.5, "Your servers went down for days. Users left.");
      else {
        const lead = id === state.race.lead && state.date < state.race.siDate;
        if (lead) out.race = { ...state.race, siDate: addDays(state.race.siDate, 25) };
        out.rivalHit = { ...state.rivalHit, [id]: addDays(state.date, 60) };
      }
      lines.push(`${name}'s servers went down, and nobody can say why.`);
      break;
    }
    case "kompromat": {
      const pay = Math.round((labValuation(state, id) * 0.06) / 10_000) * 10_000;
      out.cash += pay;
      out.strat.kompromat = { ...out.strat.kompromat, [id]: state.date };
      if (peer) outbox("pay", pay, `${state.companyName} has something on you. You paid ${fmtMoney(pay)} to keep it quiet.`);
      lines.push(`${name} paid ${fmtMoney(pay)} to keep what you have quiet. You hold kompromat on them.`);
      break;
    }
  }
  if (traced < traceChance(state, op)) {
    out = { ...out, ...exposed(out, id, `${def.name} at ${name}, traced to you`, Math.round(def.heat / 2)) };
    out.strat.standing = moveStanding(out, -3);
    lines.push("They traced it back to you.");
  }
  out.news = addNews(out, `${def.name} against ${name}: ${lines[0]}`);
  out.popups = [...out.popups, { kind: "event", title: `${def.name}: ${name}`, text: lines.join(" ") }];
  return out;
}

/** A message from another lab arrives (Vanilla). */
export function receiveMsg(state: GameState, m: LabMsg): GameState {
  const out: GameState = { ...state, strat: { ...state.strat } };
  switch (m.kind) {
    case "evidence":
      out.strat.evidence = addEvidence(out.strat.evidence, { against: m.from, holder: selfId(state), text: m.text, weight: m.amount, date: state.date });
      out.news = addNews(out, `You have evidence on ${m.fromName}: ${m.text}.`);
      return out;
    case "tip":
      return { ...out, ...addScrutiny(out, m.amount, m.text), strat: { ...out.strat, standing: moveStanding(out, -m.amount / 2) }, news: addNews(out, `${m.text} Scrutiny +${Math.round(m.amount)}.`) };
    case "points":
      out.points = { ...out.points, ml: (out.points.ml ?? 0) * (1 - m.amount) };
      break;
    case "users":
      out.models = out.models.map((x) => ({ ...x, users: (x.users ?? 0) * (1 - m.amount) }));
      break;
    case "poison":
      out.strat.poisoned = !!out.training && out.training.kind !== "post";
      break;
    case "pay":
      out.cash -= m.amount;
      break;
    case "gift":
      out.data += m.amount;
      break;
    default:
      return state;
  }
  out.news = addNews(out, m.text);
  return out;
}

// ---------- Commons ----------

export function whyNotOpenRelease(state: GameState, m: Model): string | null {
  if (!has(state, "cm_weights")) return "Needs Open weights from the Commons skill.";
  if (lawOn(state, "open_ban") && toIq(m.score) >= 60 && !has(state, "cm_commons")) return "The open weights ban makes that illegal.";
  if (toIq(m.score) >= 150 && !has(state, "cm_commons")) return "Releasing an AGI's weights needs The commons.";
  return null;
}

/** People using your open models. */
export function openUsers(state: GameState): number {
  return state.models.filter((m) => m.released && m.open).reduce((n, m) => n + modelServed(state, m), 0);
}

/** Commons and ML points a day from people using your open models (Community research). */
export function communityPoints(state: GameState): number {
  return (openUsers(state) / 1e6) * 0.5 * (has(state, "cm_research") ? 3 : 1) * (has(state, "cm_hub") ? 1.5 : 1);
}

export function datasetShare(state: GameState): number {
  return Math.round(state.data * 0.2);
}

export function whyNotReleaseDataset(state: GameState): string | null {
  if (!has(state, "cm_datasets")) return "Needs Open datasets from the Commons skill.";
  if (state.data < 5) return "Not enough data to share.";
  return readyText(state, "dataset");
}

/** Give a fifth of your data away: approval, standing and Commons points; other labs may take it. */
export function releaseDataset(state: GameState): GameState {
  if (whyNotReleaseDataset(state)) return state;
  const tb = datasetShare(state);
  const out: GameState = {
    ...state,
    approval: moveApproval(state.approval, 3),
    points: { ...state.points, commons: (state.points.commons ?? 0) + tb * 2 },
    strat: { ...state.strat, standing: moveStanding(state, 2) },
    readyOn: { ...state.readyOn, dataset: addDays(state.date, 120) },
    news: addNews(state, `${state.companyName} released ${tb.toLocaleString("en-US")} TB of training data for anyone to use. Approval +3.`),
  };
  if (state.arena) out.strat.outbox = [...out.strat.outbox, ...labTargets(state).map((t) => msg(state, t.id, "gift", tb * 0.5, `You took ${Math.round(tb * 0.5)} TB from ${state.companyName}'s open dataset.`))];
  return out;
}

export function paperCost(state: GameState): number {
  return 100 * (1 + companyStage(state)) ** 2;
}

export function whyNotPublish(state: GameState): string | null {
  if (!has(state, "cm_openresearch")) return "Needs Open research from the Commons skill.";
  if ((state.points.ml ?? 0) < paperCost(state)) return `Needs ${paperCost(state).toLocaleString("en-US")} Machine learning points.`;
  return readyText(state, "paper");
}

/** Publish research: spend Machine learning points for approval, standing and Commons points. */
export function publishResearch(state: GameState): GameState {
  if (whyNotPublish(state)) return state;
  const cost = paperCost(state);
  return {
    ...state,
    points: { ...state.points, ml: state.points.ml - cost, commons: (state.points.commons ?? 0) + cost * 1.5 },
    approval: moveApproval(state.approval, 2),
    strat: { ...state.strat, standing: moveStanding(state, 2) },
    readyOn: { ...state.readyOn, paper: addDays(state.date, 90) },
    news: addNews(state, `${state.companyName} published a research paper. Approval +2, standing +2.`),
  };
}

// ---------- Victories ----------

export const COMMONS_SHARE = 0.6;
export const COMMONS_DAYS = 180;
export const TREATY_DAYS = 180;
export const TREATY_STANDING = 60;

export interface VictoryProgress {
  id: "treaty" | "buyout" | "puppet" | "commons";
  doctrine: Doctrine;
  name: string;
  text: string;
  progress: number; // 0–1
}

function liveOthers(state: GameState): string[] {
  return labTargets(state).map((t) => t.id);
}

function othersStanding(state: GameState): number[] {
  if (state.arena) return state.arena.peers.filter((p) => !p.out).map((p) => p.standing ?? 30);
  return visibleRivals(state).map((r) => state.strat.rivalStanding[r.id] ?? rivalRestStanding(r.id, state.date));
}

export function victoryProgress(state: GameState): VictoryProgress[] {
  const s = state.strat;
  const others = liveOthers(state);
  const treatyDays = s.laws.includes("treaty") && s.treatyBy === selfId(state) ? daysBetween(s.lawDates.treaty ?? state.date, state.date) : 0;
  const topStanding = s.standing >= Math.max(TREATY_STANDING, ...othersStanding(state));
  const stakes = others.length ? others.reduce((n, id) => n + Math.min(1, (s.stakes[id] ?? 0) / 0.5), 0) / others.length : 0;
  const share = openUsers(state) / Math.max(1, state.aiUsers * 1e6);
  return [
    { id: "treaty", doctrine: "trust", name: "The Treaty", text: `Propose the treaty and get it passed, then keep the highest standing (at least ${TREATY_STANDING}) for ${TREATY_DAYS} days.${treatyDays ? ` ${treatyDays} days so far${topStanding ? "" : ", but someone's standing is higher than yours"}.` : ""}`, progress: s.laws.includes("treaty") && s.treatyBy === selfId(state) ? clamp(treatyDays / TREATY_DAYS, 0, 1) : s.laws.includes("licensing") ? 0.25 : 0 },
    { id: "buyout", doctrine: "market", name: "The Buyout", text: `Own half of every other lab still in the race (${others.filter((id) => (s.stakes[id] ?? 0) >= 0.5).length} of ${others.length}).`, progress: stakes },
    { id: "puppet", doctrine: "covert", name: "Puppet master", text: `Hold kompromat on every other lab at once for ${PUPPET_DAYS} days (${others.filter((id) => kompromatHeld(state, id)).length} of ${others.length}${s.victory.puppet ? `, ${s.victory.puppet} days` : ""}).`, progress: s.victory.puppet ? s.victory.puppet / PUPPET_DAYS : others.length ? others.filter((id) => kompromatHeld(state, id)).length / others.length / 2 : 0 },
    { id: "commons", doctrine: "commons", name: "The Commons", text: `Your open models serve ${Math.round(COMMONS_SHARE * 100)}% of AI users for ${COMMONS_DAYS} days, with Commons as your main doctrine (now ${Math.round(share * 100)}%${s.victory.commons ? `, ${s.victory.commons} days` : ""}).`, progress: s.victory.commons ? s.victory.commons / COMMONS_DAYS : clamp(share / COMMONS_SHARE, 0, 1) / 2 },
  ];
}

export function kompromatHeld(state: GameState, id: string): boolean {
  return !!state.strat.kompromat[id] && evidenceOn(state, id) >= KOMPROMAT_EVIDENCE;
}

function win(next: GameState, text: string): void {
  next.gameOver = { date: next.date, text, won: true };
  next.news = addNews(next, text);
}

/** Goo is the Race endgame: Frontier in the charter. */
export function whyNotGooCharter(state: GameState): string | null {
  return charterHas(state, "frontier") ? null : "Only a lab with Frontier in its charter would release grey goo.";
}

/** The virus is a Covert weapon. */
export function whyNotVirusCharter(state: GameState): string | null {
  return charterHas(state, "covert") ? null : "Only a lab with Covert in its charter would build a virus.";
}

/** The upload costs less for Commons labs: the world already runs on their models. */
export function matrixCostMult(state: GameState): number {
  return mainDoctrine(state) === "commons" ? 0.5 : 1;
}

/** In story mode, ascending wins only for an aligned AGI under the treaty, with Provable corrigibility. */
export function ascensionAllowed(state: GameState): boolean {
  if (!ASCENSION_NEEDS_TREATY || state.arena) return true;
  return lawOn(state, "treaty") && has(state, "corrigibility");
}

// ---------- The day ----------

/** Everything strategic that happens in a day. `state` is yesterday, `next` is being built (as in game.ts's tick). */
export function stratDay(state: GameState, next: GameState): void {
  const s: StratState = { ...(next.strat ?? freshStrat()) };
  next.strat = s;
  const date = next.date;
  const monthly = date.slice(8) === "01";

  // charter change takes effect
  if (s.charterChange && date >= s.charterChange.done) {
    s.charter = s.charterChange.to;
    s.charterChange = null;
    next.news = addNews(next, `Your new charter is in effect: ${DOCTRINE_DEFS[s.charter.main].name}.`);
  }
  // a nudge to pick a charter, once you have a model out
  if (!s.charter && !s.nudged && !state.arena && next.models.some((m) => m.released)) {
    s.nudged = true;
    next.popups = [...next.popups, { kind: "event", title: "Pick a strategy", text: "Your lab has a model out. Time to decide what kind of lab it is: pick a charter in Skills (a main doctrine and an ally). Its skill trees go all the way up; the others stop at tier 2 and cost more." }];
  }

  // standing drifts towards where your work puts it
  s.standing = clamp(s.standing + (restingStanding(next) - s.standing) * 0.02, 0, 100);
  if (has(next, "tp_rsp") && !s.rspBroken && monthly) s.standing = clamp(s.standing + 1, 0, 100);

  // evidence lasts a year
  const cutoff = addDays(date, -EVIDENCE_DAYS);
  if (s.evidence.some((e) => e.date < cutoff)) s.evidence = s.evidence.filter((e) => e.date >= cutoff);
  if (s.exposure.some((e) => e.date < cutoff)) s.exposure = s.exposure.filter((e) => e.date >= cutoff);

  // scripted labs: their standing, their bills, and the evidence they hold on you
  if (!next.arena) storyGovDay(state, next, s, monthly);
  else {
    // Vanilla: today's push on bills goes to the world, which sums every lab's
    for (const b of s.bills)
      if (b.by === selfId(next)) {
        const p = s.billPush[b.law] ?? { s: 0, o: 0 };
        s.billPush = { ...s.billPush, [b.law]: { ...p, s: p.s + dailyBillPush(next) } };
      }
  }

  // the treaty: labs without a licence are seized in time
  if (s.laws.includes("treaty") && s.treatyBy !== selfId(next) && s.standing < LICENCE_STANDING) {
    const best = bestModel(next);
    if (best && toIq(best.score) >= 100) Object.assign(next, addScrutiny(next, 0.5, "Working past the treaty's line without a licence."));
  }

  // Commons: community points, donations, grants, free fine-tunes
  const community = communityPoints(next);
  if (community > 0) next.points = { ...next.points, commons: (next.points.commons ?? 0) + community, ml: (next.points.ml ?? 0) + (has(next, "cm_research") ? community * 0.5 : 0) };
  if (monthly) {
    if (has(next, "cm_foundation")) {
      const gift = Math.round((100_000 * (1 + companyStage(next)) + openUsers(next) * 0.15) * approvalTaste(next.approval));
      next.cash += gift;
    }
    if (has(next, "cm_grants") && mainDoctrine(next) === "commons") next.cash += 1_000_000 * (1 + companyStage(next));
    if (has(next, "cm_hub") && next.models.some((m) => m.open && m.released) && Number(date.slice(5, 7)) % 3 === 1)
      next.models = next.models.map((m) => (m.open && m.released ? { ...m, score: fromIq(toIq(m.score) * 1.03) } : m));
    // Incident tracker: the record makes your bills' case
    if (has(next, "tp_tracker"))
      for (const b of s.bills.filter((x) => x.by === selfId(next))) {
        if (!next.arena) s.bills = s.bills.map((x) => (x.law === b.law ? { ...x, support: x.support + 4 } : x));
        else {
          const p = s.billPush[b.law] ?? { s: 0, o: 0 };
          s.billPush = { ...s.billPush, [b.law]: { ...p, s: p.s + 4 } };
        }
      }
    // Usage data: your users make training data
    if (has(next, "mk_usage")) {
      const users = next.models.reduce((n, m) => n + modelServed(next, m), 0);
      next.data += (users / 1e6) * 0.6 * (lawOn(next, "data_privacy") ? 0.5 : 1);
    }
    // Whistleblowers at reckless labs
    if (has(next, "tp_whistle")) {
      let r: number;
      [r, next.seed] = rand(next.seed);
      const reckless = labTargets(next).filter((t) => {
        const c = next.arena ? next.arena.peers.find((p) => p.id === t.id)?.charter : rivalCharter(t.id, date);
        return c?.main === "frontier" || c?.main === "covert" || c?.ally === "frontier";
      });
      if (reckless.length && r < 0.35) {
        const t = reckless[Math.floor(r * 1000) % reckless.length];
        s.evidence = addEvidence(s.evidence, { against: t.id, holder: selfId(next), text: `A whistleblower from ${t.name}`, weight: 8, date });
        next.news = addNews(next, `A whistleblower from ${t.name} came to you with evidence.`);
      }
    }
    // a mole can be found
    for (const id of Object.keys(s.insiders)) {
      let r: number;
      [r, next.seed] = rand(next.seed);
      if (r >= 0.08) continue;
      const ins = { ...s.insiders };
      delete ins[id];
      s.insiders = ins;
      const text = `An insider at ${targetName(next, id)}`;
      if (next.arena) s.outbox = [...s.outbox, msg(next, id, "evidence", 12, text)];
      else s.exposure = addEvidence(s.exposure, { against: selfId(next), holder: id, text, weight: 12, date });
      next.news = addNews(next, `${targetName(next, id)} found your insider.`);
    }
  }

  victoryDay(next, s);
}

function storyGovDay(state: GameState, next: GameState, s: StratState, monthly: boolean): void {
  const date = next.date;
  const rivals = visibleRivals(next);
  // standing of the scripted labs drifts to where their charter puts it
  const rs: Record<string, number> = { ...s.rivalStanding };
  for (const r of rivals) {
    const rest = rivalRestStanding(r.id, date);
    rs[r.id] = (rs[r.id] ?? rest) + (rest - (rs[r.id] ?? rest)) * 0.01;
  }
  s.rivalStanding = rs;
  // bills: proposer's push and the scripted labs' lobbying
  s.bills = s.bills.map((b) => {
    let support = b.support;
    let opposition = b.opposition;
    if (b.by === "you") support += dailyBillPush(next);
    else support += 0.5 * (s.windowUntil && s.windowUntil > date ? 2 : 1);
    for (const r of rivals) {
      const main = rivalCharter(r.id, date)?.main;
      if (main && LAWS[b.law].hurts.includes(main)) opposition += 0.2;
      else if (main === "trust" && b.by !== r.id) support += 0.1;
    }
    return { ...b, support, opposition };
  });
  const { bills, passed, failed } = settleBills(s.bills, s.laws, date);
  s.bills = bills;
  applyPassed(next, passed, failed);
  // scripted labs propose laws from mid-2023
  if (monthly && date >= "2023-06-01" && !s.bills.some((b) => b.by !== "you")) {
    let r: number;
    [r, next.seed] = rand(next.seed);
    const proposer = rivals.find((x) => rivalCharter(x.id, date)?.main === "trust");
    const law = STORY_LAW_ORDER.find((l) => !s.laws.includes(l) && !s.bills.some((b) => b.law === l));
    if (proposer && law && r < 0.2) {
      s.bills = [...s.bills, { law, by: proposer.id, byName: proposer.name, support: 5, opposition: 0, ends: addDays(date, BILL_DAYS) }];
      next.news = addNews(next, `${proposer.name} is pushing a bill in Congress: ${LAWS[law].name}. The vote is in ${BILL_DAYS} days (Operations → Government).`);
    }
  }
  // scripted labs use the evidence they hold on you
  if (monthly && s.exposure.length) {
    let r: number;
    [r, next.seed] = rand(next.seed);
    if (r < 0.3) {
      const e = s.exposure[0];
      s.exposure = s.exposure.slice(1);
      Object.assign(next, addScrutiny(next, e.weight, `${targetName(next, e.holder)} passed evidence to the government: ${e.text}.`));
      s.standing = clamp(s.standing - e.weight / 2, 0, 100);
      next.news = addNews(next, `${targetName(next, e.holder)} passed evidence on you to the government. Scrutiny +${e.weight}.`);
    }
  }
  void state;
}

function victoryDay(next: GameState, s: StratState): void {
  if (next.gameOver) return;
  const others = liveOthers(next);
  const self = selfId(next);
  // the Treaty
  if (s.laws.includes("treaty") && s.treatyBy === self && daysBetween(s.lawDates.treaty ?? next.date, next.date) >= TREATY_DAYS && s.standing >= Math.max(TREATY_STANDING, ...othersStanding(next)))
    return win(next, `The international treaty has held for ${TREATY_DAYS} days, and ${next.companyName} runs the licensing. Every lab in the world answers to you. You won through the Treaty.`);
  // the Buyout
  if (has(next, "mk_takeover") && others.length && others.every((id) => (s.stakes[id] ?? 0) >= 0.5))
    return win(next, `${next.companyName} owns half or more of every other lab. The industry is yours. You won through the Buyout.`);
  // Puppet master
  if (others.length && has(next, "cv_kompromat") && others.every((id) => kompromatHeld({ ...next, strat: s }, id))) {
    s.victory = { ...s.victory, puppet: s.victory.puppet + 1 };
    if (s.victory.puppet >= PUPPET_DAYS) return win(next, `For ${PUPPET_DAYS} days every other lab has done what ${next.companyName} told it to. You won as the Puppet master.`);
  } else if (s.victory.puppet) s.victory = { ...s.victory, puppet: 0 };
  // the Commons
  if (mainDoctrine(next) === "commons" && openUsers(next) >= COMMONS_SHARE * next.aiUsers * 1e6) {
    s.victory = { ...s.victory, commons: s.victory.commons + 1 };
    if (s.victory.commons >= COMMONS_DAYS) return win(next, `For ${COMMONS_DAYS} days most of the world has run on ${next.companyName}'s open models. Nobody owns AI any more. You won through the Commons.`);
  } else if (s.victory.commons) s.victory = { ...s.victory, commons: 0 };
}

/** Called by game.ts when harm happens: standing falls, and Liability for harm costs money. */
export function harmSideEffects(state: GameState, amount: number): Partial<GameState> {
  if (!state.strat) return {};
  const out: Partial<GameState> = { strat: { ...state.strat, standing: moveStanding(state, -amount / 2) } };
  if (amount >= 8) out.strat!.windowUntil = addDays(state.date, POLICY_WINDOW_DAYS);
  if (lawOn(state, "liability")) out.cash = state.cash - amount * 50_000 * (1 + companyStage(state));
  return out;
}

/** A release that reaches a new capability step: Ship it brings a rush, Capability demos approval. */
export function releaseSideEffects(state: GameState, m: Model): Partial<GameState> {
  const level = capabilityLevel(toIq(m.score));
  const before = Math.max(-1, ...state.models.filter((x) => x.released && x.id !== m.id).map((x) => capabilityLevel(toIq(x.score))));
  const out: Partial<GameState> = {};
  const s = { ...state.strat };
  if (level > before && has(state, "fr_shipit")) s.rushUntil = addDays(state.date, 30);
  if (level > before && has(state, "fr_demos")) out.approval = moveApproval(state.approval, 5);
  // a broken scaling policy
  if (has(state, "tp_rsp") && !s.rspBroken && m.tested === null) {
    s.rspBroken = true;
    s.standing = moveStanding(state, -20);
    out.approval = moveApproval(out.approval ?? state.approval, -15);
    out.news = addNews(state, `${state.companyName} released ${m.name} without testing it, breaking its responsible scaling policy. Approval −15, standing −20.`);
  }
  out.strat = s;
  return out;
}

/** How a finished pretraining run turns out after strategy effects: Hyperscale bets, and poison. */
export function trainedScoreMult(state: GameState, runDays: number): number {
  return (has(state, "fr_hyperbets") && runDays > 60 ? 1.08 : 1) * (state.strat?.poisoned ? 0.55 : 1);
}

/** Training speed from strategy skills: Parallel experiments, and volunteers' GPUs (Distributed training). */
export function trainSpeedMult(state: GameState): number {
  const vol = has(state, "cm_distributed") ? 1 + Math.min(0.5, openUsers(state) / 2e8) : 1;
  return (has(state, "fr_parallel") ? 1.3 : 1) * vol;
}

/** Why a release is against the law, or null. */
export function whyNotReleaseLaw(state: GameState, m: Model): string | null {
  if (lawOn(state, "mandatory_evals") && toIq(m.score) >= 50 && (m.tested === null || m.flagged || m.tested < 60)) return "Mandatory evaluations: it needs an alignment test showing 60% or more first.";
  return null;
}

/** Training without a licence under Model licensing: allowed, but it's harm the government notices. */
export const UNLICENSED_HARM = 12;

/** Does a new training run break Model licensing? */
export function unlicensed(state: GameState): boolean {
  const best = bestModel(state);
  return lawOn(state, "licensing") && !!best && toIq(best.score) >= 50 && state.strat.standing < LICENCE_STANDING;
}

/** For the scripted labs' share of the market (game.ts's rival pull), split by market. */
export function rivalSegPulls(state: GameState, id: string, score: number, mult: number): Record<Segment, number> {
  const x = rivalPullInput(state, id, score, mult);
  return Object.fromEntries(SEGMENTS.map((s) => [s, segPull(state, x, s)])) as Record<Segment, number>;
}

export { rivalRep };
