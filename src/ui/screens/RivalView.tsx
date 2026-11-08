import type React from "react";
import { BUILDINGS } from "../../content/buildings";
import type { Rival } from "../../content/rivals";
import { BuildingArt, type ArtType } from "../components/BuildingArt";

const EXTRA_NAMES: Record<string, string> = { datacenter: "Data Center", office: "Offices" };

export function RivalView({ rival, onBack }: { rival: Rival; onBack: () => void }) {
  const plots: ArtType[] = rival.campus.flatMap((c) => Array.from({ length: c.count }, () => c.type));
  return (
    <div className="rival">
      <header className="rival-head" style={{ "--rival": rival.color } as React.CSSProperties}>
        <button className="link-btn" onClick={onBack}>
          ← World map
        </button>
        <p className="eyebrow">
          {rival.hq.city} · {rival.parent ? `Owned by ${rival.parent}` : "Independent"} · {plots.length} buildings
        </p>
        <h2>{rival.name}</h2>
        <p className="rival-tag">{rival.tagline}</p>
        <p className="rival-desc">{rival.description}</p>
      </header>
      <div className={`campus campus-rival ${plots.length > 12 ? "is-huge" : ""}`}>
        {plots.map((type, i) => (
          <div key={i} className="plot plot-building is-rival">
            <BuildingArt type={type} />
            <span className="plot-name">{type in BUILDINGS ? BUILDINGS[type as keyof typeof BUILDINGS].name : EXTRA_NAMES[type]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
