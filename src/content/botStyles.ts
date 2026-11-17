// Play styles for AI labs in Vanilla: the five strategies. Every AI lab gets one (with five labs, one of each): a style
// picks its charter, bends its brain's knobs, says which skill fields it researches first, and adds moves of its own. On top of that each lab's knobs
// are jittered a little (see styleBrain in bot.ts).
import type { Doctrine, Field } from "./algorithms";

export type BotStyleId = "race" | "product" | "safety" | "shadow" | "open";

export interface BotStyle {
  id: BotStyleId;
  name: string;
  description: string;
  /** The charter it adopts on day one (content/doctrines.ts). */
  charter: { main: Doctrine; ally: Doctrine | null };
  /** Knobs set outright (before jitter). */
  knobs: Partial<Record<"reserveMonths" | "gpuShare" | "trainDays" | "dataBuy" | "releaseMargin" | "postTrain" | "focus" | "aiResearch" | "marketing" | "safety", number>>;
  /** Hiring mix multipliers. */
  mix: Partial<Record<"ml" | "training" | "data" | "alignment" | "pr" | "fundraising" | "security", number>>;
  /** Research priority by field: an upgrade's cost is divided by this when choosing what to learn next. */
  fields: Partial<Record<Field, number>>;
  /** Extra moves. */
  quantize?: boolean; // quantizes its served model to serve twice the users
  smearAlways?: boolean; // smears the strongest other lab even when it's ahead
  recruitEvents?: boolean; // throws recruiting events for talent
  hireAnyTalent?: boolean; // pays more for talent
  testAlignment?: boolean; // tests its released models for hidden misalignment
}

// Five strategies, one per doctrine (docs/strategies.md). Each plays its doctrine's moves in bot.ts (strategyMoves).
export const BOT_STYLES: Record<BotStyleId, BotStyle> = {
  race: {
    id: "race",
    name: "Race",
    description: "Frontier with Market: big GPU bets, long training runs, the smartest model first, and grey goo at the end.",
    charter: { main: "frontier", ally: "market" },
    knobs: { gpuShare: 0.65, trainDays: 150, releaseMargin: 0.2, marketing: 0.25, safety: 0.3 },
    mix: { ml: 1.4, training: 1.5, pr: 0.5 },
    fields: { frontier: 3, ml: 2.2, buildings: 1.6, market: 1.2 },
  },
  product: {
    id: "product",
    name: "Product",
    description: "Market with Trust and Policy: good-enough models, cheap and everywhere, then price wars, lobbying and buyouts.",
    charter: { main: "market", ally: "trust" },
    knobs: { trainDays: 50, releaseMargin: 0.05, postTrain: 0.6, focus: 0.7, marketing: 0.7, reserveMonths: 8 },
    mix: { training: 1.3, pr: 1.3, fundraising: 1.5 },
    fields: { market: 3.5, marketing: 1.5, ml: 1.3 },
    quantize: true,
    recruitEvents: true,
  },
  safety: {
    id: "safety",
    name: "Safety",
    description: "Trust and Policy with Commons: tests and certifies its models, briefs the government and pushes laws that hurt reckless labs.",
    charter: { main: "trust", ally: "commons" },
    knobs: { safety: 1, focus: 0.2, postTrain: 0.95, releaseMargin: 0.15 },
    mix: { alignment: 2.5, ml: 1.1 },
    fields: { trust: 3.5, alignment: 2.5, security: 1.2 },
    testAlignment: true,
  },
  shadow: {
    id: "shadow",
    name: "Shadow",
    description: "Covert with Frontier: scouts, steals research and data, poisons the leader's runs and holds kompromat on everyone.",
    charter: { main: "covert", ally: "frontier" },
    knobs: { marketing: 0.9, reserveMonths: 6 },
    mix: { security: 1.5, ml: 1.2 },
    fields: { covert: 3.5, security: 1.5, ml: 1.3 },
    smearAlways: true,
    hireAnyTalent: true,
  },
  open: {
    id: "open",
    name: "Open",
    description: "Commons with Market: gives its models away, sets a price floor for everyone, and lives on donations and grants.",
    charter: { main: "commons", ally: "market" },
    knobs: { releaseMargin: 0.08, aiResearch: 0.7, reserveMonths: 10 },
    mix: { ml: 1.3, data: 1.3 },
    fields: { commons: 3.5, ml: 1.8, data: 1.3 },
  },
};

export const BOT_STYLE_IDS = Object.keys(BOT_STYLES) as BotStyleId[];
