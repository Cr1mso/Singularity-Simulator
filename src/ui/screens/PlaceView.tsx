import { CHIP_GENS, chipGenAt, ENVY, GSM } from "../../content/chips";
import { GOVERNMENTS, SEIZE_IQ } from "../../content/governments";
import { agentVisitChance, chipPrice, hasSeizableModel, seizureChance, type GameState } from "../../engine/game";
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
            Chance agents visit {game.companyName} this month: <strong>{Math.round(agentVisitChance(game) * 100)}%</strong>. Your scrutiny is{" "}
            {game.scrutiny}.{" "}
            {hasSeizableModel(game) ? (
              <span className="why">
                You have a model over {SEIZE_IQ}. If agents visit, there's a {Math.round(seizureChance(game) * 100)}% chance they find it and seize the lab.
                Security work lowers it.
              </span>
            ) : (
              <>If you ever have a model at {SEIZE_IQ} or more, a visit could end the game.</>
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
