// Difficulty sets how fast the AI race runs: the window in which Infini builds superintelligence.
// The exact date is rolled at the start of a game and drifts with random breakthroughs and setbacks.
export type DifficultyId = "easy" | "medium" | "hard" | "extreme";

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  from: number; // earliest year Infini can reach superintelligence
  to: number; // latest year
  description: string;
  locked?: boolean;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "easy", name: "Easy", from: 2035, to: 2040, description: "The leading rival lab reaches superintelligence some time between 2035 and 2040." },
  { id: "medium", name: "Medium", from: 2030, to: 2035, description: "The leading rival lab reaches superintelligence some time between 2030 and 2035." },
  { id: "hard", name: "Hard", from: 2025, to: 2030, description: "The leading rival lab reaches superintelligence some time between 2025 and 2030." },
  { id: "extreme", name: "Extreme", from: 2020, to: 2025, description: "The leading rival lab reaches superintelligence some time between 2020 and 2025.", locked: true },
];

export const DIFFICULTY_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d])) as Record<DifficultyId, DifficultyDef>;

// Intelligence is measured like a human IQ: the average person is 100. Superintelligence starts at 150,
// where a model can improve itself and growth turns exponential. Ascension takes 1,000,000.
// Under the hood the engine works with a raw capability number (what training produces); IQ is a
// compressed view of it, so each step up the IQ scale takes many times more raw capability.
export const HUMAN_IQ = 100;
export const SI_IQ = 150;
export const ASCEND_IQ = 1_000_000;
const IQ_POWER = 0.375;
const RAW_AT_SI = 100_000;

/** Intelligence (IQ scale) of a raw capability score. */
export function toIq(raw: number): number {
  return SI_IQ * (Math.max(0, raw) / RAW_AT_SI) ** IQ_POWER;
}

/** Raw capability needed for an intelligence (IQ scale). */
export function fromIq(iq: number): number {
  return RAW_AT_SI * (iq / SI_IQ) ** (1 / IQ_POWER);
}

/** Raw capability that counts as superintelligence (intelligence 150). */
export const SUPERINTELLIGENCE = RAW_AT_SI;
/** Raw capability needed to ascend (intelligence 1,000,000). */
export const ASCENSION = fromIq(ASCEND_IQ);
/** Days the leading rival's superintelligence takes to improve itself all the way to ascension. */
export const ASCEND_DAYS = 540;
/**
 * The frontier of AI over time, as intelligence, anchored to the real world: GPT-1 in 2018, GPT-2 in 2019,
 * GPT-3 (about 20) in 2020, ChatGPT (35) in late 2022, GPT-4 (50) in 2023, reasoning models after that.
 * `at` is the share of the way from mid-2017 to superintelligence, using a mid-2031 superintelligence as
 * the reference, so harder difficulties squeeze the same story into fewer years.
 */
export const FRONTIER: { at: number; iq: number }[] = [
  { at: 0, iq: 5 },
  { at: 0.071, iq: 6 }, // mid 2018
  { at: 0.119, iq: 9 }, // early 2019
  { at: 0.214, iq: 20 }, // mid 2020
  { at: 0.39, iq: 35 }, // late 2022
  { at: 0.41, iq: 50 }, // early 2023
  { at: 0.52, iq: 65 }, // late 2024
  { at: 0.57, iq: 80 }, // mid 2025
  { at: 0.64, iq: 90 }, // mid 2026
  { at: 1, iq: 150 },
];

/** Frontier intelligence at a share of the way to superintelligence (0–1). */
export function frontierIq(at: number): number {
  const x = Math.max(0, Math.min(1, at));
  for (let i = 1; i < FRONTIER.length; i++) {
    const a = FRONTIER[i - 1];
    const b = FRONTIER[i];
    if (x <= b.at) return a.iq * (b.iq / a.iq) ** ((x - a.at) / (b.at - a.at));
  }
  return FRONTIER[FRONTIER.length - 1].iq;
}

/** Where every lab's best model starts in mid-2017 (raw). */
export const RACE_START_SCORE = 40;
export const RACE_START_DATE = "2017-06-12";

/** Headlines as the leading lab gets closer, by share of the way to superintelligence. {lab} is its name. */
export const RACE_MILESTONES: { at: number; text: string }[] = [
  { at: 0.25, text: "{lab}'s newest model writes working software from plain English. Programmers are nervous." },
  { at: 0.45, text: "{lab}'s newest model passes the bar exam and medical licensing exams on the first try." },
  { at: 0.6, text: "{lab} says its model now does the work of a junior engineer, and is cutting hiring." },
  { at: 0.75, text: "{lab} reveals that its AI now runs most of its own AI research. Progress is speeding up." },
  { at: 0.9, text: "Leaked memo: {lab} expects superintelligence within the year." },
];

/** Random news that moves the leading lab's timeline. Days are how far it moves (negative = sooner). */
export const RACE_EVENTS: { days: [number, number]; text: string }[] = [
  { days: [-240, -90], text: "{lab} announces a training breakthrough. Analysts pull their forecasts forward." },
  { days: [-180, -60], text: "{lab}'s board approves a $40B datacenter build-out." },
  { days: [-150, -60], text: "{lab} poaches a top research team from a rival lab." },
  { days: [60, 180], text: "{lab}'s flagship run fails halfway through. Months of compute are lost." },
  { days: [90, 240], text: "Regulators open an antitrust case against {lab}. Its AI plans slow down." },
  { days: [60, 150], text: "A chip shortage delays {lab}'s new supercomputer." },
];
