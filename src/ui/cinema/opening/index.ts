// GENERATED from "Game development/Singulator sourcesnew/scenes/index.ts". Edit it there, then run `npm run sync` there.
// The opening, "Before the Race": the scenes in playing order, and the review-only variants.
// The game builds its opening cutscene from OPENING (story.ts) and registers every draw function as a SceneId.
import type { OpeningScene } from "./_kit";
import { scene as rivals } from "./01-rivals";
import { scene as payday } from "./02-payday";
import { scene as empires } from "./03-empires";
import { scene as breakthrough } from "./04-breakthrough";
import { scene as giants } from "./05-giants";
import { scene as alliance } from "./06-alliance";
import { scene as go } from "./07-go";
import { scene as machine } from "./08-machine";
import { scene as yourLab } from "./09-your-lab";
import { VARIANTS } from "./variants";

/** Played in the game, in this order. */
export const OPENING: OpeningScene[] = [rivals, payday, empires, breakthrough, giants, alliance, go, machine, yourLab];
/** For review only. */
export { VARIANTS };
/** Every scene's picture by id (the game's SceneIds). */
export const OPENING_DRAWS = Object.fromEntries([...OPENING, ...VARIANTS].map((s) => [s.id, s.draw])) as Record<OpeningSceneId, OpeningScene["draw"]>;
export type OpeningSceneId = "opRivals" | "opPayday" | "opEmpires" | "opBreakthrough" | "opGiants" | "opAlliance" | "opGo" | "opMachine" | "opYourLab" | "opPaydayWithYou" | "opReunion";
export type { OpeningScene };
export { figLook as drawLook } from "./_kit";
