// Campus buildings. Every company starts with a general Headquarters where any work can happen.
// Other buildings add desks: room to employ more people for one kind of work. Money values are in dollars.
import type { TaskId } from "./tasks";

export type BuildingType = "hq" | "ml_lab" | "datacenter" | "alignment_center" | "marketing_pod" | "recruiting_office" | "power_plant";

export interface BuildingDef {
  type: BuildingType;
  name: string;
  description: string;
  task: TaskId | null; // the main kind of work its desks are meant for
  roles: TaskId[] | "any"; // the work people at its desks can do (security staff use posts instead)
  posts: number; // security posts
  cost: number; // construction cost
  buildDays: number; // construction time in game days
  desks: number; // people it can hold
  upkeep: number; // per month
  effect?: string; // anything special it does, for display
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  hq: {
    type: "hq",
    roles: "any",
    posts: 2,
    name: "Headquarters",
    description: "Your main office. Nothing special, but every kind of work can happen here.",
    task: null,
    cost: 0,
    buildDays: 0,
    desks: 8,
    upkeep: 0,
  },
  ml_lab: {
    type: "ml_lab",
    roles: ["ml", "alignment"],
    posts: 2,
    name: "Research Lab",
    description: "Whiteboards, quiet rooms and good coffee. Room for ML and alignment researchers.",
    task: "ml",
    cost: 400_000,
    buildDays: 60,
    desks: 20,
    upkeep: 10_000,
  },
  datacenter: {
    type: "datacenter",
    roles: ["data", "training"],
    posts: 4,
    name: "Data Center",
    description: "Racks of storage and scrapers. Room for data gatherers and the technicians who run training.",
    task: "data",
    cost: 500_000,
    buildDays: 75,
    desks: 10,
    upkeep: 20_000,
  },
  alignment_center: {
    type: "alignment_center",
    roles: ["alignment"],
    posts: 2,
    name: "Alignment Center",
    description: "Where people try to understand what the models are really doing. Room for more alignment researchers.",
    task: "alignment",
    cost: 300_000,
    buildDays: 45,
    desks: 16,
    upkeep: 8_000,
  },
  marketing_pod: {
    type: "marketing_pod",
    roles: ["pr", "fundraising"],
    posts: 1,
    name: "Marketing Center",
    description: "A podcast set, a demo stage and a room for pitching investors. Room for PR and fundraising people.",
    task: "pr",
    cost: 150_000,
    buildDays: 30,
    desks: 10,
    upkeep: 5_000,
  },
  recruiting_office: {
    type: "recruiting_office",
    roles: ["recruiting"],
    posts: 1,
    name: "Recruiting Office",
    description: "Headhunters and a very nice interview room. Room for more recruiters.",
    task: "recruiting",
    cost: 120_000,
    buildDays: 30,
    desks: 8,
    upkeep: 4_000,
  },
  power_plant: {
    type: "power_plant",
    roles: ["training"],
    posts: 4,
    name: "Power Plant",
    description: "Your own power. Stop paying the grid for every training run.",
    task: null,
    cost: 30_000_000,
    buildDays: 240,
    desks: 2,
    upkeep: 150_000,
    effect: "Training power costs 60% less",
  },
};

/** Buildings the player can build (Headquarters comes with the company). */
export const BUILDING_ORDER: BuildingType[] = ["ml_lab", "datacenter", "alignment_center", "marketing_pod", "recruiting_office", "power_plant"];

/** Buildings no longer speed work up; they add desks. Kept at 0 for old references. */
export const BUILDING_BONUS = 0;

/** Basic employees. */
export const HIRE_COST = 10_000;
export const SALARY = 12_000; // per month

/** The most plots any company can own. */
export const MAX_PLOTS = 12;
