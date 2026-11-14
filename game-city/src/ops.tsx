// Every operation lives in a building. A Research Lab trains models, a Data Lab gets data, the
// Marketing Center runs campaigns, and so on. Until you've built one, its work runs out of
// headquarters, so nothing in the game is ever out of reach.
import { GovernmentSection, LabsSection, MarketsSection } from "../../src/ui/screens/StrategySections";
import { labTargets } from "../../src/engine/strategy";
import type React from "react";
import { useState, type ReactElement } from "react";
import { BUILDINGS, isHq, type BuildingType } from "../../src/content/buildings";
import {
  agiOpen,
  AgiSection,
} from "../../src/ui/screens/AgiSection";
import { DeployWindow, TrainWindow } from "../../src/ui/screens/ModelsView";
import { FoundCompanySection, InvestorsSection } from "../../src/ui/screens/FundingView";
import { Leads } from "../../src/ui/components/Executives";
import { ComputeCard } from "../../src/ui/screens/ModelsView";
import {
  bestModel,
  campusCardOpen,
  caseDaysLeft,
  CASE_DAYS,
  effort,
  fieldOpen,
  spiesOpen,
  marketingCenterOpen,
  hqBuilding,
  INVESTORS_ON,
  investigationActive,
  iqText,
  moleCatchChance,
  monthlyCosts,
  pctText,
  securityDefense,
  visibleRivals,
  type GameState,
} from "../../src/engine/game";
import { longDate } from "../../src/ui/format";
import { CampusCard, DataSection, GovCaseSection, MarketingSection, RivalOpsWindow, UniversityCase } from "./panels/Operations";
import { Overview } from "./panels/Facility";
import type { Badge } from "./city/CityView";

export type Update = (fn: (g: GameState) => GameState) => void;

/** A place on the map: a building or a data center. */
export type Place = { building: number } | { farm: number };

export interface OpProps {
  game: GameState;
  update: Update;
  openModels: () => void;
  openPlace: (place: Place) => void;
}

export interface OpDef {
  id: string;
  label: (g: GameState) => string;
  home: (BuildingType | "farm")[] | "hq"; // the buildings it lives in
  show: (g: GameState) => boolean;
  badge?: (g: GameState) => Badge | null;
  render: (p: OpProps) => ReactElement;
}

export const OPS: OpDef[] = [
  {
    id: "campus-card",
    label: () => "Campus card",
    home: "hq",
    show: campusCardOpen,
    badge: () => ({ text: "Campus card", tone: "good" }),
    render: ({ game, update }) => <CampusCard game={game} update={update} />,
  },
  {
    id: "company",
    label: () => (INVESTORS_ON ? "Investors" : "Found a company"),
    home: "hq",
    show: (g) => INVESTORS_ON || !g.incorporated,
    render: ({ game, update }) => (INVESTORS_ON ? <InvestorsSection game={game} update={update} /> : <FoundCompanySection game={game} update={update} />),
  },
  {
    id: "models",
    label: () => "AI models",
    home: ["ml_lab"],
    show: () => true,
    badge: (g) => (g.training ? { text: `${g.training.kind === "post" ? "Post-training" : "Training"} · ${Math.ceil(g.training.daysLeft)}d`, tone: "busy", progress: 1 - g.training.daysLeft / Math.max(1, g.training.days) } : null),
    render: (p) => <ModelsSection {...p} />,
  },
  {
    id: "data",
    label: () => "Data",
    home: ["datacenter"],
    show: () => true,
    badge: (g) => (g.scrape ? { text: "Scraping", tone: "busy" } : null),
    render: ({ game, update }) => <DataSection game={game} update={update} />,
  },
  {
    id: "compute",
    label: () => "Compute",
    home: ["farm"],
    show: () => true,
    render: ({ game, update, openPlace }) => (
      <section className="side-card">
        <h3>Compute and power</h3>
        <ComputeCard game={game} update={update} onOpen={(id) => openPlace(id > 0 ? { building: id } : { farm: -id })} />
      </section>
    ),
  },
  {
    id: "marketing",
    label: () => "Marketing",
    home: ["marketing_pod"],
    show: (g) => marketingCenterOpen(g),
    badge: (g) => (g.campaigns.length ? { text: `${g.campaigns.length} ${g.campaigns.length === 1 ? "campaign" : "campaigns"}`, tone: "info" } : null),
    render: ({ game, update }) => <MarketingSection game={game} update={update} />,
  },
  {
    id: "leads",
    label: (g) => `Leads${g.candidates.length ? ` (${g.candidates.length})` : ""}`,
    home: ["recruiting_office"],
    show: () => true,
    badge: (g) => (g.candidates.length ? { text: `${g.candidates.length} ${g.candidates.length === 1 ? "lead" : "leads"}`, tone: "alert" } : null),
    render: ({ game, update }) => <Leads game={game} update={update} />,
  },
  {
    id: "spies",
    label: () => "Spies",
    home: ["recruiting_office"],
    show: (g) => spiesOpen(g),
    badge: (g) => (g.agents.length ? { text: `${g.agents.length} undercover`, tone: "info" } : null),
    render: (p) => <SpiesSection {...p} />,
  },
  {
    id: "markets",
    label: () => "Markets",
    home: ["marketing_pod"],
    show: (g) => g.models.some((m) => m.released),
    render: ({ game, update }) => <MarketsSection game={game} update={update} />,
  },
  {
    id: "government",
    label: () => "Government",
    home: ["law_office"],
    show: () => true,
    badge: (g) => (g.strat.bills.length ? { text: `${g.strat.bills.length} ${g.strat.bills.length === 1 ? "bill" : "bills"} in Congress`, tone: "info" } : null),
    render: ({ game, update }) => <GovernmentSection game={game} update={update} />,
  },
  {
    id: "labs",
    label: () => "Other labs",
    home: ["recruiting_office"],
    show: (g) => labTargets(g).length > 0,
    render: ({ game, update }) => <LabsSection game={game} update={update} />,
  },
  {
    id: "gov-case",
    label: () => "Federal case",
    home: ["law_office"],
    show: (g) => !!g.govCase,
    badge: (g) => (g.govCase ? { text: `Federal case · ${caseDaysLeft(g)}d`, tone: "alert", progress: 1 - caseDaysLeft(g) / CASE_DAYS } : null),
    render: ({ game, update }) => <GovCaseSection game={game} update={update} />,
  },
  {
    id: "uni-case",
    label: (g) => (g.investigation?.trial ? "Trial" : "Investigation"),
    home: ["law_office"],
    show: investigationActive,
    badge: (g) => ({ text: g.investigation?.trial ? "Trial" : `Investigation ${Math.round(g.investigation?.progress ?? 0)}%`, tone: "alert" }),
    render: ({ game, update }) => <UniversityCase game={game} update={update} />,
  },
  {
    id: "agi",
    label: () => "AGI",
    home: ["alignment_center"],
    show: agiOpen,
    badge: (g) => (g.rsi.length ? { text: "Self-improving", tone: "busy" } : { text: "AGI", tone: "good" }),
    render: ({ game, update }) => <AgiSection game={game} update={update} />,
  },
  {
    id: "books",
    label: () => "Books",
    home: "hq",
    show: () => true,
    render: ({ game, update, openPlace }) => (
      <Overview
        game={game}
        costs={monthlyCosts(game)}
        update={update}
        onOpenSite={(id) => openPlace(id > 0 ? { building: id } : { farm: -id })}
        onOpenHq={() => openPlace({ building: hqBuilding(game).id })}
      />
    ),
  },
];

/** Open buildings of these kinds, main campus first. */
function homesOf(g: GameState, home: (BuildingType | "farm")[]): Place[] {
  const out: Place[] = [];
  for (const b of [...g.buildings].sort((a, b) => (a.campus ?? 0) - (b.campus ?? 0) || a.plot - b.plot))
    if (b.daysLeft === 0 && home.includes(b.type)) out.push({ building: b.id });
  if (home.includes("farm")) for (const f of g.farms) if (f.daysLeft === 0 && f.site === null) out.push({ farm: f.id });
  return out;
}

/** Where an operation is run from right now, and whether that's headquarters standing in. */
export function opHomes(g: GameState, op: OpDef): { places: Place[]; fallback: boolean } {
  const hq: Place = { building: hqBuilding(g).id };
  if (op.home === "hq") return { places: [hq], fallback: false };
  const places = homesOf(g, op.home);
  return places.length ? { places, fallback: false } : { places: [hq], fallback: true };
}

const samePlace = (a: Place, b: Place) => ("building" in a && "building" in b ? a.building === b.building : "farm" in a && "farm" in b ? a.farm === b.farm : false);

/** The operations that run from this place, and which of them are only there until their own building is up. */
export function opsAt(g: GameState, place: Place): { op: OpDef; fallback: boolean }[] {
  return OPS.filter((op) => op.show(g))
    .map((op) => ({ op, ...opHomes(g, op) }))
    .filter((x) => x.places.some((p) => samePlace(p, place)))
    .map(({ op, fallback }) => ({ op, fallback }));
}

/** Badges floating over each place, keyed "b<id>" or "f<id>". Only the first home of each operation gets one. */
export function badgesByPlace(g: GameState): Map<string, Badge[]> {
  const out = new Map<string, Badge[]>();
  for (const op of OPS) {
    if (!op.show(g) || !op.badge) continue;
    const b = op.badge(g);
    if (!b) continue;
    const first = opHomes(g, op).places[0];
    const key = "building" in first ? `b${first.building}` : `f${first.farm}`;
    out.set(key, [...(out.get(key) ?? []), b]);
  }
  return out;
}

/** What the fallback note says: where the work goes once you build its home. */
export function fallbackNote(op: OpDef): string | null {
  if (op.home === "hq") return null;
  const kinds = op.home.map((h) => (h === "farm" ? "data center" : BUILDINGS[h].name)).join(" or ");
  return `You don't have a ${kinds} yet, so this runs out of headquarters. Build one and it moves there.`;
}

export function placeKey(place: Place): string {
  return "building" in place ? `b${place.building}` : `f${place.farm}`;
}

export function isHqPlace(g: GameState, place: Place): boolean {
  if (!("building" in place)) return false;
  const b = g.buildings.find((x) => x.id === place.building);
  return !!b && isHq(b.type);
}

/* ---------------- operations that were sections of the old Operations screen ---------------- */

function ModelsSection({ game, update, openModels }: OpProps) {
  const best = bestModel(game);
  const [open, setOpen] = useState<"train" | "deploy" | null>(null);
  const run = game.training;
  const released = game.models.filter((m) => m.released).length;
  const inResearch = game.models.find((m) => m.id === game.deployedModelId);
  return (
    <section className="side-card" id="ai-models">
      <h3>AI models</h3>
      {open === "train" && <TrainWindow game={game} update={update} onClose={() => setOpen(null)} />}
      {open === "deploy" && <DeployWindow game={game} update={update} onClose={() => setOpen(null)} />}
      <dl className="stat-grid">
        <div title="Training data you can use in a run. Get more at a Data Lab.">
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
        <button id="models-info" className="hq-btn ghost small-btn" onClick={openModels}>Every known model</button>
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
  );
}

function SpiesSection({ game, update }: OpProps) {
  const [ops, setOps] = useState<string | null>(null);
  return (
    <section className="side-card" id="spies">
      <h3>Spies</h3>
      {ops && <RivalOpsWindow game={game} update={update} rivalId={ops} onClose={() => setOps(null)} />}
      <p className="muted small">
        Send spies after one thing at a time: a lab's plans, its research lab, its data centers or its talent. Each lab guards itself better as it grows. With Dirty tricks from
        Covert, talent can sabotage them. An agent undercover may smuggle out research every month, until they're caught.
      </p>
      <p className="muted small">
        Rival labs come after you too, once you have a model out: your security stops {pctText(securityDefense(game))} of their sabotage, and catches each of their spies with a{" "}
        {pctText(moleCatchChance(game))} chance a month.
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
  );
}
