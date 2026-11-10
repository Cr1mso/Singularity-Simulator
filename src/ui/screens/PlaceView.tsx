import { CHIP_GENS, chipGenAt, ENVY, GSM } from "../../content/chips";
import { GOVERNMENTS } from "../../content/governments";
import { agentVisitChance, chipPrice, type GameState } from "../../engine/game";
import { money } from "../format";

export type PlaceId = "envy" | "gsm" | "us" | "china";

/** A short page for a place on the map that isn't a lab: Envy, GSM and the two governments. */
export function PlaceView({ id, game, onBack }: { id: PlaceId; game: GameState; onBack: () => void }) {
  const chip = CHIP_GENS[chipGenAt(game.date)];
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
                {Math.round(game.scrutiny)}; nothing happens under 20.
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
