// What stands on each plot of a lab's campus, for drawing it (the Campus view and the map).
import { BUILDINGS, isHq } from "../content/buildings";
import { FARM_BY_KIND } from "../content/farms";
import { RIVALS, type Rival } from "../content/rivals";
import { storyDesigns } from "./components/hqDesigns";
import { campusGrid, chipCount, facility, hqBuilding, landPrice, plotContents, type GameState } from "../engine/game";
import type { ArtType } from "./components/BuildingArt";
import type { PlotRect, PlotState } from "./components/CampusScene";
import { money } from "./format";

/**
 * The main campus (7×7 plots of ground): the headquarters block, 3×3 plots, and to its north, apart from it across a strip
 * of trees, the 4×3 lot you can buy (plots 1 to 12).
 */
export const MAIN_RECTS: PlotRect[] = [
  { c: 4, r: 4, w: 3, h: 3 },
  ...Array.from({ length: 12 }, (_, i) => ({ c: i % 4, r: Math.floor(i / 4), w: 1, h: 1 })),
];

/** A big headquarters at the top left of a grid `cols` wide, and `n` more plots filling the cells round it. */
export function bigHqRects(n: number, cols: number): { rows: number; rects: PlotRect[] } {
  const rects: PlotRect[] = [{ c: 0, r: 0, w: 3, h: 3 }];
  for (let cell = 0; rects.length < n + 1; cell++) {
    const c = cell % cols, r = Math.floor(cell / cols);
    if (c < 3 && r < 3) continue;
    rects.push({ c, r, w: 1, h: 1 });
  }
  return { rows: Math.max(3, ...rects.map((q) => q.r + q.h)), rects };
}

export function campusPlots(game: GameState, campus: number, design?: number): { cols: number; rows: number; plots: PlotState[]; rects?: PlotRect[] } {
  const grid = campusGrid(game, campus);
  const plots: PlotState[] = Array.from({ length: campus === 0 ? MAIN_RECTS.length : grid.cols * grid.rows }, (_, i) => {
    const { building: b, farm: f } = plotContents(game, campus, i);
    if (b) {
      const def = BUILDINGS[b.type];
      const name = isHq(b.type) ? game.companyName : facility(game, b.id)?.name ?? def.name;
      return { kind: "building", type: b.type, label: b.upgradeDays > 0 ? `${name} (upgrading)` : name, progress: b.daysLeft > 0 ? 1 - b.daysLeft / def.buildDays : 1, ...(isHq(b.type) ? { sign: game.companyName || "Headquarters", design } : {}) };
    }
    if (f) {
      const def = FARM_BY_KIND[f.kind];
      return { kind: "building", type: "server_farm", label: f.upgrade ? `${def.name} (upgrading)` : def.name, progress: f.daysLeft > 0 ? Math.max(0, 1 - f.daysLeft / def.days) : 1 };
    }
    if (i < grid.owned) return { kind: "empty" };
    if (campus === 0 && i === game.land) return { kind: "forsale", price: money(landPrice(game)) };
    return { kind: "locked" };
  });
  return campus === 0 ? { cols: grid.cols, rows: grid.rows, plots, rects: MAIN_RECTS } : { cols: grid.cols, rows: grid.rows, plots };
}

const EXTRA_NAMES: Record<string, string> = { datacenter: "Data Center", office: "Offices" };

/** A scripted rival's campus, from the buildings it's known for, with its headquarters first. */
export function rivalPlots(rival: Rival, design?: number): { cols: number; rows: number; plots: PlotState[]; rects: PlotRect[] } {
  const types: ArtType[] = ["hq", ...rival.campus.flatMap((c) => Array.from({ length: c.count }, () => c.type))];
  const cols = types.length > 16 ? 6 : 4;
  const { rows, rects } = bigHqRects(types.length - 1, cols);
  const plots: PlotState[] = rects.map((_, i) => {
    const type = types[i];
    if (!type) return { kind: "locked" };
    if (type === "hq") return { kind: "building", type, label: rival.name, sign: rival.name, design, progress: 1 };
    return { kind: "building", type, label: type in BUILDINGS ? BUILDINGS[type as keyof typeof BUILDINGS].name : EXTRA_NAMES[type], progress: 1 };
  });
  return { cols, rows, plots, rects };
}

/** How many GPUs a lab has (a rise sends a delivery truck) and where the trucks unload. */
export function gpuDelivery(game: GameState): { count: number; campus: number; plot: number } {
  const farm = game.farms.find((f) => f.campus !== null && f.plot !== null);
  if (farm) return { count: chipCount(game), campus: farm.campus!, plot: farm.plot! };
  return { count: chipCount(game), campus: 0, plot: Math.max(0, hqBuilding(game).plot ?? 0) };
}

/** A number from a lab's name and start, so its town looks the same every visit. */
export function labSeed(game: GameState): number {
  let h = 2166136261;
  const text = `${game.startId}|${game.founderName}|${game.hq.city}`;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Which HQ design each lab of a story game has: every rival its own real one, you a spare. */
export function storyHqDesigns(game: GameState): Record<string, number> {
  return storyDesigns(labSeed(game), game.bootstrap, RIVALS.map((r) => r.id));
}
