import type React from "react";
import { useState } from "react";
import { DeployWindow, TrainWindow } from "./ModelsView";
import { InvestorsSection } from "./FundingView";
import {
  agentIntel,
  agentReconCost,
  bestCovert,
  bestModel,
  bribeAgent,
  campusCardOpen,
  CASE_DROP,
  CASE_LOW,
  CASE_LOW_DAYS,
  CASE_OPS,
  caseOp,
  casePressure,
  convictionChance,
  covertChance,
  eliteName,
  hireLawyer,
  investigationActive,
  investigationPace,
  LAWYERS,
  lawsuitChance,
  lawsuitCost,
  raceLeader,
  reconAgent,
  rivalSabotageCost,
  sabotageRival,
  siCaughtChance,
  siModel,
  siOp,
  SI_OPS,
  siOpIq,
  siOpVisible,
  sueRival,
  trialDefense,
  whyNotBribe,
  whyNotCaseOp,
  whyNotHireLawyer,
  whyNotReconAgent,
  whyNotSabotageRival,
  whyNotSiOp,
  whyNotSue,
  type CaseOp,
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

// Some sections come and go: events open them, and they leave once they're over.
const SECTIONS: [string, string, (g: GameState) => boolean][] = [
  ["campus-card", "Your old campus card", campusCardOpen],
  ["university-case", "University investigation", investigationActive],
  ["gov-case", "Federal case", (g) => !!g.govCase],
  ["superintelligence", "Superintelligence", (g) => !!siModel(g)],
  ["ai-models", "AI models", () => true],
  ["investors", "Investors", () => true],
  ["public-relations", "Public relations", () => true],
  ["events", "Events", () => true],
  ["spies", "Spies", () => true],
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
          {SECTIONS.filter(([, , show]) => show(game)).map(([id, label]) => (
            <button key={id} id={`jump-${id}`} className="link-btn small" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      {open === "train" && <TrainWindow game={game} update={update} onClose={() => setOpen(null)} />}
      {open === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOpen(null)} />}

      {campusCardOpen(game) && <CampusCard game={game} update={update} />}
      {investigationActive(game) && <UniversityCase game={game} update={update} />}
      {game.govCase && <GovCaseSection game={game} update={update} />}
      {siModel(game) && <SuperintelligenceSection game={game} update={update} />}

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
          <div title="How angry the public is with you, 0 to 100. It makes investors pay less, and high controversy draws government scrutiny. Weak models barely move it; models that help people bring it down.">
            <dt>Controversy</dt>
            <dd>{Math.round(game.controversy)}</dd>
          </div>
          <div title="How closely the government is watching you, 0 to 100.">
            <dt>Government scrutiny</dt>
            <dd>{Math.round(game.scrutiny)}</dd>
          </div>
        </dl>
        <h4 className="sub-head">Campaigns</h4>
        <p className="muted small">A month-long push. More people on public relations make it work harder.</p>
        {c ? (
          <p>
            Your <strong>{c.kind === "calm" ? "damage-control" : c.kind}</strong> campaign has {c.daysLeft} days left.
          </p>
        ) : (
          <div className="op-row">
            <Action id="campaign-hype" why={whyNotCampaign(game, "hype")} onClick={() => update((g) => startCampaign(g, "hype"))} label={`Hype campaign · ${money(campaignCost(game, "hype"))}`}>
              Raises hype, which raises what investors pay and how many people try your models.
            </Action>
            <Action id="campaign-calm" why={whyNotCampaign(game, "calm")} onClick={() => update((g) => startCampaign(g, "calm"))} label={`Damage control · ${money(campaignCost(game, "calm"))}`}>
              Brings controversy down and calms government scrutiny.
            </Action>
          </div>
        )}
      </section>

      <section className="side-card" id="events">
        <h3>Events</h3>
        <div className="op-row">
          <Action id="event-recruit" why={whyNotRecruitEvent(game)} onClick={() => update(hostRecruitEvent)} label={`Recruiting event · ${money(RECRUIT_EVENT_COST)}`}>
            {pctText(recruitEventChance(game))} chance some talent wants to talk afterwards. Better with recruiters and hype. Once a month.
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
                  {r.id === game.race.lead && (
                    <>
                      <Action id={`sue-${r.id}`} why={whyNotSue(game, r.id)} onClick={() => update((g) => sueRival(g, r.id))} label={`Sue · ${money(lawsuitCost(game))}`}>
                        {pctText(lawsuitChance(game))} chance a judge slows them down.
                      </Action>
                      <Action id={`sabotage-${r.id}`} why={whyNotSabotageRival(game, r.id)} onClick={() => update((g) => sabotageRival(g, r.id))} label={`Sabotage · ${money(rivalSabotageCost(game))}`}>
                        {pctText(covertChance(game, 0.15))} chance it works unnoticed.
                      </Action>
                    </>
                  )}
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

/** Until New Year, your card still opens the university's GPU lab and server room. It goes once you've taken everything. */
function CampusCard({ game, update }: Pick<Props, "game" | "update">) {
  const days = Math.max(0, Math.round((Date.parse(game.campusCardUntil!) - Date.parse(game.date)) / 86_400_000));
  return (
    <section className="side-card heist" id="campus-card">
      <h3>Your old campus card</h3>
      <p className="small">
        It still opens the GPU lab and the server room for <strong>{days} more {days === 1 ? "day" : "days"}</strong>. After New Year it's a piece of plastic. You can't
        afford GPUs or a server rack, and the university has both.
      </p>
      <div className="op-row">
        <Action id="steal-gpus" why={whyNotStealGpus(game)} onClick={() => update(stealGpus)} label={game.stoleGpus ? "GPUs taken" : `Take a rack of ${UNI_GPUS} GPUs`}>
          A full server rack from the GPU lab, out the loading dock at 3 a.m. Worth about {money(UNI_GPUS * 10_000 + 25_000)}.
        </Action>
        <Action id="take-uni-data" why={whyNotTakeUniData(game)} onClick={() => update(takeUniData)} label={game.tookUniData ? "Datasets copied" : `Copy the datasets · +${UNI_DATA_TB} TB`}>
          The department's research datasets, onto a stack of hard drives.
        </Action>
      </div>
      <p className="muted small">Someone will notice.</p>
    </section>
  );
}

function Meter({ value, max = 100, danger }: { value: number; max?: number; danger?: boolean }) {
  return (
    <div className={`progress${danger ? " danger" : ""}`}>
      <div style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

/** The university looking for whoever took its GPUs, and then the trial. Gone once it's over. */
function UniversityCase({ game, update }: Pick<Props, "game" | "update">) {
  const inv = game.investigation!;
  const who = bestCovert(game);
  const op = (id: CaseOp) => (
    <Action
      key={id}
      id={`case-${id}`}
      why={whyNotCaseOp(game, id)}
      onClick={() => update((g) => caseOp(g, id))}
      label={`${CASE_OPS[id].name}${CASE_OPS[id].cost ? ` · ${money(CASE_OPS[id].cost)}` : ""}`}
    >
      {CASE_OPS[id].description} {who && `${eliteName(game, who)} would do it: ${Math.round(covertChance(game, CASE_OPS[id].base) * 100)}% chance it works.`}
    </Action>
  );
  if (inv.trial) {
    const t = inv.trial;
    return (
      <section className="side-card case-card" id="university-case">
        <h3>Commonwealth v. {game.founderName}</h3>
        <p className="small">
          You're charged with stealing from Halverford University. The trial starts in <strong>{Math.ceil(t.daysLeft)} days</strong>. If you're found guilty, you go to
          prison and the game is over.
        </p>
        <dl className="stat-grid">
          <div><dt>Their evidence</dt><dd>{Math.round(t.evidence)}</dd></div>
          <div><dt>Your defense</dt><dd>{Math.round(trialDefense(game))}</dd></div>
          <div><dt>Chance of guilty</dt><dd className="bad">{Math.round(convictionChance(game) * 100)}%</dd></div>
        </dl>
        <h4 className="sub-head">Lawyers</h4>
        <p className="muted small">{t.lawyer >= 0 ? `${LAWYERS[t.lawyer].name} is on your case.` : "You don't have a lawyer yet."} The Law skill adds to your defense.</p>
        <div className="op-row">
          {LAWYERS.map((l, i) =>
            i > t.lawyer ? (
              <Action key={i} id={`lawyer-${i}`} why={whyNotHireLawyer(game, i)} onClick={() => update((g) => hireLawyer(g, i))} label={`${l.name}${l.cost ? ` · ${money(l.cost)}` : ""}`}>
                Defense {l.defense}.
              </Action>
            ) : null,
          )}
        </div>
        <h4 className="sub-head">Only talent can do this</h4>
        <div className="op-row">{op("witnesses")}</div>
      </section>
    );
  }
  const watching = inv.watching && inv.watching > game.date;
  return (
    <section className="side-card case-card" id="university-case">
      <h3>University investigation</h3>
      <p className="small">
        Halverford University's police are looking for whoever took its GPUs and data. When they get to 100%, the district attorney charges you, and it goes to trial.
      </p>
      <p className="small">
        <strong>{Math.round(inv.progress)}%</strong> of the way to you · about {investigationPace(game).toFixed(2)} points a day{watching ? ", half speed while you're watching them" : ""}. The more
        attention your company gets (hype, controversy, scrutiny), the faster they go.
      </p>
      <Meter value={inv.progress} danger />
      <h4 className="sub-head">Only talent can do this</h4>
      <div className="op-row">
        {op("watch")}
        {op("trail")}
      </div>
      {inv.trails > 0 && <p className="muted small">{inv.trails === 1 ? "One false trail has" : `${inv.trails} false trails have`} worked so far.</p>}
    </section>
  );
}

/** A federal agent's case. It grows with harm and scrutiny, falls when nothing happens, and ends when it stays low. */
function GovCaseSection({ game, update }: Pick<Props, "game" | "update">) {
  const c = game.govCase!;
  const [amount, setAmount] = useState(Math.ceil(c.price / 50_000) * 50_000);
  const who = bestCovert(game);
  const today = casePressure(game) - (c.lastHarm === game.date ? 0 : CASE_DROP);
  return (
    <section className="side-card case-card" id="gov-case">
      <h3>Federal case</h3>
      <p className="small">
        Special Agent <strong>{c.agent}</strong> is building a case against {game.companyName}. At 100%, the government seizes everything and the game is over.
      </p>
      <p className="small">
        <strong>{Math.round(c.progress)}%</strong> · {today >= 0 ? "+" : ""}
        {today.toFixed(1)} a day right now. Any harm your company does adds to it. It falls {CASE_DROP} a day when nothing bad happens, and scrutiny pushes it back up (+
        {casePressure(game).toFixed(1)} a day). Keep it under {CASE_LOW} for {CASE_LOW_DAYS} days and the agent gives up
        {c.progress < CASE_LOW ? ` (${c.lowDays} of ${CASE_LOW_DAYS} so far)` : ""}.
      </p>
      <Meter value={c.progress} danger />
      <div className="op-row">
        <Action id="agent-recon" why={whyNotReconAgent(game)} onClick={() => update(reconAgent)} label={`Look into the agent · ${money(agentReconCost(game))}`}>
          {c.intel
            ? agentIntel(c)
            : `Find out whether they'd take a bribe, and how much.${who ? ` ${eliteName(game, who)} would do it: ${Math.round(covertChance(game, 0.35) * 100)}% chance. ` : " "}If they notice, the case grows.`}
        </Action>
        <div className="op-action">
          <label className="small muted" htmlFor="bribe-amount">Offer a bribe</label>
          <input id="bribe-amount" type="number" min={0} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} />
          <button id="bribe" className="hq-btn" disabled={!!whyNotBribe(game, amount)} onClick={() => update((g) => bribeAgent(g, amount))}>
            Offer {money(amount)}
          </button>
          <span className="muted small">If they won't take money, they report it. Offer too little and they say no, and the case grows. Offer too much and it's just gone.</span>
          {whyNotBribe(game, amount) && <span className="why small">{whyNotBribe(game, amount)}</span>}
        </div>
      </div>
    </section>
  );
}

/** What your superintelligence can do for you. New ones open as it gets smarter. */
function SuperintelligenceSection({ game, update }: Pick<Props, "game" | "update">) {
  const m = siModel(game)!;
  const lead = raceLeader(game).name;
  const ops = SI_OPS.filter((o) => siOpVisible(game, o.id));
  return (
    <section className="side-card si-card" id="superintelligence">
      <h3>Superintelligence</h3>
      <p className="small">
        {m.name}, at intelligence <strong>{iqText(m.score)}</strong>, can do things no person can. Some are risky: the smarter it is, the less likely it's caught.
        {game.immortality >= 2 ? " It has already made death optional." : ""}
      </p>
      <div className="op-row">
        {ops.map((o) => {
          const risk = siCaughtChance(game, o.id);
          return (
            <Action key={o.id} id={`si-${o.id}`} why={whyNotSiOp(game, o.id)} onClick={() => update((g) => siOp(g, o.id))} label={o.name.replace("{lead}", lead)}>
              {o.description} {risk > 0 ? `${Math.round(risk * 100)}% chance it's traced to you.` : ""} {siOpIq(game, o.id) > 150 ? `Needs intelligence ${siOpIq(game, o.id).toLocaleString("en-US")}.` : ""}
            </Action>
          );
        })}
      </div>
    </section>
  );
}
