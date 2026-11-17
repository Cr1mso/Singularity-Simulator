import type React from "react";
import { TalentSlot } from "../components/TalentSlot";
import { Action, Meter } from "../components/OpAction";
import { AgiSection, agiOpen } from "./AgiSection";
import { ApprovalStat } from "../components/PublicRecord";
import { ScrutinyStat } from "../components/ScrutinyRecord";
import { Campaigns } from "../components/Campaigns";
import { Scraping } from "../components/Scraping";
import { useEffect, useState } from "react";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";
import { DeployWindow, TrainWindow } from "./ModelsView";
import { FoundCompanySection, InvestorsSection } from "./FundingView";
import {
  agentIntel,
  agentReconCost,
  bestCovert,
  bestModel,
  bribeAgent,
  campusCardOpen,
  CASE_DAYS,
  caseDaysLeft,
  SEIZE_SCRUTINY,
  CASE_OPS,
  caseOp,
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
  companyValuation,
  fundEventChance,
  fundEventCost,
  fundEventDeal,
  hostFundEvent,
  hostRecruitEvent,
  RECRUIT_EVENT_COST,
  recruitEventChance,
  restingApproval,
  approvalTaste,
  whyNotFundEvent,
  whyNotRecruitEvent,
} from "../../engine/game";
import { longDate, money } from "../format";
import { DATA_SOURCES, dataSourceCost, dataSourceTb, dataSourceVisible, dataTeamMult, getData, INVESTORS_ON, whyNotGetData } from "../../engine/game";
import { ELITE_BY_ID } from "../../content/elites";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
  onOpenModels: () => void; // every known model, yours and your rivals'
  onOpenMoney?: () => void; // where the money comes from and goes
}

type TileId = "campus-card" | "university-case" | "gov-case" | "superintelligence" | "ai-models" | "data" | "company" | "investors" | "marketing" | "spies";

interface Tile {
  id: TileId;
  label: string;
  icon: IconName;
  show: (g: GameState) => boolean; // whether the tile is there at all
  locked?: (g: GameState) => string | null; // shown greyed out with this hint until it opens
  status: (g: GameState) => string;
  alert?: (g: GameState) => "urgent" | "busy" | "ready" | null;
  wide?: boolean; // its window is wide
}

const tbText = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));

// Every kind of operation is a tile; events add tiles of their own (a federal case, the AGI) and take them away once they're over.
const TILES: Tile[] = [
  {
    id: "gov-case",
    label: "Federal case",
    icon: "badge",
    show: (g) => !!g.govCase,
    status: (g) => `${caseDaysLeft(g)} days left · scrutiny ${Math.round(g.scrutiny)}/${SEIZE_SCRUTINY}`,
    alert: () => "urgent",
  },
  {
    id: "university-case",
    label: "University case",
    icon: "magnifier",
    show: investigationActive,
    status: (g) => (g.investigation?.trial ? `Trial in ${Math.ceil(g.investigation.trial.daysLeft)} days` : `${Math.round(g.investigation?.progress ?? 0)}% of the way to you`),
    alert: () => "urgent",
  },
  {
    id: "campus-card",
    label: "Old campus card",
    icon: "idcard",
    show: campusCardOpen,
    status: (g) => `Works for ${Math.max(0, Math.round((Date.parse(g.campusCardUntil!) - Date.parse(g.date)) / 86_400_000))} more days`,
    alert: () => "ready",
  },
  {
    id: "superintelligence",
    label: "AGI",
    icon: "eye",
    show: agiOpen,
    status: (g) => ((g.rogues ?? []).some((r) => !r.good) ? "An AI is loose" : (g.rsi ?? []).length ? "Improving itself" : "Awake"),
    alert: (g) => ((g.rogues ?? []).some((r) => !r.good) ? "urgent" : "busy"),
    wide: true,
  },
  {
    id: "ai-models",
    label: "AI models",
    icon: "chip",
    show: () => true,
    status: (g) => {
      const run = g.training;
      if (run) return `${run.kind === "post" ? "Post-training" : "Training"} ${run.name} · ${Math.ceil(run.daysLeft)}d`;
      const best = bestModel(g);
      return best ? `Best: ${iqText(best.score)}` : "No models yet";
    },
    alert: (g) => (g.training ? "busy" : null),
  },
  {
    id: "data",
    label: "Data",
    icon: "database",
    show: () => true,
    status: (g) => `${tbText(g.data)} TB${g.scrape ? " · scraping" : ""}`,
    alert: (g) => (DATA_SOURCES.some((src) => dataSourceVisible(g, src.id) && !whyNotGetData(g, src.id)) ? "ready" : g.scrape ? "busy" : null),
  },
  {
    id: "company",
    label: "Found a company",
    icon: "document",
    show: (g) => !INVESTORS_ON && !g.incorporated,
    status: () => "Name it and make it real",
  },
  {
    id: "investors",
    label: "Finance",
    icon: "moneybag",
    show: () => INVESTORS_ON,
    status: (g) => (g.raising ? `Round closing in ${Math.ceil(g.raising.daysLeft)}d` : `Worth ${money(companyValuation(g))}`),
    alert: (g) => (g.raising ? "busy" : null),
    wide: true,
  },
  {
    id: "marketing",
    label: "Marketing",
    icon: "megaphone",
    show: () => true,
    locked: (g) => (fieldOpen(g, "marketing") ? null : "Build a Marketing Center"),
    status: (g) => `Approval ${Math.round(g.approval)}%${g.campaigns.length ? ` · ${g.campaigns.length} campaign${g.campaigns.length > 1 ? "s" : ""}` : ""}`,
    alert: (g) => (g.campaigns.length ? "busy" : null),
  },
  {
    id: "spies",
    label: "Spies",
    icon: "spy",
    show: () => true,
    locked: (g) => (fieldOpen(g, "recon") ? null : "Hire a secret operator"),
    status: (g) => `${visibleRivals(g).length} rival labs${g.agents.length ? ` · ${g.agents.length} agent${g.agents.length > 1 ? "s" : ""} inside` : ""}`,
  },
];

/** Things you can do that aren't someone's daily job, as a board of tiles. Each opens its own small window, so nothing scrolls. */
export function OperationsView({ game, update, onOpenModels, onOpenMoney }: Props) {
  const [open, setOpen] = useState<TileId | null>(null);
  const tiles = TILES.filter((t) => t.show(game));
  const tile = open ? tiles.find((t) => t.id === open) ?? null : null;
  return (
    <div className="panelview ops-hub">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Models, data, money, marketing and spies</p>
          <h2>Operations</h2>
        </div>
        <p className="muted small ops-hint">Pick a station to open it.</p>
      </header>
      <div className="ops-grid">
        {tiles.map((t) => {
          const lock = t.locked?.(game) ?? null;
          const alert = lock ? null : (t.alert?.(game) ?? null);
          return (
            <button
              key={t.id}
              id={`jump-${t.id}`}
              className={`ops-tile${lock ? " is-locked" : ""}${alert ? ` is-${alert}` : ""}`}
              disabled={!!lock}
              title={lock ?? undefined}
              onClick={() => setOpen(t.id)}
            >
              <span className="ops-tile-art">
                <PixelIcon name={t.icon} size={56} />
                {lock && <span className="ops-tile-lock"><PixelIcon name="lock" size={22} /></span>}
              </span>
              <span className="ops-tile-label">{t.label}</span>
              <span className="ops-tile-status">{lock ?? t.status(game)}</span>
              {alert && <span className={`ops-tile-badge badge-${alert}`} aria-hidden="true">{alert === "urgent" ? "!" : alert === "ready" ? "★" : "●"}</span>}
            </button>
          );
        })}
      </div>
      {tile && (
        <OpsWindow tile={tile} onClose={() => setOpen(null)}>
          {tile.id === "gov-case" && <GovCaseSection game={game} update={update} />}
          {tile.id === "university-case" && <UniversityCase game={game} update={update} />}
          {tile.id === "campus-card" && <CampusCard game={game} update={update} />}
          {tile.id === "superintelligence" && <AgiSection game={game} update={update} />}
          {tile.id === "ai-models" && <ModelsStation game={game} update={update} onOpenModels={onOpenModels} />}
          {tile.id === "data" && <DataSection game={game} update={update} />}
          {tile.id === "company" && <FoundCompanySection game={game} update={update} />}
          {tile.id === "investors" && <FinanceStation game={game} update={update} onOpenMoney={onOpenMoney} />}
          {tile.id === "marketing" && <MarketingSection game={game} update={update} />}
          {tile.id === "spies" && <SpiesStation game={game} update={update} />}
        </OpsWindow>
      )}
    </div>
  );
}

/** A small window over the operations board. Escape or a click outside closes it. */
function OpsWindow({ tile, onClose, children }: { tile: Tile; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // a window opened from this one (training, investors...) sits on top: let it close first
      const scrims = document.querySelectorAll(".modal-scrim");
      if (scrims[scrims.length - 1]?.classList.contains("ops-scrim")) {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div className="modal-scrim ops-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className={`modal ops-window${tile.wide ? " is-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="ops-window-title">
        <header className="ops-window-head">
          <span className="ops-window-icon"><PixelIcon name={tile.icon} size={40} /></span>
          <div>
            <p className="eyebrow">Operations</p>
            <h2 id="ops-window-title">{tile.label}</h2>
          </div>
          <button id="ops-window-close" className="ops-close" onClick={onClose} aria-label="Close">
            <PixelIcon name="crossmark" size={18} />
          </button>
        </header>
        <div className="ops-window-body">{children}</div>
      </section>
    </div>
  );
}

/** Training, deploying and every known model. */
function ModelsStation({ game, update, onOpenModels }: Pick<Props, "game" | "update" | "onOpenModels">) {
  const best = bestModel(game);
  const [open, setOpen] = useState<"train" | "deploy" | null>(null);
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  return (
    <section className="side-card" id="ai-models">
      <h3>AI models</h3>
      <dl className="stat-grid">
        <div title="Training data you can use in a run. Get more under Data.">
          <dt><PixelIcon name="database" size={14} /> Training data</dt>
          <dd>{tbText(game.data)} TB</dd>
        </div>
        <div title="Your smartest model. The average person is 100.">
          <dt><PixelIcon name="brain" size={14} /> Your best model</dt>
          <dd>{best ? iqText(best.score) : "None"}</dd>
        </div>
        <div>
          <dt><PixelIcon name="rocket" size={14} /> Released</dt>
          <dd>{released ? `${released} ${released === 1 ? "model" : "models"}` : "None"}</dd>
        </div>
      </dl>
      {run && (
        <div className="station-run">
          <span className="small">
            {run.kind === "post" ? "Post-training" : "Training"} <strong>{run.name}</strong>: {Math.ceil(run.daysLeft)} days left{effort(game).training <= 0 ? " (paused: no technicians)" : ""}
          </span>
          <Meter value={run.days ? ((run.days - run.daysLeft) / run.days) * 100 : 0} />
        </div>
      )}
      <div className="station-buttons">
        <button id="open-train" className="station-btn" onClick={() => setOpen("train")}>
          <PixelIcon name="train" size={40} />
          <strong>Train a model</strong>
          <span className="muted small">Pretrain a new one, or post-train one you have.</span>
        </button>
        <button id="open-deploy" className="station-btn" onClick={() => setOpen("deploy")}>
          <PixelIcon name="rocket" size={40} />
          <strong>Deploy a model</strong>
          <span className="muted small">
            {game.models.length === 0 ? "No models yet." : `${game.models.length} ${game.models.length === 1 ? "model" : "models"}, ${released} released${inResearch ? `. ${inResearch.name} does research` : ""}.`}
          </span>
        </button>
        <button id="models-info" className="station-btn" onClick={onOpenModels}>
          <PixelIcon name="book" size={40} />
          <strong>Every known model</strong>
          <span className="muted small">Yours, public ones, and what your spies have seen.</span>
        </button>
      </div>
      {open === "train" && <TrainWindow game={game} update={update} onClose={() => setOpen(null)} />}
      {open === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Investors, and the money window. */
function FinanceStation({ game, update, onOpenMoney }: Pick<Props, "game" | "update" | "onOpenMoney">) {
  return (
    <div className="station-cols">
      {!game.incorporated && !INVESTORS_ON ? <FoundCompanySection game={game} update={update} /> : <InvestorsSection game={game} update={update} />}
      <section className="side-card">
        <h3>Cash flow</h3>
        <dl className="stat-grid compact">
          <div><dt><PixelIcon name="coin" size={14} /> Cash</dt><dd>{money(game.cash)}</dd></div>
          <div><dt><PixelIcon name="chart" size={14} /> Valuation</dt><dd>{money(companyValuation(game))}</dd></div>
        </dl>
        {onOpenMoney && (
          <button id="open-money" className="station-btn" onClick={onOpenMoney}>
            <PixelIcon name="chart" size={40} />
            <strong>Where the money goes</strong>
            <span className="muted small">Every model's earnings and every monthly cost.</span>
          </button>
        )}
      </section>
    </div>
  );
}

/** Spies: one button per rival lab, each opening everything you can do to it. */
function SpiesStation({ game, update }: Pick<Props, "game" | "update">) {
  const [ops, setOps] = useState<string | null>(null);
  return (
    <section className="side-card" id="spies">
      <h3>Spies</h3>
      <p className="muted small">
        Send spies after one thing at a time: a lab's plans, its research lab, its data centers or its talent. With Dirty tricks from Reconnaissance, talent can sabotage them.
        Rival labs come after you too: your security stops {pctText(securityDefense(game))} of their sabotage, and catches each of their spies with a {pctText(moleCatchChance(game))} chance a month.
      </p>
      <div className="spy-board">
        {visibleRivals(game).map((r) => {
          const agent = game.agents.find((a) => a.rival === r.id);
          const intel = game.rivalIntel[r.id];
          return (
            <button key={r.id} id={`rival-ops-${r.id}`} className="spy-target" style={{ "--rival": r.color } as React.CSSProperties} onClick={() => setOps(r.id)}>
              <PixelIcon name="tower" size={36} />
              <strong>{r.name}</strong>
              <span className="muted small">
                {agent ? `Agent inside since ${longDate(agent.since)}` : intel ? `Last report ${longDate(intel.date)}` : "Not looked at yet"}
              </span>
              {intel?.evidence && !intel.tipped && <span className="badge-bad">Evidence</span>}
            </button>
          );
        })}
        {visibleRivals(game).length === 0 && <p className="muted small">No rival labs yet.</p>}
      </div>
      {ops && <RivalOpsWindow game={game} update={update} rivalId={ops} onClose={() => setOps(null)} />}
    </section>
  );
}


/** Training data. Nobody gathers it by themselves: every way to get it is a card here, with scraping beside them. */
function DataSection({ game, update }: Pick<Props, "game" | "update">) {
  const team = dataTeamMult(game);
  const icon: Record<string, IconName> = { crawl: "spider", buy: "cart", synthetic: "flask", partner: "handshake" };
  return (
    <section className="side-card" id="data">
      <h3>Data</h3>
      <p className="muted small">
        You have <strong>{tbText(game.data)} TB</strong> of training data. Bigger models need more of it to reach their best. Each source can be used again after a while.
        {team > 1.001 ? ` Your data engineers add ${Math.round((team - 1) * 100)}% to every haul.` : " Data engineers on campus would add to every haul."}
      </p>
      <div className="data-sources">
        {DATA_SOURCES.filter((src) => dataSourceVisible(game, src.id)).map((src) => {
          const why = whyNotGetData(game, src.id);
          return (
            <button key={src.id} id={`data-${src.id}`} className="station-btn data-card" disabled={!!why} title={why ?? src.description} onClick={() => update((g) => getData(g, src.id))}>
              <PixelIcon name={icon[src.id] ?? "database"} size={40} />
              <strong>{src.name}</strong>
              <span className="data-card-gain">+{tbText(dataSourceTb(game, src.id))} TB · {money(dataSourceCost(game, src.id))}</span>
              <span className="muted small">{why ?? src.description}</span>
            </button>
          );
        })}
      </div>
      <div className="op-row">
        <Scraping game={game} update={update} />
      </div>
    </section>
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
        attention your company gets (scrutiny, and approval far from average), the faster they go.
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

/** A federal agent's case: 45 days in which scrutiny must stay under 100. */
function GovCaseSection({ game, update }: Pick<Props, "game" | "update">) {
  const c = game.govCase!;
  const [amount, setAmount] = useState(Math.ceil(c.price / 50_000) * 50_000);
  const who = bestCovert(game);
  const left = caseDaysLeft(game);
  return (
    <section className="side-card case-card" id="gov-case">
      <h3>Federal case</h3>
      <p className="small">
        Special Agent <strong>{c.agent}</strong> is investigating {game.companyName}. If your scrutiny reaches {SEIZE_SCRUTINY} before the case closes, the government seizes everything and the game is over.
      </p>
      <p className="small">
        Scrutiny <strong>{Math.round(game.scrutiny)}</strong> of {SEIZE_SCRUTINY} · <strong>{left}</strong> of {CASE_DAYS} days left. Scrutiny doesn't fade while the case is open, and any harm adds to it. Get to the end and the case closes, and your scrutiny goes back to 0.
      </p>
      <Meter value={game.scrutiny} danger />
      <Meter value={((CASE_DAYS - left) / CASE_DAYS) * 100} />
      <div className="op-row">
        <Action id="agent-recon" why={whyNotReconAgent(game)} onClick={() => update(reconAgent)} label={`Look into the agent · ${money(agentReconCost(game))}`}>
          {c.intel
            ? agentIntel(c)
            : `Find out whether they'd take a bribe, and how much.${who ? ` ${eliteName(game, who)} would do it: ${Math.round(covertChance(game, 0.35) * 100)}% chance. ` : " "}If they notice, your scrutiny goes up.`}
        </Action>
        <div className="op-action">
          <label className="small muted" htmlFor="bribe-amount">Offer a bribe</label>
          <input id="bribe-amount" type="number" min={0} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} />
          <button id="bribe" className="hq-btn" disabled={!!whyNotBribe(game, amount)} onClick={() => update((g) => bribeAgent(g, amount))}>
            Offer {money(amount)}
          </button>
          <span className="muted small">If they won't take money, they report it. Offer too little and they say no, and your scrutiny goes up. If they take it, the case closes and scrutiny goes back to 0. Offer too much and it's just gone.</span>
          {whyNotBribe(game, amount) && <span className="why small">{whyNotBribe(game, amount)}</span>}
        </div>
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
            <TalentSlot game={game} update={update} task="recon" label="covert operations" auto />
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

/** The Marketing Center's work: approval, campaigns, smears against other labs, and events. */
function MarketingSection({ game, update }: Pick<Props, "game" | "update">) {
  const fund = fundEventDeal(game);
  return (
    <section className="side-card" id="marketing">
      <h3>Marketing</h3>
      <dl className="stat-grid compact">
        <ApprovalStat game={game} id="approval-info" />
        <ScrutinyStat game={game} id="scrutiny-info" />
        <div title="What investors think you're worth: your best released model or your revenue, whichever is bigger, times approval.">
          <dt>Valuation</dt>
          <dd>{money(companyValuation(game))}</dd>
        </div>
      </dl>
      <p className="muted small">
        Approval decides how many people pick your models over another lab's of the same intelligence: right now ×{approvalTaste(game.approval).toFixed(2)}. Good deeds raise it and
        incidents lower it, and it drifts back toward {Math.round(restingApproval(game))}% on its own.
      </p>

      <h4 className="sub-head">Campaigns</h4>
      <Campaigns game={game} update={update} />

      <h4 className="sub-head">Events</h4>
      <TalentSlot game={game} update={update} task="fundraising" />
      {recruitingOpen(game) && <TalentSlot game={game} update={update} task="recruiting" />}
      <div className="op-row">
        <Action id="event-fund" why={whyNotFundEvent(game)} onClick={() => update(hostFundEvent)} label={`Fundraising event · ${money(fundEventCost(game))}`}>
          {pctText(fundEventChance(game))} chance investors put in about {money(fund.amount)} for {pctText(fund.stake)} of the company. Better with fundraisers and approval.
          Every two months.
        </Action>
        <Action id="event-recruit" why={whyNotRecruitEvent(game)} onClick={() => update(hostRecruitEvent)} label={`Recruiting event · ${money(RECRUIT_EVENT_COST)}`}>
          {pctText(recruitEventChance(game))} chance some talent wants to talk afterwards. Better with recruiters and approval. Once a month.
        </Action>
      </div>
    </section>
  );
}
