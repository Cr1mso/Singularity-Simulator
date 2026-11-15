// Skill aspects. Every kind of work draws on one or two aspects. Executives have levels in
// several aspects and level them up by working; regular employees have one aspect, capped at level 3.
import type { TaskId } from "./tasks";

export type Aspect = "research" | "math" | "coding" | "data" | "infra" | "safety" | "charisma" | "negotiation" | "networking";

export const ASPECTS: { id: Aspect; name: string; color: string }[] = [
  { id: "research", name: "Research", color: "#5f9fe0" },
  { id: "math", name: "Mathematics", color: "#8f7fe0" },
  { id: "coding", name: "Coding", color: "#5fb8a9" },
  { id: "data", name: "Data", color: "#7fb87a" },
  { id: "infra", name: "Infrastructure", color: "#a9b4b0" },
  { id: "safety", name: "Safety", color: "#4caf86" },
  { id: "charisma", name: "Charisma", color: "#e06a4f" },
  { id: "negotiation", name: "Negotiation", color: "#d9a441" },
  { id: "networking", name: "Networking", color: "#c8a45a" },
];

export const ASPECT_NAME: Record<Aspect, string> = Object.fromEntries(ASPECTS.map((a) => [a.id, a.name])) as Record<Aspect, string>;

/** The aspects each kind of work uses. Skill at a task is the average of these levels. */
export const TASK_ASPECTS: Record<TaskId, Aspect[]> = {
  research: ["research", "math"],
  ml: ["research", "math"],
  data: ["data", "coding"],
  training: ["infra", "coding"],
  alignment: ["safety", "math"],
  security: ["infra", "coding", "safety"],
  pr: ["charisma"],
  product: ["negotiation", "coding"],
  policy: ["negotiation", "safety"],
  fundraising: ["negotiation", "charisma"],
  recruiting: ["networking"],
  law: ["negotiation"],
  recon: ["networking"],
};

/** Executive aspects top out here. */
export const MAX_ELITE_LEVEL = 10;

/** Experience (days of work) to go from level 1 to level L. */
export function aspectXpFor(level: number): number {
  return 30 * level * (level - 1);
}

export function aspectLevel(xp: number): number {
  return Math.min(MAX_ELITE_LEVEL, Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 7.5)) / 2));
}

// ---------- Regular employees ----------

// Each employee has one specialty (an aspect) at level 1, 2 or 3, and can work on any task that uses it.
export interface Specialty {
  aspect: Aspect;
  name: string; // plural
  singular: string;
  weight: number; // how often recruiting turns one up, relative to the others
}

export const SPECIALTIES: Specialty[] = [
  { aspect: "research", name: "Researchers", singular: "Researcher", weight: 1 },
  { aspect: "math", name: "Mathematicians", singular: "mathematician", weight: 1 },
  { aspect: "coding", name: "Software engineers", singular: "software engineer", weight: 1 },
  { aspect: "data", name: "Data scientists", singular: "data scientist", weight: 1 },
  { aspect: "infra", name: "Infrastructure engineers", singular: "infrastructure engineer", weight: 1 },
  { aspect: "safety", name: "Safety researchers", singular: "safety researcher", weight: 1 },
  { aspect: "charisma", name: "Communicators", singular: "communicator", weight: 1 },
  { aspect: "negotiation", name: "Business developers", singular: "business developer", weight: 1 },
  { aspect: "networking", name: "Recruiters", singular: "recruiter", weight: 0.2 }, // rare finds
];

export const SPECIALTY_BY_ASPECT = Object.fromEntries(SPECIALTIES.map((s) => [s.aspect, s])) as Record<Aspect, Specialty>;

/** The tasks an employee with this specialty can work on. */
export function tasksFor(aspect: Aspect): TaskId[] {
  return (Object.keys(TASK_ASPECTS) as TaskId[]).filter((t) => TASK_ASPECTS[t].includes(aspect));
}

/** The specialty a starting employee gets for a task. */
export const DEFAULT_SPECIALTY: Record<TaskId, Aspect> = {
  research: "research",
  ml: "research",
  data: "data",
  training: "infra",
  alignment: "safety",
  security: "infra",
  pr: "charisma",
  product: "negotiation",
  policy: "negotiation",
  fundraising: "negotiation",
  recruiting: "networking",
  law: "negotiation",
  recon: "networking",
};

// Employees come in three rarities. Rarer ones work at a higher level and cost more.
export const TIERS = [
  { level: 1, name: "Junior", hireCost: 10_000, salary: 12_000, color: "#9aa7a2" },
  { level: 2, name: "Mid-level", hireCost: 30_000, salary: 18_000, color: "#6fb36a" },
  { level: 3, name: "Senior", hireCost: 80_000, salary: 26_000, color: "#5b9bd5" },
];

/** Researchers are graded by degree instead. */
export const RESEARCH_TIERS = ["College grad", "PhD", "Postdoc"];
const RESEARCH_ASPECTS: Aspect[] = ["research", "math", "safety"];

/** What to call an employee of this level: "PhD" for a researcher, "Senior" for anyone else. */
export function tierName(level: number, aspect: Aspect): string {
  return RESEARCH_ASPECTS.includes(aspect) ? RESEARCH_TIERS[level - 1] : TIERS[level - 1].name;
}

/** Days of work for one employee to be promoted from level 1 to 2, and from 2 to 3. */
export const PROMOTION_DAYS = [180, 400];
