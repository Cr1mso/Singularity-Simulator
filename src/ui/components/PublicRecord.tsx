import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { GameState, PublicEvent } from "../../engine/game";
import { restingApproval } from "../../engine/game";
import { longDate } from "../format";

type Filter = "all" | PublicEvent["kind"];

/** Approval with an info button that opens everything your models have done in public. */
export function ApprovalStat({ game, id }: { game: GameState; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div title="How much the public likes you. 50% is average. Higher means fewer government checks, more talent wanting to join, easier poaching and better prices from investors. It's hard to push past 30% or 70%.">
      <dt>
        Approval{" "}
        <button id={id} className="info-btn" aria-label="What your models have done in public" onClick={() => setOpen(true)}>i</button>
      </dt>
      <dd className={game.approval < 35 ? "bad" : game.approval >= 60 ? "good" : undefined}>{Math.round(game.approval)}%</dd>
      {open && createPortal(<PublicRecord game={game} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/** Every incident and good deed of your released models, newest first. */
function PublicRecord({ game, onClose }: { game: GameState; onClose: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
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
  const log = game.publicLog ?? [];
  const shown = log.filter((e) => filter === "all" || e.kind === filter);
  const monthAgo = new Date(new Date(game.date).getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const recent = log.filter((e) => e.date > monthAgo);
  const net = recent.reduce((s, e) => s + e.approval, 0);
  const count = (k: PublicEvent["kind"]) => log.filter((e) => e.kind === k).length;
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal public-record" role="dialog" aria-modal="true" aria-labelledby="public-record-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Approval · {Math.round(game.approval)}%</p>
            <h2 id="public-record-title">Your models in public</h2>
          </div>
          <button id="public-record-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="muted small">
          {recent.length
            ? `In the last 30 days: ${recent.filter((e) => e.kind === "incident").length} incidents and ${recent.filter((e) => e.kind === "helpful").length} good deeds, approval ${net >= 0 ? "+" : "−"}${Math.abs(net).toFixed(1)}. `
            : "Nothing in the last 30 days. "}
          Approval drifts back toward {Math.round(restingApproval(game))}% on its own, and every story moves it less the further it is past 30% or 70%. Only serious incidents and big good deeds make the news.
        </p>
        <div className="record-tabs" role="tablist">
          {([["all", `All (${log.length})`], ["incident", `Incidents (${count("incident")})`], ["helpful", `Good deeds (${count("helpful")})`]] as [Filter, string][]).map(([f, label]) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`link-btn small${filter === f ? " active" : ""}`} onClick={() => setFilter(f)}>
              {label}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="muted small">{log.length ? "Nothing of this kind yet." : "Once you release a model, everything it does in public, good and bad, shows up here."}</p>
        ) : (
          <ul className="record-list">
            {shown.map((e, i) => (
              <li key={`${e.date}-${i}`} className={e.kind}>
                <span className="record-date muted small">{longDate(e.date)}</span>
                <span className="record-text">{e.text}</span>
                <span className={`record-delta ${e.approval >= 0 ? "good" : "bad"}`}>{e.approval >= 0 ? "+" : "−"}{Math.abs(e.approval).toFixed(1)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
