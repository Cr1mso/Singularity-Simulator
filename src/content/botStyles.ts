// Play styles for AI labs in Vanilla. Every AI lab gets one, so no two play the same way: a style bends its brain's
// knobs, says which skill fields it researches first, and adds moves of its own. On top of that each lab's knobs
// are jittered a little (see styleBrain in bot.ts).
import type { Field } from "./algorithms";

export type BotStyleId = "scaler" | "shipper" | "safety" | "spin" | "data" | "lean" | "fortress";

export interface BotStyle {
  id: BotStyleId;
  name: string;
  description: string;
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

export const BOT_STYLES: Record<BotStyleId, BotStyle> = {
  scaler: {
    id: "scaler",
    name: "Big bets",
    description: "Pours money into GPUs and long training runs, and only releases when a model is a big step up.",
    knobs: { gpuShare: 0.65, trainDays: 150, releaseMargin: 0.3, marketing: 0.2 },
    mix: { ml: 1.4, training: 1.5, pr: 0.5 },
    fields: { ml: 2.5, buildings: 1.8 },
  },
  shipper: {
    id: "shipper",
    name: "Ship fast",
    description: "Short training runs and a release every time a model is even a little better. Quantizes to serve more users.",
    knobs: { trainDays: 40, releaseMargin: 0.03, postTrain: 0.4, focus: 0.85 },
    mix: { training: 1.5, pr: 1.2 },
    fields: { ml: 1.8, marketing: 1.4 },
    quantize: true,
  },
  safety: {
    id: "safety",
    name: "Safety first",
    description: "Hires alignment researchers, post-trains for safety, tests its models and pulls risky ones.",
    knobs: { safety: 1, focus: 0.15, postTrain: 0.95, releaseMargin: 0.15 },
    mix: { alignment: 3.5, security: 1.5 },
    fields: { alignment: 3.5, security: 1.5 },
    testAlignment: true,
  },
  spin: {
    id: "spin",
    name: "Spin doctors",
    description: "Big on marketing: image campaigns, smears against whoever is strongest, and recruiting events.",
    knobs: { marketing: 0.95, reserveMonths: 6 },
    mix: { pr: 3, fundraising: 1.5 },
    fields: { marketing: 3.5, finance: 1.3 },
    smearAlways: true,
    recruitEvents: true,
  },
  data: {
    id: "data",
    name: "Data hoarders",
    description: "Buys every dataset it can, scrapes with a big data team and trains on more data than anyone.",
    knobs: { dataBuy: 1, trainDays: 110 },
    mix: { data: 3.5 },
    fields: { data: 3.5, ml: 1.3 },
  },
  lean: {
    id: "lean",
    name: "Lean",
    description: "Keeps a big cash cushion, grows slowly, leans on fundraising and finance, and lets its own AI do much of the research.",
    knobs: { reserveMonths: 14, gpuShare: 0.4, aiResearch: 0.85 },
    mix: { fundraising: 3, ml: 1.2 },
    fields: { finance: 3, ml: 1.3 },
  },
  fortress: {
    id: "fortress",
    name: "Talent fortress",
    description: "Courts star talent, pays what it takes, throws recruiting events and guards its lab with security and lawyers.",
    knobs: {},
    mix: { security: 3, ml: 1.3 },
    fields: { security: 2.5, law: 2.5, buildings: 1.5 },
    recruitEvents: true,
    hireAnyTalent: true,
  },
};

export const BOT_STYLE_IDS = Object.keys(BOT_STYLES) as BotStyleId[];
