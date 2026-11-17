import type React from "react";
import { TALENT_ON } from "../../content/elites";
import type { Rival } from "../../content/rivals";
import { ascendDate, iqText, IVAN_LAB, ivanChance, poach, poachChance, poachCost, rivalModel, whyNotPoach, type GameState } from "../../engine/game";
import { longDate, money } from "../format";
import { Campus } from "../components/Campus";
import { hashText } from "../components/campusArt";
import { rivalPlots, storyHqDesigns } from "../campusPlots";

export function RivalView({ rival, game, update, onBack }: { rival: Rival; game: GameState; update: (fn: (g: GameState) => GameState) => void; onBack: () => void }) {
  const why = whyNotPoach(game, rival.id);
  const { cols, rows, plots, rects } = rivalPlots(rival, storyHqDesigns(game)[rival.id]);
  const buildings = plots.filter((p) => p.kind === "building").length;
  const model = rivalModel(game, rival);
  return (
    <div className="rival">
      <header className="rival-head" style={{ "--rival": rival.color } as React.CSSProperties}>
        <button className="link-btn" onClick={onBack}>
          ← World map
        </button>
        <p className="eyebrow">
          {rival.hq.city} · {rival.parent ? `Owned by ${rival.parent}` : "Independent"} · {buildings} buildings
        </p>
        <h2>{rival.name}</h2>
        <p className="rival-tag">{rival.tagline}</p>
        <p className="rival-desc">{rival.description}</p>
        <p className="rival-model">
          {model.score > 0 ? (
            <>
              Best model: <strong>{model.name}</strong> · intelligence <span className="mono">{iqText(model.score)}</span>
            </>
          ) : (
            "Nothing released yet."
          )}
        </p>
        {rival.founder && <p className="rival-model">Led by <strong>{rival.founder}</strong></p>}
        {rival.id === game.race.lead && (
          <p className="rival-model">
            {game.date < game.race.siDate ? (
              <>The lab you're racing. AGI is intelligence 150; when its AI ascends at 1,000,000, you lose.</>
            ) : (
              <>
                It has an AGI that is improving itself. It ascends on about <strong>{longDate(ascendDate(game))}</strong> unless you get there first.
              </>
            )}
          </p>
        )}
        <div className="poach">
          <button id="poach" className="hq-btn" disabled={!!why} onClick={() => update((g) => poach(g, rival.id))}>
            Try to poach · {money(poachCost(game, rival))}
          </button>
          <span className="muted small">
            {rival.id === IVAN_LAB && !TALENT_ON
              ? "Nobody at Bastion ever leaves. You pay either way."
              : rival.id === IVAN_LAB
              ? game.elites.includes("ivan")
                ? "Ivan already works for you. Nobody else here will leave him."
                : `${Math.round(ivanChance(game, rival.id) * 100)}% chance Ivan Sevinchi takes your call. He's the best researcher alive, and he left the last company over safety. Nobody else here will leave him. You pay either way.`
              : `${Math.round(poachChance(game) * 100)}% chance someone bites: a rare employee${TALENT_ON ? ", or sometimes talent" : ""}. You pay either way.`}
          </span>
          {why && <span className="why small">{why}</span>}
        </div>
      </header>
      <div className="campus-frame">
        <Campus cols={cols} rows={rows} plots={plots} rects={rects} label={`${rival.name} campus`} seed={hashText(rival.id)} accent={rival.color} />
      </div>
    </div>
  );
}
