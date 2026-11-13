// The town around a campus: what the ground, sky and weather look like in each setting, and what
// stands on each block that isn't yours. Everything is made the same way every time from the
// place's name. No shops, no parks: homes people can be bought out of, ruins, and industry.
import { settingOf, type Setting } from "../rules";

export type { Setting };

export interface Palette {
  ground: string; // dead ground between things
  ground2: string; // patches
  pad: string; // your campus: poured concrete
  padLine: string; // its grid
  edge: string; // the cut side of the ground slab
  edge2: string;
  road: string;
  walk: string;
  water: string; // never clean
  waterHi: string;
  skyTop: string;
  skyLow: string;
  haze: string; // the glow on the horizon
  lamp: string; // street lights
  tree: "dead" | "pine" | "stump" | "swamp";
  walls: string[]; // other people's homes
  roofs: string[];
  weather: "rain" | "ash" | "dust" | "snow" | "spores";
  extra: "neon" | "stacks" | "pumpjacks" | "flood" | "silos" | "pylons" | "ice";
}

export const PALETTES: Record<Setting, Palette> = {
  sprawl: {
    ground: "#1c2023", ground2: "#22272b", pad: "#262a2f", padLine: "#30363c", edge: "#121417", edge2: "#0c0e10", road: "#121518", walk: "#2c3136",
    water: "#14262b", waterHi: "#2a5560", skyTop: "#05070b", skyLow: "#2a1422", haze: "#ff2d6f", lamp: "#ff9440", tree: "dead",
    walls: ["#3a3f45", "#2f3439", "#45403c", "#383d47"], roofs: ["#1e2226", "#26292d", "#2b2723"], weather: "rain", extra: "neon",
  },
  rustbelt: {
    ground: "#28221d", ground2: "#30281f", pad: "#2c2925", padLine: "#38332d", edge: "#16120f", edge2: "#0f0c0a", road: "#181614", walk: "#36312b",
    water: "#2f2a1a", waterHi: "#5a4f2a", skyTop: "#0d0907", skyLow: "#3f2412", haze: "#ff7a1a", lamp: "#ffae42", tree: "stump",
    walls: ["#4a3b30", "#3d342d", "#55463a", "#423a33"], roofs: ["#221d19", "#2a2420", "#1b1815"], weather: "ash", extra: "stacks",
  },
  wasteland: {
    ground: "#3d2b1f", ground2: "#4a3322", pad: "#332a23", padLine: "#40352c", edge: "#1f150e", edge2: "#160f0a", road: "#231d18", walk: "#46392d",
    water: "#3a2f18", waterHi: "#6b5525", skyTop: "#120905", skyLow: "#5c2a12", haze: "#ff5a1f", lamp: "#ffb35c", tree: "dead",
    walls: ["#5a4636", "#4d3c2f", "#634c39"], roofs: ["#2a201a", "#33271f"], weather: "dust", extra: "pumpjacks",
  },
  frozen: {
    ground: "#3b4148", ground2: "#454c54", pad: "#2a2f35", padLine: "#353b42", edge: "#191c20", edge2: "#121417", road: "#1a1d21", walk: "#3a4047",
    water: "#1c2833", waterHi: "#3d5566", skyTop: "#05070a", skyLow: "#1f2a36", haze: "#4fb8ff", lamp: "#cfe6ff", tree: "pine",
    walls: ["#4a4f55", "#3e4349", "#55504b"], roofs: ["#5d646b", "#6a7178"], weather: "snow", extra: "ice",
  },
  bayou: {
    ground: "#1e271b", ground2: "#243020", pad: "#272c25", padLine: "#31382e", edge: "#10140e", edge2: "#0b0e0a", road: "#161a14", walk: "#2f352b",
    water: "#203018", waterHi: "#4b6a2a", skyTop: "#050805", skyLow: "#1c2a16", haze: "#9cff3a", lamp: "#d8ff8a", tree: "swamp",
    walls: ["#3f4436", "#36392f", "#4a4639"], roofs: ["#1f231b", "#2a2c22"], weather: "spores", extra: "flood",
  },
  plains: {
    ground: "#35301f", ground2: "#3f3824", pad: "#2e2b24", padLine: "#3a362e", edge: "#18150d", edge2: "#110f09", road: "#1d1b16", walk: "#3d382d",
    water: "#2b2a1c", waterHi: "#55522e", skyTop: "#0a0907", skyLow: "#3a3018", haze: "#ffc23a", lamp: "#ffd27a", tree: "stump",
    walls: ["#504737", "#463e31", "#5a5040"], roofs: ["#25211a", "#2e2920"], weather: "dust", extra: "silos",
  },
  rainforest: {
    ground: "#18201c", ground2: "#1d2722", pad: "#232a27", padLine: "#2d3531", edge: "#0d110f", edge2: "#090c0a", road: "#121614", walk: "#2a312d",
    water: "#142425", waterHi: "#2c5052", skyTop: "#040607", skyLow: "#152522", haze: "#35ffc8", lamp: "#9ff5d8", tree: "pine",
    walls: ["#3a403c", "#323834", "#43403a"], roofs: ["#1a1f1c", "#222824"], weather: "rain", extra: "pylons",
  },
};

export function paletteOf(place: string): { setting: Setting; pal: Palette } {
  const setting = settingOf(place);
  return { setting, pal: PALETTES[setting] };
}

/** What stands on a block of town. Homes can be bought out; nothing else can. */
export type Lot = "tenements" | "shacks" | "ruins" | "junkyard" | "billboard" | "industry" | "tower" | "deadpark" | "water";

export const RESIDENTIAL: Lot[] = ["tenements", "shacks"];

/** A small, steady random number generator, so the same town always looks the same. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The block at (bx, by), counted in blocks from the campus's top corner; `ring` is how far out it is. */
export function lotAt(place: string, setting: Setting, bx: number, by: number, ring: number, waterRow: number | null): Lot {
  if (waterRow !== null && by >= waterRow) return "water";
  const r = rng(hash(`${place}:${bx}:${by}`))();
  if (ring === 1) {
    // right up against the wall: the people who were here first
    if (r < 0.5) return setting === "sprawl" ? "tenements" : r < 0.25 ? "tenements" : "shacks";
    if (r < 0.75) return setting === "sprawl" || setting === "rustbelt" ? "tenements" : "shacks";
    if (r < 0.88) return "ruins";
    return "billboard";
  }
  if (setting === "sprawl") return r < 0.35 ? "tower" : r < 0.65 ? "tenements" : r < 0.8 ? "ruins" : r < 0.9 ? "billboard" : "junkyard";
  if (setting === "rustbelt") return r < 0.3 ? "industry" : r < 0.6 ? "tenements" : r < 0.75 ? "ruins" : r < 0.88 ? "shacks" : "junkyard";
  if (setting === "wasteland") return r < 0.3 ? "industry" : r < 0.55 ? "shacks" : r < 0.75 ? "junkyard" : r < 0.88 ? "ruins" : "deadpark";
  if (setting === "plains") return r < 0.35 ? "industry" : r < 0.6 ? "shacks" : r < 0.8 ? "deadpark" : "ruins";
  return r < 0.4 ? "shacks" : r < 0.6 ? "tenements" : r < 0.75 ? "deadpark" : r < 0.88 ? "ruins" : "industry";
}

/** Places by water get a shore along one edge: harbours, rivers, floods. */
export function hasWater(setting: Setting, place: string): boolean {
  if (setting === "bayou" || setting === "sprawl" || setting === "rainforest") return true;
  if (setting === "wasteland" || setting === "plains") return false;
  return hash(place) % 2 === 0;
}

/** Slogans on the billboards around town. */
export const SLOGANS = ["ALIGNMENT IS A FEELING", "YOUR JOB IS SAFE", "TRUST THE MODEL", "COMPUTE IS FREEDOM", "DON'T LOOK UP", "IT LOVES YOU", "NOTHING TO FEAR", "OBEY · OPTIMIZE", "THE FUTURE IS AUTOMATIC", "SLEEP. WE'LL THINK."];
