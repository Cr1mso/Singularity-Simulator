// The five strategies, and the doctrine (skill tree) that goes with each. They form a cycle where each one beats
// two others and loses to two (see docs/strategies.md):
//   Race (Frontier) beats Product and Open; Product (Market) beats Safety and Open; Safety (Trust and Policy) beats
//   Race and Shadow; Shadow (Covert) beats Race and Product; Open (Commons) beats Safety and Shadow.
// A company charter picks a main doctrine and an ally. Both can be learned all the way up; the other three stop at
// tier 2 and cost more. The settings below answer the plan's open questions and are meant to be easy to change.
import type { Doctrine } from "./algorithms";

export interface DoctrineDef {
  id: Doctrine;
  strategy: string; // the strategy's short name
  name: string; // the skill tree's name
  color: string;
  pitch: string; // one line for the charter screen
  victory: string; // its own way to win
  weakness: string;
}

export const DOCTRINE_DEFS: Record<Doctrine, DoctrineDef> = {
  frontier: {
    id: "frontier",
    strategy: "Race",
    name: "Frontier",
    color: "#c0503a",
    pitch: "Be first to every capability. Bigger runs, faster releases, and the frontier market that pays for the smartest model.",
    victory: "Grey goo, or robots that take every other lab.",
    weakness: "Big runs are fragile: low alignment and security can turn them into lab accidents, and laws on compute bite hardest.",
  },
  trust: {
    id: "trust",
    strategy: "Safety",
    name: "Trust and Policy",
    color: "#3f8f6f",
    pitch: "Turn alignment into standing with the government, certified models into enterprise and government contracts, and standing into laws that hurt reckless labs.",
    victory: "The Treaty: every other lab licensed by you, merged or seized. Or an aligned AGI ascending under the treaty.",
    weakness: "Tests and audits cost time, the government market is small until late, and laws only reach big labs.",
  },
  market: {
    id: "market",
    strategy: "Product",
    name: "Market",
    color: "#c8932f",
    pitch: "Good-enough models, cheap to serve and hard to leave. Then turn the cash into weapons: price wars, lobbying and buyouts.",
    victory: "The Buyout: own half of every other lab.",
    weakness: "A huge user base is a big target for smears and theft, and a new capability step pulls users away whatever the price.",
  },
  covert: {
    id: "covert",
    strategy: "Shadow",
    name: "Covert",
    color: "#5a5f86",
    pitch: "Take other labs' work without paying for it, and get them in trouble with the government.",
    victory: "Puppet master: kompromat on every other lab at once, held for 90 days.",
    weakness: "Every operation can be traced, and traced operations are evidence the victim can take to the government.",
  },
  commons: {
    id: "commons",
    strategy: "Open",
    name: "Commons",
    color: "#4f86b8",
    pitch: "Give your models away and make the world build on them. Open weights set a price floor that starves closed labs.",
    victory: "The Commons: open models serve 60% of AI users for 180 days. The upload is cheapest for you too.",
    weakness: "Everything you release helps the labs that take it, and your income stays small.",
  },
};

/** Who beats whom: each strategy's two favourable match-ups. */
export const BEATS: Record<Doctrine, Doctrine[]> = {
  frontier: ["market", "commons"],
  market: ["trust", "commons"],
  trust: ["frontier", "covert"],
  covert: ["frontier", "market"],
  commons: ["trust", "covert"],
};

// ---------- Charter rules (the plan's open questions) ----------

/** A charter has an ally doctrine as well as its main one. Set to false for a single doctrine. */
export const ALLY_ON = true;

/** Pairs that can't be in one charter: a trusted lab can't run dirty tricks or skip the safety tax, and you can't
 * steal secrets while publishing your own. */
export const FORBIDDEN_PAIRS: [Doctrine, Doctrine][] = [
  ["trust", "covert"],
  ["trust", "frontier"],
  ["commons", "covert"],
];

/** Doctrines outside your charter cost this many times as much, and stop at this tier. */
export const OFF_CHARTER_COST = 2.5;
export const OFF_CHARTER_TIER = 2;

/** Changing charter: how long it takes, and what it costs in approval. Skills you already have stay. */
export const CHARTER_CHANGE_DAYS = 90;
export const CHARTER_CHANGE_APPROVAL = 10;

/** Story mode: the scripted labs follow charters too. OpenIntelligence switches from Race to Product in 2023. */
export const RIVAL_CHARTERS: Record<string, { main: Doctrine; ally?: Doctrine; from?: string; then?: Doctrine }> = {
  openintel: { main: "frontier", ally: "market", from: "2023-01-01", then: "market" },
  humane: { main: "trust", ally: "commons" },
  infini: { main: "market", ally: "frontier" },
  farseek: { main: "commons", ally: "frontier" },
  bastion: { main: "covert", ally: "frontier" },
  helix: { main: "commons", ally: "market" },
  vantage: { main: "frontier", ally: "market" },
  meridian: { main: "market" },
  zephyr: { main: "commons" },
};

/** Keep the virus in the game, as a Covert-only weapon. Set to false to take it out. */
export const VIRUS_ON = true;

/** Story mode: ascending only wins for an aligned AGI under the treaty (the Safety ascension). Set to false to let any
 * aligned AGI that ascends first win, as before. */
export const ASCENSION_NEEDS_TREATY = true;

export function forbiddenPair(a: Doctrine, b: Doctrine): boolean {
  return FORBIDDEN_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}
