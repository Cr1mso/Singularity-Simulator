import { useCallback, useEffect, useRef, useState } from "react";
import { saveGame } from "../save";
import { useSettings } from "../settings";
import type { StartCondition } from "../../content/starts";
import { RIVAL_BY_ID } from "../../content/rivals";
import { ELITE_BY_ID } from "../../content/elites";
import { ALGORITHM_BY_ID } from "../../content/algorithms";
import { playSfx } from "../audio";
import { FARM_BY_KIND, FARM_SITES } from "../../content/farms";
import { DIFFICULTY_BY_ID, toIq, type DifficultyId } from "../../content/difficulty";
import { TASKS } from "../../content/tasks";
import { dismissPopup, eliteName, aiUseShare, raceLeader, rivalModel, iqText, bestModel, currentObjective, founderStake, pctText, raceProgress, taskLevel, objectives, rewardText, monthlyCosts, monthlyNet, runwayMonths, tick, totalStaff, visibleRivals, type GameState } from "../../engine/game";
import { WorldMap, type Marker } from "../components/WorldMap";
import { SettingsModal } from "../components/SettingsModal";
import { MoneyPanel } from "../components/MoneyPanel";
import { DebugMenu } from "../components/DebugMenu";
import { fill, longDate, money } from "../format";
import { HqView } from "./HqView";
import { RivalView } from "./RivalView";
import { FundingView } from "./FundingView";
import { ResearchView } from "./ResearchView";
import { OperationsView } from "./OperationsView";
import { PlaceView, type PlaceId } from "./PlaceView";
import { PublicModels } from "../components/PublicModels";
import { ENVY, GSM } from "../../content/chips";
import { GOVERNMENTS } from "../../content/governments";

// Milliseconds of real time per game day at speeds 1–5.
const SPEED_MS = [1000, 500, 250, 100, 33];

type View = { kind: "map" } | { kind: "hq" } | { kind: "research" } | { kind: "ops" } | { kind: "funding" } | { kind: "rival"; id: string } | { kind: "place"; id: PlaceId };

interface Props {
  start: StartCondition;
  initialGame: GameState;
  resumed: boolean; // continuing a saved game: skip the briefing
  onQuit: () => void;
  onRestart: (founder: string, company: string, difficulty: DifficultyId) => void;
  onReload: (game: GameState) => void; // back to the loading screen, then this game again
}

export function GameScreen({ start, initialGame, resumed, onQuit, onRestart, onReload }: Props) {
  const [game, setGame] = useState(initialGame);
  const [view, setView] = useState<View>({ kind: "map" });
  const [speed, setSpeed] = useState(1); // 1–5
  const [paused, setPaused] = useState(true);
  const [briefingOpen, setBriefingOpen] = useState(!resumed);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const popup = game.popups[0] ?? null;
  const leader = raceLeader(game);
  const leaderScore = rivalModel(game, leader).score;
  const blocked = briefingOpen || menuOpen || settingsOpen || moneyOpen || modelsOpen || debugOpen || !!popup || !!game.gameOver;
  const running = !paused && !blocked;

  // Autosave (unless turned off in Settings): after every action you take, at the start of each game
  // month or year (your choice in Settings), and when you quit or close the page.
  const autosave = useSettings().general.autosave;
  const autosaveRef = useRef(autosave);
  autosaveRef.current = autosave;
  const latestGame = useRef(game);
  const savedGame = useRef<GameState | null>(null);
  const actionPending = useRef(false);
  latestGame.current = game;
  useEffect(() => {
    const flush = () => {
      if (autosaveRef.current === "off" || savedGame.current === latestGame.current) return;
      saveGame(latestGame.current);
      savedGame.current = latestGame.current;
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
      saveGame(game);
      savedGame.current = game;
    }
  }, [game, autosave]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setGame((g) => tick(g)), SPEED_MS[speed - 1]);
    return () => window.clearInterval(id);
  }, [running, speed]);

  // Sounds for things that happen in the world.
  const prevGame = useRef(game);
  useEffect(() => {
    const p = prevGame.current;
    prevGame.current = game;
    if (p === game) return;
    if (game.algorithms.length > p.algorithms.length) {
      const rarity = ALGORITHM_BY_ID[game.algorithms[game.algorithms.length - 1]]?.rarity;
      playSfx(rarity === "legendary" ? "discovery-legendary" : rarity === "rare" ? "discovery-rare" : "discovery");
    }
    if (game.objectivesDone.length > p.objectivesDone.length) playSfx("objective");
    if (game.gameOver && !p.gameOver) playSfx(game.gameOver.won ? "discovery-legendary" : "incident");
    if (game.fundingStage > p.fundingStage) playSfx("funding");
    if (game.models.length > p.models.length) playSfx("training");
    const released = (s: GameState) => s.models.filter((m) => m.released).length;
    if (released(game) > released(p)) playSfx("release");
    const incidents = (s: GameState) => s.models.reduce((n, m) => n + m.incidents, 0);
    if (incidents(game) > incidents(p)) playSfx("incident");
    if (TASKS.some((t) => taskLevel(game, t.id) > taskLevel(p, t.id))) playSfx("levelup");
  }, [game]);

  // Player actions: anything that spends money makes a purchase sound.
  const act = (fn: (g: GameState) => GameState) => {
    const before = latestGame.current;
    if (fn(before).cash < before.cash) playSfx("purchase");
    actionPending.current = true;
    setGame((g) => fn(g));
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
        else if (moneyOpen) setMoneyOpen(false);
        else if (modelsOpen) setModelsOpen(false);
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
    [blocked, briefingOpen, settingsOpen, moneyOpen, modelsOpen, debugOpen],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const runway = runwayMonths(game);
  const objective = currentObjective(game);
  const best = bestModel(game);
  const vars = { founder: game.founderName, company: game.companyName };
  const markers: Marker[] = [
    ...game.farms
      .filter((f) => f.site !== null)
      .map((f): Marker => {
        const site = FARM_SITES[f.site!];
        return { id: `farm-${f.id}`, lon: site.lon, lat: site.lat, label: `${game.companyName} ${FARM_BY_KIND[f.kind].name.toLowerCase()} · ${site.city}${f.daysLeft ? " (being set up)" : ""}`, kind: "farm" };
      }),
    { id: "envy", lon: ENVY.hq.lon, lat: ENVY.hq.lat, label: "Envy", kind: "place", color: "#7bd389", onClick: () => setView({ kind: "place", id: "envy" }) },
    { id: "gsm", lon: GSM.hq.lon, lat: GSM.hq.lat, label: "GSM", kind: "place", color: "#7bd389", onClick: () => setView({ kind: "place", id: "gsm" }) },
    ...GOVERNMENTS.map(
      (g): Marker => ({ id: g.id, lon: g.seat.lon, lat: g.seat.lat, label: g.id === "us" ? "The Pentagon" : "Zhongnanhai", kind: "place", color: "#b0b8c4", onClick: () => setView({ kind: "place", id: g.id }) }),
    ),
    { id: "hq", lon: game.hq.lon, lat: game.hq.lat, label: game.companyName, kind: "player", onClick: () => setView({ kind: "hq" }) },
    ...visibleRivals(game).map(
      (r): Marker => ({ id: r.id, lon: r.hq.lon, lat: r.hq.lat, label: r.name, kind: "rival", color: r.color, onClick: () => setView({ kind: "rival", id: r.id }) }),
    ),
  ];
  const rival = view.kind === "rival" ? RIVAL_BY_ID[view.id] : null;

  return (
    <main className="game">

      <nav className="viewtabs" aria-label="Views">
        <button id="tab-map" className={`viewtab ${view.kind === "map" || view.kind === "rival" ? "is-active" : ""}`} onClick={() => setView({ kind: "map" })}>
          World map
        </button>
        <button id="tab-hq" className={`viewtab ${view.kind === "hq" ? "is-active" : ""}`} onClick={() => setView({ kind: "hq" })}>
          Campus{game.candidates.length ? ` (${game.candidates.length})` : ""}
        </button>
        <button id="tab-research" className={`viewtab ${view.kind === "research" ? "is-active" : ""}`} onClick={() => setView({ kind: "research" })}>
          Research
        </button>
        <button id="tab-ops" className={`viewtab ${view.kind === "ops" ? "is-active" : ""}`} onClick={() => setView({ kind: "ops" })}>
          Operations{game.campaign || game.training ? " ●" : ""}
        </button>
        <button id="tab-funding" className={`viewtab ${view.kind === "funding" ? "is-active" : ""}`} onClick={() => setView({ kind: "funding" })}>
          Investors
        </button>
        {rival && <span className="viewtab-crumb">Visiting {rival.name}</span>}
        <button id="objectives" className="objective" title={objective?.hint} aria-expanded={objectivesOpen} onClick={() => setObjectivesOpen((o) => !o)}>
          <strong>Objective</strong> {objective ? objective.text : "All done"} <span aria-hidden="true">▾</span>
        </button>
      </nav>

      <div className="view">
        {view.kind === "map" && <WorldMap markers={markers} />}
        {view.kind === "hq" && <HqView game={game} update={act} />}
        {view.kind === "research" && <ResearchView game={game} update={act} />}
        {view.kind === "ops" && <OperationsView game={game} update={act} />}
        {view.kind === "funding" && <FundingView game={game} update={act} />}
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
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>

      <header className="topbar">
        <div className="tb-company">
          <span className="tb-co">{game.companyName}</span>
          <span className="tb-founder">{game.founderName}</span>
        </div>
        <dl className="tb-stats">
          <div title="Cash on hand">
            <dt>Cash</dt>
            <dd className={game.cash < 0 ? "bad" : ""}>{money(game.cash)}</dd>
          </div>
          <div title={`Months until cash runs out. Monthly costs: ${money(monthlyCosts(game).total)}`}>
            <dt>Runway</dt>
            <dd className={runway < 6 ? "bad" : runway < 12 ? "warn" : ""}>
              {runway === Infinity ? "∞" : `${Math.max(0, runway).toFixed(0)} mo`}
            </dd>
          </div>
          <div title="Employees, including executive staff"><dt>Staff</dt><dd>{totalStaff(game).toLocaleString()}</dd></div>
          <div title="Your best model's intelligence. The average person is 100.">
            <dt>
              Best model
              <button id="models-info" className="info-btn" aria-label="All public models" onClick={() => setModelsOpen(true)}>i</button>
            </dt>
            <dd>{best ? iqText(best.score) : "None"}</dd>
          </div>
          <div title="Profit per month at today's rate: model income minus power, salaries, upkeep and overhead">
            <dt>
              Profit
              <button id="money-info" className="info-btn" aria-label="Where the money comes from and goes" onClick={() => setMoneyOpen(true)}>i</button>
            </dt>
            <dd className={monthlyNet(game) < 0 ? "bad" : "good"}>{money(monthlyNet(game))}/mo</dd>
          </div>
          <div title="Training data, terabytes"><dt>Data</dt><dd>{game.data.toFixed(0)} TB</dd></div>
          <div title="Hype, 0–100"><dt>Hype</dt><dd>{Math.round(game.hype)}</dd></div>
          <div title="Public trust, 0–100"><dt>Trust</dt><dd>{game.publicTrust}</dd></div>
          <div title="Government scrutiny, 0–100"><dt>Scrutiny</dt><dd>{game.scrutiny}</dd></div>
          <div title="How much of the company you own"><dt>You own</dt><dd className={founderStake(game) < 0.5 ? "warn" : ""}>{pctText(founderStake(game))}</dd></div>
          <div title={`Smartest model at ${leader.name}, the lab leading the race. Superintelligence is 150; ascension is 1,000,000.`}>
            <dt>{leader.name}</dt>
            <dd className={toIq(leaderScore) > 120 ? "bad" : toIq(leaderScore) > 80 ? "warn" : ""}>{leaderScore > 0 ? iqText(leaderScore) : "None yet"}</dd>
          </div>
          <div title={`People who use AI: about ${Math.round(game.aiUsers).toLocaleString("en-US")} million`}>
            <dt>Use AI</dt>
            <dd>{aiShareText(aiUseShare(game))}</dd>
          </div>
        </dl>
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

      {popup && !game.gameOver && !briefingOpen && (
        <div className="modal-scrim">
          {popup.kind === "letter" ? (
            <section className="modal letter" role="dialog" aria-modal="true" aria-labelledby="popup-title">
              <p className="letter-from">{popup.from}</p>
              <p className="letter-date">{longDate(game.date)}</p>
              <h2 id="popup-title" className="letter-title">{popup.title}</h2>
              {(popup.paragraphs ?? [popup.text]).map((t, i) => (
                <p key={i} className="letter-body">{t}</p>
              ))}
              {popup.signoff && <p className="letter-signoff">{popup.signoff}</p>}
              <button id="popup-ok" className="letter-btn" autoFocus onClick={() => setGame(dismissPopup)}>
                {popup.cash ? `Cash the check (${money(popup.cash)})` : "Fold it up"}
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
              <button id="popup-ok" className="paper-btn" autoFocus onClick={() => setGame(dismissPopup)}>
                Put down the paper
              </button>
            </section>
          ) : (
            <section className={`modal popup popup-${popup.kind}`} role="dialog" aria-modal="true" aria-labelledby="popup-title">
              <p className="eyebrow">{popup.kind === "chip" ? "Envy" : "World news"} · {longDate(game.date)}</p>
              <h2 id="popup-title">{popup.title}</h2>
              <p>{popup.text}</p>
              <button id="popup-ok" className="primary-btn" autoFocus onClick={() => setGame(dismissPopup)}>
                {popup.kind === "chip" ? "Noted" : "Understood"}
              </button>
            </section>
          )}
        </div>
      )}
      {game.gameOver && (
        <div className="modal-scrim">
          <section className="modal briefing" role="dialog" aria-modal="true" aria-labelledby="over-title">
            <p className="eyebrow">{longDate(game.gameOver.date)}</p>
            <h2 id="over-title">{game.gameOver.won ? "You won" : "Game over"}</h2>
            <p>{game.gameOver.text}</p>
            <p className="muted small">Difficulty: {DIFFICULTY_BY_ID[game.race.difficulty].name}.</p>
            <div className="btn-row">
              <button id="over-restart" className="primary-btn" autoFocus onClick={() => onRestart(game.founderName, game.companyName, game.race.difficulty)}>
                Try again
              </button>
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
              <div><dt>Executives</dt><dd>{game.elites.map((id) => eliteName(game, id).split(" ")[0]).join(", ") || "None"}</dd></div>
            </dl>
            <p className="briefing-goal">
              <strong>Your goal:</strong> build an aligned superintelligence before anyone else builds one at all. Don't go bankrupt, don't
              get seized, and don't build the misaligned kind. Your first job: train a model in AI Models and release it. Then pitch it to investors.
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
                <p className="small">Start this run over from the beginning, as {game.founderName} at {game.companyName}? Your current progress will be lost.</p>
                <div className="btn-row">
                  <button id="menu-restart-yes" className="primary-btn" onClick={() => onRestart(game.founderName, game.companyName, game.race.difficulty)}>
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
      {debugOpen && <DebugMenu game={game} update={act} onReload={() => onReload(latestGame.current)} onClose={() => setDebugOpen(false)} />}
      {modelsOpen && <PublicModels game={game} update={act} onClose={() => setModelsOpen(false)} />}
      {moneyOpen && <MoneyPanel game={game} update={act} goTo={(kind) => setView({ kind })} onClose={() => setMoneyOpen(false)} />}
    </main>
  );
}

/** A share of the world's people, readable even when it's tiny. */
function aiShareText(x: number): string {
  const pct = x * 100;
  return `${pct < 0.1 ? pct.toFixed(3) : pct < 10 ? pct.toFixed(1) : pct.toFixed(0)}%`;
}
