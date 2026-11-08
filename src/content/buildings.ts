// Headquarters buildings. Each building holds staff of one kind. Money values are in dollars.

export type BuildingType = "ml_lab" | "alignment_center" | "marketing_pod" | "recruiting_office";
export type StaffRole = "ml" | "alignment" | "marketing" | "recruiter";

export interface BuildingDef {
  type: BuildingType;
  name: string;
  role: StaffRole;
  staffName: string; // plural, e.g. "ML researchers"
  staffSingular: string;
  description: string;
  cost: number; // construction cost
  buildDays: number; // construction time in game days
  capacity: number; // staff per building
  hireCost: number; // one-off recruiting cost per hire
  salary: number; // per staff member per month
  upkeep: number; // per building per month
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  ml_lab: {
    type: "ml_lab",
    name: "ML Research Lab",
    role: "ml",
    staffName: "ML researchers",
    staffSingular: "ML researcher",
    description: "Where models get built. ML researchers push your AI capability forward.",
    cost: 400_000,
    buildDays: 60,
    capacity: 12,
    hireCost: 10_000,
    salary: 15_000,
    upkeep: 10_000,
  },
  alignment_center: {
    type: "alignment_center",
    name: "Alignment Center",
    role: "alignment",
    staffName: "alignment researchers",
    staffSingular: "alignment researcher",
    description: "Alignment researchers make your models safer and tell you how safe they really are.",
    cost: 300_000,
    buildDays: 45,
    capacity: 10,
    hireCost: 10_000,
    salary: 14_000,
    upkeep: 8_000,
  },
  marketing_pod: {
    type: "marketing_pod",
    name: "Marketing Pod",
    role: "marketing",
    staffName: "marketers",
    staffSingular: "marketer",
    description: "Marketers build hype, which drives investment, customers and your stock price.",
    cost: 150_000,
    buildDays: 30,
    capacity: 8,
    hireCost: 5_000,
    salary: 9_000,
    upkeep: 5_000,
  },
  recruiting_office: {
    type: "recruiting_office",
    name: "Recruiting Office",
    role: "recruiter",
    staffName: "recruiters",
    staffSingular: "recruiter",
    description: "Recruiters hunt for elite employees. The more recruiters, the sooner they find someone.",
    cost: 120_000,
    buildDays: 30,
    capacity: 6,
    hireCost: 5_000,
    salary: 10_000,
    upkeep: 4_000,
  },
};

export const BUILDING_ORDER: BuildingType[] = ["ml_lab", "alignment_center", "marketing_pod", "recruiting_office"];

/** The most plots any company can own. */
export const MAX_PLOTS = 12;
