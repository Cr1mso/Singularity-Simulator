// Start conditions shown on the "Choose your start" screen.
// Briefing text can use {founder} and {company}, which are filled in from the setup screen.

import type { BuildingType } from "./buildings";
import type { TaskId } from "./tasks";

export type Difficulty = "Easy" | "Normal" | "Hard" | "Very hard";

export interface StartCondition {
  id: string;
  name: string;
  tagline: string;
  difficulty: Difficulty;
  startDate: string; // ISO date
  hq: { city: string; lon: number; lat: number };
  unlocked: boolean; // only unlocked starts can be played
  cash: number; // dollars
  overhead: number; // fixed monthly costs (rent, legal, etc.) on top of salaries and upkeep
  land: number; // plots owned at HQ
  buildings: BuildingType[]; // the first is always "hq"
  team: Partial<Record<TaskId, number[]>>; // employees per kind of work: [basic, intermediate, advanced]
  elites: string[]; // executive employee ids you start with
  positions?: Record<string, string>; // executive id -> leadership title at the start
  work?: Record<string, TaskId>; // executive id -> the one task they start on
  fundingStage?: number; // index into ROUNDS of the next round you can raise (default 0)
  gpus: number;
  publicTrust: number; // 0-100
  scrutiny: number; // 0-100
  companyNameSuggestion: string;
  briefingTitle: string;
  briefing: string[];
  strengths: string[];
  weaknesses: string[];
  leadRival?: string; // the rival lab whose timeline you race against (default Infini)
}

export const STARTS: StartCondition[] = [
  {
    id: "garage",
    name: "Silicon Startup",
    leadRival: "humane",
    tagline: "Six people, a rack of GPUs and a hunch that this paper changes everything.",
    difficulty: "Normal",
    startDate: "2017-06-12",
    hq: { city: "San Francisco", lon: -122.42, lat: 37.77 },
    cash: 3_000_000,
    unlocked: true,
    overhead: 20_000,
    land: 2,
    buildings: ["hq"],
    team: { ml: [1], data: [1], training: [1], alignment: [1] },
    elites: ["ivan", "daniel"],
    positions: { ivan: "chief_scientist", daniel: "president" },
    work: { ivan: "ml", daniel: "recruiting" },
    gpus: 16,
    publicTrust: 50,
    scrutiny: 0,
    companyNameSuggestion: "Lantern Labs",
    briefingTitle: "A paper nobody is talking about",
    briefing: [
      "This morning Infini, the search giant, quietly published a paper describing a new neural network design it calls the transformer. Most of the industry has filed it under 'interesting'. {founder} read it three times before breakfast.",
      "{company} is a six-person lab working out of a cramped startup office in San Francisco. You have a small seed round, sixteen GPUs and roughly two years of runway if nothing goes wrong.",
      "Your secret weapon is Ivan Sevinchi, your chief scientist and the most gifted ML researcher {founder} has ever met. He has been sketching on the whiteboard since dawn and won't say what he's seen.",
      "Daniel Markovich, your president, runs everything else: the pitch decks, the press and the hiring. Your first job together is simple. Train a model, release it, and show the world what this paper can do.",
      "Nobody in government knows your name. Nobody in the press does either. That will not last if you are right about what comes next.",
    ],
    strengths: ["Ivan Sevinchi, a prodigy chief scientist", "Daniel Markovich, a natural president", "Invisible to regulators"],
    weaknesses: ["Tiny budget", "Almost no compute"],
  },
  {
    id: "nonprofit",
    name: "The Open Mission",
    tagline: "A donor-funded nonprofit sworn to build safe AI for everyone.",
    difficulty: "Normal",
    startDate: "2017-06-12",
    hq: { city: "London", lon: -0.12, lat: 51.51 },
    cash: 12_000_000,
    unlocked: false,
    overhead: 60_000,
    land: 3,
    buildings: ["hq", "alignment_center"],
    team: { ml: [3, 1], alignment: [4, 2], pr: [2] },
    elites: [],
    gpus: 48,
    publicTrust: 75,
    scrutiny: 0,
    companyNameSuggestion: "Commonwealth AI",
    briefingTitle: "A mission, a charter and a deadline",
    briefing: [
      "{company} was founded in London by {founder} and a circle of philanthropists who believe advanced AI is coming, and that it must be built carefully and shared widely.",
      "Your donors have pledged enough for a few years of research. Your charter forbids you from taking venture money or selling shares, so if you want the billions that frontier AI will cost, you will eventually have to rewrite who you are.",
      "Infini's new transformer paper landed this morning. Your researchers are already arguing about whether it is a breakthrough or a dead end.",
    ],
    strengths: ["High public trust", "Alignment researchers want to work here"],
    weaknesses: ["Cannot raise investment or IPO until restructured", "Donations are slow"],
  },
  {
    id: "defectors",
    name: "Infini Defectors",
    tagline: "The people who wrote the paper, now working for you. Infini is not happy.",
    difficulty: "Hard",
    startDate: "2017-06-12",
    hq: { city: "Toronto", lon: -79.38, lat: 43.65 },
    cash: 1_500_000,
    unlocked: false,
    overhead: 15_000,
    land: 2,
    buildings: ["hq"],
    team: { ml: [0, 2, 1], training: [1] },
    elites: ["felix"],
    gpus: 8,
    publicTrust: 50,
    scrutiny: 5,
    companyNameSuggestion: "Attention Works",
    briefingTitle: "You left the giant",
    briefing: [
      "Two weeks ago {founder} and four colleagues walked out of Infini's research division, the team behind the transformer paper published this morning. You know more about this architecture than anyone alive.",
      "{company} is a five-person lab in Toronto with almost no money and almost no hardware. Infini's lawyers have already sent a letter reminding you of your old employment contracts.",
      "Investors will take your calls. Infini will be watching every move you make.",
    ],
    strengths: ["Executive research team", "Investors are interested"],
    weaknesses: ["Very little cash and compute", "Infini is hostile from day one"],
  },
  {
    id: "pivot",
    name: "Legacy Pivot",
    tagline: "A 20-year-old enterprise software company betting the business on AI.",
    difficulty: "Easy",
    startDate: "2017-06-12",
    hq: { city: "Seattle", lon: -122.33, lat: 47.61 },
    cash: 400_000_000,
    unlocked: false,
    overhead: 1_500_000,
    land: 8,
    buildings: ["hq", "ml_lab", "marketing_pod", "recruiting_office"],
    team: { ml: [5, 1], data: [4], pr: [4], fundraising: [3] },
    elites: [],
    gpus: 600,
    publicTrust: 55,
    scrutiny: 15,
    companyNameSuggestion: "Northgate Systems",
    briefingTitle: "The board wants a new strategy",
    briefing: [
      "{company} has sold database software to banks and hospitals since 1997. It is profitable, publicly traded and slowly shrinking. The board has given its new CEO, {founder}, one job: find the next thing.",
      "You have real money, a data center and hundreds of engineers who have never trained a neural network. Shareholders expect results every quarter, and regulators already know your name.",
      "When Infini published its transformer paper this morning, you were one of the few executives who read past the abstract.",
    ],
    strengths: ["Huge cash reserves", "Existing data center and customers"],
    weaknesses: ["Few ML researchers", "Shareholders punish slow quarters"],
  },
  {
    id: "latecomer",
    name: "The Latecomer",
    tagline: "The chatbot boom has started without you. Catch up or be forgotten.",
    difficulty: "Very hard",
    startDate: "2022-11-30",
    hq: { city: "Paris", lon: 2.35, lat: 48.86 },
    cash: 105_000_000,
    unlocked: false,
    overhead: 300_000,
    land: 4,
    buildings: ["hq", "ml_lab", "alignment_center", "marketing_pod"],
    team: { ml: [4, 4, 2], data: [2], alignment: [2, 2], pr: [2, 2] },
    elites: ["mara"],
    gpus: 1_000,
    publicTrust: 45,
    scrutiny: 10,
    companyNameSuggestion: "Rive Gauche AI",
    briefingTitle: "Five years late",
    briefing: [
      "Today a public chatbot went viral and the whole world suddenly understands what the transformer can do. Five years after Infini's paper, the race is already well under way.",
      "{company} was founded in Paris by {founder} with a large seed round and a team poached from the big labs. You have money and talent. What you do not have is time.",
      "Your rivals have bigger models, bigger customers and governments starting to pay attention. Every month you spend catching up is a month they spend pulling ahead.",
    ],
    strengths: ["Large seed round", "Experienced team"],
    weaknesses: ["Rivals are years ahead", "GPUs are scarce and expensive"],
  },
];
