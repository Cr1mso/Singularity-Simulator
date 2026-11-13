import { useState } from "react";
import {
  CAMPAIGN_KINDS,
  CAMPAIGN_STRENGTH,
  CAMPAIGNS,
  BUDGET_STEPS,
  campaignBudgets,
  campaignFactors,
  campaignLeads,
  changeCampaign,
  eliteName,
  freeMarketingStaff,
  marketingOpen,
  marketingStaff,
  pctText,
  smearCaughtChance,
  smearedMult,
  smearTargets,
  startCampaign,
  stopCampaign,
  taskSkill,
  whyNotCampaign,
  whyNotChangeCampaign,
  whyNotMarketing,
  type Campaign,
  type CampaignFactors,
  type CampaignKind,
  type GameState,
} from "../../engine/game";
import { RIVAL_BY_ID } from "../../content/rivals";
import { money } from "../format";

type Update = (fn: (g: GameState) => GameState) => void;

const BUDGET_NAMES = ["Shoestring", "Modest", "Standard", "Big", "Massive"];

/** Your campaigns, one card per kind, and the smears other labs are running against you. */
export function Campaigns({ game, update }: { game: GameState; update: Update }) {
  const leads = campaignLeads(game);
  const running = game.campaigns.length;
  return (
    <>
      <p className="muted small">
        A campaign runs until you stop it, led by one of your marketing talent ({leads.length} free) with PR agents ({freeMarketingStaff(game)} of {marketingStaff(game)} free) and a
        monthly budget, paid a day at a time. Its multiplier is talent × PR agents × skills × money, where money is the budget against the valuation of the company it works on: yours,
        or the target's for a smear.
      </p>
      <div className="op-row">
        {CAMPAIGN_KINDS.map((k) => (
          <CampaignCard key={k} kind={k} game={game} update={update} />
        ))}
      </div>
      {running === 0 && leads.length === 0 && <p className="why small">You need talent who can do marketing to run a campaign.</p>}
      <SmearsOnYou game={game} />
    </>
  );
}

/** A campaign's multiplier and what it's made of. */
function Factors({ kind, f, budget }: { kind: CampaignKind; f: CampaignFactors; budget: number }) {
  return (
    <div className="campaign-factors small">
      <span>
        <strong className="campaign-mult">×{f.mult.toFixed(2)}</strong> {CAMPAIGNS[kind].effect}
      </span>
      <ul className="muted">
        <li>Talent ×{f.talent.toFixed(2)}</li>
        <li>PR agents ×{f.team.toFixed(2)}</li>
        <li>Skills ×{f.skills.toFixed(2)}</li>
        <li>
          Money ×{f.money.toFixed(2)} ({money(budget)} a month; {money(f.reference)} gives ×1)
        </li>
      </ul>
      <span className="muted">
        Power {f.power.toFixed(2)}, so ×(1 + {CAMPAIGN_STRENGTH[kind] === 1 ? "" : `${CAMPAIGN_STRENGTH[kind]} × `}
        {f.power.toFixed(2)}).
      </span>
    </div>
  );
}

function targetName(game: GameState, id?: string): string {
  return smearTargets(game).find((t) => t.id === id)?.name ?? (id ? RIVAL_BY_ID[id]?.name : undefined) ?? "a lab";
}

function CampaignCard({ kind, game, update }: { kind: CampaignKind; game: GameState; update: Update }) {
  const def = CAMPAIGNS[kind];
  const c = game.campaigns.find((x) => x.kind === kind);
  if (c) return <RunningCampaign key={`${kind}-${c.since}`} c={c} game={game} update={update} />;
  if (!marketingOpen(game, kind))
    return (
      <div className="op-action campaign-card">
        <strong className="small">{def.name}</strong>
        <span className="muted small">{def.description}</span>
        <span className="why small">{whyNotMarketing(game, kind)}</span>
      </div>
    );
  return <NewCampaign kind={kind} game={game} update={update} />;
}

function NewCampaign({ kind, game, update }: { kind: CampaignKind; game: GameState; update: Update }) {
  const leads = campaignLeads(game);
  const released = game.models.filter((m) => m.released && m.serving > 0);
  const targets = smearTargets(game);
  const [lead, setLead] = useState("");
  const [staff, setStaff] = useState(0);
  const [step, setStep] = useState(2);
  const [model, setModel] = useState<number | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const def = CAMPAIGNS[kind];
  const pickLead = leads.includes(lead) ? lead : leads[0] ?? "";
  const free = freeMarketingStaff(game);
  const pickStaff = Math.min(staff, free);
  const modelId = kind === "ad" ? (released.some((m) => m.id === model) ? model! : released[0]?.id) : undefined;
  const targetId = kind === "smear" ? (targets.some((t) => t.id === target) ? target! : targets[0]?.id) : undefined;
  const budgets = campaignBudgets(game, kind, targetId);
  const budget = budgets[step];
  const plan = { lead: pickLead, staff: pickStaff, budget, modelId, target: targetId };
  const why = whyNotCampaign(game, kind, plan);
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
        PR agents{" "}
        <input type="number" min={0} max={free} value={pickStaff} onChange={(e) => setStaff(Math.max(0, Math.min(free, Math.floor(Number(e.target.value) || 0))))} aria-label="PR agents on it" />
        <span className="muted"> of {free}</span>
      </label>
      {kind === "smear" && targets.length > 0 && (
        <label className="small campaign-field">
          Against{" "}
          <select className="assign-select" aria-label="Lab to smear" value={targetId} onChange={(e) => setTarget(e.target.value)}>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
      )}
      {kind === "ad" && released.length > 0 && (
        <label className="small campaign-field">
          Selling{" "}
          <select className="assign-select" aria-label="Model to advertise" value={modelId} onChange={(e) => setModel(Number(e.target.value))}>
            {released.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
      )}
      <BudgetPick budgets={budgets} step={step} setStep={setStep} />
      {pickLead && <Factors kind={kind} f={campaignFactors(game, kind, plan)} budget={budget} />}
      {kind === "smear" && pickLead && <span className="muted small">{pctText(smearCaughtChance(game))} chance a month it's traced to you.</span>}
      <button className="hq-btn" disabled={!!why} onClick={() => update((g) => startCampaign(g, kind, plan))}>
        Start · {money(budget)} a month
      </button>
      {why && <span className="why small">{why}</span>}
    </div>
  );
}

function BudgetPick({ budgets, step, setStep }: { budgets: number[]; step: number; setStep: (n: number) => void }) {
  return (
    <label className="small campaign-field">
      Budget{" "}
      <select className="assign-select" value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Monthly budget">
        {budgets.map((b, i) => (
          <option key={BUDGET_STEPS[i]} value={i}>
            {BUDGET_NAMES[i]} · {money(b)} a month
          </option>
        ))}
      </select>
    </label>
  );
}

function RunningCampaign({ c, game, update }: { c: Campaign; game: GameState; update: Update }) {
  const def = CAMPAIGNS[c.kind];
  const budgets = campaignBudgets(game, c.kind, c.target);
  const nearest = budgets.reduce((best, b, i) => (Math.abs(b - c.budget) < Math.abs(budgets[best] - c.budget) ? i : best), 0);
  const [step, setStep] = useState(nearest);
  const [staff, setStaff] = useState(c.staff);
  const max = c.staff + freeMarketingStaff(game);
  const pickStaff = Math.min(staff, max);
  const budget = budgets[step];
  const changed = pickStaff !== c.staff || budget !== c.budget;
  const why = whyNotChangeCampaign(game, c.kind, pickStaff, budget);
  return (
    <div className="op-action campaign-card is-running" id={`campaign-${c.kind}`}>
      <strong className="small">
        {def.name}
        {c.modelId !== undefined ? ` for ${game.models.find((m) => m.id === c.modelId)?.name ?? "a model"}` : ""}
        {c.target ? ` against ${targetName(game, c.target)}` : ""}
      </strong>
      <span className="muted small">
        Running · led by {eliteName(game, c.lead)} with {c.staff} PR {c.staff === 1 ? "agent" : "agents"} · {money(c.budget)} a month
      </span>
      <Factors kind={c.kind} f={campaignFactors(game, c.kind, c)} budget={c.budget} />
      {c.kind === "smear" && <span className="muted small">{pctText(smearCaughtChance(game))} chance a month it's traced to you.</span>}
      <label className="small campaign-field">
        PR agents{" "}
        <input type="number" min={0} max={max} value={pickStaff} onChange={(e) => setStaff(Math.max(0, Math.min(max, Math.floor(Number(e.target.value) || 0))))} aria-label="PR agents on it" />
        <span className="muted"> of {max}</span>
      </label>
      <BudgetPick budgets={budgets} step={step} setStep={setStep} />
      {changed && (
        <span className="small">
          With these: <strong>×{campaignFactors(game, c.kind, { ...c, staff: pickStaff, budget }).mult.toFixed(2)}</strong>
        </span>
      )}
      <div className="campaign-buttons">
        <button className="hq-btn" disabled={!changed || !!why} onClick={() => update((g) => changeCampaign(g, c.kind, pickStaff, budget))}>
          Apply
        </button>
        <button className="hq-btn" onClick={() => update((g) => stopCampaign(g, c.kind))}>
          Stop
        </button>
      </div>
    </div>
  );
}

/** Smear campaigns other labs are running against you, and what they do to your incidents. */
function SmearsOnYou({ game }: { game: GameState }) {
  const mult = smearedMult(game);
  const rivals = (game.rivalCampaigns ?? []).filter((rc) => rc.kind === "smear");
  if (mult <= 1.001) return <p className="muted small">Nobody is running a smear campaign against you right now.</p>;
  return (
    <div className="rival-campaigns">
      <h4 className="sub-head">Smears against you</h4>
      <p className="why small">Your incidents happen ×{mult.toFixed(2)} as often while they run.</p>
      {rivals.length > 0 && (
        <ul className="small">
          {rivals.map((rc, i) => (
            <li key={`${rc.rival}-${i}`}>
              {RIVAL_BY_ID[rc.rival]?.name ?? rc.rival}: ×{(1 + CAMPAIGN_STRENGTH.smear * rc.power).toFixed(2)} · {rc.daysLeft} days left
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
