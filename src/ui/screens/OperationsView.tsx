import type React from "react";
import { TalentSlot } from "../components/TalentSlot";
import { ApprovalStat } from "../components/PublicRecord";
import { useState } from "react";
import { DeployWindow, TrainWindow } from "./ModelsView";
import { FoundCompanySection, InvestorsSection } from "./FundingView";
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
  fieldOpen,
  recruitingOpen,
  hireLawyer,
  investigationActive,
  INVESTIGATION_ON,
  investigationPace,
  LAWYERS,
  lawsuitChance,
  lawsuitCost,
  raceLeader,
  reconAgent,
  poachTalent,
  reconChance,
  reconRival,
  RECON_TARGETS,
  rivalSecurity,
  sabotageChance,
  sabotageCost,
  sabotageOp,
  SABOTAGE_OPS,
  securityDefense,
  tipGovernment,
  whyNotPoachTalent,
  whyNotReconRival,
  whyNotSabotage,
  whyNotTipGovernment,
  type ReconTarget,
  type SabotageOp,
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
  whyNotSiOp,
  whyNotSue,
  type CaseOp,
  effort,
  iqText,
  stealGpus,
  takeUniData,
  UNI_DATA_TB,
  UNI_GPUS,
  whyNotStealGpus,
  whyNotTakeUniData,
} from "../../engine/game";
import {
  AGENT_COST,
  moleCatchChance,
  agentCatchChance,
  pctText,
  plantAgent,
  recallAgent,
  spyChance,
  visibleRivals,
  whyNotPlantAgent,
  type GameState,
} from "../../engine/game";
import {
  CAMPAIGNS,
  campaignCost,
  campaignLanding,
  companyValuation,
  fundEventChance,
  fundEventCost,
  fundEventDeal,
  hostFundEvent,
  hostRecruitEvent,
  RECRUIT_EVENT_COST,
  recruitEventChance,
  restingApproval,
  hypeTaste,
  approvalTaste,
  rivalRep,
  smearCaughtChance,
  smearCost,
  smearRival,
  startCampaign,
  whyNotCampaign,
  whyNotFundEvent,
  whyNotRecruitEvent,
  whyNotSmear,
  type CampaignKind,
} from "../../engine/game";
import { longDate, money } from "../format";
import { DATA_SOURCES, dataSourceCost, dataSourceTb, dataSourceVisible, dataTeamMult, getData, INVESTORS_ON, whyNotGetData } from "../../engine/game";
import { ELITE_BY_ID } from "../../content/elites";
import { AGENT_COOLDOWN_DAYS, AGENT_SCRUTINY, agentVisitChance, LOBBY_DAYS, lobbyCost, lobbyExpected, startLobby, whyNotLobby } from "../../engine/game";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onOpenModels: () => void; // every known model, yours and your rivals'
}

// Some sections come and go: events open them, and they leave once they're over.
const SECTIONS: [string, string, (g: GameState) => boolean][] = [
  ["campus-card", "Your old campus card", campusCardOpen],
  ["university-case", "University investigation", investigationActive],
  ["gov-case", "Federal case", (g) => !!g.govCase],
  ["washington", "Washington", () => true],
  ["superintelligence", "AGI", (g) => !!siModel(g)],
  ["ai-models", "AI models", () => true],
  ["data", "Data", () => true],
  ["company", "Found a company", (g) => !INVESTORS_ON && !g.incorporated],
  ["investors", "Investors", () => INVESTORS_ON],
  ["marketing", "Marketing", (g) => fieldOpen(g, "marketing")],
  ["spies", "Spies", (g) => fieldOpen(g, "recon")],
];

/** Things you can do that aren't someone's daily job: models, data, marketing and spying. */
export function OperationsView({ game, update, onOpenModels }: Props) {
  const best = bestModel(game);
  const [open, setOpen] = useState<"train" | "deploy" | null>(null);
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  const [ops, setOps] = useState<string | null>(null);
  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Models, data, marketing and spies</p>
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
      {ops && <RivalOpsWindow game={game} update={update} rivalId={ops} onClose={() => setOps(null)} />}

      {campusCardOpen(game) && <CampusCard game={game} update={update} />}
      {investigationActive(game) && <UniversityCase game={game} update={update} />}
      {game.govCase && <GovCaseSection game={game} update={update} />}
      <WashingtonSection game={game} update={update} />
      {siModel(game) && <SuperintelligenceSection game={game} update={update} />}

      <section className="side-card" id="ai-models">
        <h3>AI models</h3>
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
          <button id="models-info" className="hq-btn ghost small-btn" onClick={onOpenModels}>Every known model</button>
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

      <DataSection game={game} update={update} />

      {!INVESTORS_ON && !game.incorporated && <FoundCompanySection game={game} update={update} />}
      {INVESTORS_ON && <InvestorsSection game={game} update={update} />}

      {fieldOpen(game, "marketing") && <MarketingSection game={game} update={update} />}

      {fieldOpen(game, "recon") && (
      <section className="side-card" id="spies">
        <h3>Spies</h3>
        <p className="muted small">
          Send spies after one thing at a time: a lab's plans, its research lab, its data centers or its talent. Each lab guards itself better as it grows. With Dirty tricks
          from Reconnaissance, talent can sabotage them. An agent undercover may smuggle out research every month, until they're caught.
        </p>
        <p className="muted small">
          Rival labs come after you too, once you have a model out: your security stops {pctText(securityDefense(game))} of their sabotage, and catches each of their spies
          with a {pctText(moleCatchChance(game))} chance a month.
        </p>
        <ul className="spy-list">
          {visibleRivals(game).map((r) => {
            const agent = game.agents.find((a) => a.rival === r.id);
            const intel = game.rivalIntel[r.id];
            return (
              <li key={r.id} className="spy-row">
                <span className="spy-name" style={{ "--rival": r.color } as React.CSSProperties}>
                  <span className="swatch" style={{ background: r.color }} />
                  <strong>{r.name}</strong>
                  {intel?.evidence && !intel.tipped && <span className="badge-bad">Evidence</span>}
                  {agent && <span className="muted small"> · your agent inside since {longDate(agent.since)}</span>}
                </span>
                <span className="spy-actions">
                  <button id={`rival-ops-${r.id}`} className="hq-btn" onClick={() => setOps(r.id)}>Operations</button>
                </span>
              </li>
            );
          })}
          {visibleRivals(game).length === 0 && <li className="muted small">No rival labs yet.</li>}
        </ul>
      </section>
      )}

    </div>
  );
}

const tbText = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));

/** Training data. Nobody gathers it by themselves: you get it with an operation, from the Get data window. */
function DataSection({ game, update }: Pick<Props, "game" | "update">) {
  const [open, setOpen] = useState(false);
  const ready = DATA_SOURCES.filter((src) => dataSourceVisible(game, src.id) && !whyNotGetData(game, src.id)).length;
  return (
    <section className="side-card" id="data">
      <h3>Data</h3>
      <p className="muted small">
        You have <strong>{tbText(game.data)} TB</strong> of training data. Bigger models need more of it to reach their best.
      </p>
      <div className="op-row">
        <div className="op-action">
          <button id="open-get-data" className="hq-btn" onClick={() => setOpen(true)}>Get data</button>
          <span className="muted small">{ready ? `${ready} ${ready === 1 ? "way" : "ways"} to get data ready now.` : "Nothing ready right now."}</span>
        </div>
      </div>
      {open && <GetDataWindow game={game} update={update} onClose={() => setOpen(false)} />}
    </section>
  );
}

/** Crawl the web or buy a dataset; synthetic data and partnerships appear once their Data skills are learned. */
function GetDataWindow({ game, update, onClose }: Pick<Props, "game" | "update"> & { onClose: () => void }) {
  const team = dataTeamMult(game);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="get-data-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Operations · Data</p>
            <h2 id="get-data-title">Get data</h2>
          </div>
          <button id="get-data-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="muted small">
          You have <strong>{tbText(game.data)} TB</strong>. Each source can be used again after a while.
          {team > 1.001 ? ` Your data engineers add ${Math.round((team - 1) * 100)}% to every haul.` : " Data engineers on campus would add to every haul."}
        </p>
        <div className="op-row get-data">
          {DATA_SOURCES.filter((src) => dataSourceVisible(game, src.id)).map((src) => {
            const why = whyNotGetData(game, src.id);
            return (
              <div key={src.id} className="op-action">
                <button id={`data-${src.id}`} className="hq-btn" disabled={!!why} onClick={() => update((g) => getData(g, src.id))}>
                  {src.name} · +{tbText(dataSourceTb(game, src.id))} TB · {money(dataSourceCost(game, src.id))}
                </button>
                <span className="muted small">{src.description}</span>
                {why && <span className="why small">{why}</span>}
              </div>
            );
          })}
        </div>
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
      {INVESTIGATION_ON && <p className="muted small">Someone will notice.</p>}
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
        <p className="muted small">{t.lawyer >= 0 ? `${LAWYERS[t.lawyer].name} is on your case.` : "You don't have a lawyer yet."} The Law skill and the lawyers in your Law Offices add to your defense.</p>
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
        attention your company gets (hype, scrutiny, and approval far from average), the faster they go.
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

/** Scrutiny, and the operation that lowers it: lobbying. */
function WashingtonSection({ game, update }: Pick<Props, "game" | "update">) {
  const l = game.lobby;
  const quiet = game.govQuietUntil && game.date < game.govQuietUntil;
  return (
    <section className="side-card" id="washington">
      <h3>Washington</h3>
      <dl className="stat-grid compact">
        <div title="How closely the government is watching you, 0 to 100.">
          <dt>Scrutiny</dt>
          <dd>{Math.round(game.scrutiny)}</dd>
        </div>
        {!game.govCase && (
          <div title={`Each month a federal agent may open a case. Nothing happens under ${AGENT_SCRUTINY} scrutiny.`}>
            <dt>Case chance a month</dt>
            <dd>{Math.round(agentVisitChance(game) * 100)}%</dd>
          </div>
        )}
      </dl>
      <p className="muted small">
        Releases, harm and approval under 40 raise scrutiny; it falls 2 on the 1st of each month. Under {AGENT_SCRUTINY} no agent opens a case
        {quiet ? `, and after the last one closed none will before ${longDate(game.govQuietUntil!)}` : `, and after a case closes there's a ${Math.round(AGENT_COOLDOWN_DAYS / 30)}-month break`}. Image campaigns
        lower it a little too.
      </p>
      <h4 className="sub-head">Lobbying</h4>
      <TalentSlot game={game} update={update} task="law" label="law" />
      <div className="op-row">
        {l ? (
          <div className="op-action">
            <strong className="small">Lobbying Washington</strong>
            <span className="muted small">
              {l.daysLeft} days left, and it's {l.power >= 1.15 ? "going well" : l.power >= 0.85 ? "going about as hoped" : "going slowly"}.
            </span>
            <Meter value={l.days - l.daysLeft} max={l.days} />
          </div>
        ) : (
          <div className="op-action">
            <Action id="lobby" why={whyNotLobby(game)} onClick={() => update(startLobby)} label={`Lobby Washington · ${money(lobbyCost(game))}`}>
              A month of meetings, donations and op-eds: scrutiny falls by about {Math.round(lobbyExpected(game))} over {LOBBY_DAYS} days. Lawyers and the Lobbyists skill make it work better.
            </Action>
          </div>
        )}
      </div>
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

/** What your AGI can do for you. New ones open as it gets smarter. */
function SuperintelligenceSection({ game, update }: Pick<Props, "game" | "update">) {
  const m = siModel(game)!;
  const lead = raceLeader(game).name;
  const ops = SI_OPS.filter((o) => siOpVisible(game, o.id));
  return (
    <section className="side-card si-card" id="superintelligence">
      <h3>AGI</h3>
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

/** Everything you can do to one rival lab: targeted recon, offers to its talent, a tip-off, sabotage, lawsuits and an agent. */
function RivalOpsWindow({ game, update, rivalId, onClose }: Pick<Props, "game" | "update"> & { rivalId: string; onClose: () => void }) {
  const r = visibleRivals(game).find((x) => x.id === rivalId);
  if (!r) return null;
  const intel = game.rivalIntel[rivalId];
  const agent = game.agents.find((a) => a.rival === rivalId);
  const odds = reconChance(game, rivalId);
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="rival-ops-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Operations against</p>
            <h2 id="rival-ops-title">{r.name}</h2>
          </div>
          <button id="rival-ops-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        <p className="muted small">
          Their security: {pctText(rivalSecurity(game, rivalId))} on top of the usual odds. {intel ? `Last report ${longDate(intel.date)}.` : "You haven't looked inside yet."}
        </p>
        <div className="pv-grid">
          <section className="side-card">
            <h3>Reconnaissance</h3>
            <TalentSlot game={game} update={update} task="recon" label="covert operations" />
            <p className="muted small">Each mission works {pctText(odds)} of the time. When it doesn't, it's a scandal.</p>
            <div className="op-row">
              {(Object.keys(RECON_TARGETS) as ReconTarget[]).map((t) => (
                <Action key={t} id={`recon-${rivalId}-${t}`} why={whyNotReconRival(game, rivalId, t)} onClick={() => update((g) => reconRival(g, rivalId, t))} label={`${RECON_TARGETS[t].name} · ${money(RECON_TARGETS[t].cost)}`}>
                  {RECON_TARGETS[t].description}
                </Action>
              ))}
            </div>
            {intel?.lab && <p className="small"><strong>Research lab:</strong> {intel.lab}</p>}
            {intel?.datacenter && <p className="small"><strong>Data centers:</strong> {intel.datacenter}</p>}
            {intel?.evidence && (
              <Action id={`tip-${rivalId}`} why={whyNotTipGovernment(game, rivalId)} onClick={() => update((g) => tipGovernment(g, rivalId))} label={intel.tipped ? "Government told" : "Tip off the government"}>
                Pass on the evidence of their undisclosed model. A federal raid hurts their reputation for four months and freezes the leading lab for about two. There's a small
                chance it leaks that it was you.
              </Action>
            )}
          </section>
          <section className="side-card">
            <h3>Their talent</h3>
            {!intel?.talent ? (
              <p className="muted small">Send spies after their talent to see who's there, and who would leave.</p>
            ) : intel.talent.length === 0 ? (
              <p className="muted small">Nobody there you'd want.</p>
            ) : (
              <ul className="farm-list">
                {intel.talent.map((t) => {
                  const w = whyNotPoachTalent(game, rivalId, t.id);
                  return (
                    <li key={t.id}>
                      <span>
                        <strong>{ELITE_BY_ID[t.id]?.name}</strong>
                        <br />
                        <span className="muted small">{t.id === "ivan" ? "Almost never leaves Bastion. You pay a tenth even if he says no." : t.poachable ? `Would leave for about ${money(t.price)}.` : "Won't leave."}</span>
                      </span>
                      {t.poachable && (
                        <button id={`offer-${t.id}`} className="hq-btn ghost small-btn" disabled={!!w} title={w ?? undefined} onClick={() => update((g) => poachTalent(g, rivalId, t.id))}>
                          {game.elites.includes(t.id) ? "Hired" : `Make an offer · ${money(t.price)}`}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="side-card">
            <h3>Sabotage</h3>
            <p className="muted small">Talent does the work. Get caught and it's a scandal, and the government hears about it.</p>
            <div className="op-row">
              {(Object.keys(SABOTAGE_OPS) as SabotageOp[]).map((op) => (
                <Action key={op} id={`sab-${rivalId}-${op}`} why={whyNotSabotage(game, rivalId, op)} onClick={() => update((g) => sabotageOp(g, rivalId, op))} label={`${SABOTAGE_OPS[op].name} · ${money(sabotageCost(game, op))}`}>
                  {SABOTAGE_OPS[op].description} {pctText(sabotageChance(game, rivalId, op))} chance it works.
                </Action>
              ))}
            </div>
          </section>
          <section className="side-card">
            <h3>Courts and agents</h3>
            <div className="op-row">
              <Action id={`sue-${rivalId}`} why={whyNotSue(game, rivalId)} onClick={() => update((g) => sueRival(g, rivalId))} label={`Sue · ${money(lawsuitCost(game))}`}>
                {pctText(lawsuitChance(game))} chance a judge slows them down. Lawyers help.
              </Action>
              {agent ? (
                <div className="op-action">
                  <button className="hq-btn ghost" onClick={() => update((g) => recallAgent(g, agent.id))}>Bring agent home</button>
                  <span className="muted small">Inside since {longDate(agent.since)}, {pctText(agentCatchChance(game))} a month of being caught.</span>
                </div>
              ) : (
                <Action id={`agent-${rivalId}`} why={whyNotPlantAgent(game, rivalId)} onClick={() => update((g) => plantAgent(g, rivalId))} label={`Plant an agent · ${money(AGENT_COST)}`}>
                  {pctText(spyChance(game))} chance they get in. They may smuggle out research every month.
                </Action>
              )}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

/** The Marketing Center's work: hype and approval, campaigns, smears against rival labs, and events. */
function MarketingSection({ game, update }: Pick<Props, "game" | "update">) {
  const released = game.models.filter((m) => m.released && m.serving > 0);
  const [adModel, setAdModel] = useState<number | null>(null);
  const adPick = released.some((m) => m.id === adModel) ? adModel! : released[0]?.id ?? -1;
  const rivals = visibleRivals(game);
  const [target, setTarget] = useState<string | null>(null);
  const smearPick = rivals.some((r) => r.id === target) ? target! : rivals[0]?.id ?? "";
  const grudges = rivals.filter((r) => (game.rivalGrudge[r.id] ?? "") > game.date);
  const fund = fundEventDeal(game);
  const campaign = (kind: CampaignKind) => {
    const running = game.campaigns.find((c) => c.kind === kind);
    if (running)
      return (
        <div className="op-action" key={kind}>
          <strong className="small">{CAMPAIGNS[kind].name}{running.modelId !== undefined ? ` for ${game.models.find((m) => m.id === running.modelId)?.name ?? "a model"}` : ""}</strong>
          <span className="muted small">{running.daysLeft} days left, and it's {campaignLanding(running)}.</span>
          <Meter value={running.days - running.daysLeft} max={running.days} />
        </div>
      );
    const modelId = kind === "ad" ? adPick : undefined;
    return (
      <div className="op-action" key={kind}>
        {kind === "ad" && released.length > 1 && (
          <select className="assign-select" aria-label="Model to advertise" value={adPick} onChange={(e) => setAdModel(Number(e.target.value))}>
            {released.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        )}
        <Action id={`campaign-${kind}`} why={whyNotCampaign(game, kind, modelId)} onClick={() => update((g) => startCampaign(g, kind, modelId))} label={`${CAMPAIGNS[kind].name} · ${money(campaignCost(game, kind))}`}>
          {CAMPAIGNS[kind].description}
        </Action>
      </div>
    );
  };
  return (
    <section className="side-card" id="marketing">
      <h3>Marketing</h3>
      <dl className="stat-grid compact">
        <div title="How much buzz there is about you, 0 to 100. More people try your models, and investors think you're worth more. It fades unless releases, campaigns or public relations keep it up.">
          <dt>Hype</dt>
          <dd>{Math.round(game.hype)}</dd>
        </div>
        <ApprovalStat game={game} id="approval-info" />
        <div title="How closely the government is watching you, 0 to 100. Low approval raises it.">
          <dt>Scrutiny</dt>
          <dd>{Math.round(game.scrutiny)}</dd>
        </div>
        <div title="What investors think you're worth: your best released model or your revenue, whichever is bigger, times hype and approval.">
          <dt>Valuation</dt>
          <dd>{money(companyValuation(game))}</dd>
        </div>
      </dl>
      <p className="muted small">
        Hype and approval decide how many people pick your models over a rival's of the same intelligence: right now hype gives ×{hypeTaste(game.hype).toFixed(2)} and approval ×
        {approvalTaste(game.approval).toFixed(2)}. Releasing a model clearly better than everyone else's builds hype best. Approval drifts back toward{" "}
        {Math.round(restingApproval(game))}% on its own.
      </p>

      <h4 className="sub-head">Campaigns</h4>
      <TalentSlot game={game} update={update} task="pr" label="public relations" />
      <p className="muted small">Each runs for a month, one of each kind at a time. Not every campaign lands; more people on public relations push harder.</p>
      <div className="op-row">{(["hype", "image", "ad"] as CampaignKind[]).map(campaign)}</div>

      <h4 className="sub-head">Smear campaigns</h4>
      <p className="muted small">
        Amplify the worst stories about a rival lab: their hype and approval fall, so fewer people use their models, and the lab closest to AGI loses a few days.
        {` ${pctText(smearCaughtChance(game))}`} chance it's traced back to you, and then they come after you.
      </p>
      {grudges.length > 0 && <p className="why small">{grudges.map((r) => r.name).join(" and ")} {grudges.length === 1 ? "knows" : "know"} what you did, and {grudges.length === 1 ? "is" : "are"} out to get you.</p>}
      <div className="op-row">
        <div className="op-action">
          {rivals.length > 1 && (
            <select className="assign-select" aria-label="Rival lab to smear" value={smearPick} onChange={(e) => setTarget(e.target.value)}>
              {rivals.map((r) => (
                <option key={r.id} value={r.id}>{r.name}{rivalRep(game, r.id).hype < -1 ? ` (hype ${Math.round(rivalRep(game, r.id).hype)})` : ""}</option>
              ))}
            </select>
          )}
          <Action id="smear" why={smearPick ? whyNotSmear(game, smearPick) : "No rival labs yet."} onClick={() => update((g) => smearRival(g, smearPick))} label={`Smear ${rivals.find((r) => r.id === smearPick)?.name ?? "a rival"} · ${money(smearCost(game))}`} />
        </div>
      </div>

      <h4 className="sub-head">Events</h4>
      <TalentSlot game={game} update={update} task="fundraising" />
      {recruitingOpen(game) && <TalentSlot game={game} update={update} task="recruiting" />}
      <div className="op-row">
        <Action id="event-fund" why={whyNotFundEvent(game)} onClick={() => update(hostFundEvent)} label={`Fundraising event · ${money(fundEventCost(game))}`}>
          {pctText(fundEventChance(game))} chance investors put in about {money(fund.amount)} for {pctText(fund.stake)} of the company. Better with fundraisers, hype and approval.
          Every two months.
        </Action>
        <Action id="event-recruit" why={whyNotRecruitEvent(game)} onClick={() => update(hostRecruitEvent)} label={`Recruiting event · ${money(RECRUIT_EVENT_COST)}`}>
          {pctText(recruitEventChance(game))} chance some talent wants to talk afterwards. Better with recruiters, hype and approval. Once a month.
        </Action>
      </div>
    </section>
  );
}
