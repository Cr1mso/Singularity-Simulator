import { useMemo, useState } from "react";
import { ARENA_START, STARTS, type StartCondition } from "../../content/starts";

/** Vanilla (the equal-start game against AI labs) comes first, then the history starts. */
const CHOICES = [ARENA_START, ...STARTS];
import { BUILDINGS } from "../../content/buildings";
import { ELITE_BY_ID, TALENT_ON } from "../../content/elites";
import { createGame, monthlyCosts, totalStaff } from "../../engine/game";
import { LockIcon } from "../components/Icons";
import { longDate, money } from "../format";

interface Props {
  initialId: string;
  onBack: () => void;
  onChoose: (start: StartCondition) => void;
}

export function StartSelectScreen({ initialId, onBack, onChoose }: Props) {
  const [selectedId, setSelectedId] = useState(initialId);
  const selected = CHOICES.find((s) => s.id === selectedId) ?? CHOICES[0];
  const preview = useMemo(() => createGame(selected, "", "", "easy", 1), [selected]);

  return (
    <main className="screen starts">
      <header className="screen-head">
        <button className="link-btn" onClick={onBack}>
          ← Main menu
        </button>
        <h2>Choose your start</h2>
      </header>

      <div className="starts-body">
        <ul className="start-row" role="listbox" aria-label="Start conditions">
          {CHOICES.map((s) => (
            <li key={s.id}>
              <button
                id={`start-${s.id}`}
                role="option"
                aria-selected={s.id === selectedId}
                className={`start-card ${s.id === selectedId ? "is-selected" : ""} ${s.unlocked ? "" : "is-locked"}`}
                onClick={() => setSelectedId(s.id)}
                onDoubleClick={() => s.unlocked && onChoose(s)}
              >
                <span className="start-card-top">
                  <span className={`diff diff-${s.difficulty.replace(" ", "-").toLowerCase()}`}>{s.difficulty}</span>
                  {!s.unlocked && (
                    <span className="lock" aria-label="Locked">
                      <LockIcon />
                    </span>
                  )}
                </span>
                <span className="start-name">{s.name}</span>
                <span className="start-tagline">{s.tagline}</span>
                <span className="start-meta mono">
                  {longDate(s.startDate)} · {s.hq.city}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className="start-detail" aria-live="polite">
          <div className="start-detail-main">
            <p className="eyebrow">{longDate(selected.startDate)} · {selected.hq.city}</p>
            <h3>{selected.name}</h3>
            <p className="start-detail-tag">{selected.tagline}</p>
            <dl className="stat-grid">
              <div><dt>Cash</dt><dd>{money(selected.cash)}</dd></div>
              <div><dt>Monthly costs</dt><dd>{money(monthlyCosts(preview).total)}</dd></div>
              <div><dt>Staff</dt><dd>{totalStaff(preview).toLocaleString()}</dd></div>
              <div><dt>Buildings</dt><dd>{selected.buildings.length} of {selected.land} plots</dd></div>
              <div><dt>Approval</dt><dd>{selected.approval ?? 50}%</dd></div>
              <div><dt>Gov. scrutiny</dt><dd>{selected.scrutiny}</dd></div>
            </dl>
          </div>
          <div className="start-detail-side">
            <div className="pros-cons">
              <div>
                <h4>Strengths</h4>
                <ul>{selected.strengths.map((t) => <li key={t} className="pro">{t}</li>)}</ul>
              </div>
              <div>
                <h4>Weaknesses</h4>
                <ul>{selected.weaknesses.map((t) => <li key={t} className="con">{t}</li>)}</ul>
              </div>
            </div>
            <p className="start-hq">
              <span className="muted">Headquarters: </span>
              {selected.buildings.map((t) => BUILDINGS[t].name).join(", ")}
              {TALENT_ON && selected.elites.length > 0 && (
                <>
                  <span className="muted"> · Talent: </span>
                  {selected.elites.map((id) => ELITE_BY_ID[id]?.name).join(", ")}
                </>
              )}
            </p>
            {selected.unlocked ? (
              <button id="start-continue" className="primary-btn" onClick={() => onChoose(selected)}>
                Next
              </button>
            ) : (
              <p className="locked-note">
                <LockIcon size={16} /> This start is locked for now.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
