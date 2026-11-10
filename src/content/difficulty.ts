// Difficulty sets when the leading lab reaches superintelligence (always in 2027, as real history
// extrapolates) and how long its superintelligence takes to improve itself all the way to ascension.
// The exact date is rolled at the start of a game and drifts with random breakthroughs and setbacks.
export type DifficultyId = "easy" | "medium" | "hard" | "extreme";

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  from: string; // earliest date the leading lab can reach superintelligence
  to: string; // latest date
  ascendDays: number; // days from its superintelligence to ascension
  description: string;
  locked?: boolean;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "easy", name: "Easy", from: "2027-09-01", to: "2027-12-31", ascendDays: 900, description: "The leading lab reaches superintelligence late in 2027, and takes about two and a half years to ascend." },
  { id: "medium", name: "Medium", from: "2027-05-01", to: "2027-08-31", ascendDays: 540, description: "The leading lab reaches superintelligence in mid-2027, and takes about eighteen months to ascend." },
  { id: "hard", name: "Hard", from: "2027-01-01", to: "2027-04-30", ascendDays: 365, description: "The leading lab reaches superintelligence early in 2027, and ascends a year later." },
  { id: "extreme", name: "Extreme", from: "2026-09-01", to: "2026-12-31", ascendDays: 240, description: "The leading lab reaches superintelligence in late 2026, and ascends eight months later.", locked: true },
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
/** Days your own superintelligence takes to improve itself to ascension, working on ML research. */
export const ASCEND_DAYS = 540;

/** Headlines as the leading lab gets closer, by share of the way from the end of real history to superintelligence. {lab} is its name. */
export const RACE_MILESTONES: { at: number; text: string }[] = [
  { at: 0.15, text: "{lab}'s newest model does a full week of a software engineer's work without help. Tech hiring freezes." },
  { at: 0.35, text: "{lab} says its model now matches an average person at almost any job done on a computer." },
  { at: 0.55, text: "{lab}'s AI makes its first scientific discovery on its own, a new antibiotic." },
  { at: 0.75, text: "{lab} reveals that its AI now runs most of its own AI research. Progress is speeding up." },
  { at: 0.9, text: "Leaked memo: {lab} expects superintelligence within months." },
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
