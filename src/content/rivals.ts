// Rival AI labs. They appear on the map from `appearsOn` (or, for some, once the race is far enough along), as the AI wave builds. All fictional.
// Every lab's best model follows the race curve set by difficulty; `strength` is how much of Moodol's pace it keeps.
import type { BuildingType } from "./buildings";

export interface Rival {
  id: string;
  name: string;
  parent?: string;
  tagline: string;
  description: string;
  appearsOn: string; // ISO date
  appearsAt?: number; // or: appears once the race is this far along (0–1)
  hq: { city: string; lon: number; lat: number };
  color: string;
  model: { name: string; strength: number; catchUp?: number }; // strength: share of Moodol's pace; catchUp: strength gained per year after appearing
  campus: { type: BuildingType | "office"; count: number }[];
}

export const RIVALS: Rival[] = [
  {
    id: "moodol",
    name: "Moodol Cerebrum",
    parent: "Moodol",
    tagline: "The search giant's AI division. It invented the transformer.",
    description:
      "Moodol owns the world's biggest search engine, more data than anyone and a bottomless budget. Cerebrum is its in-house AI lab. It is slow, careful and bureaucratic, but if it ever decides to race, it can outspend everyone.",
    appearsOn: "2010-01-01",
    hq: { city: "Mountain View", lon: -122.08, lat: 37.42 },
    color: "#e06a4f",
    model: { name: "Cortex", strength: 1 },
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
    id: "helix",
    name: "Helix Social AI",
    parent: "Helix Social",
    tagline: "The social network wants its own brain.",
    description: "Helix Social has billions of users and wants AI to keep them scrolling. It likes to give its models away for free.",
    appearsOn: "2018-03-01",
    hq: { city: "New York", lon: -74.0, lat: 40.71 },
    color: "#3f7cc4",
    model: { name: "Lattice", strength: 0.84 },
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
    tagline: "Move fast. Ship models.",
    description: "A hyper-funded startup backed by a cloud giant. Ships first, asks questions later.",
    appearsOn: "2019-09-01",
    hq: { city: "Austin", lon: -97.74, lat: 30.27 },
    color: "#8d6cc9",
    model: { name: "Vanta", strength: 0.9 },
    campus: [
      { type: "ml_lab", count: 3 },
      { type: "datacenter", count: 2 },
      { type: "marketing_pod", count: 2 },
    ],
  },
  {
    id: "meridian",
    name: "Meridian AI",
    tagline: "Safety first, then everything else.",
    description: "Founded by researchers worried about where this is all heading. Slow, careful, and possibly right.",
    appearsOn: "2021-02-01",
    hq: { city: "Zurich", lon: 8.54, lat: 47.37 },
    color: "#4caf86",
    model: { name: "Prism", strength: 0.93 },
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
    appearsOn: "2022-06-01",
    hq: { city: "Berlin", lon: 13.4, lat: 52.52 },
    color: "#f0b53c",
    model: { name: "Breeze", strength: 0.88 },
    campus: [
      { type: "ml_lab", count: 1 },
      { type: "office", count: 1 },
    ],
  },
  {
    id: "qilin",
    name: "Qilin Intelligence",
    parent: "Qilin Capital",
    tagline: "A quant fund's AI lab in Hangzhou that does more with less.",
    description:
      "Qilin grew out of a Hangzhou trading firm that bought a warehouse of GPUs before the export rules hit. It publishes its models openly, trains them for a fraction of what everyone else spends, and closes the gap faster than anyone expects. Beijing is watching it closely.",
    appearsOn: "2100-01-01",
    appearsAt: 0.5,
    hq: { city: "Hangzhou", lon: 120.16, lat: 30.27 },
    color: "#e8c547",
    model: { name: "Tianma", strength: 0.86, catchUp: 0.03 },
    campus: [
      { type: "ml_lab", count: 4 },
      { type: "datacenter", count: 5 },
      { type: "office", count: 2 },
    ],
  },
];

export const RIVAL_BY_ID: Record<string, Rival> = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
