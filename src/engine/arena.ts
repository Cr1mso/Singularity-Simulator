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
import { addNews, logMoves, bestModel, campaignFactors, companyValuation, createGame, modelPull, modelServed, tick, type GameState, type PeerLab } from "./game";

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
  };
}

/** Tell every lab about the others: their models, the market, and who works where. */
function sync(w: World): World {
  const peers = w.labs.map(peerOf);
  const aiUsers = Math.max(...w.labs.map((l) => l.state.aiUsers));
  const hiredBy: Record<string, string> = {};
  for (const l of w.labs) for (const id of l.state.elites) if (id !== "you") hiredBy[id] = l.id;
  const labs = w.labs.map((l) => {
    const taken = Object.keys(hiredBy).filter((id) => hiredBy[id] !== l.id);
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
