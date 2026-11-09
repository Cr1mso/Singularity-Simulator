// Leadership titles. Only one person can hold each. A title doesn't do any work by itself: every executive works on
// exactly one task at a time, and a title makes them better at it when that task is in the title's area.
import type { TaskId } from "./tasks";

export interface Position {
  id: string;
  name: string;
  tasks: TaskId[]; // the work this title boosts
  unique: boolean; // only one person can hold it
  mult: number; // multiplies the holder's skill when they work on one of `tasks`
  minSkill?: number; // skill needed in at least one of `tasks` to hold it
  costCut?: number; // fraction off monthly costs while someone holds it
  description: string;
}

export const POSITIONS: Position[] = [
  { id: "president", name: "President", tasks: ["pr", "fundraising", "recruiting"], unique: true, mult: 1.25, description: "Runs the business side. +25% when working on public relations, fundraising or recruiting." },
  { id: "chief_scientist", name: "Chief Scientist", tasks: ["ml", "data", "training", "alignment"], unique: true, mult: 1.25, description: "Runs the research side. +25% when working on ML research, data, training or alignment." },
  { id: "head_alignment", name: "Head of Alignment", tasks: ["alignment"], unique: true, mult: 1.5, minSkill: 6, description: "Owns alignment. +50% when working on alignment." },
  { id: "coo", name: "Chief Operating Officer", tasks: ["fundraising", "recruiting"], unique: true, mult: 1.1, minSkill: 4, costCut: 0.1, description: "Runs the company day to day. Monthly costs 10% lower, and +10% on fundraising or recruiting." },
  { id: "cfo", name: "Chief Financial Officer", tasks: ["fundraising"], unique: true, mult: 1.5, minSkill: 5, description: "Owns the money. +50% when working on fundraising." },
  { id: "head_comms", name: "Head of Communications", tasks: ["pr"], unique: true, mult: 1.5, minSkill: 5, description: "Owns the story. +50% when working on public relations." },
  { id: "head_talent", name: "Head of Talent", tasks: ["recruiting"], unique: true, mult: 1.5, minSkill: 5, description: "Owns hiring. +50% when working on recruiting." },
];

export const POSITION_BY_ID: Record<string, Position> = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
