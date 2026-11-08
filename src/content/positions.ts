// Leadership titles. Only one person can hold each. A title doesn't do any work by itself: every elite works on
// exactly one task at a time, and a title makes them better at it when that task is in the title's area.
import type { TaskId } from "./tasks";

export interface Position {
  id: string;
  name: string;
  tasks: TaskId[]; // the work this title boosts
  unique: boolean; // only one person can hold it
  mult: number; // multiplies the holder's skill when they work on one of `tasks`
  description: string;
}

export const POSITIONS: Position[] = [
  { id: "president", name: "President", tasks: ["pr", "fundraising", "recruiting"], unique: true, mult: 1.25, description: "Runs the business side. +25% when working on public relations, fundraising or recruiting." },
  { id: "chief_scientist", name: "Chief Scientist", tasks: ["ml", "data", "training", "alignment"], unique: true, mult: 1.25, description: "Runs the research side. +25% when working on ML research, data, training or alignment." },
  { id: "head_alignment", name: "Head of Alignment", tasks: ["alignment"], unique: true, mult: 1.5, description: "Owns alignment. +50% when working on alignment." },
];

export const POSITION_BY_ID: Record<string, Position> = Object.fromEntries(POSITIONS.map((p) => [p.id, p]));
