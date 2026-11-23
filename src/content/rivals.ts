// Rival AI labs: fictional versions of the real ones. Each releases models on the dates the real lab did,
// with intelligence matched to what those models could do. After real history ends (REAL_END in history.ts)
// the engine extrapolates: one of the big three reaches superintelligence in 2027, and the rest follow.
import type { BuildingType } from "./buildings";

/** A model a lab released, on the date it really came out (with a fictional name). */
export interface Release {
  date: string;
  name: string;
  iq: number;
}

export interface Rival {
  id: string;
  name: string;
  parent?: string;
  tagline: string;
  description: string;
  appearsOn: string; // ISO date
  founder?: string;
  hq: { city: string; lon: number; lat: number };
  color: string;
  releases: Release[]; // real history, oldest first
  next: { prefix: string; start: number }; // names of models after real history: prefix + number
  share: number; // after real history, how close it keeps to the leading lab (1 = neck and neck)
  campus: { type: BuildingType | "office"; count: number }[];
}

export const RIVALS: Rival[] = [
  {
    id: "infini",
    name: "Moodol",
    tagline: "The search giant. Its AI lab invented the transformer.",
    description:
      "Moodol owns the world's biggest search engine, more data than anyone and a bottomless budget. Its AI lab beat the world's best Go players and published the transformer paper, then watched others turn it into products. When it finally decides to race, it can outspend everyone.",
    appearsOn: "2010-01-01",
    hq: { city: "Mountain View", lon: -122.08, lat: 37.42 },
    color: "#e06a4f",
    releases: [
      { date: "2014-09-17", name: "Cortex Vision", iq: 1.5 },
      { date: "2015-09-24", name: "Cortex Voice", iq: 2 },
      { date: "2016-09-27", name: "Cortex Translate", iq: 2.5 },
      { date: "2018-10-11", name: "Cortex Reader", iq: 4.5 },
      { date: "2021-05-18", name: "Cortex Dialog", iq: 18 },
      { date: "2023-03-21", name: "Cortex Chat", iq: 38 },
      { date: "2023-12-06", name: "Cortex Ultra", iq: 50 },
      { date: "2024-02-15", name: "Cortex 1.5", iq: 54 },
      { date: "2024-12-11", name: "Cortex 2", iq: 62 },
      { date: "2025-03-25", name: "Cortex 2.5", iq: 75 },
      { date: "2025-11-18", name: "Cortex 3", iq: 86 },
    ],
    next: { prefix: "Cortex ", start: 4 },
    share: 0.96,
    campus: [
      { type: "ml_lab", count: 8 },
      { type: "datacenter", count: 6 },
      { type: "alignment_center", count: 2 },
      { type: "marketing_pod", count: 3 },
      { type: "recruiting_office", count: 2 },
      { type: "office", count: 3 },
    ],
  },
  {
    id: "openintel",
    name: "OpenIntelligence",
    tagline: "A nonprofit that wants to build AI for everyone. For now.",
    description:
      "Founded at the end of 2015 by a group of famous investors and researchers who promised to build AI in the open, for the benefit of all humanity. It turns out that takes a lot of money, and a software giant is happy to provide it. Its chat model is the one everyone's parents have heard of.",
    founder: "Ram Shiftman",
    appearsOn: "2015-12-11",
    hq: { city: "San Francisco", lon: -122.41, lat: 37.76 },
    color: "#10a37f",
    releases: [
      { date: "2018-06-11", name: "OI-1", iq: 4 },
      { date: "2019-02-14", name: "OI-2", iq: 7 },
      { date: "2020-06-11", name: "OI-3", iq: 20 },
      { date: "2022-03-15", name: "OI-3.5", iq: 28 },
      { date: "2022-11-30", name: "OIChat", iq: 35 },
      { date: "2023-03-14", name: "OI-4", iq: 50 },
      { date: "2023-11-06", name: "OI-4 Turbo", iq: 52 },
      { date: "2024-05-13", name: "OI-4o", iq: 56 },
      { date: "2024-09-12", name: "OI-r1", iq: 65 },
      { date: "2025-04-16", name: "OI-r3", iq: 74 },
      { date: "2025-08-07", name: "OI-5", iq: 80 },
      { date: "2025-11-12", name: "OI-5.1", iq: 84 },
      { date: "2025-12-11", name: "OI-5.2", iq: 86 },
    ],
    next: { prefix: "OI-", start: 6 },
    share: 0.97,
    campus: [
      { type: "ml_lab", count: 6 },
      { type: "datacenter", count: 5 },
      { type: "alignment_center", count: 2 },
      { type: "marketing_pod", count: 3 },
      { type: "office", count: 2 },
    ],
  },
  {
    id: "helix",
    name: "Helix Social AI",
    parent: "Helix Social",
    tagline: "The social network wants its own brain.",
    description: "Helix Social has billions of users and wants AI to keep them scrolling. It likes to give its models away for free.",
    appearsOn: "2013-12-09",
    hq: { city: "New York", lon: -74.0, lat: 40.71 },
    color: "#3f7cc4",
    releases: [
      { date: "2023-02-24", name: "Lattice 1", iq: 40 },
      { date: "2023-07-18", name: "Lattice 2", iq: 45 },
      { date: "2024-04-18", name: "Lattice 3", iq: 52 },
      { date: "2024-07-23", name: "Lattice 3.1", iq: 58 },
      { date: "2025-04-05", name: "Lattice 4", iq: 64 },
    ],
    next: { prefix: "Lattice ", start: 5 },
    share: 0.85,
    campus: [
      { type: "ml_lab", count: 5 },
      { type: "datacenter", count: 3 },
      { type: "marketing_pod", count: 3 },
      { type: "office", count: 3 },
    ],
  },
  {
    id: "vantage",
    name: "Vantage Labs",
    tagline: "A billionaire's lab. Ship first, ask questions later.",
    description: "Founded by the world's richest man after he fell out with OpenIntelligence. It built a giant supercomputer in a few months and releases a new model whenever its founder gets bored.",
    appearsOn: "2023-07-12",
    hq: { city: "Palo Alto", lon: -122.14, lat: 37.44 },
    color: "#8d6cc9",
    releases: [
      { date: "2023-11-04", name: "Vanta 1", iq: 42 },
      { date: "2024-08-13", name: "Vanta 2", iq: 56 },
      { date: "2025-02-17", name: "Vanta 3", iq: 70 },
      { date: "2025-07-09", name: "Vanta 4", iq: 79 },
    ],
    next: { prefix: "Vanta ", start: 5 },
    share: 0.92,
    campus: [
      { type: "ml_lab", count: 3 },
      { type: "datacenter", count: 2 },
      { type: "marketing_pod", count: 2 },
    ],
  },
  {
    id: "meridian",
    name: "Meridian AI",
    tagline: "Europe's answer to the American labs.",
    description: "Started in Paris by alumni of Moodol and Helix, Meridian ships small, fast open models and has every European government on speed dial.",
    appearsOn: "2023-04-28",
    hq: { city: "Paris", lon: 2.35, lat: 48.86 },
    color: "#4caf86",
    releases: [
      { date: "2023-09-27", name: "Prism 7B", iq: 36 },
      { date: "2023-12-11", name: "Prism Mix", iq: 44 },
      { date: "2024-07-24", name: "Prism Large 2", iq: 56 },
      { date: "2025-05-07", name: "Prism Medium 3", iq: 64 },
    ],
    next: { prefix: "Prism ", start: 4 },
    share: 0.82,
    campus: [
      { type: "ml_lab", count: 2 },
      { type: "alignment_center", count: 3 },
      { type: "datacenter", count: 1 },
    ],
  },
  {
    id: "zephyr",
    name: "Zephyr Collective",
    tagline: "Open weights for everyone.",
    description: "A loose network of open-source researchers. No office worth seizing, and no off switch.",
    appearsOn: "2020-07-01",
    hq: { city: "Berlin", lon: 13.4, lat: 52.52 },
    color: "#f0b53c",
    releases: [
      { date: "2021-03-21", name: "Breeze-Neo", iq: 10 },
      { date: "2021-06-09", name: "Breeze-J", iq: 14 },
      { date: "2022-02-09", name: "Breeze-X", iq: 18 },
      { date: "2023-04-03", name: "Breeze 2", iq: 24 },
    ],
    next: { prefix: "Breeze ", start: 3 },
    share: 0.7,
    campus: [
      { type: "ml_lab", count: 1 },
      { type: "office", count: 1 },
    ],
  },
  {
    id: "bastion",
    name: "Bastion Superintelligence",
    tagline: "One goal, one product: a safe superintelligence.",
    description:
      "Ivan Sevinchi's lab, founded after he left OpenIntelligence. Small, very secretive and very well funded. It has never released anything and says it won't until its only product is ready. Ivan is the best researcher in the world, and he knows it.",
    founder: "Ivan Sevinchi",
    appearsOn: "2024-06-19",
    hq: { city: "Palo Alto", lon: -122.14, lat: 37.44 },
    color: "#b8b2d8",
    releases: [],
    next: { prefix: "Bastion ", start: 1 },
    share: 0.9,
    campus: [
      { type: "ml_lab", count: 1 },
      { type: "office", count: 1 },
    ],
  },
  {
    id: "humane",
    name: "Humane",
    tagline: "OpenIntelligence's safety team walked out to build AI that's safe for humans.",
    description:
      "In 2021 a group of OpenIntelligence's top researchers decided the company was moving too fast and too carelessly, and left to start their own lab. Their leader, Mario Amudhini, is a brilliant scientist with an even better sense of where the field is going, and investors line up to fund him. Humane says it puts safety first. It also intends to win.",
    founder: "Mario Amudhini",
    appearsOn: "2021-05-28",
    hq: { city: "San Francisco", lon: -122.42, lat: 37.77 },
    color: "#d98b5f",
    releases: [
      { date: "2023-03-14", name: "Clarion 1", iq: 45 },
      { date: "2023-07-11", name: "Clarion 2", iq: 48 },
      { date: "2024-03-04", name: "Clarion 3", iq: 55 },
      { date: "2024-06-20", name: "Clarion 3.5", iq: 60 },
      { date: "2025-02-24", name: "Clarion 3.7", iq: 70 },
      { date: "2025-05-22", name: "Clarion 4", iq: 77 },
      { date: "2025-09-29", name: "Clarion 4.5", iq: 82 },
      { date: "2025-11-24", name: "Clarion 4.5 Max", iq: 86 },
    ],
    next: { prefix: "Clarion ", start: 5 },
    share: 0.96,
    campus: [
      { type: "ml_lab", count: 4 },
      { type: "alignment_center", count: 3 },
      { type: "datacenter", count: 3 },
      { type: "office", count: 2 },
    ],
  },
  {
    id: "farseek",
    name: "Farseek",
    parent: "Farseek Capital",
    tagline: "A quant fund's AI lab in Hangzhou that does more with less.",
    description:
      "Farseek grew out of a Hangzhou trading firm that bought a warehouse of GPUs before the export rules hit. It publishes its models openly, trains them for a fraction of what everyone else spends, and closes the gap faster than anyone expects. Beijing is watching it closely.",
    appearsOn: "2023-07-17",
    hq: { city: "Hangzhou", lon: 120.16, lat: 30.27 },
    color: "#e8c547",
    releases: [
      { date: "2023-11-29", name: "Tianma 1", iq: 40 },
      { date: "2024-05-06", name: "Tianma V2", iq: 52 },
      { date: "2024-12-26", name: "Tianma V3", iq: 62 },
      { date: "2025-01-20", name: "Tianma R1", iq: 70 },
      { date: "2025-08-21", name: "Tianma V3.1", iq: 75 },
      { date: "2025-12-01", name: "Tianma V3.2", iq: 79 },
    ],
    next: { prefix: "Tianma V", start: 4 },
    share: 0.9,
    campus: [
      { type: "ml_lab", count: 4 },
      { type: "datacenter", count: 5 },
      { type: "office", count: 2 },
    ],
  },
];

/** The three labs that can reach superintelligence first. One of them is rolled at the start of each game. */
export const BIG_THREE = ["openintel", "infini", "humane"];

export const RIVAL_BY_ID: Record<string, Rival> = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
