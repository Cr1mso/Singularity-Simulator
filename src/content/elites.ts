// Elite employees. Recruiters find them; each one has a perk. All names are fictional.
import type { StaffRole } from "./buildings";

export interface Perk {
  mlMult?: number; // multiplies ML research speed, e.g. 0.5 = +50%
  alignMult?: number;
  hypeMult?: number;
  recruitMult?: number;
  costCut?: number; // fraction off monthly costs, e.g. 0.1 = 10%
  trustBonus?: number; // one-off public trust when hired
}

export interface Elite {
  id: string;
  name: string;
  role: StaffRole;
  title: string;
  bio: string;
  perkText: string;
  perk: Perk;
  salary: number; // per month
  signingBonus: number;
  availableFrom: string; // ISO date recruiters can first find them
}

export const ELITES: Elite[] = [
  {
    id: "ivan",
    name: "Ivan Sevinchi",
    role: "ml",
    title: "Prodigy ML researcher",
    bio: "Sees where the field is going years before anyone else. Quiet, intense, and occasionally alarming.",
    perkText: "+75% ML research",
    perk: { mlMult: 0.75 },
    salary: 25_000,
    signingBonus: 250_000,
    availableFrom: "2017-01-01",
  },
  {
    id: "mara",
    name: "Dr. Mara Okonkwo",
    role: "alignment",
    title: "Interpretability pioneer",
    bio: "Can tell you what a neural network is thinking, most of the time.",
    perkText: "+50% alignment research",
    perk: { alignMult: 0.5 },
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-09-01",
  },
  {
    id: "felix",
    name: "Felix Brandt",
    role: "ml",
    title: "Scaling-law obsessive",
    bio: "Has a spreadsheet that predicts the future. It keeps being right.",
    perkText: "+35% ML research",
    perk: { mlMult: 0.35 },
    salary: 20_000,
    signingBonus: 150_000,
    availableFrom: "2018-01-01",
  },
  {
    id: "sofia",
    name: "Sofia Reyes",
    role: "marketing",
    title: "Viral launch whisperer",
    bio: "Every product she touches trends for a week.",
    perkText: "+60% hype",
    perk: { hypeMult: 0.6 },
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "hiro",
    name: "Hiro Tanaka",
    role: "recruiter",
    title: "Knows everyone",
    bio: "Former conference organizer with the best contact list in AI.",
    perkText: "Recruiters find elites twice as fast",
    perk: { recruitMult: 1 },
    salary: 16_000,
    signingBonus: 80_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "amara",
    name: "Amara Diallo",
    role: "alignment",
    title: "Red-team lead",
    bio: "Breaks models for a living, so that nobody else can.",
    perkText: "+30% alignment research",
    perk: { alignMult: 0.3 },
    salary: 19_000,
    signingBonus: 140_000,
    availableFrom: "2018-06-01",
  },
  {
    id: "leo",
    name: "Leo Marchetti",
    role: "ml",
    title: "Infrastructure wizard",
    bio: "Makes everything run on half the hardware.",
    perkText: "−10% monthly costs",
    perk: { costCut: 0.1 },
    salary: 20_000,
    signingBonus: 150_000,
    availableFrom: "2018-03-01",
  },
  {
    id: "nadia",
    name: "Nadia Petrova",
    role: "marketing",
    title: "Policy whisperer",
    bio: "Has lunch with people who write laws.",
    perkText: "+25% hype, +5 public trust",
    perk: { hypeMult: 0.25, trustBonus: 5 },
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2019-01-01",
  },
];

export const ELITE_BY_ID: Record<string, Elite> = Object.fromEntries(ELITES.map((e) => [e.id, e]));
