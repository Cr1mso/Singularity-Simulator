import { useState, type FormEvent } from "react";
import type { StartCondition } from "../../content/starts";
import type { GameState } from "../../engine/game";

interface Props {
  start: StartCondition;
  replacing: GameState | null; // the saved game a new one will overwrite
  onBack: () => void;
  onConfirm: (founder: string, company: string) => void;
}

export function SetupScreen({ start, replacing, onBack, onConfirm }: Props) {
  const [founder, setFounder] = useState("");
  const [company, setCompany] = useState(start.companyNameSuggestion);
  const founderOk = founder.trim().length > 0;
  const companyOk = company.trim().length > 0;
  const [touched, setTouched] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (founderOk && companyOk) onConfirm(founder.trim(), company.trim());
  }

  return (
    <main className="screen setup">
      <header className="screen-head">
        <button className="link-btn" onClick={onBack}>
          ← Choose a different start
        </button>
        <h2>Found your company</h2>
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

        <div className="letterhead" aria-hidden="true">
          <span className="letterhead-co">{company.trim() || "Your company"}</span>
          <span className="letterhead-sub">
            Founded by {founder.trim() || "you"} · {start.hq.city}
          </span>
        </div>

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
