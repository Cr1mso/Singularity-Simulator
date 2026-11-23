import { useState } from "react";
import { ResearcherSteps } from "./ModelsView";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";
import { ALGORITHM_BY_ID, ALGORITHMS, BRANCH_BY_ID, FIELD_NAMES, isDoctrine, LAST_REAL_YEAR, RARITY_COLORS, type Branch, type Field, type Gate } from "../../content/algorithms";
import { DOCTRINE_DEFS } from "../../content/doctrines";
import { CharterPanel } from "../components/Charter";
import { charterHas } from "../../engine/strategy";
import {
  activeAlgorithms,
  branchOpen,
  branchesOf,
  childrenOf,
  describeAlgorithm,
  fieldOpen,
  idleResearchers,
  researcherCount,
  gateText,
  fieldBreakdown,
  pointsPerDayShown,
  prerequisites,
  unlockAlgorithm,
  unlockCost,
  whyNotUnlock,
  type GameState,
} from "../../engine/game";

const FIELDS: { id: Field; name: string }[] = (Object.keys(FIELD_NAMES) as Field[]).map((id) => ({ id, name: FIELD_NAMES[id] }));

const TASK_WORDS: Record<string, string> = {
  ml: "ML research",
  alignment: "alignment research",
  data: "data engineering",
  security: "security",
  pr: "public relations",
  fundraising: "fundraising",
  training: "model training",
  recruiting: "recruiting",
  law: "legal work",
  recon: "covert operations",
  product: "product and sales",
  policy: "policy work",
};

// Tree layout, in pixels. Trees grow left to right: a root on the left, its children to its right.
const NODE_W = 136;
const NODE_H = 60;
const GAP_X = 30; // between a node and its children
const GAP_Y = 8; // between neighbouring nodes

// a pixel icon for each field of skills
const FIELD_ICONS: Record<Field, IconName> = {
  ml: "brain",
  alignment: "shield",
  data: "database",
  security: "lock",
  marketing: "megaphone",
  buildings: "crane",
  frontier: "rocket",
  trust: "capitol",
  market: "chart",
  covert: "spy",
  commons: "people",
  science: "atom",
};

type Props = { game: GameState; update: (fn: (g: GameState) => GameState) => void };

interface Placed {
  id: string;
  x: number;
  y: number;
}

/** Lay one branch out as a tree: each upgrade sits level with the middle of its children, leaves stacked top to bottom. */
function layoutBranch(branch: Branch): { nodes: Placed[]; width: number; height: number } {
  const members = ALGORITHMS.filter((a) => a.branch === branch.id && !a.starting);
  // a skill whose parent is outside the branch, or is a starting skill (not drawn), starts its own tree
  const roots = members.filter((a) => !a.parent || ALGORITHM_BY_ID[a.parent]?.branch !== branch.id || ALGORITHM_BY_ID[a.parent]?.starting);
  const kids = (id: string) => childrenOf(id).filter((c) => c.branch === branch.id);
  const leaves = (id: string): number => Math.max(1, kids(id).reduce((n, c) => n + leaves(c.id), 0));
  const nodes: Placed[] = [];
  let depthMax = 0;
  const place = (id: string, top: number, depth: number) => {
    const h = leaves(id);
    nodes.push({ id, x: depth * (NODE_W + GAP_X), y: top + ((h - 1) * (NODE_H + GAP_Y)) / 2 });
    depthMax = Math.max(depthMax, depth);
    let at = top;
    for (const c of kids(id)) {
      place(c.id, at, depth + 1);
      at += leaves(c.id) * (NODE_H + GAP_Y);
    }
  };
  let at = 0;
  for (const r of roots) {
    place(r.id, at, 0);
    at += leaves(r.id) * (NODE_H + GAP_Y);
  }
  return { nodes, width: (depthMax + 1) * (NODE_W + GAP_X) - GAP_X, height: at - GAP_Y };
}

const fmtPts = (n: number) => (n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US"));

/** Hovering a skill's points a day: everything that adds up to it. */
function FieldRateTip({ game, field, x, y }: { game: GameState; field: Field; x: number; y: number }) {
  const b = fieldBreakdown(game, field);
  const left = Math.min(x, window.innerWidth - 300);
  const top = Math.max(8, Math.min(y, window.innerHeight - 40 - 22 * (b.sources.length + b.mults.length + b.extras.length + 3)));
  return (
    <div className="field-tip" role="tooltip" style={{ left, top }}>
      <div className="field-tip-head">{FIELD_NAMES[field]}: where the points come from</div>
      <ul className="output-parts">
        {b.sources.length ? (
          b.sources.map((p, i) => (
            <li key={`s${i}`}>
              <span>{p.label}</span>
              <span className="mono">+{fmtPts(p.value)}</span>
            </li>
          ))
        ) : (
          <li className="muted">Nobody is working on anything that earns these points.</li>
        )}
        {b.mults.map((p, i) => (
          <li key={`m${i}`}>
            <span>{p.label} (upgrade)</span>
            <span className="mono">×{p.value.toFixed(2).replace(/\.?0+$/, "")}</span>
          </li>
        ))}
        {b.extras.map((p, i) => (
          <li key={`e${i}`}>
            <span>{p.label}</span>
            <span className="mono">+{fmtPts(p.value)}</span>
          </li>
        ))}
        <li className="field-tip-total">
          <span>Total</span>
          <span className="mono">{fmtPts(b.total)} pts/day</span>
        </li>
        {b.note && <li className="muted small">{b.note}</li>}
      </ul>
    </div>
  );
}

export function ResearchView({ game, update }: Props) {
  const [pick, setField] = useState<Field>("ml");
  const field: Field = fieldOpen(game, pick) ? pick : "ml";
  const shown = FIELDS.filter((f) => fieldOpen(game, f.id));
  const [picked, setPicked] = useState<string | null>(null);
  const perDay = pointsPerDayShown(game);
  const [tip, setTip] = useState<{ field: Field; x: number; y: number } | null>(null);
  const showTip = (f: Field, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setTip({ field: f, x: r.right + 8, y: r.top });
  };
  const branches = branchesOf(field);
  const lanes = [...new Set(branches.map((b) => b.row))].sort((x, y) => x - y).map((row) => branches.filter((b) => b.row === row));
  const active = activeAlgorithms(game);
  const sel = picked && ALGORITHM_BY_ID[picked]?.field === field ? ALGORITHM_BY_ID[picked] : null;

  const sealedRoot = (id: string) => {
    const a = ALGORITHM_BY_ID[id];
    return !a.parent && !!BRANCH_BY_ID[a.branch].gate && !branchOpen(game, a.branch) && !game.algorithms.includes(id);
  };
  const shownNeeds = (id: string) => (ALGORITHM_BY_ID[id].requires ?? []).filter((r) => !ALGORITHM_BY_ID[r].starting);

  const drawBranch = (branch: Branch) => {
    const { nodes, width, height } = layoutBranch(branch);
    const pos: Record<string, Placed> = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const edges = nodes.flatMap((n) => {
      const a = ALGORITHM_BY_ID[n.id];
      const from = a.parent ? pos[a.parent] : undefined;
      if (!from) return [];
      const x1 = from.x + NODE_W;
      const y1 = from.y + NODE_H / 2;
      const x2 = n.x;
      const y2 = n.y + NODE_H / 2;
      const mid = x1 + GAP_X / 2;
      const d = y1 === y2 ? `M${x1} ${y1} H${x2}` : `M${x1} ${y1} H${mid} V${y2} H${x2}`;
      return [{ key: `${a.parent}-${n.id}`, d, done: game.algorithms.includes(a.parent!) }];
    });
    return (
      <div key={branch.id} className="tree" style={{ width, height }}>
        <svg className="tree-lines" width={width} height={height} aria-hidden="true">
          {edges.map((ed) => (
            <path key={ed.key} d={ed.d} className={ed.done ? "is-done" : ""} />
          ))}
        </svg>
        {nodes.map((p) => {
          const a = ALGORITHM_BY_ID[p.id];
          const owned = game.algorithms.includes(a.id);
          const why = whyNotUnlock(game, a.id);
          const sealed = sealedRoot(a.id);
          const locked = !owned && !sealed && isLocked(game, a.id);
          const state = owned ? (active.includes(a.id) ? "is-owned" : "is-replaced") : sealed ? "is-sealed" : !why ? "is-ready" : locked ? "is-locked" : "is-open";
          return (
            <button
              key={a.id}
              id={`node-${a.id}`}
              className={`tree-node ${state} ${sel?.id === a.id ? "is-picked" : ""}`}
              style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H, borderLeftColor: RARITY_COLORS[a.rarity] }}
              onClick={() => setPicked(a.id)}
            >
              <span className="node-name">{sealed ? "Sealed" : locked ? "Locked" : a.name}</span>
              <span className="node-cost mono">
                {a.tier && isDoctrine(a.field) ? <span className={`tier-badge ${a.tier > 2 && !charterHas(game, a.field) ? "is-shut" : ""}`}>T{a.tier}</span> : null}
                {owned ? "Researched" : sealed ? gateShort(BRANCH_BY_ID[a.branch].gate!) : locked ? "" : `${unlockCost(a.id, game).toLocaleString("en-US")} pts`}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="research">
      <aside className="research-side" aria-label="Skills">
        {shown.map((f, i) => (
          <button
            key={f.id}
            id={`field-${f.id}`}
            className={`field-btn ${f.id === field ? "is-on" : ""} ${isDoctrine(f.id) ? "is-doctrine" : ""} ${isDoctrine(f.id) && !isDoctrine(shown[i - 1]?.id ?? "ml") ? "is-first-doctrine" : ""}`}
            style={isDoctrine(f.id) ? { borderLeftColor: DOCTRINE_DEFS[f.id].color } : undefined}
            aria-pressed={f.id === field}
            onClick={() => setField(f.id)}
          >
            <span className="field-name">
              <PixelIcon name={FIELD_ICONS[f.id]} size={22} /> {f.name}
              {isDoctrine(f.id) && game.strat.charter?.main === f.id && <span className="charter-dot" title="Your main doctrine"> ★</span>}
              {isDoctrine(f.id) && game.strat.charter?.ally === f.id && <span className="charter-dot" title="Your ally doctrine"> ☆</span>}
            </span>
            <span className="mono field-points">{Math.floor(game.points[f.id]).toLocaleString("en-US")} pts</span>
            <span
              className="small muted field-rate"
              tabIndex={0}
              aria-label={`What adds up to ${f.name}'s points a day`}
              onMouseEnter={(ev) => showTip(f.id, ev.currentTarget)}
              onMouseLeave={() => setTip(null)}
              onFocus={(ev) => showTip(f.id, ev.currentTarget)}
              onBlur={() => setTip(null)}
            >
              +{fmtPts(perDay[f.id])} a day
            </span>
          </button>
        ))}
      </aside>

      {tip && <FieldRateTip game={game} field={tip.field} x={tip.x} y={tip.y} />}

      <section className="research-main">
        <header className="research-head">
          <h2><PixelIcon name={FIELD_ICONS[field]} size={40} /> {FIELD_NAMES[field]}</h2>
          {researcherCount(game) > 0 && fieldOpen(game, field) && (
            <span className="field-researchers" title="Researchers on this skill earn its points (the Research operation)">
              <span className="muted small">Researchers{idleResearchers(game) > 0 ? ` · ${idleResearchers(game)} free` : ""}</span>
              <ResearcherSteps game={game} update={update} on={field} label={FIELD_NAMES[field]} />
            </span>
          )}
        </header>
        {isDoctrine(field) && <CharterPanel game={game} doctrine={field} update={update} />}
        {sel && sealedRoot(sel.id) ? (
          <div className="node-detail side-card">
            <h3>Sealed</h3>
            <p>Opens when: {gateText(BRANCH_BY_ID[sel.branch].gate!)}</p>
            {BRANCH_BY_ID[sel.branch].why && <p className="muted small">{BRANCH_BY_ID[sel.branch].why}</p>}
          </div>
        ) : sel && isLocked(game, sel.id) ? (
          <div className="node-detail side-card">
            <h3>Locked</h3>
            <p className="muted">
              {sel.parent ? "Learn the upgrade to its left first, and you'll see what it is." : `Opens after ${shownNeeds(sel.id).map((r) => ALGORITHM_BY_ID[r].name).join(" and ")}.`}
            </p>
          </div>
        ) : sel ? (
          <div className="node-detail side-card">
            <h3>{sel.name} <span className="muted small">{sel.year > LAST_REAL_YEAR ? "· theoretical" : `· ${sel.year}`}{sel.tier && isDoctrine(sel.field) ? ` · tier ${sel.tier}` : ""}</span></h3>
            <p>{capitalize(describeAlgorithm(sel))}.</p>
            {sel.parent && shownNeeds(sel.id).length > 0 && (
              <p className="small muted">Also needs {shownNeeds(sel.id).map((r) => `${ALGORITHM_BY_ID[r].name} (${FIELD_NAMES[ALGORITHM_BY_ID[r].field]})`).join(" and ")}.</p>
            )}
            {childrenOf(sel.id).length > 0 && (
              <p className="small muted">
                Leads to {game.algorithms.includes(sel.id) ? childrenOf(sel.id).map((c) => c.name).join(", ") : `${childrenOf(sel.id).length} more ${childrenOf(sel.id).length === 1 ? "upgrade" : "upgrades"}`}.
              </p>
            )}
            {game.algorithms.includes(sel.id) ? (
              <p className="good small">{active.includes(sel.id) ? "Learned." : "Learned, and replaced by a higher tier."}</p>
            ) : (
              <>
                <button id="unlock" className="hq-btn" disabled={!!whyNotUnlock(game, sel.id)} onClick={() => update((g) => unlockAlgorithm(g, sel.id))}>
                  Learn · {unlockCost(sel.id, game).toLocaleString("en-US")} points
                </button>
                {whyNotUnlock(game, sel.id) && <span className="why small">{whyNotUnlock(game, sel.id)}</span>}
              </>
            )}
          </div>
        ) : null}
        {field === "ml" && !game.algorithms.includes("transformer") && (
          <p className="small warn-note">The transformer hasn't been invented yet, so Generative pretraining is closed. It opens for everyone the day the paper is published.</p>
        )}
        <div className="tree-lanes">
          {lanes.map((lane, i) => (
            <div key={i} className="tree-lane">
              {lane.map(drawBranch)}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/** An upgrade you can't see yet: its parent isn't learned, or its branch is still sealed. */
function isLocked(game: GameState, id: string): boolean {
  if (game.algorithms.includes(id)) return false;
  const a = ALGORITHM_BY_ID[id];
  if (BRANCH_BY_ID[a.branch].gate && !branchOpen(game, a.branch)) return true;
  if (a.parent) return !game.algorithms.includes(a.parent);
  return prerequisites(id).some((p) => !ALGORITHM_BY_ID[p].starting && !game.algorithms.includes(p));
}

/** A sealed branch's gate in a few words, to fit on its first upgrade. */
function gateShort(gate: Gate): string {
  switch (gate.kind) {
    case "release":
      return "Release a model";
    case "iq":
      return `A model of ${gate.iq}+`;
    case "aiResearch":
      return `A ${gate.iq}+ model on ML research`;
    case "flagged":
      return "Catch a misaligned model";
    case "frontier":
      return "The world's best model";
    case "incident":
      return "A public incident";
    case "building":
      return "Build one";
    case "staff":
      return `${gate.n} people on ${TASK_WORDS[gate.task] ?? gate.task}`;
    case "rounds":
      return `Raise money ${gate.n} times`;
    case "agent":
      return "A spy at a rival";
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
