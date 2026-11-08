import type React from "react";
import { BUILDINGS } from "../../content/buildings";
import type { Rival } from "../../content/rivals";
import { poach, poachChance, poachCost, raceProgress, rivalModel, whyNotPoach, type GameState } from "../../engine/game";
import { money } from "../format";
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
          Best model: <strong>{model.name}</strong> · intelligence <span className="mono">{model.score.toFixed(0)}</span>
        </p>
        {rival.id === "moodol" && (
          <p className="rival-model">
            Progress to superintelligence: <strong className="mono">{Math.round(raceProgress(game) * 100)}%</strong>
          </p>
        )}
        <div className="poach">
          <button id="poach" className="hq-btn" disabled={!!why} onClick={() => update((g) => poach(g, rival.id))}>
            Try to poach · {money(poachCost(game, rival))}
          </button>
          <span className="muted small">
            {Math.round(poachChance(game) * 100)}% chance someone bites: a rare employee, or sometimes an elite. You pay either way.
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
