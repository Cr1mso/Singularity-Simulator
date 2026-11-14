// The kinds of people you can hire: one kind for each job, all equally good at it. Executives are the stars.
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
  { id: "ml", name: "ML researcher", plural: "ML researchers", task: "ml", aspect: "research", level: 2, hireCost: 30_000, salary: 18_000 },
  { id: "al", name: "Alignment researcher", plural: "Alignment researchers", task: "alignment", aspect: "safety", level: 2, hireCost: 30_000, salary: 18_000 },
  { id: "data", name: "Data engineer", plural: "Data engineers", task: "data", aspect: "data", level: 2, hireCost: 20_000, salary: 16_000 },
  { id: "tech", name: "Data center technician", plural: "Data center technicians", task: "training", aspect: "infra", level: 2, hireCost: 20_000, salary: 16_000 },
  { id: "pr", name: "PR specialist", plural: "PR specialists", task: "pr", aspect: "charisma", level: 2, hireCost: 20_000, salary: 15_000 },
  { id: "product", name: "Product manager", plural: "Product managers", task: "product", aspect: "negotiation", level: 2, hireCost: 25_000, salary: 17_000 },
  { id: "fund", name: "Financial manager", plural: "Financial managers", task: "fundraising", aspect: "negotiation", level: 2, hireCost: 25_000, salary: 18_000 },
  { id: "recruiter", name: "Recruiter", plural: "Recruiters", task: "recruiting", aspect: "networking", level: 2, hireCost: 20_000, salary: 15_000 },
  { id: "lawyer", name: "Lawyer", plural: "Lawyers", task: "law", aspect: "negotiation", level: 2, hireCost: 40_000, salary: 25_000 },
  { id: "policy", name: "Policy adviser", plural: "Policy advisers", task: "policy", aspect: "negotiation", level: 2, hireCost: 35_000, salary: 22_000 },
  { id: "operator", name: "Secret operator", plural: "Secret operators", task: "recon", aspect: "networking", level: 2, hireCost: 50_000, salary: 22_000 },
  { id: "security", name: "Security specialist", plural: "Security specialists", task: "security", aspect: "infra", level: 2, hireCost: 20_000, salary: 16_000 },
];

export const ROLE_BY_ID: Record<string, Role> = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Tasks whose people come in grades and get promoted with time. None for now: every worker is the same. */
export const GRADED_TASKS: TaskId[] = [];

/** The role an employee fills, from their work. */
export function roleFor(task: TaskId | null, level = 2): Role {
  void level;
  return ROLES.find((r) => r.task === task) ?? ROLES[0];
}
