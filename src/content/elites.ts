// Executives: the stars of your company. Recruiters find them. Every executive has the same five stats,
// from 0 to 10, which set how good they are at each kind of work. All names are fictional.
import type { TaskId } from "./tasks";

/** Talent is switched off for now: no founder at work, no leads, no poaching, and nothing needs a talent
 * (campaigns, fundraising, covert work and the rest run on employees alone). Flip it back on to restore it all. */
export const TALENT_ON = false;

export type Stat = "intelligence" | "loyalty" | "charisma" | "creativity" | "morality";

export const STATS: { id: Stat; name: string; description: string }[] = [
  { id: "intelligence", name: "Intelligence", description: "Raw brainpower. Counts for almost every kind of work, most of all research and training." },
  { id: "loyalty", name: "Loyalty", description: "Sticks with you and keeps your secrets. Counts for security and for keeping training runs on track." },
  { id: "charisma", name: "Charisma", description: "Wins people over. Counts for public relations, fundraising and recruiting." },
  { id: "creativity", name: "Creativity", description: "New ideas. Counts for ML research, data and public relations." },
  { id: "morality", name: "Morality", description: "Cares about doing the right thing. Counts for alignment research." },
];

/** How much each stat counts towards an executive's skill at each kind of work. Weights add up to 1. */
export const TASK_STATS: Record<TaskId, Partial<Record<Stat, number>>> = {
  research: { intelligence: 0.7, creativity: 0.3 },
  ml: { intelligence: 0.7, creativity: 0.3 },
  data: { intelligence: 0.5, creativity: 0.5 },
  training: { intelligence: 0.7, loyalty: 0.3 },
  alignment: { intelligence: 0.4, morality: 0.6 },
  security: { intelligence: 0.4, loyalty: 0.6 },
  pr: { charisma: 0.7, creativity: 0.3 },
  product: { charisma: 0.4, creativity: 0.3, intelligence: 0.3 },
  policy: { charisma: 0.4, morality: 0.3, intelligence: 0.3 },
  fundraising: { charisma: 0.6, intelligence: 0.4 },
  recruiting: { charisma: 0.6, intelligence: 0.4 },
  law: { intelligence: 0.6, charisma: 0.4 },
  recon: { intelligence: 0.4, loyalty: 0.6 },
};

/** The kinds of work each talent can do at all. Everything else, they can't help with. */
export const ABILITIES: Record<string, TaskId[]> = {
  // the CEO (you, or an AI lab's founder in Vanilla) can do every kind of work
  you: ["ml", "training", "data", "alignment", "security", "pr", "product", "policy", "fundraising", "recruiting", "law", "recon"],
  wes: ["ml", "training", "data"],
  daniel: ["fundraising", "recruiting", "pr", "product"],
  ivan: ["ml", "training", "alignment"],
  noor: ["ml", "training", "data"],
  godfrey: ["ml", "alignment"],
  yvon: ["ml", "data"],
  yehuda: ["ml", "alignment"],
  dimitris: ["ml", "training", "recruiting"],
  avinash: ["ml", "training"],
  felix: ["ml", "training", "data"],
  fumei: ["data", "ml"],
  nahum: ["training", "security"],
  leo: ["training", "security", "data"],
  mara: ["alignment", "ml"],
  percival: ["alignment"],
  curtis: ["alignment", "security", "policy"],
  jurgen: ["alignment", "ml"],
  eleazar: ["alignment", "pr", "policy"],
  amara: ["security", "alignment", "recon"],
  duilio: ["alignment", "ml", "recruiting"],
  sofia: ["pr", "recruiting", "product"],
  hiro: ["recruiting", "recon", "fundraising"],
  nadia: ["law", "pr", "recon", "policy"],
  marta: ["fundraising", "recruiting", "law", "policy"],
  reinhold: ["fundraising", "recruiting", "product"],
  jock: ["pr", "law", "policy"],
  rex: ["pr", "recon", "fundraising", "security", "product"],
  pond: ["recon", "security", "pr"],
};

export function abilitiesOf(id: string): TaskId[] {
  return ABILITIES[id] ?? [];
}

/** An executive's skill at a kind of work, 0 to 10: none at all outside their abilities. */
export function skillAt(e: Elite, task: TaskId): number {
  if (!abilitiesOf(e.id).includes(task)) return 0;
  return Object.entries(TASK_STATS[task]).reduce((n, [stat, w]) => n + e.stats[stat as Stat] * (w ?? 0), 0);
}

export interface Perk {
  costCut?: number; // fraction off monthly costs, e.g. 0.1 = 10%
  calmBonus?: number; // one-off approval added when hired
}

export interface Elite {
  id: string;
  name: string;
  origin: string;
  title: string;
  tags: string[]; // character tags
  stats: Record<Stat, number>; // 0–10
  bio: string;
  perkText?: string;
  perk?: Perk;
  salary: number; // per month
  fixedSalary?: boolean; // the salary doesn't grow as talent gets pricier
  equity?: number; // the stock they want, when it isn't set by their signing bonus
  signingBonus: number;
  availableFrom: string; // ISO date recruiters can first find them
}

export const ELITES: Elite[] = [
  // ---------- $10,000 and a Dream ----------
  {
    id: "you",
    name: "You",
    origin: "United States",
    title: "Founder and CEO",
    tags: ["Founder", "PhD dropout", "True believer"],
    stats: { intelligence: 8, loyalty: 10, charisma: 7, creativity: 8, morality: 7 },
    bio: "Expelled from a machine learning PhD for never showing up, because you were busy building the thing everyone else was writing papers about. Perfectly loyal to yourself.",
    salary: 0,
    signingBonus: 0,
    availableFrom: "9999-12-31",
  },
  {
    id: "wes",
    name: "Wes Kaminski",
    origin: "United States",
    title: "Your old college roommate",
    tags: ["Prodigy", "Roommate", "Sleeps under the desk"],
    stats: { intelligence: 9, loyalty: 8, charisma: 2, creativity: 9, morality: 6 },
    bio: "Finished a math degree in two years, then turned down every big tech offer to sleep on your couch. Works for ramen, a share of the company and the chance to prove everyone wrong.",
    salary: 0,
    signingBonus: 0,
    availableFrom: "9999-12-31",
  },

  // ---------- After your seed round ----------
  {
    id: "rex",
    name: "Rex Calloway",
    origin: "United States",
    title: "Your first marketing lead",
    tags: ["Hustler", "Knows a guy", "Never sleeps"],
    stats: { intelligence: 6, loyalty: 7, charisma: 8, creativity: 7, morality: 4 },
    bio: "Heard about your seed round before the ink was dry and turned up with a pitch deck about you. Does marketing, fundraising, security and things he'd rather not put in writing. Wants a real piece of the company and barely any salary.",
    salary: 30_000,
    fixedSalary: true,
    equity: 0.1,
    signingBonus: 0,
    availableFrom: "9999-12-31",
  },

  // ---------- Pick Covert as your charter's main doctrine ----------
  {
    id: "pond",
    name: "Jameson Pond",
    origin: "United Kingdom",
    title: "Pond. Jameson Pond.",
    tags: ["Spy", "Licensed to scrape", "Shaken, not stirred"],
    stats: { intelligence: 10, loyalty: 10, charisma: 10, creativity: 10, morality: 3 },
    bio: "A gentleman spy who left the service under circumstances he describes only as 'a misunderstanding in Montenegro'. Turns up the day you go Covert, works for free and wants no stock: he says the work is its own reward. Waits in your leads for as long as it takes.",
    salary: 0,
    fixedSalary: true,
    equity: 0,
    signingBonus: 0,
    availableFrom: "9999-12-31",
  },

  // ---------- The Garage Lab founding team ----------
  {
    id: "daniel",
    name: "Daniel Markovich",
    origin: "United States",
    title: "Operator and dealmaker",
    tags: ["Operator", "Dealmaker", "Workaholic"],
    stats: { intelligence: 6, loyalty: 7, charisma: 8, creativity: 6, morality: 5 },
    bio: "Can sell a vision, close a round and hire a team before lunch. Doesn't pretend to understand the math.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2017-01-01",
  },
  {
    id: "ivan",
    name: "Ivan Sevinchi",
    origin: "Russia",
    title: "Founder of Bastion, once chief scientist at OpenIntelligence",
    tags: ["Prodigy", "Night owl", "Secretive"],
    stats: { intelligence: 10, loyalty: 3, charisma: 3, creativity: 9, morality: 9 },
    bio: "The best researcher alive. Built OpenIntelligence's models for Ram Shiftman, voted to fire him, regretted it within the week, and left to build a superintelligence in private. Quiet, intense, and occasionally alarming. Almost impossible to hire.",
    salary: 60_000,
    signingBonus: 2_500_000,
    availableFrom: "9999-12-31", // only by poaching him from Bastion
  },
  {
    id: "noor",
    name: "Noor Haddad",
    origin: "Jordan",
    title: "Research lead",
    tags: ["Builder", "Night owl", "Blunt"],
    stats: { intelligence: 9, loyalty: 7, charisma: 4, creativity: 8, morality: 7 },
    bio: "Read the transformer paper the morning it came out and had it running by dinner. Thinks most of the field is doing it wrong, and is usually right.",
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "9999-12-31", // the Silicon Startup's founding team
  },

  // ---------- Research ----------
  {
    id: "godfrey",
    name: "Godfrey Hutton",
    origin: "United Kingdom",
    title: "Deep learning pioneer",
    tags: ["Pioneer", "Patient", "Worried"],
    stats: { intelligence: 10, loyalty: 6, charisma: 4, creativity: 8, morality: 9 },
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
    stats: { intelligence: 9, loyalty: 6, charisma: 6, creativity: 8, morality: 4 },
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
    stats: { intelligence: 9, loyalty: 7, charisma: 4, creativity: 7, morality: 9 },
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
    stats: { intelligence: 9, loyalty: 6, charisma: 7, creativity: 9, morality: 6 },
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
    stats: { intelligence: 8, loyalty: 8, charisma: 3, creativity: 8, morality: 6 },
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
    stats: { intelligence: 8, loyalty: 6, charisma: 3, creativity: 6, morality: 5 },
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
    stats: { intelligence: 7, loyalty: 7, charisma: 5, creativity: 6, morality: 8 },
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
    stats: { intelligence: 9, loyalty: 5, charisma: 2, creativity: 7, morality: 4 },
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
    stats: { intelligence: 7, loyalty: 8, charisma: 3, creativity: 5, morality: 6 },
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
    stats: { intelligence: 8, loyalty: 6, charisma: 3, creativity: 6, morality: 9 },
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
    stats: { intelligence: 9, loyalty: 7, charisma: 4, creativity: 7, morality: 9 },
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
    stats: { intelligence: 7, loyalty: 6, charisma: 4, creativity: 9, morality: 7 },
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
    stats: { intelligence: 7, loyalty: 3, charisma: 5, creativity: 5, morality: 10 },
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
    stats: { intelligence: 8, loyalty: 2, charisma: 5, creativity: 8, morality: 9 },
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
    stats: { intelligence: 7, loyalty: 6, charisma: 4, creativity: 6, morality: 8 },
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
    stats: { intelligence: 8, loyalty: 7, charisma: 5, creativity: 6, morality: 7 },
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
    stats: { intelligence: 5, loyalty: 5, charisma: 10, creativity: 8, morality: 4 },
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
    stats: { intelligence: 5, loyalty: 7, charisma: 8, creativity: 5, morality: 6 },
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
    stats: { intelligence: 6, loyalty: 6, charisma: 8, creativity: 5, morality: 6 },
    bio: "Has lunch with people who write laws.",
    perkText: "+5 approval when hired",
    perk: { calmBonus: 5 },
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
    stats: { intelligence: 7, loyalty: 9, charisma: 6, creativity: 5, morality: 7 },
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
    stats: { intelligence: 7, loyalty: 4, charisma: 8, creativity: 5, morality: 3 },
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
    stats: { intelligence: 6, loyalty: 6, charisma: 9, creativity: 7, morality: 7 },
    bio: "Former journalist who explains AI to governments, one weekly newsletter at a time.",
    perkText: "+3 approval when hired",
    perk: { calmBonus: 3 },
    salary: 22_000,
    signingBonus: 200_000,
    availableFrom: "2018-09-01",
  },
];

/** Share of the company an executive takes when they join. Stars cost more stock. */
export function eliteEquity(id: string): number {
  const e = ELITES.find((x) => x.id === id);
  if (e?.equity !== undefined) return e.equity;
  return e ? Math.min(0.06, Math.max(0.005, Math.round(e.signingBonus / 20_000) / 1000)) : 0;
}

export const ELITE_BY_ID: Record<string, Elite> = Object.fromEntries(ELITES.map((e) => [e.id, e]));
