// Difficulty sets how fast the AI race runs: the window in which Moodol builds superintelligence.
// The exact date is rolled at the start of a game and drifts with random breakthroughs and setbacks.
export type DifficultyId = "easy" | "medium" | "hard" | "extreme";

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  from: number; // earliest year Moodol can reach superintelligence
  to: number; // latest year
  description: string;
  locked?: boolean;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "easy", name: "Easy", from: 2035, to: 2040, description: "Moodol reaches superintelligence some time between 2035 and 2040." },
  { id: "medium", name: "Medium", from: 2030, to: 2035, description: "Moodol reaches superintelligence some time between 2030 and 2035." },
  { id: "hard", name: "Hard", from: 2025, to: 2030, description: "Moodol reaches superintelligence some time between 2025 and 2030." },
  { id: "extreme", name: "Extreme", from: 2020, to: 2025, description: "Moodol reaches superintelligence some time between 2020 and 2025.", locked: true },
];

export const DIFFICULTY_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;

/** Intelligence that counts as superintelligence. */
export const SUPERINTELLIGENCE = 100_000;
/** Where every lab's best model starts in mid-2017. */
export const RACE_START_SCORE = 40;
export const RACE_START_DATE = "2017-06-12";

/** Headlines as Moodol gets closer, by share of the way to superintelligence. */
export const RACE_MILESTONES: { at: number; text: string }[] = [
  { at: 0.25, text: "Moodol's newest Cortex writes working software from plain English. Programmers are nervous." },
  { at: 0.45, text: "Moodol's Cortex passes the bar exam and medical licensing exams on the first try." },
  { at: 0.6, text: "Moodol says Cortex now does the work of a junior engineer, and is cutting hiring." },
  { at: 0.75, text: "Moodol reveals that Cortex now runs most of its own AI research. Progress is speeding up." },
  { at: 0.9, text: "Leaked memo: Moodol expects superintelligence within the year." },
];

/** Random news that moves Moodol's timeline. Days are how far it moves (negative = sooner). */
export const RACE_EVENTS: { days: [number, number]; text: string }[] = [
  { days: [-240, -90], text: "Moodol announces a training breakthrough. Analysts pull their forecasts forward." },
  { days: [-180, -60], text: "Moodol's board approves a $40B datacenter build-out." },
  { days: [-150, -60], text: "Moodol poaches a top research team from a rival lab." },
  { days: [60, 180], text: "Moodol's flagship run fails halfway through. Months of compute are lost." },
  { days: [90, 240], text: "Regulators open an antitrust case against Moodol. Its AI plans slow down." },
  { days: [60, 150], text: "A chip shortage delays Moodol's new supercomputer." },
];
