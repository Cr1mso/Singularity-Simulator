// The AI models operations: training data, your best model, and the Train and Deploy windows.
// Shown in the Operations tab and in the Headquarters window (operations are moving into the buildings, HQ first).
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { bestModel, idleResearchers, INVESTORS_ON, iqText, researcherCount, type GameState } from "../../engine/game";
import { ROUNDS } from "../../content/funding";
import { money } from "../format";
import { DeployWindow, ResearchWindow, TrainWindow } from "../screens/ModelsView";
import { InvestorsWindow } from "../screens/FundingView";
import { GetDataWindow } from "../screens/OperationsView";
import { PublicModels } from "./PublicModels";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  /** Every known model; without it, the card opens that window itself. */
  onOpenModels?: () => void;
  /** Inside another card (a building's window): just the buttons. */
  embedded?: boolean;
  /** Which operations a building offers (embedded only): HQ has them all, a Research Lab only research. */
  ops?: Op[];
  /** In the campus side panel: an operation opens there, in place of the building, instead of in a window. */
  onOp?: (op: Op) => void;
}

export type Op = "train" | "deploy" | "research" | "invest" | "data";

export function AiModelsCard({ game, update, onOpenModels, embedded, ops = embedded ? ["train", "deploy", "research", "invest", "data"] : ["train", "deploy", "research"], onOp }: Props) {
  const best = bestModel(game);
  const [open, setOpen] = useState<Op | "known" | null>(null);
  const researchers = researcherCount(game);
  const idle = idleResearchers(game);
  const researchNote = `${researchers} ${researchers === 1 ? "researcher" : "researchers"}${idle ? `, ${idle} on nothing` : ""}. Put them, and your own AI, on the skills you want.`;
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  const pre = embedded ? "hq-" : "";
  const go = (op: Op) => (embedded && onOp ? onOp(op) : setOpen(op));
  // inside the campus side panel the windows would be squeezed into the panel, so there they go to the page
  const win = (w: ReactNode) => (embedded ? createPortal(w, document.body) : w);
  const body = (
    <>
      {open === "train" && win(<TrainWindow game={game} update={update} onClose={() => setOpen(null)} />)}
      {open === "deploy" && win(<DeployWindow game={game} update={update} onClose={() => setOpen(null)} />)}
      {open === "research" && win(<ResearchWindow game={game} update={update} onClose={() => setOpen(null)} />)}
      {open === "known" && win(<PublicModels game={game} update={update} onClose={() => setOpen(null)} />)}
      {open === "invest" && win(<InvestorsWindow game={game} update={update} onClose={() => setOpen(null)} />)}
      {open === "data" && win(<GetDataWindow game={game} update={update} onClose={() => setOpen(null)} />)}
      {!embedded && <h3>AI models</h3>}
      {embedded ? (
        // in a building: just the two buttons (the bottom bar already shows your best model, the train window your data)
        <div className="btn-row hq-ops-btns">
          {ops.includes("train") && (
            <span className="hq-op">
              <button id={`${pre}open-train`} className="hq-btn" title="Pretrain a new model, or post-train one you have." onClick={() => go("train")}>Train a model</button>
              {run && <span className="muted small">{run.kind === "post" ? "Post-training" : "Training"} {run.name}: {Math.ceil(run.daysLeft)} {Math.ceil(run.daysLeft) === 1 ? "day" : "days"} left</span>}
            </span>
          )}
          {ops.includes("deploy") && <button id={`${pre}open-deploy`} className="hq-btn" onClick={() => go("deploy")}>Deploy a model</button>}
          {ops.includes("research") && <button id={`${pre}open-research`} className="hq-btn" title={researchNote} onClick={() => go("research")}>Research</button>}
          {ops.includes("invest") && INVESTORS_ON && (
            <span className="hq-op">
              <button id={`${pre}open-investors`} className="hq-btn" onClick={() => go("invest")}>Find investment</button>
              {game.raising ? (
                <span className="muted small">{ROUNDS[game.raising.round].name} closing: {money(game.raising.amount)} in {Math.ceil(game.raising.daysLeft)} days</span>
              ) : game.ipo ? (
                <span className="muted small">Going public in {Math.ceil(game.ipo.daysLeft)} days</span>
              ) : null}
            </span>
          )}
          {ops.includes("data") && <button id={`${pre}open-get-data`} className="hq-btn" title={`You have ${game.data < 10 ? game.data.toFixed(1) : Math.round(game.data).toLocaleString("en-US")} TB of training data.`} onClick={() => go("data")}>Get data</button>}
        </div>
      ) : (
      <>
      <dl className="stat-grid">
        <div title="Training data you can use in a run. Get more under Data.">
          <dt>Training data</dt>
          <dd>{game.data < 10 ? game.data.toFixed(1) : Math.round(game.data).toLocaleString("en-US")} TB</dd>
        </div>
        <div title="Your smartest model. The average person is 100.">
          <dt>Your best model</dt>
          <dd>{best ? iqText(best.score) : "None"}</dd>
        </div>
        <div><dt>Released</dt><dd>{released ? `${released} ${released === 1 ? "model" : "models"}` : "None"}</dd></div>
      </dl>
      <div className="btn-row">
        <button id={`${pre}models-info`} className="hq-btn ghost small-btn" onClick={() => (onOpenModels ? onOpenModels() : setOpen("known"))}>Every known model</button>
      </div>
      <div className="op-row">
        <div className="op-action">
          <button id={`${pre}open-train`} className="hq-btn" onClick={() => setOpen("train")}>Train a model</button>
          <span className="muted small">
            {run
              ? `${run.kind === "post" ? "Post-training" : "Training"} ${run.name}: ${Math.ceil(run.daysLeft)} days left.`
              : "Pretrain a new model, or post-train one you have with reinforcement learning."}
          </span>
        </div>
        <div className="op-action">
          <button id={`${pre}open-deploy`} className="hq-btn" onClick={() => setOpen("deploy")}>Deploy a model</button>
          <span className="muted small">
            {game.models.length === 0
              ? "No models yet."
              : `${game.models.length} ${game.models.length === 1 ? "model" : "models"}, ${released} released.`}
          </span>
        </div>
        <div className="op-action">
          <button id="open-research" className="hq-btn" onClick={() => setOpen("research")}>Research</button>
          <span className="muted small">{researchNote}{inResearch ? ` ${inResearch.name} (${iqText(inResearch.score)}) is doing research.` : ""}</span>
        </div>
      </div>
      </>
      )}
    </>
  );
  return embedded ? <div className="hq-ops">{body}</div> : <section className="side-card" id="ai-models">{body}</section>;
}
