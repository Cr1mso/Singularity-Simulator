import { TALENT_ON } from "../../content/elites";
import {
  finishConstruction,
  finishTraining,
  giveCash,
  giveApproval,
  giveData,
  giveElite,
  giveGpus,
  giveSuperintelligence,
  jumpToAgi,
  givePoints,
  maxReputation,
  skipDays,
  unlockResearch,
} from "../../engine/debug";
import type { GameState } from "../../engine/game";
import { CUTSCENES } from "../cinema/story";
import { useState } from "react";
import { storyHqDesigns } from "../campusPlots";
import { HqDesignBrowser } from "./hqDesigns";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onReload: () => void;
  onClose: () => void;
  onCutscene?: (id: string) => void; // play any cutscene, seen or not
}

/** Cheats for testing the game. */
export function DebugMenu({ game, update, onReload, onClose, onCutscene }: Props) {
  const year = Number(game.date.slice(0, 4));
  const [hqs, setHqs] = useState(false);
  const groups: { title: string; actions: { id: string; label: string; run: (g: GameState) => GameState; off?: boolean }[] }[] = [
    {
      title: "Money",
      actions: [
        { id: "cash-1m", label: "+$1M", run: (g) => giveCash(g, 1e6) },
        { id: "cash-100m", label: "+$100M", run: (g) => giveCash(g, 1e8) },
        { id: "cash-10b", label: "+$10B", run: (g) => giveCash(g, 1e10) },
      ],
    },
    {
      title: "Research",
      actions: [
        { id: "pts-100", label: "+100 points", run: (g) => givePoints(g, 100) },
        { id: "pts-10k", label: "+10,000 points", run: (g) => givePoints(g, 1e4) },
        { id: "pts-1m", label: "+1M points", run: (g) => givePoints(g, 1e6) },
        { id: "unlock-year", label: `Unlock everything up to ${year}`, run: (g) => unlockResearch(g, year) },
        { id: "unlock-all", label: "Unlock everything", run: (g) => unlockResearch(g) },
      ],
    },
    {
      title: "Compute and data",
      actions: [
        { id: "gpus-64", label: "+64 GPUs", run: (g) => giveGpus(g, 64) },
        { id: "gpus-1k", label: "+1,000 GPUs", run: (g) => giveGpus(g, 1000) },
        { id: "gpus-100k", label: "+100,000 GPUs", run: (g) => giveGpus(g, 100_000) },
        { id: "data-100", label: "+100 TB data", run: (g) => giveData(g, 100) },
        { id: "data-100k", label: "+100,000 TB data", run: (g) => giveData(g, 100_000) },
      ],
    },
    {
      title: "Reputation",
      actions: [
        { id: "approval-up", label: "+10% approval", run: (g) => giveApproval(g, 10), off: game.approval >= 100 },
        { id: "approval-down", label: "−10% approval", run: (g) => giveApproval(g, -10), off: game.approval <= 0 },
      ],
    },
    {
      title: "Speed things up",
      actions: [
        { id: "finish-build", label: "Finish construction", run: finishConstruction },
        { id: "finish-train", label: "Finish training run", run: finishTraining, off: !game.training },
        { id: "skip-30", label: "Skip 30 days", run: (g) => skipDays(g, 30) },
        { id: "skip-365", label: "Skip a year", run: (g) => skipDays(g, 365) },
      ],
    },
    {
      title: "People and reputation",
      actions: [
        ...(TALENT_ON ? [{ id: "elite", label: "Hire random talent", run: giveElite }] : []),
        { id: "rep", label: "Max approval, no scrutiny", run: maxReputation },
        { id: "si", label: "A superintelligence (2,000)", run: (g) => giveSuperintelligence(g, 2_000) },
        { id: "si-max", label: "A superintelligence (600,000)", run: (g) => giveSuperintelligence(g, 600_000) },
        { id: "agi-phase", label: "Skip to June 2027 (AGI phase)", run: jumpToAgi },
      ],
    },
  ];
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal debug-menu" role="dialog" aria-modal="true" aria-labelledby="debug-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">For testing</p>
            <h2 id="debug-title">Debug menu</h2>
          </div>
          <button id="debug-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        {groups.map((grp) => (
          <div key={grp.title}>
            <h4 className="sub-head">{grp.title}</h4>
            <div className="btn-row">
              {grp.actions.map((a) => (
                <button key={a.id} id={`debug-${a.id}`} className="hq-btn ghost small-btn" disabled={a.off} onClick={() => update(a.run)}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {onCutscene && (
          <>
            <h4 className="sub-head">Cutscenes</h4>
            <div className="btn-row">
              {Object.values(CUTSCENES).map((c) => (
                <button key={c.id} id={`debug-cut-${c.id}`} className="hq-btn ghost small-btn" onClick={() => onCutscene(c.id)}>
                  {c.title}
                </button>
              ))}
            </div>
          </>
        )}
        <h4 className="sub-head">Screens</h4>
        <div className="btn-row">
          <button id="debug-reload" className="hq-btn ghost small-btn" onClick={onReload}>
            Back to the loading screen
          </button>
          <button id="debug-hq-designs" className="hq-btn ghost small-btn" onClick={() => setHqs(true)}>
            HQ designs
          </button>
        </div>
        <p className="muted small">Open this with the ` key (left of 1), or Cmd+Shift+D on a Mac (Ctrl+Shift+D on Windows).</p>
      </section>
      {hqs && <HqDesignBrowser name={game.companyName || "Your lab"} accent="#b5452f" mine={game.arena ? undefined : storyHqDesigns(game).you} onClose={() => setHqs(false)} />}
    </div>
  );
}
