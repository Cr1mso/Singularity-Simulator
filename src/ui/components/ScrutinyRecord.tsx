import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { GameState, ScrutinyEvent } from "../../engine/game";
import { approvalCheckMult, CASE_DAYS, CASE_SCRUTINY, caseDaysLeft, SCRUTINY_FADE, SEIZE_SCRUTINY } from "../../engine/game";
import { longDate } from "../format";

/** Government scrutiny with an info button that opens everything that has drawn the government's eye. */
export function ScrutinyStat({ game, id }: { game: GameState; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div title={`How closely the government is watching you, 0 to 100. Only real harm raises it, and it fades a little every day. Above ${CASE_SCRUTINY} a federal agent opens a case; reach ${SEIZE_SCRUTINY} during it and the lab is seized.`}>
      <dt>
        Scrutiny{" "}
        <button id={id} className="info-btn" aria-label="What has drawn the government's eye" onClick={() => setOpen(true)}>i</button>
      </dt>
      <dd className={game.scrutiny >= 75 ? "bad" : undefined}>{Math.round(game.scrutiny)}</dd>
      {open && createPortal(<ScrutinyRecord game={game} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/** Everything that raised or lowered scrutiny, or moved a federal case, newest first. */
function ScrutinyRecord({ game, onClose }: { game: GameState; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const log: ScrutinyEvent[] = game.scrutinyLog ?? [];
  const mult = approvalCheckMult(game);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal public-record" role="dialog" aria-modal="true" aria-labelledby="scrutiny-record-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Scrutiny · {Math.round(game.scrutiny)} of {SEIZE_SCRUTINY}</p>
            <h2 id="scrutiny-record-title">What the government has seen</h2>
          </div>
          <button id="scrutiny-record-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="muted small">
          {game.govCase
            ? `Special Agent ${game.govCase.agent}'s case has ${caseDaysLeft(game)} days left. If scrutiny reaches ${SEIZE_SCRUTINY} before then, the lab is seized; if not, scrutiny goes back to 0. `
            : `Above ${CASE_SCRUTINY}, a federal agent opens a case that runs ${CASE_DAYS} days. `}
          Only real harm counts: malware, scams, spying, dangerous help. Embarrassing answers don't. Scrutiny fades by {(SCRUTINY_FADE * 30).toFixed(0)} a month on its own (not during a case), and
          a case that runs out, or a bribe that works, wipes it to 0. With approval at {Math.round(game.approval)}%, harm counts ×{mult.toFixed(2)}.
        </p>
        {log.length === 0 ? (
          <p className="muted small">Nothing yet. The government isn't interested in you.</p>
        ) : (
          <ul className="record-list">
            {log.map((e, i) => (
              <li key={`${e.date}-${i}`} className={e.kind === "relief" ? "helpful" : "incident"}>
                <span className="record-date muted small">{longDate(e.date)}</span>
                <span className="record-text">{e.text}{e.kind === "case" && e.amount > 0 ? " (during the case)" : ""}</span>
                <span className={`record-delta ${e.amount <= 0 ? "good" : "bad"}`}>{e.amount === 0 ? "" : `${e.amount > 0 ? "+" : "−"}${Math.abs(e.amount).toFixed(1)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
