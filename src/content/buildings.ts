// Campus buildings. Every company starts with a Headquarters, where only you and your elite staff work.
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
  maxRacks: number; // server racks it can hold
  cost: number; // construction cost
  buildDays: number; // construction time in game days
  desks: number; // people it can hold
  upkeep: number; // per month (no longer charged: you pay wages and power instead)
  effect?: string; // anything special it does, for display
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  hq: {
    type: "hq",
    maxRacks: 4,
    roles: [],
    posts: 0,
    name: "Headquarters",
    description: "Your main office, where you and your elite staff work. Regular employees work in the other buildings.",
    task: null,
    cost: 0,
    buildDays: 0,
    desks: 8,
    upkeep: 0,
  },
  ml_lab: {
    type: "ml_lab",
    maxRacks: 3,
    roles: ["ml", "alignment"],
    posts: 2,
    name: "Research Lab",
    description: "Whiteboards, quiet rooms and good coffee. Room for ML and alignment researchers.",
    task: "ml",
    cost: 400_000,
    buildDays: 60,
    desks: 20,
    upkeep: 0,
  },
  datacenter: {
    type: "datacenter",
    maxRacks: 0,
    roles: ["data", "training"],
    posts: 4,
    name: "Data Lab",
    description: "Storage, scrapers and the people who run them. Room for data engineers and data center technicians.",
    task: "data",
    cost: 500_000,
    buildDays: 75,
    desks: 10,
    upkeep: 0,
  },
  alignment_center: {
    type: "alignment_center",
    maxRacks: 2,
    roles: ["alignment"],
    posts: 2,
    name: "Alignment Center",
    description: "Where people try to understand what the models are really doing. Room for more alignment researchers.",
    task: "alignment",
    cost: 300_000,
    buildDays: 45,
    desks: 16,
    upkeep: 0,
  },
  marketing_pod: {
    type: "marketing_pod",
    maxRacks: 0,
    roles: ["pr", "fundraising"],
    posts: 1,
    name: "Marketing Center",
    description: "A podcast set, a demo stage and a room for pitching investors. Room for PR and fundraising people.",
    task: "pr",
    cost: 150_000,
    buildDays: 30,
    desks: 10,
    upkeep: 0,
  },
  recruiting_office: {
    type: "recruiting_office",
    maxRacks: 0,
    roles: ["recruiting"],
    posts: 1,
    name: "Recruiting Office",
    description: "Headhunters and a very nice interview room. Room for more recruiters.",
    task: "recruiting",
    cost: 120_000,
    buildDays: 30,
    desks: 8,
    upkeep: 0,
  },
  power_plant: {
    type: "power_plant",
    maxRacks: 0,
    roles: ["training"],
    posts: 4,
    name: "Power Plant",
    description: "Your own power. Stop paying the grid for every training run.",
    task: null,
    cost: 30_000_000,
    buildDays: 240,
    desks: 2,
    upkeep: 0,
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

/** GPUs one server rack holds, and what an empty rack costs. */
export const RACK_SLOTS = 32;
export const RACK_COST = 25_000;
