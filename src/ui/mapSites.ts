// What goes on the map: every lab's campuses, the landmarks and plots of land for sale, each on a
// slot of the map layout (`mapLayout.ts`). Pure: the game screen passes in what clicks do.
import { CAMPUS_SIZES } from "../content/buildings";
import { RIVALS } from "../content/rivals";
import type { ArenaLab, World } from "../engine/arena";
import { campusName, iqText, rivalModel, bestModel, visibleRivals, whyNotBuyCampus, type GameState } from "../engine/game";
import { campusPlots, gpuDelivery, labSeed, rivalPlots } from "./campusPlots";
import { hashText } from "./components/campusArt";
import type { PlotState } from "./components/CampusScene";
import type { MapSite } from "./components/GlobeMap";
import type { SlotReq } from "./globePlaces";
import { ENVY, GSM } from "../content/chips";
import { GOVERNMENTS } from "../content/governments";
import type { PlaceId } from "./screens/PlaceView";
import { money } from "./format";

export const SPOTS = 16; // plots of land for new campuses, shared by every lab
const SALE_SHOWN = 4; // how many of the free ones are up for sale at a time
const YOU_COLOR = "#b5452f";

interface Handlers {
  openCampus: (campus: number) => void;
  openRival: (id: string) => void;
  openLab: (id: string) => void; // Vanilla: see another lab from its side
  openPlace: (id: PlaceId) => void;
  buyAt: (spot: number) => void;
}

const PLACES: { id: PlaceId; label: string; sub: string; color: string; plots: PlotState[] }[] = [
  {
    id: "envy",
    label: "Envy Solutions",
    sub: "Chip maker",
    color: "#5aa86a",
    plots: [
      { kind: "building", type: "chip_foundry", label: "Envy Solutions", progress: 1, color: "#a8deb0" },
      { kind: "building", type: "office", label: "Envy offices", progress: 1, color: "#cfe8d2" },
      { kind: "building", type: "datacenter", label: "Envy test lab", progress: 1 },
      { kind: "building", type: "storage", label: "Envy warehouse", progress: 1, color: "#d9e9c8" },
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

export function mapSites(game: GameState, world: World | null, viewLab: string, watching: boolean, on: Handlers): { seed: number; slots: SlotReq[]; sites: MapSite[]; focus: string } {
  const labs: { id: string; name: string; color: string; state: GameState }[] = world ? world.labs.map((l: ArenaLab) => ({ id: l.id, name: l.name, color: l.color, state: l.state })) : [{ id: "you", name: game.companyName, color: YOU_COLOR, state: game }];
  const mine = world ? viewLab : "you";
  const seed = world ? hashText(world.labs.map((l) => `${l.id}:${l.name}`).join("|")) : labSeed(game);

  const fixed: Record<string, [number, number]> = {
    envy: [ENVY.hq.lon, ENVY.hq.lat],
    gsm: [GSM.hq.lon, GSM.hq.lat],
    ...Object.fromEntries(GOVERNMENTS.map((g) => [g.id, [g.seat.lon, g.seat.lat] as [number, number]])),
  };
  const slots: SlotReq[] = [
    ...labs.map((l) => ({ id: `lab:${l.id}` })),
    ...PLACES.map((pl) => ({ id: `place:${pl.id}`, fixed: fixed[pl.id] })),
    ...(world ? [] : RIVALS.map((r) => ({ id: `rival:${r.id}` }))),
    ...Array.from({ length: SPOTS }, (_, i) => ({ id: `spot:${i}` })),
  ];

  // which plot of land each extra campus stands on: the one picked on the map, or the next free one
  const used = new Set<number>();
  const spotOf = new Map<string, number>();
  for (const l of labs) for (const c of l.state.campuses) if (c.spot !== undefined && c.spot < SPOTS && !used.has(c.spot)) (used.add(c.spot), spotOf.set(`${l.id}:${c.id}`, c.spot));
  for (const l of labs)
    for (const c of l.state.campuses) {
      if (spotOf.has(`${l.id}:${c.id}`)) continue;
      let s = 0;
      while (used.has(s) && s < SPOTS) s++;
      if (s >= SPOTS) continue;
      used.add(s);
      spotOf.set(`${l.id}:${c.id}`, s);
    }

  const sites: MapSite[] = [];
  for (const l of labs) {
    const isMine = l.id === mine;
    const truck = gpuDelivery(l.state);
    const best = bestModel(l.state, true);
    const sub = isMine ? (world && watching ? "The lab you're watching" : "Your campus") : best ? `Best model ${iqText(best.score)}` : "No model yet";
    const click = (campus: number) => (isMine ? () => on.openCampus(campus) : () => on.openLab(l.id));
    sites.push({
      slot: `lab:${l.id}`,
      kind: isMine ? "player" : "rival",
      label: l.name || "Your lab",
      sub,
      color: l.color,
      ...campusPlots(l.state, 0),
      seed: labSeed(l.state),
      onClick: click(0),
      gpuCount: truck.count,
      dropPlot: truck.campus === 0 ? truck.plot : null,
    });
    for (const c of l.state.campuses) {
      const spot = spotOf.get(`${l.id}:${c.id}`);
      if (spot === undefined) continue;
      sites.push({
        slot: `spot:${spot}`,
        kind: isMine ? "player" : "rival",
        label: `${l.name} · ${campusName(l.state, c.id).split(",")[0]}`,
        sub: `${CAMPUS_SIZES[c.size].name}${isMine ? "" : ""}`,
        color: l.color,
        ...campusPlots(l.state, c.id),
        seed: labSeed(l.state) + c.id * 7919,
        onClick: click(c.id),
        gpuCount: truck.count,
        dropPlot: truck.campus === c.id ? truck.plot : null,
      });
    }
  }

  if (!world)
    for (const r of visibleRivals(game)) {
      sites.push({ slot: `rival:${r.id}`, kind: "rival", label: r.name, sub: rivalModel(game, r).score > 0 ? `Best model ${iqText(rivalModel(game, r).score)}` : "Nothing released yet", color: r.color, ...rivalPlots(r), seed: hashText(r.id), onClick: () => on.openRival(r.id) });
    }

  for (const pl of PLACES) sites.push({ slot: `place:${pl.id}`, kind: "place", label: pl.label, sub: pl.sub, color: pl.color, cols: 2, rows: 2, plots: pl.plots, seed: hashText(pl.id), onClick: () => on.openPlace(pl.id) });

  // land for sale: a few free plots at a time, yours to buy once your newest campus is full
  if (!watching) {
    const why = whyNotBuyCampus(game, "small");
    const cheapest = Math.min(...Object.values(CAMPUS_SIZES).map((s) => s.cost));
    let shown = 0;
    for (let s = 0; s < SPOTS && shown < SALE_SHOWN; s++) {
      if (used.has(s)) continue;
      shown++;
      const plots: PlotState[] = Array.from({ length: 12 }, (_, i) => (i === 5 ? { kind: "forsale", price: `from ${money(cheapest)}` } : { kind: "empty" }));
      sites.push({ slot: `spot:${s}`, kind: "sale", label: "Land for sale", sub: why ? short(why) : `New campus from ${money(cheapest)}`, color: "#c99a45", cols: 4, rows: 3, plots, seed: s * 131 + 17, onClick: () => on.buyAt(s) });
    }
  }

  return { seed, slots, sites, focus: `lab:${mine}` };
}

/** The first clause of a reason, short enough for a map tag. */
function short(why: string): string {
  const s = why.split(":")[0];
  return s.length > 44 ? s.slice(0, 43) + "…" : s;
}
