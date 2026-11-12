import { useState } from "react";
import {
  CAMPAIGN_KINDS,
  CAMPAIGNS,
  BUDGET_STEPS,
  campaignBudgets,
  campaignLanding,
  campaignLeads,
  eliteName,
  expectedShare,
  freeMarketingStaff,
  marketingOpen,
  marketingStaff,
  pctText,
  smearCaughtChance,
  startCampaign,
  taskSkill,
  visibleRivals,
  whyNotCampaign,
  whyNotMarketing,
  type CampaignKind,
  type GameState,
} from "../../engine/game";
import { RIVAL_BY_ID } from "../../content/rivals";
import { money } from "../format";
import { Meter } from "./OpAction";

type Update = (fn: (g: GameState) => GameState) => void;

const BUDGET_NAMES = ["Shoestring", "Modest", "Serious", "Big", "Massive"];

/** Your campaigns, one card per kind, and what the rival labs are running against you. */
export function Campaigns({ game, update }: { game: GameState; update: Update }) {
  const leads = campaignLeads(game);
  const running = game.campaigns.length;
  return (
    <>
      <p className="muted small">
        Each campaign runs for a month, led by one of your marketing talent ({leads.length} free) with marketing employees ({freeMarketingStaff(game)} of {marketingStaff(game)} free) and a budget.
        What it does depends on its share of the voice: everyone else talking about AI, and every rival campaign of the same kind, drown it out.
      </p>
      <div className="op-row">
        {CAMPAIGN_KINDS.map((k) => (
          <CampaignCard key={k} kind={k} game={game} update={update} />
        ))}
      </div>
      {running === 0 && leads.length === 0 && <p className="why small">You need talent who can do marketing to run a campaign.</p>}
      <RivalCampaigns game={game} />
    </>
  );
}

function CampaignCard({ kind, game, update }: { kind: CampaignKind; game: GameState; update: Update }) {
  const leads = campaignLeads(game);
  const budgets = campaignBudgets(game);
  const released = game.models.filter((m) => m.released && m.serving > 0);
  const rivals = visibleRivals(game);
  const [lead, setLead] = useState("");
  const [staff, setStaff] = useState(0);
  const [step, setStep] = useState(1);
  const [model, setModel] = useState<number | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const def = CAMPAIGNS[kind];
  const c = game.campaigns.find((x) => x.kind === kind);
  if (c)
    return (
      <div className="op-action campaign-card" id={`campaign-${kind}`}>
        <strong className="small">
          {def.name}
          {c.modelId !== undefined ? ` for ${game.models.find((m) => m.id === c.modelId)?.name ?? "a model"}` : ""}
          {c.target ? ` against ${RIVAL_BY_ID[c.target]?.name ?? "a rival"}` : ""}
        </strong>
        <span className="muted small">
          {eliteName(game, c.lead)} with {c.staff} {c.staff === 1 ? "employee" : "employees"} · {money(c.budget)} · {c.daysLeft} days left, {campaignLanding(c)}.
        </span>
        <span className="small">Share of the voice: <strong>{pctText(c.share)}</strong></span>
        <Meter value={c.days - c.daysLeft} max={c.days} />
      </div>
    );
  if (!marketingOpen(game, kind))
    return (
      <div className="op-action campaign-card">
        <strong className="small">{def.name}</strong>
        <span className="why small">{whyNotMarketing(game, kind)}</span>
      </div>
    );
  const pickLead = leads.includes(lead) ? lead : leads[0] ?? "";
  const free = freeMarketingStaff(game);
  const pickStaff = Math.min(staff, free);
  const budget = budgets[step];
  const modelId = kind === "ad" ? (released.some((m) => m.id === model) ? model! : released[0]?.id) : undefined;
  const rivalId = kind === "smear" ? (rivals.some((r) => r.id === target) ? target! : rivals[0]?.id) : undefined;
  const plan = { lead: pickLead, staff: pickStaff, budget, modelId, target: rivalId };
  const why = whyNotCampaign(game, kind, plan);
  const share = pickLead ? expectedShare(game, kind, pickLead, pickStaff, budget, rivalId) : 0;
  return (
    <div className="op-action campaign-card" id={`campaign-${kind}`}>
      <strong className="small">{def.name}</strong>
      <span className="muted small">{def.description}</span>
      <label className="small campaign-field">
        Led by{" "}
        <select className="assign-select" value={pickLead} onChange={(e) => setLead(e.target.value)} disabled={!leads.length} aria-label={`Who runs the ${def.name.toLowerCase()}`}>
          {leads.length === 0 && <option value="">nobody free</option>}
          {leads.map((id) => (
            <option key={id} value={id}>
              {eliteName(game, id)} · marketing {taskSkill(game, id, "pr").toFixed(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="small campaign-field">
        Employees{" "}
        <input type="number" min={0} max={free} value={pickStaff} onChange={(e) => setStaff(Math.max(0, Math.min(free, Math.floor(Number(e.target.value) || 0))))} aria-label="Marketing employees on it" />
        <span className="muted"> of {free}</span>
      </label>
      <label className="small campaign-field">
        Budget{" "}
        <select className="assign-select" value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Budget">
          {budgets.map((b, i) => (
            <option key={BUDGET_STEPS[i]} value={i}>
              {BUDGET_NAMES[i]} · {money(b)}
            </option>
          ))}
        </select>
      </label>
      {kind === "ad" && released.length > 0 && (
        <select className="assign-select" aria-label="Model to advertise" value={modelId} onChange={(e) => setModel(Number(e.target.value))}>
          {released.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      )}
      {kind === "smear" && rivals.length > 0 && (
        <select className="assign-select" aria-label="Rival lab to smear" value={rivalId} onChange={(e) => setTarget(e.target.value)}>
          {rivals.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      )}
      {pickLead && (
        <span className="small">
          Expected share of the voice: <strong>{pctText(share)}</strong>
          {kind === "smear" ? ` · ${pctText(smearCaughtChance(game))} chance it's traced to you` : ""}
        </span>
      )}
      <button className="hq-btn" disabled={!!why} onClick={() => update((g) => startCampaign(g, kind, plan))}>
        Start · {money(budget)}
      </button>
      {why && <span className="why small">{why}</span>}
    </div>
  );
}

/** What the rival labs are running right now. */
function RivalCampaigns({ game }: { game: GameState }) {
  const list = game.rivalCampaigns ?? [];
  if (!list.length) return <p className="muted small">No rival lab is running a campaign right now.</p>;
  return (
    <div className="rival-campaigns">
      <h4 className="sub-head">Rival campaigns</h4>
      <ul className="small">
        {list.map((rc, i) => (
          <li key={`${rc.rival}-${rc.kind}-${i}`} className={rc.kind === "smear" ? "why" : undefined}>
            {RIVAL_BY_ID[rc.rival]?.name ?? rc.rival}: {rc.kind === "smear" ? "a smear campaign against you" : CAMPAIGNS[rc.kind].name.toLowerCase()} · {pctText(rc.share)} of the voice · {rc.daysLeft} days left
          </li>
        ))}
      </ul>
    </div>
  );
}
