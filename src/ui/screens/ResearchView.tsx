import { ALGORITHMS, RARITY_COLORS, type Field } from "../../content/algorithms";
import { MODEL_SIZES } from "../../content/funding";
import {
  activeAlgorithms,
  algoProduct,
  alignLevel,
  dataCap,
  describeAlgorithm,
  effort,
  misalignRisk,
  mlLevel,
  nextInTrack,
  paramCap,
  setFocus,
  trackChance,
  trackShare,
  tracksOf,
  type GameState,
} from "../../engine/game";

const FIELDS: { id: Field; name: string; blurb: string }[] = [
  { id: "ml", name: "ML research", blurb: "Makes models smarter, bigger, cheaper to train and more useful." },
  { id: "alignment", name: "Alignment research", blurb: "Makes models safer, and alignment tests better at catching hidden problems." },
  { id: "data", name: "Data research", blurb: "Your data team gathers more each day with every find." },
  { id: "security", name: "Security research", blurb: "Stops sabotage, catches rival spies and trains your own." },
];

export function ResearchView({ game, update }: { game: GameState; update: (fn: (g: GameState) => GameState) => void }) {
  const e = effort(game);
  const risk = misalignRisk(game);
  const sizeLimit = [...MODEL_SIZES].reverse().find((m) => m.computeMult <= paramCap(game)) ?? MODEL_SIZES[0];
  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Choose where your researchers spend their time</p>
          <h2>Research</h2>
        </div>
      </header>

      <section className="side-card">
        <h3>Where things stand</h3>
        <dl className="rate-list">
          <div><dt>Bigger models pay off up to</dt><dd>{paramCap(game) > MODEL_SIZES[MODEL_SIZES.length - 1].computeMult ? "any size" : `${sizeLimit.name} (${sizeLimit.params})`}</dd></div>
          <div><dt>More data pays off up to</dt><dd>{Math.round(dataCap(game)).toLocaleString()} TB</dd></div>
          <div><dt>Training compute needed</dt><dd>{Math.round(100 / algoProduct(game, "computeEff"))}% of normal</dd></div>
          <div><dt>Data gathered a day</dt><dd>×{algoProduct(game, "dataMult").toFixed(2)}</dd></div>
        </dl>
        <p className="muted small">
          Past those limits, bigger models and more data still help, but much less. Architecture and data scaling research push the limits up. Without them, no amount of
          data gets you to superintelligence.
        </p>
        <p className={`small ${risk > 0.25 ? "why" : "muted"}`}>
          A model trained now has about a {Math.round(risk * 100)}% chance of coming out misaligned.{" "}
          {mlLevel(game) > alignLevel(game) ? "ML research is running ahead of alignment, and the risk climbs as the gap grows." : "Alignment research is keeping up with ML."}
        </p>
      </section>

      {FIELDS.map((f) => {
        const tracks = tracksOf(f.id);
        const all = ALGORITHMS.filter((a) => a.field === f.id);
        const found = all.filter((a) => game.algorithms.includes(a.id)).length;
        return (
          <section key={f.id} className="side-card research-field" id={`research-${f.id}`}>
            <div className="task-head">
              <h3>{f.name}</h3>
              <span className="small muted">
                {e[f.id].toFixed(1)} research a day · {found} of {all.length} found
              </span>
            </div>
            <p className="muted small">{f.blurb}</p>
            {e[f.id] <= 0 && <p className="why small">Nobody is on this. Assign people in Work.</p>}
            <ul className="track-list">
              {tracks.map((t) => (
                <TrackRow key={t.id} game={game} update={update} track={t.id} name={t.name} description={t.description} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function TrackRow({ game, update, track, name, description }: { game: GameState; update: (fn: (g: GameState) => GameState) => void; track: string; name: string; description: string }) {
  const share = trackShare(game, track);
  const chance = trackChance(game, track);
  const { algo } = nextInTrack(game, track);
  const active = activeAlgorithms(game);
  const list = ALGORITHMS.filter((a) => a.track === track);
  const weight = game.focus[track] ?? 0;
  return (
    <li className="track">
      <div className="track-head">
        <span>
          <strong>{name}</strong> <span className="muted small">{description}</span>
        </span>
        <span className="track-focus">
          <input
            type="range"
            min={0}
            max={10}
            value={weight}
            aria-label={`Focus on ${name}`}
            id={`focus-${track}`}
            onChange={(ev) => update((g) => setFocus(g, track, Number(ev.target.value)))}
          />
          <span className="mono small">{Math.round(share * 100)}%</span>
        </span>
      </div>
      <div className="track-algos">
        {list.map((a) => {
          const known = game.algorithms.includes(a.id);
          if (!known) return null;
          return (
            <span key={a.id} className={`algo-chip ${active.includes(a.id) ? "" : "is-old"}`} style={{ borderColor: RARITY_COLORS[a.rarity] }} title={`${a.description} ${describeAlgorithm(a)}`}>
              {a.name}
            </span>
          );
        })}
        <span className="muted small">
          {algo ? (chance > 0 ? `Next find: about ${Math.max(1, Math.round(1 / chance)).toLocaleString()} days at this focus` : "No research going here") : "Everything found"}
          {algo && ` · ${list.length - list.indexOf(algo)} left`}
        </span>
      </div>
    </li>
  );
}
