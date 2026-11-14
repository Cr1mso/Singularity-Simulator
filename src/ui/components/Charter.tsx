import { DOCTRINES, type Doctrine } from "../../content/algorithms";
import { ALLY_ON, BEATS, CHARTER_CHANGE_APPROVAL, CHARTER_CHANGE_DAYS, DOCTRINE_DEFS, forbiddenPair, OFF_CHARTER_COST, OFF_CHARTER_TIER } from "../../content/doctrines";
import type { GameState } from "../../engine/game";
import { setCharter, whyNotCharter } from "../../engine/strategy";

type Props = { game: GameState; doctrine: Doctrine; update: (fn: (g: GameState) => GameState) => void };

/** Who a doctrine loses to: the two that beat it. */
function losesTo(d: Doctrine): Doctrine[] {
  return DOCTRINES.filter((x) => BEATS[x].includes(d));
}

/** The top of a doctrine's Skills page: what the strategy is, how it wins, and the charter buttons. */
export function CharterPanel({ game, doctrine, update }: Props) {
  const def = DOCTRINE_DEFS[doctrine];
  const c = game.strat.charter;
  const change = game.strat.charterChange;
  const role = c?.main === doctrine ? "main" : c?.ally === doctrine ? "ally" : null;
  const names = (ds: Doctrine[]) => ds.map((d) => DOCTRINE_DEFS[d].strategy).join(" and ");
  // adopting as main keeps the ally when the pair is allowed; as ally, it joins your main
  const asMain: [Doctrine, Doctrine | null] = [doctrine, c?.ally && c.ally !== doctrine && !forbiddenPair(doctrine, c.ally) ? c.ally : c?.main && c.main !== doctrine && !forbiddenPair(doctrine, c.main) ? c.main : null];
  const asAlly: [Doctrine, Doctrine | null] | null = c && c.main !== doctrine ? [c.main, doctrine] : null;
  const whyMain = whyNotCharter(game, ...asMain);
  const whyAlly = asAlly ? whyNotCharter(game, ...asAlly) : "Pick a main doctrine first.";
  const cost = c ? ` · ${CHARTER_CHANGE_DAYS} days, approval −${CHARTER_CHANGE_APPROVAL}` : "";
  return (
    <div className="charter-panel side-card" style={{ borderLeftColor: def.color }}>
      <div className="charter-head">
        <h3>
          {def.strategy}: {def.name}
          {role && <span className={`charter-tag is-${role}`}>{role === "main" ? "Your main doctrine" : "Your ally"}</span>}
        </h3>
        <p className="small">{def.pitch}</p>
      </div>
      <p className="small"><strong>Wins:</strong> {def.victory}</p>
      <p className="small"><strong>Beats</strong> {names(BEATS[doctrine])}; <strong>loses to</strong> {names(losesTo(doctrine))}.</p>
      <p className="small muted"><strong>Weakness:</strong> {def.weakness}</p>
      <p className="small muted">
        {c
          ? role
            ? "Every tier of this tree is open to you."
            : `Outside your charter: skills cost ${OFF_CHARTER_COST}× and stop at tier ${OFF_CHARTER_TIER}.`
          : `You have no charter yet: every doctrine's first ${OFF_CHARTER_TIER} tiers are open at the normal price. A charter opens tiers 3 and 4 of its doctrines.`}
      </p>
      {change && <p className="small warn-note">Your charter becomes {DOCTRINE_DEFS[change.to.main].name}{change.to.ally ? ` with ${DOCTRINE_DEFS[change.to.ally].name}` : ""} on {change.done}.</p>}
      {role !== "main" && (
        <div className="charter-actions">
          <button className="hq-btn" disabled={!!whyMain} onClick={() => update((g) => setCharter(g, ...asMain))}>
            Make it your main doctrine{asMain[1] ? ` (ally: ${DOCTRINE_DEFS[asMain[1]].name})` : ""}{cost}
          </button>
          {ALLY_ON && role !== "ally" && c && (
            <button className="hq-btn" disabled={!!whyAlly} onClick={() => asAlly && update((g) => setCharter(g, ...asAlly))}>
              Make it your ally{cost}
            </button>
          )}
          {(whyMain || (c && role !== "ally" && whyAlly)) && <span className="why small">{whyMain ?? whyAlly}</span>}
        </div>
      )}
    </div>
  );
}
