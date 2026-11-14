// A rival lab's campus, seen as its own town in its own look, with its page (poaching and so on)
// beside it. Nothing there can be clicked to build: it isn't yours.
import { BUILDINGS, type BuildingType } from "../../src/content/buildings";
import type { Rival } from "../../src/content/rivals";
import type { GameState } from "../../src/engine/game";
import { RivalView } from "../../src/ui/screens/RivalView";
import { CityView, type CityPlot } from "./city/CityView";
import { labStyle } from "./city/art";
import type { Update } from "./ops";

export function RivalCity({ rival, place, game, update, onBack }: { rival: Rival; place: string; game: GameState; update: Update; onBack: () => void }) {
  const types: BuildingType[] = rival.campus.flatMap((c) => Array.from({ length: c.count }, () => (c.type === "office" ? "ml_lab" : c.type)));
  const all: BuildingType[] = ["hq", ...types];
  const cols = all.length > 16 ? 6 : 4;
  const rows = Math.ceil(all.length / cols);
  const plots: CityPlot[] = Array.from({ length: cols * rows }, (_, i) => {
    const t = all[i];
    if (!t) return { kind: "locked" };
    return { kind: "building", art: t, tier: t === "hq" ? 3 : 2, label: t === "hq" ? rival.name : BUILDINGS[t].name, progress: 1, size: 2 };
  });
  return (
    <div className="rival-city">
      <CityView
        key={rival.id}
        place={place}
        cols={cols}
        rows={rows}
        plots={plots}
        selected={null}
        onSelect={() => {}}
        onBackground={() => {}}
        tool={null}
        label={`${rival.name} campus in ${place}`}
        style={labStyle(rival.name, rival.color)}
        owner={rival.name}
        unrest={0.2}
      />
      <aside className="rival-city-panel">
        <p className="eyebrow rival-city-where">{place}</p>
        <RivalView rival={rival} game={game} update={update} onBack={onBack} />
      </aside>
    </div>
  );
}
