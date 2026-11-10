import { useState } from "react";
import { ALGORITHM_BY_ID, ALGORITHMS, LAST_REAL_YEAR, RARITY_COLORS, type Field } from "../../content/algorithms";
import { MODEL_SIZES } from "../../content/funding";
import {
  activeAlgorithms,
  algoProduct,
  alignLevel,
  dataCap,
  describeAlgorithm,
  FIELD_SOURCES,
  misalignRisk,
  mlLevel,
  paramCap,
  pointsPerDay,
  prerequisites,
  trackIndex,
  tracksOf,
  unlockAlgorithm,
  unlockCost,
  whyNotUnlock,
  DATA_SOURCES,
  dataSourceCost,
  dataSourceTb,
  getData,
  whyNotGetData,
  type GameState,
} from "../../engine/game";
import { money } from "../format";

const FIELDS: { id: Field; name: string; blurb: string }[] = [
  { id: "ml", name: "Machine learning", blurb: "Smarter, bigger, cheaper to train and more useful models." },
  { id: "alignment", name: "Alignment", blurb: "Safer models, and alignment tests that catch more." },
  { id: "data", name: "Data", blurb: "Getting training data: more gathered every day, and new places to get it." },
  { id: "security", name: "Security", blurb: "Stop sabotage and catch rival spies." },
  { id: "marketing", name: "Marketing", blurb: "More hype from public relations, more demand for your models, and incidents that blow over." },
  { id: "buildings", name: "Buildings", blurb: "More people and server racks in every building, built faster and cheaper to run." },
  { id: "law", name: "Law", blurb: "Protect yourself in court and from government cases, and use the courts against rival labs." },
  { id: "finance", name: "Finance", blurb: "Interest on your cash, better investor offers and lower monthly costs." },
  { id: "recon", name: "Reconnaissance", blurb: "Spying, bribery, poaching and sabotage. Also makes your talent better at covert jobs." },
];

const TASK_WORDS: Record<string, string> = {
  ml: "ML research",
  alignment: "alignment research",
  data: "data gathering",
  security: "security",
  pr: "public relations",
  fundraising: "fundraising",
  training: "model training",
  recruiting: "recruiting",
};

// Tree layout, in pixels.
const LABEL_W = 150;
const NODE_W = 172;
const NODE_H = 64;
const GAP_X = 52;
const GAP_Y = 26;

type Props = { game: GameState; update: (fn: (g: GameState) => GameState) => void };

export function ResearchView({ game, update }: Props) {
  const [field, setField] = useState<Field>("ml");
  const [picked, setPicked] = useState<string | null>(null);
  const perDay = pointsPerDay(game);
  const tracks = tracksOf(field);
  const nodes = ALGORITHMS.filter((a) => a.field === field && !a.starting);
  const pos = (id: string) => {
    const a = ALGORITHM_BY_ID[id];
    const row = tracks.findIndex((t) => t.id === a.track);
    const col = trackIndex(id) - ALGORITHMS.filter((x) => x.track === a.track && x.starting).length; // starting upgrades aren't shown
    return { x: LABEL_W + col * (NODE_W + GAP_X), y: row * (NODE_H + GAP_Y) };
  };
  const cols = Math.max(...nodes.map((a) => (pos(a.id).x - LABEL_W) / (NODE_W + GAP_X))) + 1;
  const width = LABEL_W + cols * (NODE_W + GAP_X) - GAP_X;
  const height = tracks.length * (NODE_H + GAP_Y) - GAP_Y;
  const active = activeAlgorithms(game);
  const sel = picked && ALGORITHM_BY_ID[picked]?.field === field ? ALGORITHM_BY_ID[picked] : null;

  const edges = nodes.flatMap((a) =>
    prerequisites(a.id)
      .filter((p) => !ALGORITHM_BY_ID[p].starting)
      .map((p) => {
        const from = pos(p);
        const to = pos(a.id);
        const x1 = from.x + NODE_W;
        const y1 = from.y + NODE_H / 2;
        const x2 = to.x;
        const y2 = to.y + NODE_H / 2;
        const mid = x2 - GAP_X / 2;
        const d = y1 === y2 ? `M${x1} ${y1} H${x2}` : `M${x1} ${y1} H${mid} V${y2} H${x2}`;
        return { key: `${p}-${a.id}`, d, done: game.algorithms.includes(p) };
      }),
  );

  return (
    <div className="research">
      <aside className="research-side" aria-label="Skills">
        {FIELDS.map((f) => (
          <button key={f.id} id={`field-${f.id}`} className={`field-btn ${f.id === field ? "is-on" : ""}`} aria-pressed={f.id === field} onClick={() => setField(f.id)}>
            <span className="field-name">{f.name}</span>
            <span className="mono field-points">{Math.floor(game.points[f.id]).toLocaleString("en-US")} pts</span>
            <span className="small muted">+{perDay[f.id] < 10 ? perDay[f.id].toFixed(2) : Math.round(perDay[f.id]).toLocaleString("en-US")} a day</span>
          </button>
        ))}
        <Summary game={game} />
      </aside>

      <section className="research-main">
        <header className="research-head">
          <h2>{FIELDS.find((f) => f.id === field)!.name}</h2>
          <p className="muted small">
            {FIELDS.find((f) => f.id === field)!.blurb} Upgrades follow real discoveries in the order they happened; the ones after {LAST_REAL_YEAR} haven't been made yet.
            Points come from {Object.keys(FIELD_SOURCES[field]).map((t) => TASK_WORDS[t]).join(" and ")}, and from your own AI if you give it compute on {FIELDS.find((f) => f.id === field)!.name.toLowerCase()}.
            {perDay[field] <= 0 && <span className="why"> Nobody is earning these right now.</span>}
          </p>
        </header>
        {sel ? (
          <div className="node-detail side-card">
            <h3>{sel.name} <span className="muted small">{sel.year > LAST_REAL_YEAR ? "· theoretical" : `· ${sel.year}`}</span></h3>
            <p>{sel.description}</p>
            <p className="mono small">{describeAlgorithm(sel)}</p>
            {game.algorithms.includes(sel.id) ? (
              <p className="good small">{active.includes(sel.id) ? "Learned." : "Learned, and replaced by a higher tier."}</p>
            ) : (
              <>
                <button id="unlock" className="hq-btn" disabled={!!whyNotUnlock(game, sel.id)} onClick={() => update((g) => unlockAlgorithm(g, sel.id))}>
                  Learn · {unlockCost(sel.id).toLocaleString("en-US")} points
                </button>
                {whyNotUnlock(game, sel.id) && <span className="why small">{whyNotUnlock(game, sel.id)}</span>}
              </>
            )}
          </div>
        ) : (
          <p className="muted small node-hint">Click an upgrade to see what it does and buy it. Each one needs the upgrades connected to it from the left. Green ones you can buy now.</p>
        )}
        {field === "data" && <GetData game={game} update={update} />}
        {field === "ml" && !game.algorithms.includes("transformer") && (
          <p className="small warn-note">The transformer hasn't been invented yet, so Architecture is closed. It opens for everyone the day the paper is published.</p>
        )}
        <div className="tree-scroll">
          <div className="tree" style={{ width, height }}>
            <svg className="tree-lines" width={width} height={height} aria-hidden="true">
              {edges.map((ed) => (
                <path key={ed.key} d={ed.d} className={ed.done ? "is-done" : ""} />
              ))}
            </svg>
            {tracks.map((t, row) => (
              <div key={t.id} className="tree-label" style={{ top: row * (NODE_H + GAP_Y), width: LABEL_W - 16, height: NODE_H }} title={t.description}>
                {t.name}
              </div>
            ))}
            {nodes.map((a) => {
              const p = pos(a.id);
              const owned = game.algorithms.includes(a.id);
              const why = whyNotUnlock(game, a.id);
              const locked = !owned && prerequisites(a.id).some((q) => !game.algorithms.includes(q));
              const state = owned ? (active.includes(a.id) ? "is-owned" : "is-replaced") : !why ? "is-ready" : locked ? "is-locked" : "is-open";
              return (
                <button
                  key={a.id}
                  id={`node-${a.id}`}
                  className={`tree-node ${state} ${sel?.id === a.id ? "is-picked" : ""}`}
                  style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H, borderLeftColor: RARITY_COLORS[a.rarity] }}
                  onClick={() => setPicked(a.id)}
                >
                  <span className="node-name">{a.name}</span>
                  <span className="node-cost mono">{owned ? "Researched" : `${unlockCost(a.id).toLocaleString("en-US")} pts`}</span>
                </button>
              );
            })}
          </div>
        </div>

      </section>
    </div>
  );
}

function Summary({ game }: { game: GameState }) {
  const risk = misalignRisk(game);
  const sizeLimit = [...MODEL_SIZES].reverse().find((m) => m.computeMult <= paramCap(game)) ?? MODEL_SIZES[0];
  return (
    <div className="research-summary">
      <dl className="rate-list">
        <div><dt>Bigger pays off to</dt><dd>{paramCap(game) > MODEL_SIZES[MODEL_SIZES.length - 1].computeMult ? "any size" : sizeLimit.params}</dd></div>
        <div><dt>More data pays off to</dt><dd>{Math.round(dataCap(game)).toLocaleString("en-US")} TB</dd></div>
        <div><dt>Training compute</dt><dd>{Math.round(100 / algoProduct(game, "computeEff"))}%</dd></div>
        <div><dt>Data a day</dt><dd>×{algoProduct(game, "dataMult").toFixed(2)}</dd></div>
      </dl>
      <p className="muted small">Past those limits, bigger models and more data help much less. Architecture and data scaling upgrades raise them.</p>
      <p className={`small ${risk > 0.25 ? "why" : "muted"}`}>
        Misalignment risk now: {Math.round(risk * 100)}%. {mlLevel(game) > alignLevel(game) ? "ML is ahead of alignment." : "Alignment is keeping up."}
      </p>
    </div>
  );
}

/** Ways to get data right now, besides people gathering it every day. */
function GetData({ game, update }: Props) {
  const tb = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));
  return (
    <section className="side-card get-data" id="get-data">
      <h3>Get data</h3>
      <p className="muted small">
        You have <strong>{tb(game.data)} TB</strong> of training data. Data engineers gather more every day; these get you a lot at once. Upgrades below open new sources.
      </p>
      <div className="op-row">
        {DATA_SOURCES.map((src) => {
          const why = whyNotGetData(game, src.id);
          return (
            <div key={src.id} className="op-action">
              <button id={`data-${src.id}`} className="hq-btn" disabled={!!why} onClick={() => update((g) => getData(g, src.id))}>
                {src.name} · +{tb(dataSourceTb(game, src.id))} TB · {money(dataSourceCost(game, src.id))}
              </button>
              <span className="muted small">{src.description}</span>
              {why && <span className="why small">{why}</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
