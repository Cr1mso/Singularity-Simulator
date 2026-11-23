// Who is in which city building right now: your lab, and the rival labs that exist on today's date.
// Reads the game state; changes nothing. The building assignments are in src/content/city/labSites.ts.
import type { GameState } from "../../engine/game";
import { visibleRivals } from "../../engine/game";
import { PLAYER_SITE, PLAYER_SITE_BY_START, RIVAL_SITES, type CitySite } from "../../content/city/labSites";

export interface Occupant { name: string; kind: string; description: string; mine?: boolean; rivalId?: string }

export function playerSite(game: GameState): CitySite {
  return PLAYER_SITE_BY_START[game.startId] ?? PLAYER_SITE;
}

/** Everything the city's lab labels depend on, as one string: it changes the moment a rival appears or is taken
 * over, or you rename your company, and not otherwise (so the city doesn't rebuild its labels every game day). */
export function occupancyKey(game: GameState): string {
  return [game.startId, game.companyName ?? "", game.founderName ?? "", ...visibleRivals(game).map((r) => r.id)].join("|");
}

/** building id -> occupant, for one city section ("sf" or "santa-clara"). */
export function cityOccupants(game: GameState, city: string): Map<string, Occupant> {
  const out = new Map<string, Occupant>();
  const me = playerSite(game);
  if (me.city === city) {
    const name = game.companyName?.trim() || `${game.founderName}'s lab`;
    out.set(me.building, { name, kind: "YOUR LAB", description: `${name}'s main building in the city. Your campus itself is run from the World map.`, mine: true });
  }
  for (const r of visibleRivals(game)) {
    const site = RIVAL_SITES[r.id];
    if (!site || site.city !== city || out.has(site.building)) continue;
    out.set(site.building, { name: r.name, kind: "RIVAL LAB", description: r.tagline, rivalId: r.id });
  }
  return out;
}

/** Short markers for the Bay Area map: which labs are in which open area. */
export function bayMarks(game: GameState): { area: string; label: string; mine?: boolean }[] {
  const area = (c: CitySite["city"]) => (c === "sf" ? "san-francisco" : "santa-clara");
  const marks: { area: string; label: string; mine?: boolean }[] = [];
  const me = playerSite(game);
  marks.push({ area: area(me.city), label: game.companyName?.trim() || "Your lab", mine: true });
  for (const r of visibleRivals(game)) { const s = RIVAL_SITES[r.id]; if (s) marks.push({ area: area(s.city), label: r.name }); }
  return marks;
}
