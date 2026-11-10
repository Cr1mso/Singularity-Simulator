import type React from "react";
import { BUILDINGS } from "../../content/buildings";
import type { Rival } from "../../content/rivals";
import { ascendDate, iqText, IVAN_LAB, ivanChance, poach, poachChance, poachCost, rivalModel, whyNotPoach, type GameState } from "../../engine/game";
import { longDate, money } from "../format";
import type { ArtType } from "../components/BuildingArt";
import { Campus, type PlotState } from "../components/Campus";

const EXTRA_NAMES: Record<string, string> = { datacenter: "Data Center", office: "Offices" };

export function RivalView({ rival, game, update, onBack }: { rival: Rival; game: GameState; update: (fn: (g: GameState) => GameState) => void; onBack: () => void }) {
  const why = whyNotPoach(game, rival.id);
  const types: ArtType[] = rival.campus.flatMap((c) => Array.from({ length: c.count }, () => c.type));
  const cols = types.length > 16 ? 6 : 4;
  const rows = Math.ceil(types.length / cols);
  const plots: PlotState[] = Array.from({ length: cols * rows }, (_, i) => {
    const type = types[i];
    if (!type) return { kind: "locked" };
    return { kind: "building", type, label: type in BUILDINGS ? BUILDINGS[type as keyof typeof BUILDINGS].name : EXTRA_NAMES[type], progress: 1 };
  });
  const model = rivalModel(game, rival);
  return (
    <div className="rival">
      <header className="rival-head" style={{ "--rival": rival.color } as React.CSSProperties}>
        <button className="link-btn" onClick={onBack}>
          ← World map
        </button>
        <p className="eyebrow">
          {rival.hq.city} · {rival.parent ? `Owned by ${rival.parent}` : "Independent"} · {types.length} buildings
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
              <>The lab you're racing. Superintelligence is intelligence 150; when its AI ascends at 1,000,000, you lose.</>
            ) : (
              <>
                It has a superintelligence that is improving itself. It ascends on about <strong>{longDate(ascendDate(game))}</strong> unless you get there first.
              </>
            )}
          </p>
        )}
        <div className="poach">
          <button id="poach" className="hq-btn" disabled={!!why} onClick={() => update((g) => poach(g, rival.id))}>
            Try to poach · {money(poachCost(game, rival))}
          </button>
          <span className="muted small">
            {rival.id === IVAN_LAB
              ? game.elites.includes("ivan")
                ? "Ivan already works for you. Nobody else here will leave him."
                : `${Math.round(ivanChance(game, rival.id) * 100)}% chance Ivan Sevinchi takes your call. He's the best researcher alive, and he left the last company over safety. Nobody else here will leave him. You pay either way.`
              : `${Math.round(poachChance(game) * 100)}% chance someone bites: a rare employee, or sometimes an executive. You pay either way.`}
          </span>
          {why && <span className="why small">{why}</span>}
        </div>
      </header>
      <div className="campus-frame">
        <Campus cols={cols} rows={rows} plots={plots} label={`${rival.name} campus`} />
      </div>
    </div>
  );
}
