// What goes on the map: every lab's campuses and the landmarks, each on a slot placed by
// `globePlaces.ts`. Pure: the game screen passes in what clicks do.
import { CAMPUS_SIZES } from "../content/buildings";
import { RIVALS } from "../content/rivals";
import type { ArenaLab, World } from "../engine/arena";
import { campusName, iqText, rivalModel, bestModel, visibleRivals, type GameState } from "../engine/game";
import { campusPlots, gpuDelivery, labSeed, rivalPlots, storyHqDesigns } from "./campusPlots";
import { labHqDesigns } from "./components/hqDesigns";
import { hashText } from "./components/campusArt";
import type { PlotState } from "./components/CampusScene";
import type { MapSite } from "./components/GlobeMap";
import type { SlotReq } from "./globePlaces";
import { ENVY, GSM } from "../content/chips";
import { GOVERNMENTS } from "../content/governments";
import type { PlaceId } from "./screens/PlaceView";

const YOU_COLOR = "#b5452f";

interface Handlers {
  openCampus: (campus: number) => void;
  pickPlot: (campus: number, plot: number) => void;
  selected: { campus: number; plot: number | null } | null; // what's open in the campus panel
  openRival: (id: string) => void;
  openLab: (id: string) => void; // Vanilla: see another lab from its side
  openPlace: (id: PlaceId) => void;
}

const PLACES: { id: PlaceId; label: string; sub: string; color: string; plots: PlotState[]; landmark?: string }[] = [
  {
    id: "envy",
    label: "GreenCore",
    sub: "Chip maker",
    color: "#5aa86a",
    landmark: "envy",
    plots: [
      { kind: "building", type: "chip_foundry", label: "GreenCore", progress: 1, color: "#a8deb0" },
      { kind: "building", type: "office", label: "GreenCore offices", progress: 1, color: "#cfe8d2" },
      { kind: "building", type: "datacenter", label: "GreenCore test lab", progress: 1 },
      { kind: "building", type: "storage", label: "GreenCore warehouse", progress: 1, color: "#d9e9c8" },
    ],
  },
  {
    id: "gsm",
    label: "GSM",
    sub: "Chip foundry",
    color: "#3f9aa0",
    plots: [
      { kind: "building", type: "chip_foundry", label: "GSM fab", progress: 1 },
      { kind: "building", type: "chip_foundry", label: "GSM fab", progress: 1 },
      { kind: "building", type: "power_plant", label: "GSM power", progress: 1 },
      { kind: "building", type: "storage", label: "GSM warehouse", progress: 1 },
    ],
  },
  {
    id: "us",
    label: "The Pentagon",
    sub: "US government",
    color: "#3b5b99",
    landmark: "pentagon",
    plots: [
      { kind: "building", type: "law_office", label: "The Pentagon", progress: 1, color: "#d5d9de" },
      { kind: "building", type: "law_office", label: "The Pentagon", progress: 1, color: "#d5d9de" },
      { kind: "building", type: "office", label: "Offices", progress: 1, color: "#dfe2e6" },
      { kind: "building", type: "law_office", label: "The Pentagon", progress: 1, color: "#d5d9de" },
    ],
  },
  {
    id: "china",
    label: "Zhongnanhai",
    sub: "Chinese government",
    color: "#c0392b",
    plots: [
      { kind: "building", type: "law_office", label: "Zhongnanhai", progress: 1, color: "#eeb1a6" },
      { kind: "building", type: "recruiting_office", label: "Zhongnanhai", progress: 1, color: "#f0cf8f" },
      { kind: "building", type: "law_office", label: "Zhongnanhai", progress: 1, color: "#eeb1a6" },
      { kind: "building", type: "law_office", label: "Zhongnanhai", progress: 1, color: "#eeb1a6" },
    ],
  },
];

/** How much bigger a main campus (the 3×3 headquarters block) is on the map than a standard 4×3 one, each way. */
const MAIN_FOOT = 1;

export function mapSites(game: GameState, world: World | null, viewLab: string, watching: boolean, on: Handlers): { seed: number; slots: SlotReq[]; sites: MapSite[]; focus: string } {
  const labs: { id: string; name: string; color: string; state: GameState }[] = world ? world.labs.map((l: ArenaLab) => ({ id: l.id, name: l.name, color: l.color, state: l.state })) : [{ id: "you", name: game.companyName, color: YOU_COLOR, state: game }];
  const mine = world ? viewLab : "you";
  const seed = world ? hashText(world.labs.map((l) => `${l.id}:${l.name}`).join("|")) : labSeed(game);

  const hqs = world ? labHqDesigns(seed, labs.map((l) => l.id)) : storyHqDesigns(game);
  const fixed: Record<string, [number, number]> = {
    envy: [ENVY.hq.lon, ENVY.hq.lat],
    gsm: [GSM.hq.lon, GSM.hq.lat],
    ...Object.fromEntries(GOVERNMENTS.map((g) => [g.id, [g.seat.lon, g.seat.lat] as [number, number]])),
  };
  const slots: SlotReq[] = [
    ...labs.map((l) => ({ id: `lab:${l.id}`, size: MAIN_FOOT })), // a main campus: the headquarters block
    ...PLACES.map((pl) => ({ id: `place:${pl.id}`, fixed: fixed[pl.id] })),
    ...(world ? [] : RIVALS.map((r) => ({ id: `rival:${r.id}` }))),
    ...labs.flatMap((l) => l.state.campuses.map((c) => ({ id: `campus:${l.id}:${c.id}`, state: c.state, size: CAMPUS_SIZES[c.size].rows > 3 ? 1.15 : 1 }))),
  ];

  const sites: MapSite[] = [];
  for (const l of labs) {
    const isMine = l.id === mine;
    const truck = gpuDelivery(l.state);
    const best = bestModel(l.state, true);
    const sub = isMine ? (world && watching ? "Watching" : "You") : best ? `Best model ${iqText(best.score)}` : "No model yet";
    const click = (campus: number) => (isMine ? () => on.openCampus(campus) : () => on.openLab(l.id));
    // your own campuses: click a building or plot to open it in the campus panel (not while watching another lab)
    const plotPicking = (campus: number) =>
      isMine && !watching ? { campus, onPlot: (plot: number) => on.pickPlot(campus, plot), selected: on.selected?.campus === campus ? on.selected.plot : null } : {};
    sites.push({
      slot: `lab:${l.id}`,
      kind: isMine ? "player" : "rival",
      label: l.name || "Your lab",
      sub,
      color: l.color,
      ...campusPlots(l.state, 0, hqs[l.id]),
      seed: labSeed(l.state),
      onClick: click(0),
      ...plotPicking(0),
      gpuCount: truck.count,
      dropPlot: truck.campus === 0 ? truck.plot : null,
    });
    for (const c of l.state.campuses) {
      sites.push({
        slot: `campus:${l.id}:${c.id}`,
        kind: isMine ? "player" : "rival",
        label: `${l.name} · ${campusName(l.state, c.id).split(",")[0]}`,
        sub: `${CAMPUS_SIZES[c.size].name}${isMine ? "" : ""}`,
        color: l.color,
        ...campusPlots(l.state, c.id),
        seed: labSeed(l.state) + c.id * 7919,
        onClick: click(c.id),
        ...plotPicking(c.id),
        gpuCount: truck.count,
        dropPlot: truck.campus === c.id ? truck.plot : null,
      });
    }
  }

  if (!world)
    for (const r of visibleRivals(game)) {
      sites.push({ slot: `rival:${r.id}`, kind: "rival", label: r.name, sub: rivalModel(game, r).score > 0 ? `Best model ${iqText(rivalModel(game, r).score)}` : "Nothing released yet", color: r.color, ...rivalPlots(r, hqs[r.id]), seed: hashText(r.id), onClick: () => on.openRival(r.id) });
    }

  for (const pl of PLACES) sites.push({ slot: `place:${pl.id}`, kind: "place", label: pl.label, sub: pl.sub, color: pl.color, cols: 2, rows: 2, plots: pl.plots, landmark: pl.landmark, seed: hashText(pl.id), onClick: () => on.openPlace(pl.id) });

  return { seed, slots, sites, focus: `lab:${mine}` };
}
