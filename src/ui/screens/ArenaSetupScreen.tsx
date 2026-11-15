import { useState, type FormEvent } from "react";
import { getProfile } from "../profile";
import { ARENA_START } from "../../content/starts";
import { RIVAL_BY_ID } from "../../content/rivals";
import { BRAIN_LEVELS, type BrainLevel } from "../../content/brains";
import { ARENA_LABS, type ArenaSetup, type World } from "../../engine/arena";
import { longDate, money } from "../format";

interface Props {
  saved: World | null;
  onBack: () => void;
  onResume: (world: World) => void;
  onStart: (setup: ArenaSetup) => void;
}

const LEVEL_TEXT: Record<BrainLevel, string> = {
  easy: "The best brain from early in its training. Looks at its lab once a week.",
  medium: "A well-trained brain that plays it very safe. Looks at its lab every few days.",
  hard: "The brain that won most in test games. Looks at its lab every day.",
};

/** Set up an equal-start game: you against AI labs, or just the AI labs while you watch. */
export function ArenaSetupScreen({ saved, onBack, onResume, onStart }: Props) {
  const [mode, setMode] = useState<"play" | "watch">("play");
  const [founder, setFounder] = useState(() => getProfile().name);
  const [company, setCompany] = useState(() => getProfile().company || ARENA_START.companyNameSuggestion);
  const [bots, setBots] = useState<BrainLevel[]>(["medium", "medium", "hard"]);
  const [touched, setTouched] = useState(false);
  const ok = mode === "watch" || (founder.trim() && company.trim());
  const minBots = mode === "watch" ? 2 : 1;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!ok || bots.length < minBots) return;
    onStart({ you: mode === "play" ? { founderName: founder.trim(), companyName: company.trim() } : null, bots });
  }

  return (
    <main className="screen setup">
      <header className="screen-head">
        <button className="link-btn" onClick={onBack}>
          ← Starts
        </button>
        <h2>{ARENA_START.name}</h2>
      </header>
      <form className="setup-form" onSubmit={submit} noValidate>
        <p className="muted">{ARENA_START.tagline}</p>
        {saved && (
          <button type="button" id="arena-resume" className="secondary-btn" onClick={() => onResume(saved)}>
            Resume your game · {saved.labs.find((l) => l.seat === "human")?.name ?? "watching"} · {longDate(saved.labs[0].state.date)}
          </button>
        )}

        <fieldset className="difficulty">
          <legend>How you take part</legend>
          <label className={`diff-opt ${mode === "play" ? "is-on" : ""}`}>
            <input type="radio" name="mode" id="arena-play" checked={mode === "play"} onChange={() => setMode("play")} />
            <span className="diff-name">Play</span>
            <span className="diff-desc">Run your own lab against the AI labs. You can watch any of them from their side whenever you like.</span>
          </label>
          <label className={`diff-opt ${mode === "watch" ? "is-on" : ""}`}>
            <input type="radio" name="mode" id="arena-watch" checked={mode === "watch"} onChange={() => setMode("watch")} />
            <span className="diff-name">Watch</span>
            <span className="diff-desc">Only AI labs. Switch between them to see what each one is doing.</span>
          </label>
        </fieldset>

        {mode === "play" && (
          <>
            <label htmlFor="founder-name">Your name</label>
            <input id="founder-name" value={founder} maxLength={40} autoFocus autoComplete="off" placeholder="e.g. Ada Okafor" onChange={(e) => setFounder(e.target.value)} />
            {touched && !founder.trim() && <p className="field-error">Enter a name for your founder.</p>}
            <label htmlFor="company-name">Company name</label>
            <input id="company-name" value={company} maxLength={40} autoComplete="off" onChange={(e) => setCompany(e.target.value)} />
          </>
        )}

        <fieldset className="difficulty">
          <legend>AI labs</legend>
          {bots.map((level, i) => {
            const lab = RIVAL_BY_ID[ARENA_LABS[i]];
            return (
              <div key={lab.id} className="arena-bot-row">
                <span className="arena-dot" style={{ background: lab.color }} aria-hidden="true" />
                <span className="diff-name">{lab.name}</span>
                <select id={`arena-bot-${i}`} className="assign-select" value={level} onChange={(e) => setBots(bots.map((b, k) => (k === i ? (e.target.value as BrainLevel) : b)))} aria-label={`${lab.name} difficulty`}>
                  {BRAIN_LEVELS.map((l) => (
                    <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>
                  ))}
                </select>
                <span className="muted small">{LEVEL_TEXT[level]}</span>
                {bots.length > minBots && (
                  <button type="button" className="link-btn small" onClick={() => setBots(bots.filter((_, k) => k !== i))} aria-label={`Remove ${lab.name}`}>
                    Remove
                  </button>
                )}
              </div>
            );
          })}
          {bots.length < ARENA_LABS.length && (
            <button type="button" id="arena-add-bot" className="link-btn small" onClick={() => setBots([...bots, "medium"])}>
              + Add an AI lab
            </button>
          )}
        </fieldset>

        <p className="muted small">
          Every lab starts on {longDate(ARENA_START.startDate)} with {money(ARENA_START.cash)}, {ARENA_START.gpus} GPUs, a small model (intelligence {ARENA_START.startModel?.iq}, {ARENA_START.startModel?.alignment}% aligned) and only its founder. Envy's chips come out on their real schedule; nothing
          else from history happens. The first lab whose AI ascends wins.
        </p>
        {saved && <p className="why small">Starting a new game here replaces your saved one.</p>}
        <button id="arena-start" type="submit" className="primary-btn">
          {mode === "play" ? "Start game" : "Start watching"}
        </button>
      </form>
    </main>
  );
}
