import { useState, type FormEvent } from "react";
import { getProfile } from "../profile";
import type { StartCondition } from "../../content/starts";
import type { GameState } from "../../engine/game";
import { DIFFICULTIES, type DifficultyId } from "../../content/difficulty";

interface Props {
  start: StartCondition;
  replacing: GameState | null; // the saved game a new one will overwrite
  onBack: () => void;
  onConfirm: (founder: string, company: string, difficulty: DifficultyId) => void;
}

export function SetupScreen({ start, replacing, onBack, onConfirm }: Props) {
  const [founder, setFounder] = useState(() => getProfile().name);
  const [company, setCompany] = useState(() => getProfile().company || start.companyNameSuggestion);
  const founderOk = founder.trim().length > 0;
  const noCompany = !!start.placeholderCompany; // you found one later, when investors want in
  const companyOk = noCompany || company.trim().length > 0;
  const [touched, setTouched] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyId>("easy");

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (founderOk && companyOk) onConfirm(founder.trim(), company.trim(), difficulty);
  }

  return (
    <main className="screen setup">
      <header className="screen-head">
        <button className="link-btn" onClick={onBack}>
          ← Choose a different start
        </button>
        <h2>{noCompany ? "Who are you?" : "Found your company"}</h2>
      </header>

      <form className="setup-form" onSubmit={submit} noValidate>
        <p className="eyebrow">{start.name}</p>

        <label htmlFor="founder-name">Your name</label>
        <input
          id="founder-name"
          value={founder}
          maxLength={40}
          autoFocus
          autoComplete="off"
          placeholder="e.g. Ada Okafor"
          aria-invalid={touched && !founderOk}
          onChange={(e) => setFounder(e.target.value)}
        />
        {touched && !founderOk && <p className="field-error">Enter a name for your founder.</p>}

        {noCompany ? (
          <p className="muted small">You don't have a company yet. You'll name one when investors want to put money in.</p>
        ) : (
          <>
            <label htmlFor="company-name">Company name</label>
            <input
              id="company-name"
              value={company}
              maxLength={40}
              autoComplete="off"
              aria-invalid={touched && !companyOk}
              onChange={(e) => setCompany(e.target.value)}
            />
            {touched && !companyOk && <p className="field-error">Enter a name for your company.</p>}
          </>
        )}

        <fieldset className="difficulty">
          <legend>Difficulty</legend>
          {DIFFICULTIES.map((d) => (
            <label key={d.id} className={`diff-opt ${difficulty === d.id ? "is-on" : ""} ${d.locked ? "is-locked" : ""}`}>
              <input
                type="radio"
                name="difficulty"
                id={`diff-${d.id}`}
                value={d.id}
                checked={difficulty === d.id}
                disabled={d.locked}
                onChange={() => setDifficulty(d.id)}
              />
              <span className="diff-name">
                {d.name}
                {d.locked && " 🔒"}
              </span>
              <span className="diff-desc">{d.locked ? "Locked. " : ""}{d.description}</span>
            </label>
          ))}
        </fieldset>

        {!noCompany && (
          <div className="letterhead" aria-hidden="true">
            <span className="letterhead-co">{company.trim() || "Your company"}</span>
            <span className="letterhead-sub">
              Founded by {founder.trim() || "you"} · {start.hq.city}
            </span>
          </div>
        )}

        {replacing && (
          <p className="why small">
            Starting a new game replaces your saved game ({replacing.companyName}, {replacing.founderName}).
          </p>
        )}
        <button id="setup-start" type="submit" className="primary-btn">
          Start game
        </button>
      </form>
    </main>
  );
}
