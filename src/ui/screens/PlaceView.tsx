import { CHIP_GENS, chipGenAt, ENVY, GSM } from "../../content/chips";
import { GOVERNMENTS } from "../../content/governments";
import { agentVisitChance, chipPrice, type GameState } from "../../engine/game";
import { useState } from "react";
import { flops, money } from "../format";

export type PlaceId = "envy" | "gsm" | "us" | "china";

/** A short page for a place on the map that isn't a lab: Envy, GSM and the two governments. */
export function PlaceView({ id, game, onBack }: { id: PlaceId; game: GameState; onBack: () => void }) {
  const gen = chipGenAt(game.date);
  const chip = CHIP_GENS[gen];
  const nextChip = CHIP_GENS[gen + 1];
  const [chipsOpen, setChipsOpen] = useState(false);
  const gov = GOVERNMENTS.find((g) => g.id === id);
  const head =
    id === "envy"
      ? { where: ENVY.hq.city, name: ENVY.name, desc: ENVY.description }
      : id === "gsm"
        ? { where: GSM.hq.city, name: GSM.longName, desc: GSM.description }
        : { where: gov!.seat.name, name: gov!.name, desc: gov!.description };
  return (
    <div className="rival place">
      <header className="rival-head">
        <button className="link-btn" onClick={onBack}>
          ← World map
        </button>
        <p className="eyebrow">{head.where}</p>
        <h2>{head.name}</h2>
        <p className="rival-desc">{head.desc}</p>
        {id === "envy" && (
          <p className="rival-model">
            Newest chip: <strong>{chip.name}</strong>, {chip.tflops.toLocaleString()} teraflops, {money(chipPrice(game))} each. About{" "}
            {Math.floor(game.chipsLeft).toLocaleString()} left on the open market until the next launch.
          </p>
        )}
        {id === "envy" && (
          <p className="rival-model">
            {nextChip ? (
              <>
                Next chip: expected around <strong>{monthYear(nextChip.released)}</strong>, in about {monthsUntil(game.date, nextChip.released)}.
              </>
            ) : (
              "No new chip is planned."
            )}
          </p>
        )}
        {id === "envy" && (
          <div className="btn-row">
            <button id="envy-chips" className="hq-btn" onClick={() => setChipsOpen(true)}>Every chip so far</button>
          </div>
        )}
        {chipsOpen && <ChipHistory game={game} onClose={() => setChipsOpen(false)} />}
        {id === "gsm" && (
          <p className="rival-model">
            {game.eventsFired.includes("greenland")
              ? "Occupied. GSM's plants are in Chinese hands, and chip supply has collapsed."
              : "Running at full capacity. Every Envy chip in the world comes from here."}
          </p>
        )}
        {id === "us" && (
          <p className="rival-model">
            {game.govCase ? (
              <span className="why">Special Agent {game.govCase.agent} has a case against {game.companyName}: {Math.round(game.govCase.progress)}%. At 100% they seize everything.</span>
            ) : (
              <>
                Chance an agent opens a case on {game.companyName} this month: <strong>{Math.round(agentVisitChance(game) * 100)}%</strong>. Your scrutiny is{" "}
                {Math.round(game.scrutiny)}; nothing happens under 30. Lobbying (in Operations) lowers it.
              </>
            )}
          </p>
        )}
        {id === "china" && (
          <p className="rival-model">
            {game.eventsFired.includes("greenland") ? "China has taken Greenland, and GSM with it." : "Watching. Beijing backs Farseek and keeps an eye on Greenland."}
          </p>
        )}
      </header>
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthYear = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** Roughly how long until a date: "2 weeks", "5 months", "a year". */
function monthsUntil(from: string, to: string): string {
  const days = Math.max(0, (Date.parse(to) - Date.parse(from)) / 86_400_000);
  if (days < 45) return `${Math.max(1, Math.round(days / 7))} ${Math.round(days / 7) === 1 ? "week" : "weeks"}`;
  const months = Math.round(days / 30.4);
  return months === 12 ? "a year" : `${months} months`;
}

/** Every chip Envy has launched up to today: its speed, and what it sold for at launch. */
function ChipHistory({ game, onClose }: { game: GameState; onClose: () => void }) {
  const out = CHIP_GENS.filter((c) => c.released <= game.date).reverse();
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal money-panel" role="dialog" aria-modal="true" aria-labelledby="chips-title">
        <h2 id="chips-title">Envy's chips</h2>
        <table className="tbl">
          <thead>
            <tr><th>Chip</th><th>Released</th><th>Compute each</th><th>Launch price</th></tr>
          </thead>
          <tbody>
            {out.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td className="muted small">{monthYear(c.released)}</td>
                <td className="mono">{flops(c.power)}</td>
                <td className="mono">{money(c.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button id="chips-close" className="primary-btn" autoFocus onClick={onClose}>Close</button>
      </section>
    </div>
  );
}
