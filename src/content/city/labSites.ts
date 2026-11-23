// Which building in the Bay Area city sections stands for which lab. Display only: nothing here changes the rules.
// The building ids are stable ids from sanFrancisco.ts / santaClara.ts; keep them stable once used.
// All of this is PROVISIONAL (see docs/GAME_AND_STORY.md, open questions): the map's placeholder lab names
// (Foundry Lab, OpenMind Lab, Northstar Lab, Valley Research Park) and the game's labs (OpenIntelligence, Humane,
// Moodol, Vantage, Bastion) have not been reconciled by the team. Until then a building shows the game's lab
// name once that lab exists in the game (its `appearsOn` date), and the map's placeholder name before that.
import type { StartCondition } from "../starts";

export interface CitySite { city: "sf" | "santa-clara"; building: string }

/** Your own lab's main building, by start. Every story lab's main campus stands in California on the world map. */
export const PLAYER_SITE: CitySite = { city: "sf", building: "foundry-lab" };
export const PLAYER_SITE_BY_START: Record<StartCondition["id"], CitySite> = {
  // "$10,000 and a Dream" starts from nothing; the world map gives it the garage HQ, so it gets the garage here too.
  dream: { city: "santa-clara", building: "addison-garage" },
};

/** Rival labs whose real counterparts are in San Francisco or Santa Clara County. The others (Helix in New York,
 * Meridian in Paris, Zephyr in Berlin, Farseek in Hangzhou) have no building in these two sections. */
export const RIVAL_SITES: Record<string, CitySite> = {
  openintel: { city: "sf", building: "openmind-lab" }, // OpenIntelligence; the map called it OpenMind Lab
  humane: { city: "sf", building: "northstar-lab" }, // Humane, Howard Street; the map called it Northstar Lab
  infini: { city: "santa-clara", building: "moodol-campus" }, // Moodol, Mountain View
  vantage: { city: "santa-clara", building: "valley-research-park" }, // Vantage Labs, Palo Alto
  bastion: { city: "santa-clara", building: "bastion-lab" }, // Bastion Superintelligence, Palo Alto (from 2024)
};
