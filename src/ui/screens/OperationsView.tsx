import type React from "react";
import { useState } from "react";
import { DeployWindow, TrainWindow } from "./ModelsView";
import { effort, iqText } from "../../engine/game";
import {
  AGENT_COST,
  campaignCost,
  FUND_EVENT_COST,
  fundEventChance,
  fundEventDeal,
  hostFundEvent,
  hostRecruitEvent,
  moleCatchChance,
  agentCatchChance,
  pctText,
  plantAgent,
  recallAgent,
  RECON_COST,
  RECRUIT_EVENT_COST,
  recruitEventChance,
  sendRecon,
  spyChance,
  startCampaign,
  visibleRivals,
  whyNotCampaign,
  whyNotFundEvent,
  whyNotPlantAgent,
  whyNotRecon,
  whyNotRecruitEvent,
  type GameState,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

/** Things you can do that aren't someone's daily job: campaigns, events and spying. */
export function OperationsView({ game, update }: Props) {
  const c = game.campaign;
  const [open, setOpen] = useState<"train" | "deploy" | null>(null);
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Campaigns, events and spies</p>
          <h2>Operations</h2>
        </div>
      </header>
      {open === "train" && <TrainWindow game={game} update={update} onClose={() => setOpen(null)} />}
      {open === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOpen(null)} />}

      <section className="side-card" id="ai-models">
        <h3>AI models</h3>
        <div className="op-row">
          <div className="op-action">
            <button id="open-train" className="hq-btn" onClick={() => setOpen("train")}>Train a model</button>
            <span className="muted small">
              {run
                ? `${run.kind === "post" ? "Post-training" : "Training"} ${run.name}: ${Math.ceil(run.daysLeft)} days left${effort(game).training <= 0 ? " (paused: no technicians)" : ""}.`
                : "Pretrain a new model, or post-train one you have with reinforcement learning."}
            </span>
          </div>
          <div className="op-action">
            <button id="open-deploy" className="hq-btn" onClick={() => setOpen("deploy")}>Deploy a model</button>
            <span className="muted small">
              {game.models.length === 0
                ? "No models yet."
                : `${game.models.length} ${game.models.length === 1 ? "model" : "models"}, ${released} released${inResearch ? `. ${inResearch.name} (${iqText(inResearch.score)}) is doing research` : ""}.`}
            </span>
          </div>
        </div>
      </section>

      <section className="side-card">
        <h3>Public relations campaigns</h3>
        <p className="muted small">A month-long push. More people on public relations make it work harder.</p>
        {c ? (
          <p>
            Your <strong>{c.kind}</strong> campaign has {c.daysLeft} days left.
          </p>
        ) : (
          <div className="op-row">
            <Action id="campaign-hype" why={whyNotCampaign(game, "hype")} onClick={() => update((g) => startCampaign(g, "hype"))} label={`Hype campaign · ${money(campaignCost(game, "hype"))}`}>
              Raises hype, which raises what investors pay and how many people try your models.
            </Action>
            <Action id="campaign-trust" why={whyNotCampaign(game, "trust")} onClick={() => update((g) => startCampaign(g, "trust"))} label={`Trust campaign · ${money(campaignCost(game, "trust"))}`}>
              Raises public trust and calms government scrutiny.
            </Action>
          </div>
        )}
      </section>

      <section className="side-card">
        <h3>Events</h3>
        <div className="op-row">
          <Action id="event-recruit" why={whyNotRecruitEvent(game)} onClick={() => update(hostRecruitEvent)} label={`Recruiting event · ${money(RECRUIT_EVENT_COST)}`}>
            {pctText(recruitEventChance(game))} chance an executive wants to talk afterwards. Better with recruiters and hype. Once a month.
          </Action>
          <Action id="event-fund" why={whyNotFundEvent(game)} onClick={() => update(hostFundEvent)} label={`Investor dinner · ${money(FUND_EVENT_COST)}`}>
            {pctText(fundEventChance(game))} chance angels put in about {money(fundEventDeal(game).amount)} for 3% of the company. Better with fundraisers and hype. Every two
            months.
          </Action>
        </div>
      </section>

      <section className="side-card">
        <h3>Spies</h3>
        <p className="muted small">
          Reconnaissance tells you what a lab is really working on, and whether it has a spy in your lab. An agent undercover may smuggle out research every month, until
          they're caught. Each mission works {pctText(spyChance(game))} of the time; when it doesn't, it's a scandal. Rival labs send spies to you too: your security team
          catches each one with a {pctText(moleCatchChance(game))} chance a month.{" "}
          Security research makes both likelier to go your way.
        </p>
        <ul className="spy-list">
          {visibleRivals(game).map((r) => {
            const agent = game.agents.find((a) => a.rival === r.id);
            return (
              <li key={r.id} className="spy-row">
                <span className="spy-name" style={{ "--rival": r.color } as React.CSSProperties}>
                  <span className="swatch" style={{ background: r.color }} />
                  <strong>{r.name}</strong>
                  {agent && <span className="muted small"> · your agent inside since {longDate(agent.since)} ({pctText(agentCatchChance(game))} a month of being caught)</span>}
                </span>
                <span className="spy-actions">
                  <Action id={`recon-${r.id}`} why={whyNotRecon(game, r.id)} onClick={() => update((g) => sendRecon(g, r.id))} label={`Reconnaissance · ${money(RECON_COST)}`} />
                  {agent ? (
                    <button className="hq-btn ghost" onClick={() => update((g) => recallAgent(g, agent.id))}>Bring agent home</button>
                  ) : (
                    <Action id={`agent-${r.id}`} why={whyNotPlantAgent(game, r.id)} onClick={() => update((g) => plantAgent(g, r.id))} label={`Plant an agent · ${money(AGENT_COST)}`} />
                  )}
                </span>
              </li>
            );
          })}
          {visibleRivals(game).length === 0 && <li className="muted small">No rival labs yet.</li>}
        </ul>
      </section>

    </div>
  );
}

function Action({ id, why, onClick, label, children }: { id: string; why: string | null; onClick: () => void; label: string; children?: React.ReactNode }) {
  return (
    <div className="op-action">
      <button id={id} className="hq-btn" disabled={!!why} title={why ?? undefined} onClick={onClick}>
        {label}
      </button>
      {children && <span className="muted small">{children}</span>}
      {why && <span className="why small">{why}</span>}
    </div>
  );
}
