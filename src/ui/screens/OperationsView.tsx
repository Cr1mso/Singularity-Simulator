import type React from "react";
import { useState } from "react";
import { DeployWindow, TrainWindow } from "./ModelsView";
import { InvestorsSection } from "./FundingView";
import {
  bestModel,
  chargeScrutiny,
  chargesCost,
  effort,
  iqText,
  rates,
  stealGpus,
  takeUniData,
  UNI_DATA_TB,
  UNI_GPUS,
  whyNotStealGpus,
  whyNotTakeUniData,
} from "../../engine/game";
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
  onOpenModels: () => void; // every public model, yours and your rivals'
}

const SECTIONS: [string, string][] = [
  ["campus-card", "Your old campus card"],
  ["ai-models", "AI models"],
  ["investors", "Investors"],
  ["public-relations", "Public relations"],
  ["events", "Events"],
  ["spies", "Spies"],
];

/** Things you can do that aren't someone's daily job: models, investors, campaigns, events and spying. */
export function OperationsView({ game, update, onOpenModels }: Props) {
  const best = bestModel(game);
  const dataRate = rates(game).data;
  const c = game.campaign;
  const [open, setOpen] = useState<"train" | "deploy" | null>(null);
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Models, investors, public relations and spies</p>
          <h2>Operations</h2>
        </div>
        <nav className="ops-jump" aria-label="Sections">
          {SECTIONS.filter(([id]) => id !== "campus-card" || game.campusCardUntil).map(([id, label]) => (
            <button key={id} id={`jump-${id}`} className="link-btn small" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      {open === "train" && <TrainWindow game={game} update={update} onClose={() => setOpen(null)} />}
      {open === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOpen(null)} />}

      {game.campusCardUntil && <CampusCard game={game} update={update} />}

      <section className="side-card" id="ai-models">
        <h3>AI models</h3>
        <dl className="stat-grid">
          <div title="Training data you can use in a run. People on data collection gather more every day.">
            <dt>Training data</dt>
            <dd>{game.data < 10 ? game.data.toFixed(1) : Math.round(game.data).toLocaleString("en-US")} TB</dd>
          </div>
          <div><dt>Gathered a day</dt><dd>{dataRate > 0 ? `+${dataRate.toFixed(2)} TB` : "None"}</dd></div>
          <div title="Your smartest model. The average person is 100.">
            <dt>Your best model</dt>
            <dd>{best ? iqText(best.score) : "None"}</dd>
          </div>
        </dl>
        <div className="btn-row">
          <button id="models-info" className="hq-btn ghost small-btn" onClick={onOpenModels}>Every public model</button>
        </div>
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

      <InvestorsSection game={game} update={update} />

      <section className="side-card" id="public-relations">
        <h3>Public relations</h3>
        <dl className="stat-grid">
          <div title="How much buzz there is about you, 0 to 100. It raises what investors pay and how many people try your models.">
            <dt>Hype</dt>
            <dd>{Math.round(game.hype)}</dd>
          </div>
          <div title="How much the public trusts you, 0 to 100.">
            <dt>Public trust</dt>
            <dd>{Math.round(game.publicTrust)}</dd>
          </div>
          <div title="How closely the government is watching you, 0 to 100.">
            <dt>Government scrutiny</dt>
            <dd>{Math.round(game.scrutiny)}</dd>
          </div>
        </dl>
        {game.investigation && <InvestigationNote game={game} />}
        <h4 className="sub-head">Campaigns</h4>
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

      <section className="side-card" id="events">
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

      <section className="side-card" id="spies">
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

/** Until New Year, your card still opens the university's GPU lab and server room. */
function CampusCard({ game, update }: Pick<Props, "game" | "update">) {
  const until = game.campusCardUntil!;
  const open = game.date < until;
  const days = Math.max(0, Math.round((Date.parse(until) - Date.parse(game.date)) / 86_400_000));
  if (!open && !game.stoleGpus && !game.tookUniData) return null;
  return (
    <section className="side-card heist" id="campus-card">
      <h3>Your old campus card</h3>
      <p className="small">
        {open ? (
          <>
            It still opens the GPU lab and the server room for <strong>{days} more {days === 1 ? "day" : "days"}</strong>. After New Year it's a piece of plastic. You
            can't afford GPUs or a server rack, and the university has both.
          </>
        ) : (
          "Your card stopped working at New Year."
        )}
      </p>
      <div className="op-row">
        <Action id="steal-gpus" why={whyNotStealGpus(game)} onClick={() => update(stealGpus)} label={game.stoleGpus ? "GPUs taken" : `Take a rack of ${UNI_GPUS} GPUs`}>
          A full server rack from the GPU lab, out the loading dock at 3 a.m. Worth about {money(UNI_GPUS * 10_000 + 25_000)}.
        </Action>
        <Action id="take-uni-data" why={whyNotTakeUniData(game)} onClick={() => update(takeUniData)} label={game.tookUniData ? "Datasets copied" : `Copy the datasets · +${UNI_DATA_TB} TB`}>
          The department's research datasets, onto a stack of hard drives.
        </Action>
      </div>
      <p className="muted small">Someone will notice. The more attention your company gets, the sooner they'll connect it to you.</p>
    </section>
  );
}

/** How close the university is to pressing charges. */
function InvestigationNote({ game }: { game: GameState }) {
  const inv = game.investigation!;
  if (inv.charged) return <p className="small why">The university pressed charges over the GPUs and data you took. It's settled.</p>;
  return (
    <div className="investigation" id="investigation">
      <p className="small">
        <strong>University investigation</strong> · {Math.round((inv.progress / 90) * 100)}% of the way to you
      </p>
      <div className="progress"><div style={{ width: `${(inv.progress / 90) * 100}%` }} /></div>
      <p className="muted small">
        They press charges once government scrutiny reaches <strong>{chargeScrutiny(inv)}</strong> (it's {game.scrutiny} now). That would cost about {money(chargesCost(game))},
        20 trust and 10 hype. The closer they get, the less attention it takes.
      </p>
    </div>
  );
}
