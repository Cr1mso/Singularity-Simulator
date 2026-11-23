import { TALENT_ON } from "./elites";
// Campus buildings. Every company starts with a Headquarters, where only you and your executives work.
// Other buildings add desks: room to employ more people for one kind of work. Money values are in dollars.
import type { TaskId } from "./tasks";

export type BuildingType = "apartment" | "storage" | "hq" | "ml_lab" | "datacenter" | "alignment_center" | "marketing_pod" | "recruiting_office" | "law_office" | "power_plant" | "bio_lab" | "physics_lab" | "robotics_lab" | "chip_foundry";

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
  upkeep: number; // rent per month (most buildings are owned outright: you pay wages and power instead)
  rackCost?: number; // what an empty rack costs here, if not the usual
  effect?: string; // anything special it does, for display
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  apartment: {
    type: "apartment",
    maxRacks: 1,
    roles: [],
    posts: 0,
    name: "Your apartment",
    description: "A cold one-bedroom with a desk made from a door. There's room for one server rack where the couch used to be, if you can get one. Rent is due on the 1st.",
    task: null,
    cost: 0,
    buildDays: 0,
    desks: 4,
    upkeep: 1_000,
  },
  storage: {
    type: "storage",
    maxRacks: 1,
    roles: [],
    posts: 0,
    name: "Storage unit",
    description: "A rented storage unit with a roll-up door, a folding table and one outlet you're not supposed to use like this. The rent covers the unit and the apartment you still sleep in.",
    task: null,
    cost: 1_000,
    buildDays: 0,
    desks: 4,
    upkeep: 1_500,
    rackCost: 2_000,
  },
  hq: {
    type: "hq",
    maxRacks: 32,
    roles: ["research", "pr"], // plus security, from its posts
    posts: 10,
    name: "Headquarters",
    description: "Your main office, where you and your talent work. Regular employees work in the other buildings.",
    task: null,
    cost: 100_000, // to move in from somewhere smaller; most starts already have it
    buildDays: 0,
    desks: 25,
    upkeep: 0,
  },
  ml_lab: {
    type: "ml_lab",
    maxRacks: 3,
    roles: ["research"],
    posts: 2,
    name: "Research Lab",
    description: "Whiteboards, quiet rooms and good coffee. Room for researchers.",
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
    description: "Retired: old saves turn these into small data centers. Rival campuses still draw them.",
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
    description: "Retired: old saves turn these into Research Labs. Rival campuses still draw them.",
    task: "alignment",
    cost: 300_000,
    buildDays: 45,
    desks: 16,
    upkeep: 0,
  },
  marketing_pod: {
    type: "marketing_pod",
    maxRacks: 0,
    roles: ["pr", "product", "fundraising"],
    posts: 1,
    name: "Sales and Marketing",
    description: "A podcast set, a demo stage and a room for pitching investors. Room for PR, product and sales, and fundraising people.",
    task: "pr",
    cost: 150_000,
    buildDays: 30,
    desks: 10,
    upkeep: 0,
  },
  recruiting_office: {
    type: "recruiting_office",
    maxRacks: 0,
    roles: ["recruiting", "recon"],
    posts: 1,
    name: "Recruiting Office",
    description: "Headhunters, a very nice interview room and a back room nobody talks about. Room for recruiters and secret operators.",
    task: "recruiting",
    cost: 120_000,
    buildDays: 30,
    desks: 8,
    upkeep: 0,
  },
  law_office: {
    type: "law_office",
    maxRacks: 0,
    roles: ["law", "policy"],
    posts: 1,
    name: "Law Office",
    description: "Bookshelves, a conference room and a lot of billable hours. Room for lawyers and policy advisers.",
    task: "law",
    cost: 250_000,
    buildDays: 45,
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
  bio_lab: {
    type: "bio_lab",
    maxRacks: 1,
    roles: [],
    posts: 4,
    name: "Biology Laboratory",
    description: "Sealed rooms, sequencers and an AGI designing life. Earns Science points.",
    task: null,
    cost: 3_000_000_000,
    buildDays: 120,
    desks: 0,
    upkeep: 20_000_000,
    effect: "Opens Biology in Science",
  },
  physics_lab: {
    type: "physics_lab",
    maxRacks: 1,
    roles: [],
    posts: 4,
    name: "Physics Laboratory",
    description: "Clean rooms, cryostats and a small accelerator. Earns Science points.",
    task: null,
    cost: 5_000_000_000,
    buildDays: 150,
    desks: 0,
    upkeep: 30_000_000,
    effect: "Opens Physics in Science",
  },
  robotics_lab: {
    type: "robotics_lab",
    maxRacks: 1,
    roles: [],
    posts: 4,
    name: "Robotics Laboratory",
    description: "Test floors full of machines learning to walk, grip and fight. Earns Science points.",
    task: null,
    cost: 3_000_000_000,
    buildDays: 120,
    desks: 0,
    upkeep: 20_000_000,
    effect: "Opens Robotics in Science",
  },
  chip_foundry: {
    type: "chip_foundry",
    maxRacks: 2,
    roles: [],
    posts: 4,
    name: "Chip Foundry",
    description: "Your own fab, making the chips your AGI designs. Earns Science points.",
    task: null,
    cost: 8_000_000_000,
    buildDays: 180,
    desks: 0,
    upkeep: 40_000_000,
    effect: "Opens Chip design in Science",
  },
};

/** Where the company is run from, smallest first. You move up one at a time; only the last can grow into a campus. */
export const HQ_TIERS: BuildingType[] = ["apartment", "storage", "hq"]; // the storage unit is only in old saves

export function isHq(type: BuildingType): boolean {
  return HQ_TIERS.includes(type);
}

/** Buildings the player can build (Headquarters comes with the company). */
// Recruiting Offices only hunt for talent, so they go while talent is off (TALENT_ON in elites.ts).
export const BUILDING_ORDER: BuildingType[] = ["ml_lab", "marketing_pod", ...(TALENT_ON ? (["recruiting_office"] as BuildingType[]) : []), "law_office", "power_plant", "bio_lab", "physics_lab", "robotics_lab", "chip_foundry"];

/** Labs an AGI runs. Each needs its skill in Company expansion (unlock "build:<type>") and opens Science. */
export const FRONTIER_LABS: BuildingType[] = ["bio_lab", "physics_lab", "robotics_lab", "chip_foundry"];

/** Buildings you can upgrade, each once you've learned it in the Company expansion skill. Tier 1 is what you build. */
export const TIERED: BuildingType[] = ["hq", "ml_lab", "marketing_pod", "recruiting_office", "law_office"];
export const MAX_TIER = 3;
/** Desks and security posts at each tier, as a multiple of tier 1; and extra server racks where it has any. */
export const TIER_DESKS = [1, 1.75, 2.5];
export const TIER_POSTS = [1, 1.5, 2];
export const TIER_RACKS = [0, 1, 3];
export const TIER_NAMES = ["", " II", " III"];

/** What an upgrade to a tier costs, as a multiple of what the building cost. Headquarters has its own prices. */
export function tierCost(type: BuildingType, tier: number): number {
  if (type === "hq") return tier === 2 ? 1_000_000 : 5_000_000;
  return BUILDINGS[type].cost * (tier === 2 ? 1 : 2.5);
}

export function tierDays(type: BuildingType): number {
  return type === "hq" ? 60 : Math.round(BUILDINGS[type].buildDays * 0.75);
}

/**
 * More campuses, in other states. A campus now is a 4×4 grid (`lot`) where you buy one plot at a time for `PLOT_PRICE`
 * (`CampusSite.owned`); the older sizes, owned whole, are kept for old saves.
 */
export type CampusSize = "small" | "medium" | "large" | "lot";
export const CAMPUS_SIZES: Record<CampusSize, { name: string; cols: number; rows: number; cost: number }> = {
  small: { name: "Small plot", cols: 2, rows: 2, cost: 3_000_000 },
  medium: { name: "Medium plot", cols: 3, rows: 2, cost: 8_000_000 },
  large: { name: "Standard lot", cols: 4, rows: 3, cost: 20_000_000 },
  lot: { name: "Campus", cols: 4, rows: 4, cost: 3_000_000 }, // the only kind you can buy now: its first plot, then each more
};
export const PLOT_PRICE = 3_000_000;
export const CAMPUS_CITIES = ["Austin, Texas", "Denver, Colorado", "Raleigh, North Carolina", "Pittsburgh, Pennsylvania", "Salt Lake City, Utah", "Toronto, Canada", "London, UK", "Zurich, Switzerland", "Tokyo, Japan", "Bangalore, India"];

/** Buildings no longer speed work up; they add desks. Kept at 0 for old references. */
export const BUILDING_BONUS = 0;

/** Basic employees. */
export const HIRE_COST = 10_000;
export const SALARY = 12_000; // per month

/** Plots on your main campus: only the big headquarters block (plot 0). Room beyond it means plots in other states
 * (`CAMPUS_SIZES.lot`, `PLOT_PRICE` each). */
export const MAX_PLOTS = 1;

/** GPUs one server rack holds, and what an empty rack costs. */
export const RACK_SLOTS = 32;
export const RACK_COST = 25_000;
