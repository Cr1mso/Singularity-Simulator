// Campus buildings. Every company starts with a general Headquarters where any work can happen.
// Other buildings add desks and make one kind of work faster. Money values are in dollars.
import type { TaskId } from "./tasks";

export type BuildingType = "hq" | "ml_lab" | "datacenter" | "alignment_center" | "marketing_pod" | "recruiting_office" | "power_plant";

export interface BuildingDef {
  type: BuildingType;
  name: string;
  description: string;
  task: TaskId | null; // the work this building speeds up
  cost: number; // construction cost
  buildDays: number; // construction time in game days
  desks: number; // people it can hold
  upkeep: number; // per month
  effect?: string; // anything special it does, for display
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  hq: {
    type: "hq",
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
    name: "Research Lab",
    description: "Whiteboards, quiet rooms and good coffee. ML research goes faster.",
    task: "ml",
    cost: 400_000,
    buildDays: 60,
    desks: 12,
    upkeep: 10_000,
  },
  datacenter: {
    type: "datacenter",
    name: "Data Center",
    description: "Racks of storage and scrapers. Data gathering goes faster.",
    task: "data",
    cost: 500_000,
    buildDays: 75,
    desks: 4,
    upkeep: 20_000,
  },
  alignment_center: {
    type: "alignment_center",
    name: "Alignment Center",
    description: "Where people try to understand what the models are really doing. Alignment research goes faster.",
    task: "alignment",
    cost: 300_000,
    buildDays: 45,
    desks: 10,
    upkeep: 8_000,
  },
  marketing_pod: {
    type: "marketing_pod",
    name: "PR Studio",
    description: "A podcast set and a demo stage. Public relations goes faster.",
    task: "pr",
    cost: 150_000,
    buildDays: 30,
    desks: 8,
    upkeep: 5_000,
  },
  recruiting_office: {
    type: "recruiting_office",
    name: "Recruiting Office",
    description: "Headhunters and a very nice interview room. Recruiting goes faster.",
    task: "recruiting",
    cost: 120_000,
    buildDays: 30,
    desks: 6,
    upkeep: 4_000,
  },
  power_plant: {
    type: "power_plant",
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

/** Each building of a task's type speeds that task up by this much. */
export const BUILDING_BONUS = 0.25;

/** Basic employees. */
export const HIRE_COST = 10_000;
export const SALARY = 12_000; // per month

/** The most plots any company can own. */
export const MAX_PLOTS = 12;
