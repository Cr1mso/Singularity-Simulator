// Positions elite staff can hold. Leadership positions cover several kinds of work at once and
// only one person can hold each. Anyone can be a specialist in a single kind of work they have a skill in.
import type { TaskId } from "./tasks";

export interface Position {
  id: string;
  name: string;
  tasks: TaskId[]; // the work this position contributes to
  unique: boolean; // only one person can hold it
  mult: number; // multiplies the holder's skill on each task
  description: string;
}

export const POSITIONS: Position[] = [
  { id: "president", name: "President", tasks: ["pr", "fundraising", "recruiting"], unique: true, mult: 1, description: "Runs the business side: public relations, fundraising and recruiting." },
  { id: "chief_scientist", name: "Chief Scientist", tasks: ["ml", "data", "training", "alignment"], unique: true, mult: 1, description: "Runs the research side: ML research, data, training and alignment." },
  { id: "head_alignment", name: "Head of Alignment", tasks: ["alignment"], unique: true, mult: 1.5, description: "Owns alignment. Their alignment skill counts one and a half times." },
  { id: "ml", name: "ML researcher", tasks: ["ml"], unique: false, mult: 1, description: "Works on ML research." },
  { id: "data", name: "Data engineer", tasks: ["data"], unique: false, mult: 1, description: "Works on data gathering." },
  { id: "training", name: "Training engineer", tasks: ["training"], unique: false, mult: 1, description: "Works on model training." },
  { id: "alignment", name: "Alignment researcher", tasks: ["alignment"], unique: false, mult: 1, description: "Works on alignment research." },
  { id: "pr", name: "Communications lead", tasks: ["pr"], unique: false, mult: 1, description: "Works on public relations." },
  { id: "fundraising", name: "Dealmaker", tasks: ["fundraising"], unique: false, mult: 1, description: "Works on fundraising." },
  { id: "recruiting", name: "Headhunter", tasks: ["recruiting"], unique: false, mult: 1, description: "Works on recruiting." },
];

export const POSITION_BY_ID: Record<string, Position> = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
