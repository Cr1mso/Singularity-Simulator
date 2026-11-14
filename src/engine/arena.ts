// Equal-start games: every lab is a full company run on the same rules, from the same start. One may be you; the
// rest are bots. Each lab keeps its own GameState; the world ticks them all and tells each about the others
// (their models' pull on users, how many people use AI, which talent is taken). The first lab whose AI ascends wins.
import { ELITE_BY_ID } from "../content/elites";
import { RIVAL_BY_ID } from "../content/rivals";
import { ARENA_START } from "../content/starts";
import type { DifficultyId } from "../content/difficulty";
import { botDay, styleBrain, type Brain } from "./bot";
import { BOT_STYLE_IDS } from "../content/botStyles";
import { BRAINS, type BrainLevel } from "../content/brains";
import { addNews, logMoves, bestModel, campaignFactors, companyValuation, createGame, modelPull, modelSegPulls, modelServed, securityDefense, tick, type GameState, type PeerLab } from "./game";
import { receiveMsg, settleBills, SEGMENTS, type Bill, type Segment } from "./strategy";
import { LAWS, type LawId } from "../content/laws";
import { toIq } from "../content/difficulty";

/** The labs an equal-start game can have, after yours. Names and colours from the rival labs; their founders run them. */
export const ARENA_LABS = ["openintel", "infini", "humane", "farseek", "bastion"];

export type Seat = "human" | BrainLevel;

export interface ArenaLab {
  id: string;
  name: string;
  color: string;
  seat: Seat;
  brain: Brain | null; // null for a person
  state: GameState;
}

export interface World {
  labs: ArenaLab[];
  over: { date: string; winner: string | null; text: string } | null;
}

export interface ArenaSetup {
  you: { founderName: string; companyName: string } | null; // null to only watch
  bots: BrainLevel[]; // one per bot lab, in ARENA_LABS order
  difficulty?: DifficultyId;
  seed?: number;
  brains?: Partial<Record<BrainLevel, Brain>>; // for training: brains other than the shipped ones
}

/** How often each level looks at its lab, at the most (days). Training finds that daily is best; easier bots react slower. */
export const THINK_EVERY: Record<BrainLevel, number> = { easy: 7, medium: 3, hard: 1 };

/** Your lab's id in an equal-start game. */
export const YOU = "you";

export function createWorld(setup: ArenaSetup): World {
  let seed = setup.seed ?? Date.now() % 2147483647;
  const labs: ArenaLab[] = [];
  const make = (id: string, founder: string, company: string, hq?: { city: string; lon: number; lat: number }) => {
    seed = (seed * 48271 + 11) % 2147483647;
    const start = hq ? { ...ARENA_START, hq } : ARENA_START;
    const g = createGame(start, founder, company, setup.difficulty ?? "medium", seed);
    return { ...g, race: { ...g.race, siDate: "2999-12-31" }, arena: { self: id, peers: [], taken: [] }, popups: id === YOU ? g.popups : [] };
  };
  if (setup.you) labs.push({ id: YOU, name: setup.you.companyName, color: "#b5452f", seat: "human", brain: null, state: make(YOU, setup.you.founderName, setup.you.companyName) });
  // every AI lab plays its own style (none while training brains, so self-play stays fair), dealt out at random
  const styles = [...BOT_STYLE_IDS];
  for (let i = styles.length - 1; i > 0; i--) {
    seed = (seed * 48271 + 11) % 2147483647;
    const j = seed % (i + 1);
    [styles[i], styles[j]] = [styles[j], styles[i]];
  }
  setup.bots.forEach((level, i) => {
    const r = RIVAL_BY_ID[ARENA_LABS[i % ARENA_LABS.length]];
    const trained = setup.brains?.[level] ?? BRAINS[level];
    seed = (seed * 48271 + 11) % 2147483647;
    const styled = setup.brains ? trained : styleBrain(trained, styles[i % styles.length], seed);
    const brain = { ...styled, thinkEvery: Math.max(trained.thinkEvery, THINK_EVERY[level]) };
    labs.push({ id: r.id, name: r.name, color: r.color, seat: level, brain, state: make(r.id, r.founder ?? `${r.name} founder`, r.name, r.hq) });
  });
  return sync({ labs, over: null });
}

/** The setup a world was made from, to start it again. */
export function setupOf(w: World): ArenaSetup {
  const you = w.labs.find((l) => l.seat === "human");
  return {
    you: you ? { founderName: you.state.founderName, companyName: you.name } : null,
    bots: w.labs.filter((l) => l.seat !== "human").map((l) => l.seat as BrainLevel),
    difficulty: w.labs[0].state.race.difficulty,
  };
}

/** A lab as the others see it. */
function peerOf(lab: ArenaLab): PeerLab {
  const s = lab.state;
  const live = s.models.filter((m) => m.released);
  const best = bestModel(s, true);
  return {
    id: lab.id,
    name: lab.name,
    color: lab.color,
    best: best ? { name: best.name, score: best.score } : null,
    pull: live.reduce((n, m) => n + modelPull(s, m), 0),
    users: live.reduce((n, m) => n + modelServed(s, m), 0),
    approval: s.approval,
    valuation: companyValuation(s),
    out: !!s.gameOver,
    top: Math.max(0, ...s.models.map((m) => m.score)),
    robots: Math.floor(s.robots ?? 0),
    charter: s.strat?.charter ?? null,
    shown: live.some((m) => m.open) || (s.strat?.bills ?? []).some((b) => b.by === lab.id),
    pulls: live.reduce(
      (acc, m) => {
        const p = modelSegPulls(s, m);
        for (const k of SEGMENTS) acc[k] += p[k];
        return acc;
      },
      Object.fromEntries(SEGMENTS.map((k) => [k, 0])) as Record<Segment, number>,
    ),
    openBest: live.filter((m) => m.open).reduce((n, m) => Math.max(n, toIq(m.score)), 0),
    commonsFloor: s.algorithms.includes("cm_commons") && live.some((m) => m.open && toIq(m.score) >= 150),
    openUsers: live.filter((m) => m.open).reduce((n, m) => n + modelServed(s, m), 0),
    standing: s.strat?.standing ?? 30,
    scrutiny: s.scrutiny,
    security: securityDefense(s),
    points: s.points.ml ?? 0,
    data: s.data,
    cash: s.cash,
    training: !!s.training && s.training.kind !== "post",
    honeypot: s.algorithms.includes("tp_honeypot"),
  };
}

/** Tell every lab about the others: their models, the market, and who works where. */
function sync(w: World): World {
  const peers = w.labs.map(peerOf);
  const aiUsers = Math.max(...w.labs.map((l) => l.state.aiUsers));
  const hiredBy: Record<string, string> = {};
  for (const l of w.labs) for (const id of l.state.elites) if (id !== "you") hiredBy[id] = l.id;
  const labs = w.labs.map((l) => {
    const taken = Object.keys(hiredBy).filter((id) => hiredBy[id] !== l.id && id !== "pond"); // every covert lab gets its own Pond
    const candidates = l.state.candidates.filter((c) => c.kind !== "elite" || !taken.includes(c.eliteId));
    // other labs' smear campaigns make this lab's incidents more frequent
    let smear = 1;
    for (const o of w.labs)
      if (o.id !== l.id && !o.state.gameOver)
        for (const c of o.state.campaigns) if (c.kind === "smear" && c.target === l.id) smear *= campaignFactors(o.state, "smear", c).mult;
    return { ...l, state: { ...l.state, aiUsers, candidates, arena: { self: l.id, peers: peers.filter((p) => p.id !== l.id), taken, smear } } };
  });
  return { ...w, labs };
}

/** One day for everyone. Bots make their moves after their lab's day; people make theirs through the UI. */
export function worldTick(w: World): World {
  if (w.over) return w;
  const before = w.labs.map((l) => l.state.elites.length);
  let labs = w.labs.map((l) => {
    if (l.state.gameOver) return l;
    let s = tick(l.state);
    if (l.brain) s = { ...logMoves(s, botDay(s, l.brain)), popups: [] }; // nobody reads a bot's mail
    return { ...l, state: s };
  });
  // two labs can't hire the same person on the same day: the one listed first keeps them
  const seen = new Set<string>();
  labs = labs.map((l, i) => {
    const fresh = l.state.elites.slice(before[i]);
    const clash = fresh.filter((id) => seen.has(id));
    for (const id of l.state.elites) seen.add(id);
    if (!clash.length) return l;
    return { ...l, state: { ...l.state, elites: l.state.elites.filter((id) => !clash.includes(id)), news: addNews(l.state, `${clash.map((id) => ELITE_BY_ID[id]?.name ?? id).join(" and ")} signed with another lab first.`) } };
  });
  // robots, viruses and rogue AIs that took out another lab today: that lab is out
  const hits = labs.flatMap((l) => (l.state.arenaHits ?? []).map((h) => ({ ...h, by: l.id })));
  if (hits.length) {
    labs = labs.map((l) => {
      const hit = hits.find((h) => h.lab === l.id && h.by !== l.id);
      const own = l.state.arenaHits?.length ? { ...l.state, arenaHits: [] } : l.state;
      if (!hit || own.gameOver) return own === l.state ? l : { ...l, state: own };
      return { ...l, state: { ...own, gameOver: { date: own.date, text: hit.text, won: false }, news: addNews(own, hit.text) } };
    });
  }
  // what labs did to each other today: evidence, tip-offs, theft, sabotage, payments
  labs = deliver(labs);
  // Congress: every lab sees the same bills and laws; each lab's lobbying adds up
  labs = congress(labs);
  // labs that are out keep the world's date, so the clock never stops while anyone is still running
  const date = labs.reduce((d, l) => (l.state.date > d ? l.state.date : d), labs[0].state.date);
  labs = labs.map((l) => (l.state.gameOver && l.state.date !== date ? { ...l, state: { ...l.state, date } } : l));
  let next = sync({ ...w, labs });
  // the race: the first lab whose AI ascends wins; if every lab is out, nobody does
  // the last lab standing wins: everyone else went bankrupt, was seized or was destroyed
  const alive = next.labs.filter((l) => !l.state.gameOver);
  if (next.labs.length > 1 && alive.length === 1 && !next.labs.some((l) => l.state.gameOver?.won)) {
    const last = alive[0];
    const text = `Every other lab is out of the race. ${last.name} is the last lab standing.`;
    next = { ...next, labs: next.labs.map((l) => (l.id === last.id ? { ...l, state: { ...l.state, gameOver: { date, text, won: true }, news: addNews(l.state, text) } } : l)) };
  }
  const winner = next.labs.find((l) => l.state.gameOver?.won);
  if (winner) {
    const how = winner.state.gameOver!.text;
    const text = alive.length === 1 && alive[0].id === winner.id ? how : `${winner.name} won on ${date}: ${how}`;
    next = { ...next, over: { date, winner: winner.id, text }, labs: next.labs.map((l) => (l.id === winner.id || l.state.gameOver ? l : { ...l, state: { ...l.state, gameOver: { date, text: `${text} ${l.name} lost.`, won: false } } })) };
  } else if (next.labs.every((l) => l.state.gameOver)) next = { ...next, over: { date, winner: null, text: "Every lab is out of the race." } };
  return next;
}

/** Hand each lab the messages other labs sent it today. */
function deliver(labs: ArenaLab[]): ArenaLab[] {
  const sent = labs.flatMap((l) => l.state.strat?.outbox ?? []);
  if (!sent.length) return labs;
  return labs.map((l) => {
    let s = l.state.strat?.outbox?.length ? { ...l.state, strat: { ...l.state.strat, outbox: [] } } : l.state;
    if (!s.gameOver) for (const m of sent) if (m.to === l.id) s = receiveMsg(s, m);
    return s === l.state ? l : { ...l, state: s };
  });
}

/** One Congress for every lab: bills merge by law, each lab's push adds up, and votes come out the same for all. */
function congress(labs: ArenaLab[]): ArenaLab[] {
  const live = labs.filter((l) => l.state.strat);
  if (!live.length) return labs;
  const date = live.reduce((d, l) => (l.state.date > d ? l.state.date : d), live[0].state.date);
  const laws = [...new Set(live.flatMap((l) => l.state.strat.laws))] as LawId[];
  const byLaw = new Map<LawId, Bill>();
  for (const l of live) for (const b of l.state.strat.bills) if (!byLaw.has(b.law)) byLaw.set(b.law, { ...b });
  // bots and people lobby; labs a law hurts push back a little on their own
  for (const l of live) {
    const push = l.state.strat.billPush ?? {};
    for (const [law, p] of Object.entries(push) as [LawId, { s: number; o: number }][]) {
      const b = byLaw.get(law);
      if (b) Object.assign(b, { support: b.support + p.s, opposition: b.opposition + p.o });
    }
    const main = l.state.strat.charter?.main;
    if (main && !l.state.gameOver) for (const b of byLaw.values()) if (b.by !== l.id && LAWS[b.law].hurts.includes(main)) b.opposition += 0.25;
  }
  const { bills, passed, failed } = settleBills([...byLaw.values()], laws, date);
  const lawDates: Partial<Record<LawId, string>> = Object.assign({}, ...live.map((l) => l.state.strat.lawDates));
  const allLaws = [...laws];
  let treatyBy = live.find((l) => l.state.strat.treatyBy)?.state.strat.treatyBy ?? null;
  for (const b of passed) {
    allLaws.push(b.law);
    lawDates[b.law] = date;
    if (b.law === "treaty") treatyBy = b.by;
  }
  return labs.map((l) => {
    if (!l.state.strat) return l;
    let news = l.state.news;
    for (const b of passed) news = addNews({ ...l.state, news }, `Congress passed ${LAWS[b.law].name}, proposed by ${b.byName}. ${LAWS[b.law].text}`);
    for (const b of failed) news = addNews({ ...l.state, news }, `${LAWS[b.law].name} failed in Congress.`);
    const popups = l.seat === "human" && passed.length ? [...l.state.popups, ...passed.map((b) => ({ kind: "paper" as const, paper: "The Washington Ledger", title: `Congress passes ${LAWS[b.law].name}`, deck: `Proposed by ${b.byName}`, text: LAWS[b.law].text }))] : l.state.popups;
    return { ...l, state: { ...l.state, news, popups, strat: { ...l.state.strat, bills: bills.map((b) => ({ ...b })), laws: allLaws, lawDates, treatyBy, billPush: {} } } };
  });
}

/** Change your own lab (from the UI), keeping the world in step. */
export function updateLab(w: World, id: string, fn: (g: GameState) => GameState): World {
  return { ...w, labs: w.labs.map((l) => (l.id === id ? { ...l, state: fn(l.state) } : l)) };
}

/** How a lab is doing, for the standings. */
export function labScore(l: ArenaLab): number {
  const s = l.state;
  if (s.gameOver?.won) return 1e12;
  const best = bestModel(s)?.score ?? 0;
  const rsi = Math.max(0, ...(s.rsi ?? []).map((x) => s.models.find((m) => m.id === x.modelId)?.score ?? 0));
  return Math.max(best, rsi) * (s.gameOver ? 0.5 : 1);
}
