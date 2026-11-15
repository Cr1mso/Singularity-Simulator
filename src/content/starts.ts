import { TALENT_ON } from "./elites";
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
  overhead: number; // fixed monthly costs (rent, legal, etc.) on top of salaries and upkeep; 0 everywhere for now (no costs at the start)
  land: number; // plots owned at HQ
  buildings: BuildingType[]; // the first is always your headquarters (or the apartment or storage unit that stands in for one)
  team: Partial<Record<TaskId, number[]>>; // employees per kind of work: [basic, intermediate, advanced]
  elites: string[]; // executive employee ids you start with
  positions?: Record<string, string>; // executive id -> leadership title at the start
  work?: Record<string, TaskId>; // executive id -> the one task they start on
  fundingStage?: number; // index into ROUNDS of the next round you can raise (default 0)
  gpus: number;
  approval?: number; // 0-100: how much the public likes you (default 50)
  scrutiny: number; // 0-100
  companyNameSuggestion: string;
  briefingTitle: string;
  briefing: string[];
  strengths: string[];
  weaknesses: string[];
  leadRival?: string; // unused: the lead lab is rolled at the start of each game
  letters?: Letter[]; // shown one after another when the game begins
  stakes?: Record<string, number>; // executive id -> share of the company they start with
  bootstrap?: boolean; // you start with nothing: extra first objectives, and the later ones wait for your seed round
  firstJob?: string; // what the briefing tells you to do first
  data?: number; // TB of training data you start with (default 5)
  startModel?: { iq: number; alignment: number }; // a small model you start with, trained but not released
  placeholderCompany?: string; // you have no company yet: what you're called until you found one ({founder} is your first name)
  campusCardUntil?: string; // your old university card works until this date: steal GPUs and data before then
}

/** A letter you open at the start. Cash, if any, arrives when you finish reading it. */
export interface Letter {
  from: string;
  title: string;
  text: string[]; // paragraphs; {founder} and {company} are filled in
  signoff: string;
  cash?: number;
  style?: "printed" | "handwritten"; // a typed letter on letterhead, or a handwritten one on parchment
}

export const STARTS: StartCondition[] = [
  {
    id: "dream",
    name: "$10,000 and a Dream",
    tagline: "Expelled from your PhD, $5.13 in the bank, and a campus card that works until New Year.",
    difficulty: "Very hard",
    startDate: "2017-12-04",
    hq: { city: "Pittsburgh", lon: -79.99, lat: 40.44 },
    cash: 5.13,
    unlocked: true,
    overhead: 0,
    land: 1,
    buildings: ["apartment"],
    team: {},
    elites: ["you", "wes"],
    work: { you: "training", wes: "ml" },
    stakes: { wes: 0.2 },
    bootstrap: true,
    placeholderCompany: "{founder} & Wes",
    data: 0,
    campusCardUntil: "2018-01-01",
    firstJob: "get GPUs and training data. You can't afford them. Your campus card still opens the GPU lab until New Year (Operations, under Your old campus card). Then train a model smarter than anything out there, release it and take it to investors before the rent runs you dry.",
    gpus: 0,
    approval: 50,
    scrutiny: 0,
    companyNameSuggestion: "Dropout Labs",
    briefingTitle: "December 2017",
    briefing: [
      "In June, a team at Moodol published a paper called \"Attention Is All You Need.\" {founder} read it twice, stopped going to class, and hasn't been back since. Something big is coming, and you want to be on the ground floor.",
      "The university has noticed. It has also stopped paying for your apartment in Pittsburgh, which now costs you $1,000 a month.",
      TALENT_ON
        ? "Wes Kaminski, your old roommate and the smartest person you know, has agreed to work for a fifth of a company that doesn't exist yet. You have no GPUs and no data. The university's GPU lab has plenty of both, and your campus card works until New Year."
        : "You have no GPUs and no data. The university's GPU lab has plenty of both, and your campus card works until New Year.",
      "Your bank balance is $5.13. There are two letters on the doormat.",
    ],
    strengths: TALENT_ON ? ["You count as talent yourself, with perfect loyalty", "Wes Kaminski, a prodigy who works for stock", "A campus card that still opens the GPU lab"] : ["A campus card that still opens the GPU lab", "Nothing to lose"],
    weaknesses: ["$10,000 to your name", "No company, no GPUs, no data", "Anything you take, someone will come looking for"],
    letters: [
      {
        from: "Office of the Dean, Halverford University School of Engineering",
        title: "Notice of dismissal",
        text: [
          "Dear {founder},",
          "It is my duty to inform you that, effective immediately, you are dismissed from the doctoral program in Machine Learning.",
          "Since June you have attended none of your required courses, missed your qualifying examination and submitted no papers. Your advisor reports that he has not seen you since the summer, except once, at three in the morning, in the GPU lab, which you are not authorized to use.",
          "Your stipend and university housing end today. Your campus card will be deactivated on the first of January. Please return it to the front office before then. The department wishes you well in whatever it is you think you are doing.",
        ],
        signoff: "Harold P. Whitcombe, Dean of Engineering",
        style: "printed",
      },
      {
        from: "Grampa",
        title: "A letter from home",
        text: [
          "Dear {founder},",
          "I got your letter. You asked me for money to start a company, and I've been chewing on it all week. I won't pretend I understand artificial intelligence. I still don't know how to work the remote your mother bought me.",
          "But I remember you at nine years old, taking apart my radio on the kitchen table and putting it back together so it picked up stations from three states away. You were right then, and I have a feeling you're right now.",
          "Enclosed is a check for $10,000. Use this money to pursue your dreams.",
        ],
        signoff: "Love, Grampa",
        cash: 10_000,
        style: "handwritten",
      },
    ],
  },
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
    overhead: 0,
    land: 2,
    buildings: ["hq"],
    team: { ml: [1], data: [1], alignment: [1] },
    elites: ["noor", "daniel"],
    positions: { noor: "chief_scientist", daniel: "president" },
    work: { noor: "ml", daniel: "recruiting" },
    gpus: 32,
    approval: 48,
    scrutiny: 0,
    companyNameSuggestion: "Lantern Labs",
    briefingTitle: "A paper nobody is talking about",
    briefing: [
      "This morning Moodol, the search giant, quietly published a paper describing a new neural network design it calls the transformer. Most of the industry has filed it under 'interesting'. {founder} read it three times before breakfast.",
      "{company} is a six-person lab working out of a cramped startup office in San Francisco. You have a small seed round, a full rack of 32 GPUs and roughly two years of runway if nothing goes wrong.",
      ...(TALENT_ON
        ? [
            "Your secret weapon is Ivan Sevinchi, your chief scientist and the most gifted ML researcher {founder} has ever met. He has been sketching on the whiteboard since dawn and won't say what he's seen.",
            "Daniel Markovich, your president, runs everything else: the pitch decks, the press and the hiring. Your first job together is simple. Train a model, release it, and show the world what this paper can do.",
          ]
        : ["Your first job is simple. Train a model, release it, and show the world what this paper can do."]),
      "Nobody in government knows your name. Nobody in the press does either. That will not last if you are right about what comes next.",
    ],
    strengths: TALENT_ON ? ["Ivan Sevinchi, a prodigy chief scientist", "Daniel Markovich, a natural president", "Invisible to regulators"] : ["A small, cheap team", "Invisible to regulators"],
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
    overhead: 0,
    land: 3,
    buildings: ["hq", "ml_lab"],
    team: { ml: [3, 1], alignment: [4, 2], pr: [2] },
    elites: [],
    gpus: 48,
    approval: 54,
    scrutiny: 0,
    companyNameSuggestion: "Commonwealth AI",
    briefingTitle: "A mission, a charter and a deadline",
    briefing: [
      "{company} was founded in London by {founder} and a circle of philanthropists who believe advanced AI is coming, and that it must be built carefully and shared widely.",
      "Your donors have pledged enough for a few years of research. Your charter forbids you from taking venture money or selling shares, so if you want the billions that frontier AI will cost, you will eventually have to rewrite who you are.",
      "Moodol's new transformer paper landed this morning. Your researchers are already arguing about whether it is a breakthrough or a dead end.",
    ],
    strengths: ["The public likes you", "Alignment researchers want to work here"],
    weaknesses: ["Cannot raise investment or IPO until restructured", "Donations are slow"],
  },
  {
    id: "defectors",
    name: "Moodol Defectors",
    tagline: "The people who wrote the paper, now working for you. Moodol is not happy.",
    difficulty: "Hard",
    startDate: "2017-06-12",
    hq: { city: "Toronto", lon: -79.38, lat: 43.65 },
    cash: 1_500_000,
    unlocked: false,
    overhead: 0,
    land: 2,
    buildings: ["hq"],
    team: { ml: [0, 2, 1] },
    elites: ["felix"],
    gpus: 32,
    approval: 48,
    scrutiny: 5,
    companyNameSuggestion: "Attention Works",
    briefingTitle: "You left the giant",
    briefing: [
      "Two weeks ago {founder} and four colleagues walked out of Moodol's research division, the team behind the transformer paper published this morning. You know more about this architecture than anyone alive.",
      "{company} is a five-person lab in Toronto with almost no money and almost no hardware. Moodol's lawyers have already sent a letter reminding you of your old employment contracts.",
      "Investors will take your calls. Moodol will be watching every move you make.",
    ],
    strengths: [TALENT_ON ? "A team of top talent" : "You know the transformer better than anyone", "Investors are interested"],
    weaknesses: ["Very little cash and compute", "Moodol is hostile from day one"],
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
    overhead: 0,
    land: 8,
    buildings: ["hq", "ml_lab", "marketing_pod", "recruiting_office"],
    team: { ml: [5, 1], data: [4], pr: [4], fundraising: [3] },
    elites: [],
    gpus: 600,
    approval: 50,
    scrutiny: 15,
    companyNameSuggestion: "Northgate Systems",
    briefingTitle: "The board wants a new strategy",
    briefing: [
      "{company} has sold database software to banks and hospitals since 1997. It is profitable, publicly traded and slowly shrinking. The board has given its new CEO, {founder}, one job: find the next thing.",
      "You have real money, a data center and hundreds of engineers who have never trained a neural network. Shareholders expect results every quarter, and regulators already know your name.",
      "When Moodol published its transformer paper this morning, you were one of the few executives who read past the abstract.",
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
    overhead: 0,
    land: 4,
    buildings: ["hq", "ml_lab", "marketing_pod"],
    team: { ml: [4, 4, 2], data: [2], alignment: [2, 2], pr: [2, 2] },
    elites: ["mara"],
    gpus: 1_000,
    approval: 46,
    scrutiny: 10,
    companyNameSuggestion: "Rive Gauche AI",
    briefingTitle: "Five years late",
    briefing: [
      "Today a public chatbot went viral and the whole world suddenly understands what the transformer can do. Five years after Moodol's paper, the race is already well under way.",
      "{company} was founded in Paris by {founder} with a large seed round and a team poached from the big labs. You have money and talent. What you do not have is time.",
      "Your rivals have bigger models, bigger customers and governments starting to pay attention. Every month you spend catching up is a month they spend pulling ahead.",
    ],
    strengths: ["Large seed round", "Experienced team"],
    weaknesses: ["Rivals are years ahead", "GPUs are scarce and expensive"],
  },
];

/** The equal start: every lab in an arena game begins with exactly this, on the day the transformer paper comes out. */
export const ARENA_START: StartCondition = {
  id: "arena",
  name: "Vanilla",
  tagline: "Every lab starts with the same money, GPUs and first model, and nobody but its founder. Envy's chips arrive on schedule. The rest is up to you.",
  difficulty: "Normal",
  startDate: "2017-06-12",
  hq: { city: "San Francisco", lon: -122.42, lat: 37.77 },
  cash: 5_000_000,
  unlocked: true,
  overhead: 0,
  land: 2,
  buildings: ["hq"],
  team: {},
  elites: ["you"],
  work: { you: "training" },
  gpus: 32,
  approval: 50,
  scrutiny: 0,
  startModel: { iq: 15, alignment: 90 },
  companyNameSuggestion: "Lantern Labs",
  briefingTitle: "Everyone starts equal",
  briefing: [
    "This morning Moodol's researchers published the transformer paper. Every lab in this game read it at the same moment.",
    "{company} has what every other lab has: $5 million, a full rack of 32 GPUs, a small model of intelligence 15 that is 90% aligned, and you. Nobody else works here yet. There is no history to lean on. The other labs are run by AI players that learned this game by playing it against themselves, and they will not wait for you.",
    "Envy releases its chips on schedule. The first lab whose AI ascends wins.",
  ],
  strengths: ["Exactly what everyone else has", "Play against AI labs of your chosen difficulty, or just watch them"],
  weaknesses: ["Exactly what everyone else has", "No history to lean on: the other labs are AI players"],
};
