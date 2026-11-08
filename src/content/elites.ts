// Elite employees. Recruiters find them. Each has character tags and levels in several skill aspects
// (see aspects.ts), which grow as they work. All names are fictional.
import type { Aspect } from "./aspects";

export interface Perk {
  costCut?: number; // fraction off monthly costs, e.g. 0.1 = 10%
  trustBonus?: number; // one-off public trust when hired
}

export interface Elite {
  id: string;
  name: string;
  origin: string;
  title: string;
  tags: string[]; // character tags
  aspects: Partial<Record<Aspect, number>>; // starting levels, 1–10
  bio: string;
  perkText?: string;
  perk?: Perk;
  salary: number; // per month
  signingBonus: number;
  availableFrom: string; // ISO date recruiters can first find them
}

export const ELITES: Elite[] = [
  // ---------- The Garage Lab founding team ----------
  {
    id: "daniel",
    name: "Daniel Markovich",
    origin: "United States",
    title: "Operator and dealmaker",
    tags: ["Operator", "Dealmaker", "Workaholic"],
    aspects: { negotiation: 8, charisma: 7, networking: 7, data: 2 },
    bio: "Can sell a vision, close a round and hire a team before lunch. Doesn't pretend to understand the math.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-01-01",
  },
  {
    id: "ivan",
    name: "Ivan Sevinchi",
    origin: "Russia",
    title: "Prodigy researcher",
    tags: ["Prodigy", "Night owl", "Secretive"],
    aspects: { research: 9, math: 8, coding: 7, infra: 6, data: 4, safety: 4 },
    bio: "Sees where the field is going years before anyone else. Quiet, intense, and occasionally alarming.",
    salary: 25_000,
    signingBonus: 250_000,
    availableFrom: "2017-01-01",
  },

  // ---------- Research ----------
  {
    id: "godfrey",
    name: "Godfrey Hutton",
    origin: "United Kingdom",
    title: "Deep learning pioneer",
    tags: ["Pioneer", "Patient", "Worried"],
    aspects: { research: 10, math: 8, safety: 5, coding: 4, charisma: 4 },
    bio: "Kept believing in neural networks through decades when nobody else did. Lately he lies awake wondering if he was right.",
    salary: 45_000,
    signingBonus: 1_200_000,
    availableFrom: "2018-06-01",
  },
  {
    id: "yvon",
    name: "Yvon Lebrun",
    origin: "France",
    title: "Convolutional net legend",
    tags: ["Contrarian", "Optimist", "Prolific poster"],
    aspects: { research: 9, math: 7, coding: 6, charisma: 5 },
    bio: "Thinks most AI fears are overblown and says so, loudly, several times a day.",
    salary: 42_000,
    signingBonus: 1_000_000,
    availableFrom: "2018-01-01",
  },
  {
    id: "yehuda",
    name: "Yehuda Bensasso",
    origin: "France and Canada",
    title: "Learning theorist",
    tags: ["Pioneer", "Conscientious", "Professor"],
    aspects: { research: 8, math: 8, safety: 6, networking: 4 },
    bio: "Built half the theory the field runs on. Increasingly spends his time on what could go wrong.",
    salary: 38_000,
    signingBonus: 800_000,
    availableFrom: "2019-03-01",
  },
  {
    id: "dimitris",
    name: "Dimitris Hatzis",
    origin: "United Kingdom (Greek Cypriot)",
    title: "Games-playing visionary",
    tags: ["Visionary", "Grandmaster", "Competitive"],
    aspects: { research: 8, math: 6, negotiation: 7, charisma: 6 },
    bio: "Was a chess prodigy, then a game designer, then a neuroscientist. Wants to solve intelligence, then everything else.",
    salary: 40_000,
    signingBonus: 900_000,
    availableFrom: "2019-09-01",
  },
  {
    id: "avinash",
    name: "Avinash Vadhani",
    origin: "India",
    title: "Architecture designer",
    tags: ["Architect", "Understated"],
    aspects: { research: 7, math: 7, coding: 7 },
    bio: "Co-wrote one of the most cited papers of the decade, then quietly went back to work.",
    salary: 28_000,
    signingBonus: 350_000,
    availableFrom: "2017-09-01",
  },
  {
    id: "felix",
    name: "Felix Brandt",
    origin: "Germany",
    title: "Scaling-law obsessive",
    tags: ["Scaling-pilled", "Spreadsheet wizard"],
    aspects: { research: 6, math: 7, infra: 6, coding: 6 },
    bio: "Has a spreadsheet that predicts the future. It keeps being right.",
    salary: 20_000,
    signingBonus: 150_000,
    availableFrom: "2018-01-01",
  },

  // ---------- Data and engineering ----------
  {
    id: "fumei",
    name: "Fumei Lai",
    origin: "China and United States",
    title: "Dataset builder",
    tags: ["Meticulous", "Human-centered"],
    aspects: { data: 9, research: 6, coding: 5, charisma: 4 },
    bio: "Proved that the right dataset matters as much as the right model, by labeling fourteen million images.",
    salary: 30_000,
    signingBonus: 400_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "nahum",
    name: "Nahum Shamir",
    origin: "Israel and United States",
    title: "Scaling engineer",
    tags: ["10x engineer", "Terse"],
    aspects: { infra: 9, coding: 9, research: 7 },
    bio: "Writes the kernel, the trainer and the paper in one weekend. Thinks bigger is almost always better.",
    salary: 35_000,
    signingBonus: 600_000,
    availableFrom: "2018-03-01",
  },
  {
    id: "leo",
    name: "Leo Marchetti",
    origin: "Italy",
    title: "Infrastructure wizard",
    tags: ["Infrastructure", "Frugal"],
    aspects: { infra: 8, coding: 7, data: 6 },
    bio: "Makes everything run on half the hardware.",
    perkText: "−10% monthly costs",
    perk: { costCut: 0.1 },
    salary: 20_000,
    signingBonus: 150_000,
    availableFrom: "2018-03-01",
  },

  // ---------- Alignment ----------
  {
    id: "mara",
    name: "Dr. Mara Okonkwo",
    origin: "Nigeria",
    title: "Interpretability pioneer",
    tags: ["Interpretability", "Cautious"],
    aspects: { safety: 9, math: 7, research: 5, charisma: 3 },
    bio: "Can tell you what a neural network is thinking, most of the time.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-09-01",
  },
  {
    id: "percival",
    name: "Percival Castellano",
    origin: "United States",
    title: "Alignment theorist",
    tags: ["Theorist", "Probabilistic", "Gentle"],
    aspects: { safety: 8, math: 8, research: 6 },
    bio: "Invented half the ideas for keeping a smarter-than-human system honest. Gives careful odds on everything.",
    salary: 30_000,
    signingBonus: 400_000,
    availableFrom: "2018-01-01",
  },
  {
    id: "curtis",
    name: "Curtis Orbach",
    origin: "Canada",
    title: "Interpretability researcher",
    tags: ["Visual thinker", "Self-taught"],
    aspects: { safety: 8, research: 6, coding: 6 },
    bio: "Draws beautiful diagrams of what individual neurons are doing. Skipped university entirely.",
    salary: 26_000,
    signingBonus: 300_000,
    availableFrom: "2018-09-01",
  },
  {
    id: "jurgen",
    name: "Jürgen Lange",
    origin: "Germany",
    title: "Alignment team lead",
    tags: ["Principled", "Team builder"],
    aspects: { safety: 7, research: 6, networking: 4 },
    bio: "Will leave any lab that stops taking safety seriously, and will say exactly why on his way out.",
    salary: 26_000,
    signingBonus: 300_000,
    availableFrom: "2019-06-01",
  },
  {
    id: "eleazar",
    name: "Eleazar Yablonsky",
    origin: "United States",
    title: "Prophet of caution",
    tags: ["Autodidact", "Uncompromising", "Fan fiction author"],
    aspects: { safety: 9, math: 6, charisma: 5 },
    bio: "Has been warning about this for twenty years. Thinks your odds are terrible, and will tell you so.",
    salary: 24_000,
    signingBonus: 250_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "amara",
    name: "Amara Diallo",
    origin: "Senegal",
    title: "Red-team lead",
    tags: ["Red-teamer", "Blunt"],
    aspects: { safety: 7, coding: 5, data: 4 },
    bio: "Breaks models for a living, so that nobody else can.",
    salary: 19_000,
    signingBonus: 140_000,
    availableFrom: "2018-06-01",
  },
  {
    id: "duilio",
    name: "Duilio Albertini",
    origin: "United States (Italian)",
    title: "Safety-minded research director",
    tags: ["Mission-driven", "Essayist"],
    aspects: { research: 7, safety: 7, negotiation: 6, charisma: 4 },
    bio: "Believes the only way to make AI safe is to be at the frontier building it.",
    salary: 34_000,
    signingBonus: 500_000,
    availableFrom: "2019-01-01",
  },

  // ---------- Business ----------
  {
    id: "sofia",
    name: "Sofia Reyes",
    origin: "Mexico",
    title: "Viral launch whisperer",
    tags: ["Showrunner", "Charismatic"],
    aspects: { charisma: 9, negotiation: 5, networking: 4 },
    bio: "Every product she touches trends for a week.",
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "hiro",
    name: "Hiro Tanaka",
    origin: "Japan",
    title: "Knows everyone",
    tags: ["Connector", "Conference regular"],
    aspects: { networking: 9, charisma: 4, negotiation: 3 },
    bio: "Former conference organizer with the best contact list in AI.",
    salary: 16_000,
    signingBonus: 80_000,
    availableFrom: "2017-06-01",
  },
  {
    id: "nadia",
    name: "Nadia Petrova",
    origin: "Bulgaria",
    title: "Policy whisperer",
    tags: ["Policy insider", "Diplomat"],
    aspects: { negotiation: 7, charisma: 6, networking: 3 },
    bio: "Has lunch with people who write laws.",
    perkText: "+5 public trust when hired",
    perk: { trustBonus: 5 },
    salary: 18_000,
    signingBonus: 120_000,
    availableFrom: "2019-01-01",
  },
  {
    id: "marta",
    name: "Marta Mehmeti",
    origin: "Albania",
    title: "Chief of operations",
    tags: ["Operator", "Calm under fire"],
    aspects: { networking: 6, negotiation: 6, infra: 5, charisma: 5 },
    bio: "Ships the product, runs the company and keeps the peace when the board gets ideas.",
    salary: 28_000,
    signingBonus: 350_000,
    availableFrom: "2018-06-01",
  },
  {
    id: "reinhold",
    name: "Reinhold Hartmann",
    origin: "United States (German)",
    title: "Superconnector investor",
    tags: ["Connector", "Investor", "Board member"],
    aspects: { negotiation: 9, networking: 8, charisma: 6 },
    bio: "Sits on more boards than anyone can count. One phone call from him moves a funding round.",
    salary: 30_000,
    signingBonus: 500_000,
    availableFrom: "2018-01-01",
  },
  {
    id: "jock",
    name: "Jock Craddock",
    origin: "United Kingdom",
    title: "Policy and communications chief",
    tags: ["Storyteller", "Policy wonk", "Newsletter writer"],
    aspects: { charisma: 8, networking: 5, safety: 4 },
    bio: "Former journalist who explains AI to governments, one weekly newsletter at a time.",
    perkText: "+3 public trust when hired",
    perk: { trustBonus: 3 },
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2018-09-01",
  },
];

/** Share of the company an elite takes when they join. Stars cost more stock. */
export function eliteEquity(id: string): number {
  const e = ELITES.find((x) => x.id === id);
  return e ? Math.min(0.06, Math.max(0.005, Math.round(e.signingBonus / 20_000) / 1000)) : 0;
}

export const ELITE_BY_ID: Record<string, Elite> = Object.fromEntries(ELITES.map((e) => [e.id, e]));
