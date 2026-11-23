import { BOT_STYLES } from "../../content/botStyles";
import { MoveHistoryButton } from "../components/MoveHistory";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { TWID_RATES } from "../../content/twids";
import { saveArena, saveGame } from "../save";
import { labScore, updateLab, worldTick, YOU, type World } from "../../engine/arena";
import { useSettings } from "../settings";
import type { StartCondition } from "../../content/starts";
import { RIVAL_BY_ID } from "../../content/rivals";
import { ELITE_BY_ID, TALENT_ON } from "../../content/elites";
import { ALGORITHM_BY_ID } from "../../content/algorithms";
import { playSfx } from "../audio";
import { FARM_BY_KIND, FARM_SITES } from "../../content/farms";
import { DIFFICULTY_BY_ID, toIq, type DifficultyId } from "../../content/difficulty";
import { TASKS } from "../../content/tasks";
import { dismissPopup, logMoves, renameFounder, eliteName, aiUseShare, raceLeader, rivalModel, iqText, bestModel, bestKnownModel, currentObjective, founderStake, pctText, raceProgress, taskLevel, objectives, rewardText, monthlyCosts, monthlyNet, runwayMonths, tick, totalStaff, visibleRivals, type GameState } from "../../engine/game";
import { GlobeMap } from "../components/GlobeMap";

/** The world map, kept mounted on other tabs: hidden, it skips re-rendering on each game tick. */
// Hidden: it skips every re-render. Shown: only when something it draws changed (sites and slots keep their identity
// while their data is the same, and its callbacks are stable; see stableSites.ts).
const KeptMap = memo(GlobeMap, (prev, next) =>
  (!!prev.hidden && !!next.hidden) ||
  (prev.hidden === next.hidden && prev.seed === next.seed && prev.slots === next.slots && prev.sites === next.sites && prev.focus === next.focus && prev.fly === next.fly && prev.panelOpen === next.panelOpen));
import { mapSites } from "../mapSites";
import { useLatest, useStableList, useStableValue } from "../stableSites";
import { SettingsModal } from "../components/SettingsModal";
import { ProfileModal } from "../components/ProfileModal";
import { Avatar, pixelLookOf } from "../components/Avatar";
import { setCinemaPlayer } from "../cinema/castContext";
import { useProfile } from "../profile";
import { MoneyPanel } from "../components/MoneyPanel";
import { DebugMenu } from "../components/DebugMenu";
import { TwiddlePhone } from "../components/Twiddle";
import { fill, longDate, money } from "../format";
import { BuyCampusWindow, CampusPanel, type CampusPick } from "./HqView";
import { RivalView } from "./RivalView";
import { ResearchView } from "./ResearchView";
import { OperationsView } from "./OperationsView";
import { PlaceView, type PlaceId } from "./PlaceView";
import { BayView } from "../city/BayView";
/** The Bay Area tab, kept mounted once opened: hidden, it skips every re-render. */
const KeptBay = memo(BayView, (prev, next) => !!prev.hidden && !!next.hidden);
import { PublicModels } from "../components/PublicModels";
import { ENVY, GSM } from "../../content/chips";
import { GOVERNMENTS } from "../../content/governments";
import { PixelIcon } from "../pixel/PixelIcon";
import { useCinema } from "../cinema/director";
import { AchievementToasts, Chronicle, CutscenePlayer, NewsToast, VisionStack, newsLook } from "../cinema/CinemaLayer";
import { ERAS, inCollapse } from "../cinema/story";

// Milliseconds of real time per game day at speeds 1–5.
const SPEED_MS = [1000, 500, 250, 100, 33];

type View = { kind: "map" } | { kind: "bay" } | { kind: "research" } | { kind: "ops" } | { kind: "rival"; id: string } | { kind: "place"; id: PlaceId };

interface Props {
  start: StartCondition;
  initialGame: GameState;
  resumed: boolean; // continuing a saved game: skip the briefing
  onQuit: () => void;
  onRestart: (founder: string, company: string, difficulty: DifficultyId) => void;
  onReload: (game: GameState, world: World | null) => void; // back to the loading screen, then this game again
  initialWorld?: World; // an equal-start game: every lab, yours (if any) and the AI labs'
}

export function GameScreen({ start, initialGame, initialWorld, resumed, onQuit, onRestart, onReload }: Props) {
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
  const [view, setView] = useState<View>({ kind: "map" });
  const [bayCity, setBayCity] = useState<string | null>(null);
  const bayOpened = useRef(false); // once opened, the Bay Area tab stays mounted (hidden) so coming back is instant // the Bay Area tab: the open city section, or null for the area map
  const [pick, setPick] = useState<CampusPick | null>(null); // the campus panel beside the map: what's open in it
  const [hqState, setHqState] = useState<string | undefined>(); // the US state your main campus stands in
  const [here, setHere] = useState<{ where: string; why: string | null } | null>(null); // the state whose campus is open in the panel
  const [buyIn, setBuyIn] = useState<{ where: string; why: string | null } | null>(null); // a state picked on the map for a new campus
  const [fly, setFly] = useState<{ slot: string; n: number } | null>(null);
  const flyTo = (slot: string) => setFly((f) => ({ slot, n: (f?.n ?? 0) + 1 }));
  const campusSlot = (campus: number) => (campus === 0 ? `lab:${world ? viewLab : "you"}` : `campus:${world ? viewLab : "you"}:${campus}`);
  const openCampus = (campus: number, plot: number | null = null) => (setView({ kind: "map" }), setPick({ campus, plot, site: null }));
  const [speed, setSpeed] = useState(1); // 1–5
  const [paused, setPaused] = useState(true);
  const [briefingOpen, setBriefingOpen] = useState(!resumed && (!world || !!human));
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profile = useProfile();
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [chronicleOpen, setChronicleOpen] = useState(false);
  const popup = world && !human ? null : (me.popups[0] ?? null);
  const over = world ? (world.over ? { ...world.over, won: !!human && world.over.winner === human.id } : human?.state.gameOver && !keepWatching ? human.state.gameOver : null) : solo.gameOver;
  // eras, cutscenes, achievements and music: about your lab (when you're only watching, just the music, from the lab on screen)
  setCinemaPlayer(pixelLookOf(profile.look), (world && !human ? game : me).founderName); // you, in cutscenes
  const cinema = useCinema({ game: world && !human ? game : me, active: !world || !!human, resumed, ready: !briefingOpen });
  const era = inCollapse(world && !human ? game : me) ? ERAS[5] : ERAS[Math.min(5, cinema.save.maxEra) - 1];
  const blocked = briefingOpen || menuOpen || settingsOpen || profileOpen || moneyOpen || modelsOpen || debugOpen || chronicleOpen || !!cinema.playing || !!popup || !!over;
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
      if (settingsOpen || profileOpen || briefingOpen || chronicleOpen || cinema.playing) return;
      if (e.key === "Escape") {
        if (debugOpen) setDebugOpen(false);
        else if (modelsOpen) setModelsOpen(false); // it can sit in front of the Money window
        else if (moneyOpen) setMoneyOpen(false);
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
    [blocked, briefingOpen, settingsOpen, profileOpen, moneyOpen, modelsOpen, debugOpen, chronicleOpen, cinema.playing],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const runway = runwayMonths(game);
  const objective = currentObjective(game);
  const best = bestModel(game);
  const vars = { founder: game.founderName, company: game.companyName };
  const land = mapSites(game, world, viewLab, watching, {
    openCampus: (campus) => openCampus(campus),
    pickPlot: (campus, plot) => setPick((p) => (p && p.campus === campus && p.plot === plot ? { campus, plot: null, site: null } : { campus, plot, site: null })),
    selected: pick && view.kind === "map" ? { campus: pick.campus, plot: pick.plot } : null,
    openRival: (id) => setView({ kind: "rival", id }),
    openLab: (id) => setViewLab(id),
    openPlace: (id) => setView({ kind: "place", id }),
  });
  // the map only redraws when what it shows changes (not every game day)
  const mapSlots = useStableValue(land.slots);
  const mapSiteList = useStableList(land.sites, (s) => s.slot);
  const onMapPlaced = useLatest((spots: Map<string, { state?: string }>) => setHqState(spots.get(land.focus)?.state));
  const onMapState = useLatest((name: string, mine: { campus?: number } | null, room: { count: number; capacity: number }) => {
    const why = room.count >= room.capacity ? `${name} is full: it has room for ${room.capacity === 1 ? "one campus" : `${room.capacity} campuses`}.` : null;
    if (mine?.campus !== undefined) (openCampus(mine.campus), setHere({ where: name, why }));
    else if (!watching) setBuyIn({ where: name, why });
  });
  if (view.kind === "bay") bayOpened.current = true;
  const rival = view.kind === "rival" ? RIVAL_BY_ID[view.id] : null;

  return (
    <main className="game">

      <nav className="viewtabs" aria-label="Views">
        <button id="tab-map" className={`viewtab ${view.kind === "map" || view.kind === "rival" ? "is-active" : ""}`} onClick={() => setView({ kind: "map" })}>
          <PixelIcon name="globe" size={22} /> World map{game.candidates.length ? ` (${game.candidates.length})` : ""}
        </button>
        <button id="tab-bay" className={`viewtab ${view.kind === "bay" ? "is-active" : ""}`} onClick={() => setView({ kind: "bay" })} title="The Bay Area: San Francisco and Santa Clara city sections">
          <PixelIcon name="campus" size={22} /> Bay Area
        </button>
        <button id="tab-research" className={`viewtab ${view.kind === "research" ? "is-active" : ""}`} onClick={() => setView({ kind: "research" })}>
          <PixelIcon name="brain" size={22} /> Skills
        </button>
        <button id="tab-ops" className={`viewtab ${view.kind === "ops" ? "is-active" : ""}`} onClick={() => setView({ kind: "ops" })}>
          <PixelIcon name="ops" size={22} /> Operations{game.campaigns.length || game.training ? " ●" : ""}
        </button>
        {rival && <span className="viewtab-crumb">Visiting {rival.name}</span>}
        <button id="era-badge" className={`era-badge era-${era.n}`} title={`${era.tagline} Open the Chronicle: eras, achievements and cutscenes.`} onClick={() => setChronicleOpen(true)}>
          <PixelIcon name={era.icon} size={22} />
          <span className="era-badge-num">Era {era.numeral}</span>
          <span className="era-badge-name">{era.name}</span>
        </button>
        <button id="objectives" className="objective" title={objective?.hint} aria-expanded={objectivesOpen} onClick={() => setObjectivesOpen((o) => !o)}>
          <PixelIcon name="flag" size={18} /> <strong>Objective</strong> {objective ? objective.text : "All done"} <span aria-hidden="true">▾</span>
        </button>
      </nav>

      {world && (
        <nav className="arena-strip" aria-label="Labs">
          {[...world.labs]
            .sort((a, b) => labScore(b) - labScore(a))
            .map((l) => {
              const b = bestModel(l.state, true);
              return (
                <button key={l.id} id={`lab-${l.id}`} className={`arena-lab ${l.id === viewLab ? "is-on" : ""} ${l.state.gameOver && !l.state.gameOver.won ? "is-out" : ""}`} onClick={() => (setViewLab(l.id), view.kind === "map" && flyTo(`lab:${l.id}`))} title={l.seat === "human" ? "Your lab" : `AI lab (${l.seat}${l.brain?.style ? `, ${BOT_STYLES[l.brain.style].name}: ${BOT_STYLES[l.brain.style].description}` : ""}). Click to see it from their side.`}>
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
      <div className="view">
        {watching && viewed && <div className="watch-banner">Watching {viewed.name} ({viewed.seat} AI). You can look around but not change anything{human ? "; click your lab above to go back" : ""}.</div>}
        {/* the map stays mounted when you switch tabs, so coming back to it is instant */}
        {(
          <KeptMap
            hidden={view.kind !== "map"}
            seed={land.seed}
            slots={mapSlots}
            sites={mapSiteList}
            focus={land.focus}
            fly={fly}
            panelOpen={!!pick}
            onPlaced={onMapPlaced}
            onState={onMapState}
          />
        )}
        {view.kind === "map" && pick && (
          <CampusPanel
            game={game}
            update={act}
            pick={pick}
            onPick={(p) => (p.campus !== pick.campus && flyTo(campusSlot(p.campus)), setPick(p))}
            onClose={() => (setPick(null), setHere(null))}
            buyHere={here && pick?.plot === null && pick.site === null && !watching ? { where: here.where, onBuy: () => setBuyIn(here) } : undefined}
            hqState={hqState}
          />
        )}
        {buyIn && <BuyCampusWindow game={game} update={act} where={buyIn.where} why={buyIn.why} onClose={() => setBuyIn(null)} onBought={(id) => (setBuyIn(null), openCampus(id), window.setTimeout(() => flyTo(campusSlot(id)), 60))} />}
        {(bayOpened.current || view.kind === "bay") && (
          <KeptBay hidden={view.kind !== "bay"} game={game} city={bayCity} onCity={setBayCity} onOpenCampus={() => (openCampus(0), window.setTimeout(() => flyTo(campusSlot(0)), 60))} onOpenRival={(id) => setView({ kind: "rival", id })} />
        )}
        {view.kind === "research" && <ResearchView game={game} update={act} />}
        {view.kind === "ops" && <OperationsView game={game} update={act} onOpenModels={() => setModelsOpen(true)} onOpenMoney={() => setMoneyOpen(true)} />}
        {view.kind === "place" && <PlaceView id={view.id} game={game} onBack={() => setView({ kind: "map" })} />}
        {rival && <RivalView rival={rival} game={game} update={act} onBack={() => setView({ kind: "map" })} />}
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
        {paused && !blocked && <div className="paused-banner">Paused · press Space to resume</div>}
        {toast && <NewsToast text={toast} />}
        <AchievementToasts toasts={cinema.toasts} />
        <VisionStack visions={cinema.visions} onDismiss={cinema.dismissVision} />
      </div>

      <header className="topbar">
        {!watching && (
          <button id="tb-profile" className="tb-avatar" onClick={() => setProfileOpen(true)} aria-label="Profile" title="Profile">
            <Avatar id="you" look={profile.look} size={40} />
          </button>
        )}
        <div className="tb-company">
          <span className="tb-co"><PixelIcon name="campus" size={22} /> {game.companyName}</span>
          <span className="tb-founder">{game.founderName}</span>
        </div>
        <dl className="tb-stats">
          <div title={runway === Infinity ? "Cash on hand. You aren't losing money." : `Cash on hand. At this rate it lasts about ${Math.max(0, runway).toFixed(0)} more months.`}>
            <dt><PixelIcon name="coin" size={14} /> Cash</dt>
            <dd className={game.cash < 0 || runway < 3 ? "bad" : runway < 6 ? "warn" : ""}>{money(game.cash)}</dd>
          </div>
          {game.cash < 0 && game.bankruptDays !== null && (
            <div id="bankrupt-clock" title="Get your cash above zero before the clock runs out, or the company goes bankrupt. Above zero, the clock stops.">
              <dt><PixelIcon name="skull" size={14} /> Bankrupt in</dt>
              <dd className="bad">{game.bankruptDays} {game.bankruptDays === 1 ? "day" : "days"}</dd>
            </div>
          )}
          <div title={`Net per month at today's rate: your models earn ${money(game.revenueToday * 30)} after serving power, and monthly costs are ${money(monthlyCosts(game).total)}.`}>
            <dt>
              <PixelIcon name="chart" size={14} /> Net revenue
              <button id="money-info" className="info-btn" aria-label="Where the money comes from and goes" onClick={() => setMoneyOpen(true)}>i</button>
            </dt>
            <dd className={monthlyNet(game) < 0 ? "bad" : monthlyNet(game) > 0 ? "good" : ""}>{monthlyNet(game) > 0 ? "+" : ""}{money(monthlyNet(game))}/mo</dd>
          </div>
          {(() => {
            const best = bestKnownModel(game);
            return (
              <div title={best ? `${best.name} (${best.owner}${best.status === "yours" ? ", unreleased" : best.status === "spied" ? ", seen by your spies" : ""}): the smartest model you know of.` : "No models yet."}>
                <dt>
                  <PixelIcon name="chip" size={14} /> Best known model
                  <button id="known-info" className="info-btn" aria-label="Every known model" onClick={() => setModelsOpen(true)}>i</button>
                </dt>
                <dd>{best ? iqText(best.score) : "None"}</dd>
              </div>
            );
          })()}
          <div title={`About ${Math.round(game.aiUsers * 1e6).toLocaleString("en-US")} people use AI.`}>
            <dt><PixelIcon name="people" size={14} /> % of population using AI</dt>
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
          <button id="game-menu" className="clock-btn menu-btn" onClick={() => (setConfirmRestart(false), setMenuOpen(true))} disabled={briefingOpen}>
            Menu
          </button>
        </div>
      </header>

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
              <span className="popup-icon"><PixelIcon name={popup.kind === "chip" ? "gpu" : newsLook(`${popup.title} ${popup.text}`).icon} size={44} /></span>
              <p className="eyebrow">{popup.kind === "chip" ? "GreenCore" : "World news"} · {longDate(game.date)}</p>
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
              {TALENT_ON && <div><dt>Talent</dt><dd>{game.elites.map((id) => eliteName(game, id).split(" ")[0]).join(", ") || "None"}</dd></div>}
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

      {menuOpen && !settingsOpen && !profileOpen && (
        <div className="modal-scrim">
          <section className="modal pause-menu" role="dialog" aria-modal="true" aria-labelledby="menu-title">
            <h2 id="menu-title">Game menu</h2>
            <button id="menu-resume" className="primary-btn" autoFocus onClick={() => setMenuOpen(false)}>
              Back to game
            </button>
            <button id="menu-settings-ingame" className="secondary-btn" onClick={() => setSettingsOpen(true)}>
              Settings
            </button>
            {human || !world ? (
              <button id="menu-profile-ingame" className="secondary-btn" onClick={() => setProfileOpen(true)}>
                Profile
              </button>
            ) : null}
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
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} onRename={human || !world ? (name) => setMe((g) => renameFounder(g, name)) : undefined} />}
      {debugOpen && <DebugMenu game={game} update={act} onReload={() => onReload(latestGame.current, latestWorld.current)} onClose={() => setDebugOpen(false)} onCutscene={(id) => (setDebugOpen(false), cinema.replay(id))} />}
      {moneyOpen && <MoneyPanel game={game} update={act} goTo={(kind) => (kind === "hq" ? openCampus(0) : setView({ kind }))} onOpenModels={() => setModelsOpen(true)} onClose={() => setMoneyOpen(false)} />}
      {modelsOpen && <PublicModels game={game} update={act} onClose={() => setModelsOpen(false)} />}
      {chronicleOpen && <Chronicle game={me} save={cinema.save} onReplay={(id) => (setChronicleOpen(false), cinema.replay(id))} onClose={() => setChronicleOpen(false)} />}
      {cinema.playing && <CutscenePlayer key={cinema.playing.key} playing={cinema.playing} game={me} onDone={cinema.finish} />}
    </main>
  );
}

/** A share of the world's people, readable even when it's tiny. */
function aiShareText(x: number): string {
  const pct = x * 100;
  return `${pct < 0.1 ? pct.toFixed(3) : pct < 10 ? pct.toFixed(1) : pct.toFixed(0)}%`;
}
