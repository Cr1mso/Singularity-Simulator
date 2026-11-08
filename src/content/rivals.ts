// Rival AI labs. They appear on the map from `appearsOn`, as the AI wave builds. All fictional.
import type { BuildingType } from "./buildings";

export interface Rival {
  id: string;
  name: string;
  parent?: string;
  tagline: string;
  description: string;
  appearsOn: string; // ISO date
  hq: { city: string; lon: number; lat: number };
  color: string;
  model: { name: string; startScore: number; doublingYears: number }; // their best model over time
  campus: { type: BuildingType | "datacenter" | "office"; count: number }[];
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
    model: { name: "Cortex", startScore: 40, doublingYears: 0.8 },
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
    model: { name: "Lattice", startScore: 30, doublingYears: 0.8 },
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
    model: { name: "Vanta", startScore: 120, doublingYears: 0.7 },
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
    model: { name: "Prism", startScore: 400, doublingYears: 0.8 },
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
    model: { name: "Breeze", startScore: 600, doublingYears: 0.9 },
    campus: [
      { type: "ml_lab", count: 1 },
      { type: "office", count: 1 },
    ],
  },
];

export const RIVAL_BY_ID: Record<string, Rival> = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
