import { useState } from "react";
import { changeScrape, dataStaff, eliteName, scrapeFactors, scrapeLeads, startScrape, stopScrape, taskSkill, whyNotScrape, type GameState } from "../../engine/game";

type Update = (fn: (g: GameState) => GameState) => void;

const tb = (n: number) => (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));

/** What a scrape brings in, and what that's made of. */
function Factors({ game, lead, staff }: { game: GameState; lead: string; staff: number }) {
  const f = scrapeFactors(game, { lead, staff });
  return (
    <div className="campaign-factors small">
      <span>
        <strong className="campaign-mult">+{tb(f.tbPerDay)} TB</strong> a day (about {tb(f.tbPerDay * 30)} TB a month)
      </span>
      <ul className="muted">
        <li>Talent ×{f.talent.toFixed(2)}</li>
        <li>Data engineers ×{f.team.toFixed(2)}</li>
        <li>Skills ×{f.skills.toFixed(2)}</li>
      </ul>
      <span className="muted">Base this year: {tb(f.base)} TB a day.</span>
    </div>
  );
}

/** Data scraping: a talent and some data engineers, bringing in data every day until you stop it. */
export function Scraping({ game, update }: { game: GameState; update: Update }) {
  const c = game.scrape;
  const engineers = dataStaff(game);
  const leads = scrapeLeads(game);
  const [lead, setLead] = useState("");
  const [staff, setStaff] = useState(c?.staff ?? 0);
  const pickStaff = Math.min(staff, engineers);
  if (c) {
    const changed = pickStaff !== c.staff;
    return (
      <div className="op-action campaign-card is-running" id="scraping">
        <strong className="small">Data scraping</strong>
        <span className="muted small">
          Running · led by {eliteName(game, c.lead)} with {c.staff} data {c.staff === 1 ? "engineer" : "engineers"}
        </span>
        <Factors game={game} lead={c.lead} staff={c.staff} />
        <label className="small campaign-field">
          Data engineers{" "}
          <input type="number" min={0} max={engineers} value={pickStaff || ""} placeholder="0" onChange={(e) => setStaff(Math.max(0, Math.min(engineers, Math.floor(Number(e.target.value) || 0))))} aria-label="Data engineers on it" />
          <span className="muted"> of {engineers}</span>
        </label>
        <div className="campaign-buttons">
          <button className="hq-btn" disabled={!changed} onClick={() => update((g) => changeScrape(g, pickStaff))}>
            Apply
          </button>
          <button className="hq-btn" onClick={() => update((g) => stopScrape(g))}>
            Stop
          </button>
        </div>
      </div>
    );
  }
  const pickLead = leads.includes(lead) ? lead : leads[0] ?? "";
  const plan = { lead: pickLead, staff: pickStaff };
  const why = whyNotScrape(game, plan);
  return (
    <div className="op-action campaign-card" id="scraping">
      <strong className="small">Data scraping</strong>
      <span className="muted small">
        A talent who can do data engineering writes scrapers for the corners of the web the big crawls miss, with data engineers to help. It brings in data every day until you stop it.
      </span>
      <label className="small campaign-field">
        Led by{" "}
        <select className="assign-select" value={pickLead} onChange={(e) => setLead(e.target.value)} disabled={!leads.length} aria-label="Who runs the scraping">
          {leads.length === 0 && <option value="">nobody who can</option>}
          {leads.map((id) => (
            <option key={id} value={id}>
              {eliteName(game, id)} · data {taskSkill(game, id, "data").toFixed(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="small campaign-field">
        Data engineers{" "}
        <input type="number" min={0} max={engineers} value={pickStaff || ""} placeholder="0" onChange={(e) => setStaff(Math.max(0, Math.min(engineers, Math.floor(Number(e.target.value) || 0))))} aria-label="Data engineers on it" />
        <span className="muted"> of {engineers}</span>
      </label>
      {pickLead && <Factors game={game} lead={pickLead} staff={pickStaff} />}
      <button className="hq-btn" disabled={!!why} onClick={() => update((g) => startScrape(g, plan))}>
        Start scraping
      </button>
      {why && <span className="why small">{why}</span>}
    </div>
  );
}
