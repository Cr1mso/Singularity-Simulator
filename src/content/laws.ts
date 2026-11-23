// Laws labs can push through Congress (docs/strategies.md). A bill runs BILL_DAYS and passes if its support beats
// its opposition plus BILL_RESISTANCE. Proposing needs Lobbying for bills (Trust and Policy), or Industry association
// (Market) for the open weights ban; the treaty needs Global AI authority and licensing already on the books.
import type { Doctrine } from "./algorithms";

export type LawId = "compute_reporting" | "mandatory_evals" | "liability" | "licensing" | "data_privacy" | "open_ban" | "treaty";

export interface LawDef {
  id: LawId;
  name: string;
  text: string; // what it does once passed
  hurts: Doctrine[]; // the strategies it hurts most (bots lobby against these)
  needs?: LawId; // a law that has to be on the books first
}

export const LAWS: Record<LawId, LawDef> = {
  compute_reporting: {
    id: "compute_reporting",
    name: "Compute reporting",
    text: "Every lab's smartest model, released or not, is public: Known models shows them all.",
    hurts: ["frontier", "covert"],
  },
  mandatory_evals: {
    id: "mandatory_evals",
    name: "Mandatory evaluations",
    text: "A model at intelligence 50 or more needs a passed alignment test (looking 60% aligned or better) before release.",
    hurts: ["frontier"],
  },
  liability: {
    id: "liability",
    name: "Liability for harm",
    text: "Harm also costs money: $50,000 a point, more for bigger companies.",
    hurts: ["market", "frontier"],
  },
  licensing: {
    id: "licensing",
    name: "Model licensing",
    text: "Training a new model once your best is at intelligence 50 needs a licence (standing of 40 or more). Training without one counts as harm: scrutiny +12 a run.",
    hurts: ["frontier", "covert"],
  },
  data_privacy: {
    id: "data_privacy",
    name: "Data privacy",
    text: "Getting data costs 50% more, and scraping and researchers on data bring in 30% less.",
    hurts: ["market", "covert"],
  },
  open_ban: {
    id: "open_ban",
    name: "Open weights ban",
    text: "Releasing the weights of a model at intelligence 60 or more is illegal.",
    hurts: ["commons"],
  },
  treaty: {
    id: "treaty",
    name: "International treaty",
    text: "Labs without a licence (standing below 40) whose best model is at 100 or more gain scrutiny every day until they're seized. The lab that proposed it runs the licensing.",
    hurts: ["frontier", "covert", "market"],
    needs: "licensing",
  },
};

export const LAW_IDS = Object.keys(LAWS) as LawId[];

/** Days a bill is in Congress before the vote. */
export const BILL_DAYS = 90;
/** Support a bill needs beyond its opposition to pass. */
export const BILL_RESISTANCE = 25;
/** Standing a lab needs to propose a bill, and to hold a licence. */
export const PROPOSE_STANDING = 40;
export const LICENCE_STANDING = 40;
/** After a big incident or a world event about AI harm, bills gain support twice as fast for this many days. */
export const POLICY_WINDOW_DAYS = 60;
/** World events that open a policy window (ids in events.ts). */
export const WINDOW_EVENTS = ["moratorium", "deepfake", "protests", "privacy", "copyright"];
/** In story mode, the order the scripted labs propose laws in, from mid-2023. */
export const STORY_LAW_ORDER: LawId[] = ["mandatory_evals", "compute_reporting", "liability", "data_privacy", "licensing"];
