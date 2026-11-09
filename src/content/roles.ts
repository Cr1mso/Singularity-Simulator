// The kinds of people you can hire. Researchers come in three grades; everyone else in one.
import type { Aspect } from "./aspects";
import type { TaskId } from "./tasks";

export interface Role {
  id: string;
  name: string; // one person
  plural: string;
  task: TaskId;
  aspect: Aspect;
  level: number; // how much they get done: 1–3
  hireCost: number; // sign-on
  salary: number; // per month
}

export const ROLES: Role[] = [
  { id: "ml1", name: "ML researcher (college grad)", plural: "ML researchers (college grad)", task: "ml", aspect: "research", level: 1, hireCost: 10_000, salary: 12_000 },
  { id: "ml2", name: "ML researcher (PhD)", plural: "ML researchers (PhD)", task: "ml", aspect: "research", level: 2, hireCost: 30_000, salary: 18_000 },
  { id: "ml3", name: "ML researcher (postdoc)", plural: "ML researchers (postdoc)", task: "ml", aspect: "research", level: 3, hireCost: 80_000, salary: 26_000 },
  { id: "al1", name: "Alignment researcher (college grad)", plural: "Alignment researchers (college grad)", task: "alignment", aspect: "safety", level: 1, hireCost: 10_000, salary: 12_000 },
  { id: "al2", name: "Alignment researcher (PhD)", plural: "Alignment researchers (PhD)", task: "alignment", aspect: "safety", level: 2, hireCost: 30_000, salary: 18_000 },
  { id: "al3", name: "Alignment researcher (postdoc)", plural: "Alignment researchers (postdoc)", task: "alignment", aspect: "safety", level: 3, hireCost: 80_000, salary: 26_000 },
  { id: "data", name: "Data engineer", plural: "Data engineers", task: "data", aspect: "data", level: 2, hireCost: 20_000, salary: 16_000 },
  { id: "tech", name: "Data center technician", plural: "Data center technicians", task: "training", aspect: "infra", level: 2, hireCost: 20_000, salary: 16_000 },
  { id: "pr", name: "PR specialist", plural: "PR specialists", task: "pr", aspect: "charisma", level: 2, hireCost: 20_000, salary: 15_000 },
  { id: "fund", name: "Fundraiser", plural: "Fundraisers", task: "fundraising", aspect: "negotiation", level: 2, hireCost: 25_000, salary: 18_000 },
  { id: "recruiter", name: "Recruiter", plural: "Recruiters", task: "recruiting", aspect: "networking", level: 2, hireCost: 20_000, salary: 15_000 },
  { id: "security", name: "Security specialist", plural: "Security specialists", task: "security", aspect: "infra", level: 2, hireCost: 20_000, salary: 16_000 },
];

export const ROLE_BY_ID: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Tasks whose people come in three grades and get promoted with time. */
export const GRADED_TASKS: TaskId[] = ["ml", "alignment"];

/** The role an employee fills, from their work and grade. */
export function roleFor(task: TaskId | null, level: number): Role {
  if (task === "ml") return ROLE_BY_ID[`ml${level}`];
  if (task === "alignment") return ROLE_BY_ID[`al${level}`];
  return ROLES.find((r) => r.task === task) ?? ROLE_BY_ID.ml1;
}
