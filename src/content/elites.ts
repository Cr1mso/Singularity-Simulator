// Elite employees. Recruiters find them. Each one has character tags and skills from 1 to 10:
// they can only be put on work that is in their skill set. All names are fictional.
import type { TaskId } from "./tasks";

export interface Perk {
  costCut?: number; // fraction off monthly costs, e.g. 0.1 = 10%
  trustBonus?: number; // one-off public trust when hired
}

export interface Elite {
  id: string;
  name: string;
  title: string;
  tags: string[]; // character tags
  skills: Partial<Record<TaskId, number>>; // 1-10; a basic employee counts as 1
  bio: string;
  perkText?: string;
  perk?: Perk;
  salary: number; // per month
  signingBonus: number;
  availableFrom: string; // ISO date recruiters can first find them
}

export const ELITES: Elite[] = [
  {
    id: "daniel",
    name: "Daniel Markovich",
    title: "Operator and dealmaker",
    tags: ["Operator", "Dealmaker", "Workaholic"],
    skills: { fundraising: 8, pr: 7, recruiting: 7, data: 3 },
    bio: "Can sell a vision, close a round and hire a team before lunch. Doesn't pretend to understand the math.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-01-01",
  },
  {
    id: "ivan",
    name: "Ivan Sevinchi",
    title: "Prodigy researcher",
    tags: ["Prodigy", "Night owl", "Secretive"],
    skills: { ml: 9, training: 8, data: 5, alignment: 4 },
    bio: "Sees where the field is going years before anyone else. Quiet, intense, and occasionally alarming.",
    salary: 25_000,
    signingBonus: 250_000,
    availableFrom: "2017-01-01",
  },
  {
    id: "mara",
    name: "Dr. Mara Okonkwo",
    title: "Interpretability pioneer",
    tags: ["Interpretability", "Cautious"],
    skills: { alignment: 9, ml: 5, pr: 3 },
    bio: "Can tell you what a neural network is thinking, most of the time.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-09-01",
  },
  {
    id: "felix",
    name: "Felix Brandt",
    title: "Scaling-law obsessive",
    tags: ["Scaling-pilled", "Spreadsheet wizard"],
    skills: { ml: 7, training: 7, data: 4 },
    bio: "Has a spreadsheet that predicts the future. It keeps being right.",
    salary: 20_000,
    signingBonus: 150_000,
    availableFrom: "2018-01-01",
  },
  {
    id: "sofia",
    name: "Sofia Reyes",
    title: "Viral launch whisperer",
    tags: ["Showrunner", "Charismatic"],
    skills: { pr: 9, fundraising: 6, recruiting: 3 },
    bio: "Every product she touches trends for a week.",
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "hiro",
    name: "Hiro Tanaka",
    title: "Knows everyone",
    tags: ["Connector", "Conference regular"],
    skills: { recruiting: 9, fundraising: 4, pr: 3 },
    bio: "Former conference organizer with the best contact list in AI.",
    salary: 16_000,
    signingBonus: 80_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "amara",
    name: "Amara Diallo",
    title: "Red-team lead",
    tags: ["Red-teamer", "Blunt"],
    skills: { alignment: 7, data: 5, training: 3 },
    bio: "Breaks models for a living, so that nobody else can.",
    salary: 19_000,
    signingBonus: 140_000,
    availableFrom: "2018-06-01",
  },
  {
    id: "leo",
    name: "Leo Marchetti",
    title: "Infrastructure wizard",
    tags: ["Infrastructure", "Frugal"],
    skills: { training: 6, data: 7, ml: 3 },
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
    title: "Policy whisperer",
    tags: ["Policy insider", "Diplomat"],
    skills: { fundraising: 7, pr: 6, recruiting: 2 },
    bio: "Has lunch with people who write laws.",
    perkText: "+5 public trust when hired",
    perk: { trustBonus: 5 },
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2019-01-01",
  },
];

export const ELITE_BY_ID: Record<string, Elite> = Object.fromEntries(ELITES.map((e) => [e.id, e]));
