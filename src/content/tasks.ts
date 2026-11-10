// The kinds of work your people can do. Basic employees can do any of them; executives only
// the ones in their skill set.

export type TaskId = "ml" | "alignment" | "data" | "training" | "security" | "pr" | "fundraising" | "recruiting" | "law" | "recon";

export interface TaskDef {
  id: TaskId;
  name: string;
  description: string;
}

export const TASKS: TaskDef[] = [
  { id: "ml", name: "ML research", description: "Runs research projects that may discover new algorithms. Algorithms make every model you train stronger." },
  { id: "data", name: "Data engineering", description: "Cleans, filters and organizes training data. Earns Data skill points, and every data operation (Operations → Data) brings in more the bigger the team, up to double." },
  { id: "training", name: "Model training", description: "Runs your training runs. No one on it means no training. Skilled people squeeze more out of each run." },
  { id: "alignment", name: "Alignment research", description: "Makes models do what you meant. Early on, it keeps public releases from blowing up. Later, it decides whether the singularity goes well." },
  { id: "security", name: "Security", description: "Guards your models, data and systems. Once AI reaches superintelligence, rival labs use theirs to sabotage you, and security is what stops it." },
  { id: "pr", name: "Public relations", description: "Keeps hype up and runs the Marketing Center's campaigns." },
  { id: "fundraising", name: "Fundraising", description: "Pitches investors. You need someone on it to sign a term sheet, and good pitchers get better terms and close faster." },
  { id: "law", name: "Legal", description: "Lawyers. They earn Law points, defend you at trial, slow any government case and win lawsuits against rivals." },
  { id: "recon", name: "Covert operations", description: "Secret operators. They earn Reconnaissance points and make your spies likelier to get in and out unseen." },
  { id: "recruiting", name: "Recruiting", description: "Hunts for talent. Each week there's a chance of a find. Regular employees you can hire any time in Campus." },
];

export const TASK_BY_ID: Record<TaskId, TaskDef> = Object.fromEntries(TASKS.map((t) => [t.id, t])) as Record<TaskId, TaskDef>;
