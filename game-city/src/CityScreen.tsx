// The game screen of the city version: your campus fills the screen as a town you build in.
// Every operation lives in a building (see ops.tsx). The map button (top right) opens the world
// map, where you visit rivals and buy land for new campuses; Skills is beside it.
import type React from "react";
import { BOT_STYLES } from "../../src/content/botStyles";
import { MoveHistoryButton } from "../../src/ui/components/MoveHistory";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TWID_RATES } from "../../src/content/twids";
import { saveArena, saveGame } from "../../src/ui/save";
import { labScore, updateLab, worldTick, YOU, type World } from "../../src/engine/arena";
import { useSettings } from "../../src/ui/settings";
import type { StartCondition } from "../../src/content/starts";
import { RIVAL_BY_ID, RIVALS } from "../../src/content/rivals";
import { ALGORITHM_BY_ID } from "../../src/content/algorithms";
import { playSfx } from "../../src/ui/audio";
import { FARMS, FARM_BY_KIND, FARM_SITES } from "../../src/content/farms";
import { DIFFICULTY_BY_ID } from "../../src/content/difficulty";
import { TASKS } from "../../src/content/tasks";
import { BUILDINGS, BUILDING_ORDER, FRONTIER_LABS, isHq, type BuildingType } from "../../src/content/buildings";
import {
  dismissPopup,
  logMoves,
  eliteName,
  aiUseShare,
  iqText,
  bestModel,
  bestKnownModel,
  currentObjective,
  taskLevel,
  objectives,
  rewardText,
  monthlyCosts,
  monthlyNet,
  runwayMonths,
  tick,
  totalStaff,
  visibleRivals,
  type GameState,
  build,
  buyFarm,
  campusGrid,
  campusName,
  facility,
  farmCost,
  hasUnlock,
  hqBuilding,
  landPrice,
  plotContents,
  whyNotBuild,
  whyNotBuyCampus,
  whyNotBuyFarm,
} from "../../src/engine/game";
import { WorldMap, type Marker } from "../../src/ui/components/WorldMap";
import { SettingsModal } from "../../src/ui/components/SettingsModal";
import { MoneyPanel } from "../../src/ui/components/MoneyPanel";
import { DebugMenu } from "../../src/ui/components/DebugMenu";
import { TwiddlePhone } from "../../src/ui/components/Twiddle";
import { Emblem } from "../../src/ui/components/BuildingArt";
import { fill, longDate, money } from "../../src/ui/format";
import { ResearchView } from "../../src/ui/screens/ResearchView";
import { PlaceView, type PlaceId } from "../../src/ui/screens/PlaceView";
import { PublicModels } from "../../src/ui/components/PublicModels";
import { ENVY, GSM } from "../../src/content/chips";
import { GOVERNMENTS } from "../../src/content/governments";
import { CityView, type Badge, type BlockInfo, type CityPlot, type OwnedBlock, type Tool } from "./city/CityView";
import { artColor, labStyle, type Art } from "./city/art";
import { BlockPanel, BuyCampusInWindow } from "./Land";
import { RivalCity } from "./RivalCity";
import { buildSiteFarm, buyoutCost, buyoutOfFarm, buyoutsOf, labHomes, openStates, US_STATES, whyNotSiteFarm } from "./rules";
import { BuildingPanel } from "./BuildingPanel";
import { badgesByPlace, OPS, opHomes, type Place } from "./ops";

// Milliseconds of real time per game day at speeds 1–5.
const SPEED_MS = [1000, 500, 250, 100, 33];

/** Where the cities you can open campuses in are, for the world map. */
const CITY_COORDS: Record<string, [number, number]> = {
  "Austin, Texas": [-97.74, 30.27],
  "Denver, Colorado": [-104.99, 39.74],
  "Raleigh, North Carolina": [-78.64, 35.78],
  "Pittsburgh, Pennsylvania": [-79.99, 40.44],
  "Salt Lake City, Utah": [-111.89, 40.76],
  "Toronto, Canada": [-79.38, 43.65],
  "London, UK": [-0.12, 51.51],
  "Zurich, Switzerland": [8.54, 47.37],
  "Tokyo, Japan": [139.69, 35.69],
  "Bangalore, India": [77.59, 12.97],
};

/** Something covering the city: the world map, the skills, a rival's page or a place. */
type Overlay = null | { kind: "map" } | { kind: "skills" } | { kind: "rival"; id: string } | { kind: "place"; id: PlaceId };
type ToolId = BuildingType | "farm";

interface Props {
  start: StartCondition;
  initialGame: GameState;
  resumed: boolean; // continuing a saved game: skip the briefing
  onQuit: () => void;
  onRestart: (founder: string, company: string, difficulty: import("../../src/content/difficulty").DifficultyId) => void;
  onReload: (game: GameState, world: World | null) => void;
  initialWorld?: World;
}

export function CityScreen({ start, initialGame, initialWorld, resumed, onQuit, onRestart, onReload }: Props) {
  const [solo, setSolo] = useState(initialGame);
  const [world, setWorld] = useState<World | null>(initialWorld ?? null);
  const human = world?.labs.find((l) => l.seat === "human") ?? null;
  const [viewLab, setViewLab] = useState(human?.id ?? world?.labs[0].id ?? YOU);
  const [keepWatching, setKeepWatching] = useState(false);
  const viewed = world?.labs.find((l) => l.id === viewLab) ?? null;
  const watching = !!world && viewed?.seat !== "human"; // looking at an AI lab: look, don't touch
  // the lab on screen, and your own lab (the one popups, sounds and game over are about)
  const game = viewed ? viewed.state : solo;
  const me = world ? (human?.state ?? game) : solo;
  const setGame = (fn: (g: GameState) => GameState) => (world ? setWorld((w) => (w && !watching ? updateLab(w, viewLab, fn) : w)) : setSolo(fn));
  const setMe = (fn: (g: GameState) => GameState) => (world ? setWorld((w) => (w && human ? updateLab(w, human.id, fn) : w)) : setSolo(fn));
  const [campus, setCampus] = useState(0); // which of your campuses is on screen
  const [selected, setSelected] = useState<number | null>(null); // the plot whose window is open
  const [tab, setTab] = useState<string | null>(null); // the tab open in that window
  const [tool, setTool] = useState<ToolId | null>(null); // a building picked from the toolbar, waiting for a plot
  const [hint, setHint] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [buying, setBuying] = useState<string | null>(null); // a state you're buying campus land in
  const [block, setBlock] = useState<BlockInfo | null>(null); // a block of town whose window is open
  const [buyMode, setBuyMode] = useState(false); // showing which homes you could buy out
  const [speed, setSpeed] = useState(1); // 1–5
  const [paused, setPaused] = useState(true);
  const [briefingOpen, setBriefingOpen] = useState(!resumed && (!world || !!human));
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const popup = world && !human ? null : (me.popups[0] ?? null);
  const over = world ? (world.over ? { ...world.over, won: !!human && world.over.winner === human.id } : human?.state.gameOver && !keepWatching ? human.state.gameOver : null) : solo.gameOver;
  const blocked = briefingOpen || menuOpen || settingsOpen || moneyOpen || modelsOpen || debugOpen || !!popup || !!over;
  const running = !paused && !blocked;

  // Autosave (unless turned off in Settings): after every action you take, at the start of each game
  // month or year (your choice in Settings), and when you quit or close the page.
  const autosave = useSettings().general.autosave;
  const twidRateRef = useRef<number>(TWID_RATES[useSettings().general.twidRate] ?? 1);
  twidRateRef.current = TWID_RATES[useSettings().general.twidRate] ?? 1;
  const autosaveRef = useRef(autosave);
  autosaveRef.current = autosave;
  const latestGame = useRef(game);
  const latestWorld = useRef(world);
  const savedGame = useRef<GameState | World | null>(null);
  const actionPending = useRef(false);
  latestGame.current = game;
  latestWorld.current = world;
  const save = () => {
    const w = latestWorld.current;
    const what = w ?? latestGame.current;
    if (savedGame.current === what) return;
    if (w) saveArena(w);
    else saveGame(latestGame.current);
    savedGame.current = what;
  };
  useEffect(() => {
    const flush = () => {
      if (autosaveRef.current === "off") return;
      save();
    };
    flush();
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
    };
  }, []);
  const lastDate = useRef(game.date);
  useEffect(() => {
    const prev = lastDate.current;
    lastDate.current = game.date;
    if (autosave === "off") return;
    const newPeriod = autosave === "yearly" ? prev.slice(0, 4) !== game.date.slice(0, 4) : prev.slice(0, 7) !== game.date.slice(0, 7);
    if (actionPending.current || newPeriod) {
      actionPending.current = false;
      save();
    }
  }, [game, world, autosave]);

  useEffect(() => {
    if (!running) return;
    const rate = (g: GameState) => (g.twidRate === twidRateRef.current ? g : { ...g, twidRate: twidRateRef.current });
    const id = window.setInterval(() => (world ? setWorld((w) => w && worldTick(w.labs.some((l) => l.seat === "human") ? updateLab(w, YOU, rate) : w)) : setSolo((g) => tick(rate(g)))), SPEED_MS[speed - 1]);
    return () => window.clearInterval(id);
  }, [running, speed, !!world]);

  // Sounds for things that happen in the world.
  const prevGame = useRef(me);
  useEffect(() => {
    const game = me;
    const p = prevGame.current;
    prevGame.current = game;
    if (p === game || !(world ? human : true)) return;
    if (game.algorithms.length > p.algorithms.length) {
      const rarity = ALGORITHM_BY_ID[game.algorithms[game.algorithms.length - 1]]?.rarity;
      playSfx(rarity === "legendary" ? "discovery-legendary" : rarity === "rare" ? "discovery-rare" : "discovery");
    }
    if (game.objectivesDone.length > p.objectivesDone.length) playSfx("objective");
    if (game.gameOver && !p.gameOver) playSfx(game.gameOver.won ? "discovery-legendary" : "incident");
    if (game.fundingStage > p.fundingStage || game.raised.length > p.raised.length) playSfx("funding");
    if (game.models.length > p.models.length) playSfx("training");
    const released = (s: GameState) => s.models.filter((m) => m.released).length;
    if (released(game) > released(p)) playSfx("release");
    const incidents = (s: GameState) => s.models.reduce((n, m) => n + m.incidents, 0);
    if (incidents(game) > incidents(p)) playSfx("incident");
    if (TASKS.some((t) => taskLevel(game, t.id) > taskLevel(p, t.id))) playSfx("levelup");
  }, [me]);

  // Player actions: anything that spends money makes a purchase sound.
  const act = (fn: (g: GameState) => GameState) => {
    if (watching) return; // another lab's view: look, don't touch
    const before = latestGame.current;
    if (fn(before).cash < before.cash) playSfx("purchase");
    actionPending.current = true;
    setGame((g) => logMoves(g, fn(g)));
  };

  // Show each new news item briefly.
  const latest = game.news[0];
  useEffect(() => {
    if (!latest) return;
    setToast(latest.text);
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [latest]);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      // debug menu: the ` key, or Cmd+Shift+D on a Mac (Ctrl+Shift+D elsewhere)
      if (e.code === "Backquote" || (e.code === "KeyD" && e.shiftKey && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        setDebugOpen((d) => !d);
        return;
      }
      if (settingsOpen || briefingOpen) return;
      if (e.key === "Escape") {
        if (debugOpen) setDebugOpen(false);
        else if (modelsOpen) setModelsOpen(false); // it can sit in front of the Money window
        else if (moneyOpen) setMoneyOpen(false);
        else if (document.querySelector(".bpanel .modal-scrim, .city-overlay .modal-scrim")) return; // a window inside closes itself
        else if (buying) setBuying(null);
        else if (tool) setTool(null);
        else if (buyMode) setBuyMode(false);
        else if (block) setBlock(null);
        else if (overlay) setOverlay(null);
        else if (selected !== null) (setSelected(null), setTab(null));
        else setMenuOpen((m) => !m);
        return;
      }
      if (blocked) return;
      if (e.code === "Space") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (/^[1-5]$/.test(e.key)) setSpeed(Number(e.key));
      else if (e.key === "+" || e.key === "=") setSpeed((s) => Math.min(5, s + 1));
      else if (e.key === "-") setSpeed((s) => Math.max(1, s - 1));
    },
    [blocked, briefingOpen, settingsOpen, moneyOpen, modelsOpen, debugOpen, buying, tool, buyMode, block, overlay, selected],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const runway = runwayMonths(game);
  const objective = currentObjective(game);
  const vars = { founder: game.founderName, company: game.companyName };

  /* ---------- the city ---------- */
  const here = campus === 0 || game.campuses.some((c) => c.id === campus) ? campus : 0;
  const grid = campusGrid(game, here);
  const badges = badgesByPlace(game);
  const farmPlot = (f: GameState["farms"][number]): CityPlot => {
    const def = FARM_BY_KIND[f.kind];
    const extra: Badge[] = [];
    if (f.daysLeft > 0) extra.push({ text: `Opens in ${f.daysLeft}d`, tone: "busy", progress: 1 - f.daysLeft / def.days });
    if (f.upgrade) extra.push({ text: `Growing · ${f.upgrade.daysLeft}d`, tone: "busy" });
    return {
      kind: "building",
      art: "server_farm",
      tier: 1,
      size: FARMS.findIndex((x) => x.kind === f.kind),
      label: def.name,
      progress: f.daysLeft > 0 ? Math.max(0.05, 1 - f.daysLeft / def.days) : 1,
      badges: [...extra, ...(badges.get(`f${f.id}`) ?? [])],
    };
  };
  const plots: CityPlot[] = Array.from({ length: grid.cols * grid.rows }, (_, i) => {
    const { building: b, farm: f } = plotContents(game, here, i);
    if (b) {
      const def = BUILDINGS[b.type];
      const name = isHq(b.type) ? game.companyName : facility(game, b.id)?.name ?? def.name;
      const extra: Badge[] = [];
      if (b.daysLeft > 0) extra.push({ text: `Opens in ${b.daysLeft}d`, tone: "busy", progress: 1 - b.daysLeft / def.buildDays });
      if (b.upgradeDays > 0) extra.push({ text: `Upgrading · ${b.upgradeDays}d`, tone: "busy" });
      return { kind: "building", art: b.type, tier: b.tier, label: name, progress: b.daysLeft > 0 ? Math.max(0.05, 1 - b.daysLeft / def.buildDays) : 1, badges: [...extra, ...(badges.get(`b${b.id}`) ?? [])] };
    }
    if (f) return farmPlot(f);
    if (i < grid.owned) return { kind: "empty" };
    if (here === 0 && i === game.land) return { kind: "forsale", price: money(landPrice(game)) };
    return { kind: "locked" };
  });
  // every lab gets its own home town, in its own state (yours first)
  const homes = useMemo(
    () =>
      world
        ? labHomes(world.labs.map((l) => ({ id: l.id, city: l.state.hq.city, fixed: l.seat === "human" })))
        : labHomes([{ id: YOU, city: solo.hq.city, fixed: true }, ...RIVALS.map((r) => ({ id: r.id, city: r.hq.city }))]),
    [world?.labs.length, solo.hq.city],
  );
  const myHome = homes.get(world ? viewLab : YOU);
  const homeName = myHome ? `${myHome.city}, ${myHome.state}` : game.hq.city;
  const otherHomes = [...homes.entries()].filter(([id]) => id !== (world ? viewLab : YOU)).map(([, t]) => t.state);
  const cityName = here === 0 ? homeName : campusName(game, here);
  const lastIncident = (game.publicLog ?? []).find((e) => e.kind === "incident");
  const incidentDays = lastIncident ? Math.round((Date.parse(game.date) - Date.parse(lastIncident.date)) / 864e5) : null;
  const campusIds = [0, ...game.campuses.map((c) => c.id)];
  // the blocks of town you bought out around this campus, and what stands on them
  const buyouts = buyoutsOf(game);
  const owned: OwnedBlock[] = buyouts
    .filter((b) => b.campus === here)
    .map((b) => {
      const f = b.farm !== null ? game.farms.find((x) => x.id === b.farm) : undefined;
      return { bx: b.bx, by: b.by, farm: f ? farmPlot(f) : null };
    });
  const cleared = buyouts.map((b, i) => ({ b, i })).filter(({ b }) => b.campus === here && !(b.farm !== null && game.farms.some((f) => f.id === b.farm)));
  const blockOwned = block ? buyouts.find((b) => b.campus === here && b.bx === block.bx && b.by === block.by) ?? null : null;
  const blockFarm = blockOwned && blockOwned.farm !== null ? game.farms.find((f) => f.id === blockOwned.farm) ?? null : null;
  // how the place looks: whose it is, how angry the town is, and how far the thing in the sky has woken
  const lab = world ? world.labs.find((l) => l.id === viewLab) : null;
  const style = labStyle(game.companyName, lab?.color);
  const yearAgo = `${Number(game.date.slice(0, 4)) - 1}${game.date.slice(4)}`;
  const recent = buyouts.filter((b) => b.date >= yearAgo).length; // fresh evictions bring people to the gate
  const unrest = Math.max(0, Math.min(1, (58 - game.approval) / 40 + recent * 0.08));

  // what you can build, SimCity style: pick it from the toolbar, then click an empty plot
  const toolIds: ToolId[] = [...BUILDING_ORDER.filter((t) => !FRONTIER_LABS.includes(t) || hasUnlock(game, `build:${t}`)), "farm"];
  const toolName = (t: ToolId) => (t === "farm" ? "Data center" : BUILDINGS[t].name);
  const toolCost = (t: ToolId) => (t === "farm" ? farmCost(game, "small") : BUILDINGS[t].cost);
  const check = (t: ToolId, plot: number) => (t === "farm" ? whyNotBuyFarm(game, here, plot) : whyNotBuild(game, t, plot, here));
  const empties = plots.map((pl, i) => (pl.kind === "empty" ? i : -1)).filter((i) => i >= 0);
  const toolWhy = (t: ToolId): string | null => {
    if (t === "farm" && cleared.some(({ i }) => !whyNotSiteFarm(game, i))) return null;
    if (!empties.length) return here === 0 && game.land < 12 ? "No empty plot. Buy the plot for sale first." : "No empty plot on this campus. Buy another campus from the map.";
    for (const i of empties) if (!check(t, i)) return null;
    return check(t, empties[0]);
  };
  const activeTool: Tool | null = tool ? { art: tool === "farm" ? "server_farm" : tool, name: toolName(tool), check: (i) => check(tool, i) } : null;

  const onPlot = (i: number) => {
    setBlock(null);
    setBuyMode(false);
    if (tool) {
      if (plots[i].kind !== "empty") {
        setTool(null);
        setSelected(i);
        setTab(null);
        return;
      }
      const why = check(tool, i);
      if (why) {
        setHint(why);
        return;
      }
      const t = tool;
      act((g) => (t === "farm" ? buyFarm(g, here, i) : build(g, t, i, here)));
      setTool(null);
      setSelected(i);
      setTab("place");
      return;
    }
    setSelected(i === selected ? null : i);
    setTab(null);
  };

  /** A block of town clicked: open its window, or put the data center you picked on cleared land. */
  const onBlock = (b: BlockInfo) => {
    const k = buyouts.findIndex((x) => x.campus === here && x.bx === b.bx && x.by === b.by);
    if (tool === "farm" && k >= 0 && !whyNotSiteFarm(game, k)) act((g) => buildSiteFarm(g, k));
    setTool(null);
    setSelected(null);
    setTab(null);
    setBlock(b);
  };

  /** Open a building or data center wherever it is, on a given tab. */
  const openPlace = (place: Place, tabId: string | null = null) => {
    const b = "building" in place ? game.buildings.find((x) => x.id === place.building) : null;
    const f = "farm" in place ? game.farms.find((x) => x.id === place.farm) : null;
    const site = f && f.campus === null ? buyoutOfFarm(game, f.id) : null;
    if (site) {
      setOverlay(null);
      setTool(null);
      setCampus(site.b.campus);
      setSelected(null);
      setBlock({ bx: site.b.bx, by: site.b.by, lot: "houses", eligible: false });
      setTab(tabId);
      return;
    }
    const c = b ? b.campus ?? 0 : f?.campus;
    const plot = b ? b.plot : f?.plot;
    if (c === null || c === undefined || plot === null || plot === undefined) return;
    setOverlay(null);
    setTool(null);
    setCampus(c);
    setSelected(plot);
    setBlock(null);
    setTab(tabId);
  };
  const openOp = (id: string) => {
    const op = OPS.find((o) => o.id === id);
    if (op) openPlace(opHomes(game, op).places[0], id);
  };

  /* ---------- the world map ---------- */
  const coordsOf = (city: string): [number, number] | undefined => {
    const s = US_STATES.find((x) => city.endsWith(`, ${x.state}`));
    return s ? [s.lon, s.lat] : CITY_COORDS[city];
  };
  const canExpand = hqBuilding(game).type === "hq" && !watching;
  const markers: Marker[] = [
    ...game.farms
      .filter((f) => f.site !== null)
      .map((f): Marker => {
        const site = FARM_SITES[f.site!];
        return { id: `farm-${f.id}`, lon: site.lon, lat: site.lat, label: `${game.companyName} ${FARM_BY_KIND[f.kind].name.toLowerCase()} · ${site.city}`, kind: "farm" };
      }),
    ...game.campuses
      .filter((c) => coordsOf(c.city))
      .map((c): Marker => ({ id: `campus-${c.id}`, lon: coordsOf(c.city)![0], lat: coordsOf(c.city)![1], label: `${game.companyName} · ${c.city.split(",")[0]}`, kind: "player", onClick: () => (setOverlay(null), setCampus(c.id), setSelected(null), setBlock(null)) })),
    ...(canExpand
      ? openStates(game, [...otherHomes, myHome?.state ?? ""]).map((s): Marker => ({ id: `land-${s.state.replace(/ /g, "-")}`, lon: s.lon, lat: s.lat, label: s.city, kind: "place", color: "#f2c94c", onClick: () => setBuying(s.state) }))
      : []),
    { id: "gsm", lon: GSM.hq.lon, lat: GSM.hq.lat, label: "GSM", kind: "place", color: "#7bd389", onClick: () => setOverlay({ kind: "place", id: "gsm" }) },
    ...GOVERNMENTS.map(
      (g): Marker => ({ id: g.id, lon: g.seat.lon, lat: g.seat.lat, label: g.id === "us" ? "The Pentagon" : "Zhongnanhai", kind: "place", color: "#b0b8c4", onClick: () => setOverlay({ kind: "place", id: g.id }) }),
    ),
    ...(world
      ? world.labs.map(
          (l): Marker => ({ id: `lab-${l.id}`, lon: homes.get(l.id)?.lon ?? l.state.hq.lon, lat: homes.get(l.id)?.lat ?? l.state.hq.lat, label: l.name, kind: l.id === viewLab ? "player" : "rival", color: l.color, onClick: () => (setOverlay(null), setCampus(0), setSelected(null), setViewLab(l.id)) }),
        )
      : [{ id: "hq", lon: myHome?.lon ?? game.hq.lon, lat: myHome?.lat ?? game.hq.lat, label: game.companyName, kind: "player", onClick: () => (setOverlay(null), setCampus(0), setSelected(null)) } as Marker]),
    ...visibleRivals(game).map(
      (r): Marker => ({ id: r.id, lon: homes.get(r.id)?.lon ?? r.hq.lon, lat: homes.get(r.id)?.lat ?? r.hq.lat, label: r.name, kind: "rival", color: r.color, onClick: () => setOverlay({ kind: "rival", id: r.id }) }),
    ),
    { id: "envy", lon: ENVY.hq.lon, lat: ENVY.hq.lat, label: ENVY.name, kind: "place", color: "#7bd389", labelBelow: true, onClick: () => setOverlay({ kind: "place", id: "envy" }) },
  ];
  const rival = overlay?.kind === "rival" ? RIVAL_BY_ID[overlay.id] : null;
  const toolbarRef = useRef<HTMLDivElement>(null);

  return (
    <main className="city-game">
      <div className="city-stage">
      <CityView
        key={`${viewLab}:${here}`}
        cols={grid.cols}
        rows={grid.rows}
        plots={plots}
        selected={selected}
        onSelect={onPlot}
        onBackground={() => (tool ? setTool(null) : buyMode ? setBuyMode(false) : (setSelected(null), setTab(null), setBlock(null)))}
        tool={watching ? null : activeTool}
        label={`${game.companyName} campus in ${cityName}`}
        place={cityName}
        style={style}
        owner={game.companyName}
        unrest={unrest}
        incidentDays={incidentDays}
        owned={owned}
        selectedBlock={block ? `${block.bx},${block.by}` : null}
        onSelectBlock={onBlock}
        buying={buyMode && !watching}
        priceText={money(buyoutCost(game))}
      />

      <header className="city-top">
        <div className="city-co">
          <span className="city-co-name">{game.companyName}</span>
          <span className="city-co-sub">{game.founderName}</span>
        </div>
        <nav className="city-campuses" aria-label="Campuses">
          {campusIds.map((id) => (
            <button key={id} id={`campus-tab-${id}`} className={`city-chip${id === here ? " is-on" : ""}`} onClick={() => (setCampus(id), setSelected(null), setTool(null), setBlock(null))}>
              {id === 0 ? homeName.split(",")[0] : campusName(game, id).split(",")[0]}
            </button>
          ))}
          {hqBuilding(game).type === "hq" && !watching && (
            <button id="new-campus" className="city-chip add" title={whyNotBuyCampus(game, "small") ?? "Buy land for another campus"} onClick={() => setOverlay({ kind: "map" })}>
              + Campus
            </button>
          )}
        </nav>
        <button id="objectives" className="city-objective" title={objective?.hint} aria-expanded={objectivesOpen} onClick={() => setObjectivesOpen((o) => !o)}>
          <strong>Objective</strong> <span className="city-objective-text">{objective ? objective.text : "All done"}</span> <span aria-hidden="true">▾</span>
        </button>
        <div className="city-corner">
          <button id="tab-research" className={`city-round${overlay?.kind === "skills" ? " is-on" : ""}`} onClick={() => setOverlay((o) => (o?.kind === "skills" ? null : { kind: "skills" }))} aria-label="Skills" title="Skills">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 3 3 0 0 0 3-2V5a3 3 0 0 0-3-2Zm6 0a3 3 0 0 0-3 2v14a3 3 0 0 0 3 2 3 3 0 0 0 3-3 3 3 0 0 0 2-5 3 3 0 0 0-2-5 3 3 0 0 0-3-5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
            <span>Skills</span>
          </button>
          <button id="tab-map" className={`city-round${overlay && overlay.kind !== "skills" ? " is-on" : ""}`} onClick={() => setOverlay((o) => (o && o.kind !== "skills" ? null : { kind: "map" }))} aria-label="World map" title="World map">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span>Map</span>
          </button>
          <button id="game-menu" className="city-round" onClick={() => (setConfirmRestart(false), setMenuOpen(true))} disabled={briefingOpen} aria-label="Menu" title="Menu (Esc)">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>Menu</span>
          </button>
        </div>
      </header>

      {world && (
        <nav className="arena-strip" aria-label="Labs">
          {[...world.labs]
            .sort((a, b) => labScore(b) - labScore(a))
            .map((l) => {
              const b = bestModel(l.state, true);
              return (
                <button key={l.id} id={`lab-${l.id}`} className={`arena-lab ${l.id === viewLab ? "is-on" : ""} ${l.state.gameOver && !l.state.gameOver.won ? "is-out" : ""}`} onClick={() => setViewLab(l.id)} title={l.seat === "human" ? "Your lab" : `AI lab (${l.seat}${l.brain?.style ? `, ${BOT_STYLES[l.brain.style].name}: ${BOT_STYLES[l.brain.style].description}` : ""}). Click to see it from their side.`}>
                  <span className="arena-dot" style={{ background: l.color }} aria-hidden="true" />
                  <span className="arena-name">
                    {l.name}
                    <MoveHistoryButton game={l.state} name={l.name} id={`moves-${l.id}`} style={l.brain?.style ? BOT_STYLES[l.brain.style] : undefined} />
                  </span>
                  <span className="arena-meta mono">
                    {l.seat === "human" ? "you" : l.seat} · {b ? iqText(b.score) : "no model"} · {money(l.state.cash)}
                    {l.state.gameOver ? (l.state.gameOver.won ? " · won" : " · out") : ""}
                  </span>
                </button>
              );
            })}
        </nav>
      )}
      {watching && viewed && <div className="watch-banner city-banner">Watching {viewed.name} ({viewed.seat} AI). You can look around but not change anything{human ? "; click your lab above to go back" : ""}.</div>}

      <div className="city-layer">
        {objectivesOpen && (
          <section className="objectives-panel" aria-label="Objectives">
            <div className="task-head">
              <h3>Objectives</h3>
              <button className="link-btn small" onClick={() => setObjectivesOpen(false)}>Close</button>
            </div>
            <ol>
              {objectives(game).map((o) => (
                <li key={o.id} className={o.complete ? "is-done" : o.id === objective?.id ? "is-current" : ""}>
                  <span className="obj-check" aria-hidden="true">{o.complete ? "✓" : ""}</span>
                  <span className="obj-text">
                    {o.text}
                    {!o.complete && <span className="muted small">{o.hint}</span>}
                  </span>
                  <span className="obj-reward small">{rewardText(o.reward)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {block && overlay === null && selected === null && (blockFarm ? (
          <BuildingPanel
            key={`blk:${here}:${block.bx},${block.by}`}
            game={game}
            update={act}
            campus={here}
            plot={null}
            farmId={blockFarm.id}
            tab={tab}
            onTab={setTab}
            onClose={() => (setBlock(null), setTab(null))}
            openModels={() => setModelsOpen(true)}
            openPlace={(p) => openPlace(p)}
            readOnly={watching}
          />
        ) : (
          <BlockPanel key={`blk:${here}:${block.bx},${block.by}`} game={game} update={act} campus={here} block={block} place={cityName} onClose={() => setBlock(null)} readOnly={watching} />
        ))}
        {selected !== null && overlay === null && (
          <BuildingPanel
            key={`${here}:${selected}`}
            game={game}
            update={act}
            campus={here}
            plot={selected}
            tab={tab}
            onTab={setTab}
            onClose={() => (setSelected(null), setTab(null))}
            openModels={() => setModelsOpen(true)}
            openPlace={(p) => openPlace(p)}
            readOnly={watching}
          />
        )}
        {tool && (
          <div className="city-hint" role="status">
            <span>
              Click an empty plot to build {/^[AEIOU]/.test(toolName(tool)) ? "an" : "a"} <strong>{toolName(tool)}</strong> · {money(toolCost(tool))}
            </span>
            {hint && <span className="why small">{hint}</span>}
            <button className="link-btn small" onClick={() => setTool(null)}>Cancel (Esc)</button>
          </div>
        )}
        {buyMode && !tool && !block && (
          <div className="city-hint" role="status">
            <span>
              Anything outlined in red can be bought out and bulldozed · <strong>{money(buyoutCost(game))}</strong> and some of the public's goodwill. Click one.
            </span>
            <button className="link-btn small" onClick={() => setBuyMode(false)}>Done (Esc)</button>
          </div>
        )}
        {paused && !blocked && !tool && !buyMode && <div className="paused-banner">Paused · press Space to resume</div>}
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>

      {overlay && (
        <div className={`city-overlay city-overlay-${overlay.kind}`}>
          <div className="city-overlay-bar">
            {overlay.kind !== "map" && overlay.kind !== "skills" && (
              <button className="link-btn" onClick={() => setOverlay({ kind: "map" })}>← World map</button>
            )}
            <span className="city-overlay-title">{overlay.kind === "skills" ? "Skills" : overlay.kind === "map" ? "World map" : rival ? `Visiting ${rival.name}` : ""}</span>
            {overlay.kind === "map" && canExpand && <span className="muted small">Yellow pins: towns that will sell you land for a campus. Click your own pins to go to that campus.</span>}
            <button className="city-overlay-x" aria-label="Back to your campus" onClick={() => setOverlay(null)}>Back to campus ×</button>
          </div>
          <div className="city-overlay-body view">
            {overlay.kind === "map" && <WorldMap markers={markers} />}
            {overlay.kind === "skills" && <ResearchView game={game} update={act} />}
            {overlay.kind === "place" && <PlaceView id={overlay.id} game={game} onBack={() => setOverlay({ kind: "map" })} />}
            {rival && <RivalCity rival={rival} place={homes.get(rival.id) ? `${homes.get(rival.id)!.city}, ${homes.get(rival.id)!.state}` : rival.hq.city} game={game} update={act} onBack={() => setOverlay({ kind: "map" })} />}
          </div>
        </div>
      )}
      {buying && <BuyCampusInWindow game={game} update={act} state={buying} homes={otherHomes} onClose={() => setBuying(null)} onBought={(id) => (setBuying(null), setOverlay(null), setCampus(id), setSelected(null), setBlock(null))} />}

      </div>

      <footer className="topbar city-dock">
        <div className="city-tools" ref={toolbarRef} role="toolbar" aria-label="Build">
          {toolIds.map((t) => {
            const why = toolWhy(t);
            const art: Art = t === "farm" ? "server_farm" : t;
            return (
              <button
                key={t}
                id={`tool-${t}`}
                className={`city-tool${tool === t ? " is-on" : ""}${why ? " is-off" : ""}`}
                disabled={watching}
                title={why ? `${toolName(t)}: ${why}` : `${toolName(t)} · ${money(toolCost(t))}${t !== "farm" && BUILDINGS[t].effect ? ` · ${BUILDINGS[t].effect}` : ""}`}
                onClick={() => (setHint(why), setSelected(null), setTool(tool === t ? null : t))}
              >
                <span className="city-tool-icon" style={{ background: artColor(art) }}>
                  <svg viewBox="40 0 40 40" width="26" height="26" aria-hidden="true">
                    <Emblem type={art} />
                  </svg>
                </span>
                <span className="city-tool-name">{toolName(t)}</span>
                <span className="city-tool-cost mono">{money(toolCost(t))}</span>
              </button>
            );
          })}
          {hqBuilding(game).type === "hq" && (
            <button
              id="tool-buyout"
              className={`city-tool city-tool-buyout${buyMode ? " is-on" : ""}`}
              disabled={watching}
              title="Buy the blocks next to your land (homes, shops, parks, schools) and bulldoze them for data centers. Costs approval."
              onClick={() => (setTool(null), setSelected(null), setBuyMode((m) => !m))}
            >
              <span className="city-tool-icon" aria-hidden="true">⌂</span>
              <span className="city-tool-name">Buy out the neighbours</span>
              <span className="city-tool-cost mono">{money(buyoutCost(game))}</span>
            </button>
          )}
        </div>
        <div className="city-dock-right">
        <dl className="tb-stats">
          <div title={runway === Infinity ? "Cash on hand. You aren't losing money." : `Cash on hand. At this rate it lasts about ${Math.max(0, runway).toFixed(0)} more months.`}>
            <dt>Cash</dt>
            <dd className={game.cash < 0 || runway < 3 ? "bad" : runway < 6 ? "warn" : ""}>{money(game.cash)}</dd>
          </div>
          {game.cash < 0 && game.bankruptDays !== null && (
            <div id="bankrupt-clock" title="Get your cash above zero before the clock runs out, or the company goes bankrupt. Above zero, the clock stops.">
              <dt>Bankrupt in</dt>
              <dd className="bad">{game.bankruptDays} {game.bankruptDays === 1 ? "day" : "days"}</dd>
            </div>
          )}
          <div title={`Net per month at today's rate: your models earn ${money(game.revenueToday * 30)} after serving power, and monthly costs are ${money(monthlyCosts(game).total)}.`}>
            <dt>
              Net revenue
              <button id="money-info" className="info-btn" aria-label="Where the money comes from and goes" onClick={() => setMoneyOpen(true)}>i</button>
            </dt>
            <dd className={monthlyNet(game) < 0 ? "bad" : monthlyNet(game) > 0 ? "good" : ""}>{monthlyNet(game) > 0 ? "+" : ""}{money(monthlyNet(game))}/mo</dd>
          </div>
          {(() => {
            const best = bestKnownModel(game);
            return (
              <div title={best ? `${best.name} (${best.owner}${best.status === "yours" ? ", unreleased" : best.status === "spied" ? ", seen by your spies" : ""}): the smartest model you know of.` : "No models yet."}>
                <dt>
                  Best known model
                  <button id="known-info" className="info-btn" aria-label="Every known model" onClick={() => setModelsOpen(true)}>i</button>
                </dt>
                <dd>{best ? iqText(best.score) : "None"}</dd>
              </div>
            );
          })()}
          <div title={`About ${Math.round(game.aiUsers * 1e6).toLocaleString("en-US")} people use AI.`}>
            <dt>% of population using AI</dt>
            <dd>{aiShareText(aiUseShare(game))}</dd>
          </div>
        </dl>
        {!briefingOpen && <TwiddlePhone game={game} />}
        <div className="clock">
          <span className={`clock-date mono ${running ? "" : "is-paused"}`}>{longDate(game.date)}</span>
          <button
            id="clock-pause"
            className="clock-btn"
            onClick={() => setPaused((p) => !p)}
            disabled={blocked}
            aria-label={paused ? "Resume (Space)" : "Pause (Space)"}
            title={paused ? "Resume (Space)" : "Pause (Space)"}
          >
            {paused ? "▶" : "❚❚"}
          </button>
          <button id="clock-slower" className="clock-btn" onClick={() => setSpeed((s) => Math.max(1, s - 1))} aria-label="Slower (−)" title="Slower (−)">−</button>
          <span className="speed-pips" aria-label={`Speed ${speed} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className={`pip ${n <= speed ? "on" : ""}`} onClick={() => setSpeed(n)} aria-label={`Speed ${n}`} title={`Speed ${n} (${n})`} />
            ))}
          </span>
          <button id="clock-faster" className="clock-btn" onClick={() => setSpeed((s) => Math.min(5, s + 1))} aria-label="Faster (+)" title="Faster (+)">+</button>

        </div>
        </div>
      </footer>
      {popup && !over && !briefingOpen && (
        <div className="modal-scrim">
          {popup.kind === "letter" ? (
            <section className={`modal letter letter-${popup.style ?? "plain"}`} role="dialog" aria-modal="true" aria-labelledby="popup-title">
              {popup.style === "printed" ? (
                <header className="letterhead-print">
                  {(popup.from ?? "").split(", ").map((line, i) => (
                    <span key={i} className={i === 0 ? "lh-main" : "lh-sub"}>{line}</span>
                  ))}
                </header>
              ) : (
                <p className="letter-from">{popup.style === "handwritten" ? "" : popup.from}</p>
              )}
              <p className="letter-date">{longDate(game.date)}</p>
              <h2 id="popup-title" className="letter-title">{popup.title}</h2>
              {(popup.paragraphs ?? [popup.text]).map((t, i) => (
                <p key={i} className="letter-body">{t}</p>
              ))}
              {popup.signoff &&
                (popup.style === "printed" ? (
                  <div className="letter-sign">
                    <span className="sig">{popup.signoff.split(", ")[0]}</span>
                    <span className="sig-typed">{popup.signoff.split(", ").join(" · ")}</span>
                  </div>
                ) : (
                  <p className="letter-signoff">{popup.signoff}</p>
                ))}
              <button id="popup-ok" className="letter-btn" autoFocus onClick={() => setMe(dismissPopup)}>
                {popup.cash && popup.cash > 0 ? `Cash the check (${money(popup.cash)})` : popup.cash ? `Pay ${money(-popup.cash)}` : "Fold it up"}
              </button>
            </section>
          ) : popup.kind === "paper" ? (
            <section className="modal paper" role="dialog" aria-modal="true" aria-labelledby="popup-title">
              <p className="paper-mast">{popup.paper}</p>
              <p className="paper-dateline">
                <span>{longDate(game.date)}</span>
                <span>Technology</span>
              </p>
              <h2 id="popup-title" className="paper-headline">{popup.title}</h2>
              {popup.deck && <p className="paper-deck">{popup.deck}</p>}
              <p className="paper-body">{popup.text}</p>
              <button id="popup-ok" className="paper-btn" autoFocus onClick={() => setMe(dismissPopup)}>
                Put down the paper
              </button>
            </section>
          ) : (
            <section className={`modal popup popup-${popup.kind}`} role="dialog" aria-modal="true" aria-labelledby="popup-title">
              <p className="eyebrow">{popup.kind === "chip" ? "Envy" : "World news"} · {longDate(game.date)}</p>
              <h2 id="popup-title">{popup.title}</h2>
              <p>{popup.text}</p>
              <button id="popup-ok" className="primary-btn" autoFocus onClick={() => setMe(dismissPopup)}>
                {popup.kind === "chip" ? "Noted" : "Understood"}
              </button>
            </section>
          )}
        </div>
      )}
      {over && (
        <div className="modal-scrim">
          <section className="modal briefing" role="dialog" aria-modal="true" aria-labelledby="over-title">
            <p className="eyebrow">{longDate(over.date)}</p>
            <h2 id="over-title">{over.won ? "You won" : world && !human ? "The race is over" : "Game over"}</h2>
            <p>{over.text}</p>
            {!world && <p className="muted small">Difficulty: {DIFFICULTY_BY_ID[game.race.difficulty].name}.</p>}
            <div className="btn-row">
              <button id="over-restart" className="primary-btn" autoFocus onClick={() => onRestart(me.founderName, me.companyName, me.race.difficulty)}>
                {world && !human ? "Watch a new race" : "Try again"}
              </button>
              {world && !world.over && (
                <button id="over-watch" className="secondary-btn" onClick={() => setKeepWatching(true)}>
                  Keep watching
                </button>
              )}
              <button id="over-quit" className="secondary-btn" onClick={onQuit}>Quit to menu</button>
            </div>
          </section>
        </div>
      )}
      {briefingOpen && (
        <div className="modal-scrim">
          <section className="modal briefing" role="dialog" aria-modal="true" aria-labelledby="briefing-title">
            <p className="eyebrow">
              {longDate(start.startDate)} · {start.hq.city} · {start.name}
            </p>
            <h2 id="briefing-title">{start.briefingTitle}</h2>
            {start.briefing.map((p, i) => (
              <p key={i}>{fill(p, vars)}</p>
            ))}
            <dl className="stat-grid compact">
              <div><dt>Cash</dt><dd>{money(game.cash)}</dd></div>
              <div><dt>Monthly costs</dt><dd>{money(monthlyCosts(game).total)}</dd></div>
              <div><dt>Staff</dt><dd>{totalStaff(game).toLocaleString()}</dd></div>
              <div><dt>Talent</dt><dd>{game.elites.map((id) => eliteName(game, id).split(" ")[0]).join(", ") || "None"}</dd></div>
            </dl>
            <p className="briefing-goal">
              <strong>Your goal:</strong> build an aligned superintelligence before anyone else builds one at all. Don't go bankrupt, don't
              get seized, and don't build the misaligned kind. Your first job: {start.firstJob ?? "train a model in AI Models and release it. Then pitch it to investors."}
            </p>
            <button id="briefing-begin" className="primary-btn" autoFocus onClick={() => setBriefingOpen(false)}>
              Take charge
            </button>
          </section>
        </div>
      )}

      {menuOpen && !settingsOpen && (
        <div className="modal-scrim">
          <section className="modal pause-menu" role="dialog" aria-modal="true" aria-labelledby="menu-title">
            <h2 id="menu-title">Game menu</h2>
            <button id="menu-resume" className="primary-btn" autoFocus onClick={() => setMenuOpen(false)}>
              Back to game
            </button>
            <button id="menu-settings-ingame" className="secondary-btn" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            {confirmRestart ? (
              <div className="confirm-box">
                <p className="small">Start this run over from the beginning{world && !human ? "" : `, as ${me.founderName} at ${me.companyName}`}? Your current progress will be lost.</p>
                <div className="btn-row">
                  <button id="menu-restart-yes" className="primary-btn" onClick={() => onRestart(me.founderName, me.companyName, me.race.difficulty)}>
                    Restart
                  </button>
                  <button className="secondary-btn" onClick={() => setConfirmRestart(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button id="menu-restart" className="secondary-btn" onClick={() => setConfirmRestart(true)}>
                Restart run
              </button>
            )}
            <button id="menu-debug" className="secondary-btn" onClick={() => (setMenuOpen(false), setDebugOpen(true))}>
              Debug menu
            </button>
            <button id="menu-quit" className="secondary-btn" onClick={onQuit}>
              Quit to main menu
            </button>
            <p className="muted small">Your game saves automatically. Pick Continue on the main menu to carry on.</p>
          </section>
        </div>
      )}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {debugOpen && <DebugMenu game={game} update={act} onReload={() => onReload(latestGame.current, latestWorld.current)} onClose={() => setDebugOpen(false)} />}
      {moneyOpen && <MoneyPanel game={game} update={act} goTo={(t) => (t === "ops" ? openOp("models") : openPlace({ building: hqBuilding(game).id }, "books"))} onOpenModels={() => setModelsOpen(true)} onClose={() => setMoneyOpen(false)} />}
      {modelsOpen && <PublicModels game={game} update={act} onClose={() => setModelsOpen(false)} />}
    </main>
  );
}

/** A share of the world's people, readable even when it's tiny. */
function aiShareText(x: number): string {
  const pct = x * 100;
  return `${pct < 0.1 ? pct.toFixed(3) : pct < 10 ? pct.toFixed(1) : pct.toFixed(0)}%`;
}
