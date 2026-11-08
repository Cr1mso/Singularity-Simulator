// Skill aspects. Every kind of work draws on one or two aspects. Elite staff have levels in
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
  ml: ["research", "math"],
  data: ["data", "coding"],
  training: ["infra", "coding"],
  alignment: ["safety", "math"],
  pr: ["charisma"],
  fundraising: ["negotiation", "charisma"],
  recruiting: ["networking"],
};

/** Elite aspects top out here. */
export const MAX_ELITE_LEVEL = 10;

/** Experience (days of work) to go from level 1 to level L. */
export function aspectXpFor(level: number): number {
  return 30 * level * (level - 1);
}

export function aspectLevel(xp: number): number {
  return Math.min(MAX_ELITE_LEVEL, Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 7.5)) / 2));
}

// ---------- Regular employees ----------

// Each kind of employee does one kind of work, at level 1 (basic), 2 (intermediate) or 3 (advanced).
export interface Role {
  task: TaskId;
  name: string; // plural
  singular: string;
}

export const ROLES: Role[] = [
  { task: "ml", name: "ML researchers", singular: "ML researcher" },
  { task: "data", name: "Data scientists", singular: "data scientist" },
  { task: "training", name: "ML engineers", singular: "ML engineer" },
  { task: "alignment", name: "Alignment researchers", singular: "alignment researcher" },
  { task: "pr", name: "Communications staff", singular: "communications specialist" },
  { task: "fundraising", name: "Business developers", singular: "business developer" },
  { task: "recruiting", name: "Recruiters", singular: "recruiter" },
];

export const ROLE_BY_TASK: Record<TaskId, Role> = Object.fromEntries(ROLES.map((r) => [r.task, r])) as Record<TaskId, Role>;

export const TIERS = [
  { level: 1, name: "Basic", hireCost: 10_000, salary: 12_000 },
  { level: 2, name: "Intermediate", hireCost: 30_000, salary: 18_000 },
  { level: 3, name: "Advanced", hireCost: 80_000, salary: 26_000 },
];

/** Days of work for one employee to be promoted from level 1 to 2, and from 2 to 3. */
export const PROMOTION_DAYS = [180, 400];
