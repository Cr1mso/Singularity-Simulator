import { useEffect, useRef, useState } from "react";
import { ALGORITHM_BY_ID, ALGORITHMS, BRANCH_BY_ID, FIELD_NAMES, LAST_REAL_YEAR, RARITY_COLORS, type Branch, type Field, type Gate } from "../../content/algorithms";
import {
  activeAlgorithms,
  branchOpen,
  branchesOf,
  childrenOf,
  describeAlgorithm,
  FIELD_SOURCES,
  fieldOpen,
  gateText,
  pointsPerDay,
  prerequisites,
  unlockAlgorithm,
  unlockCost,
  whyNotUnlock,
  type GameState,
} from "../../engine/game";

const BLURBS: Record<Field, string> = {
  ml: "Smarter, bigger, cheaper to train and more useful models, and new ways to train them.",
  alignment: "Safer models, and alignment tests that catch more.",
  data: "More training data gathered every day. Buying data is in Operations.",
  security: "Stop sabotage and catch rival spies.",
  marketing: "More hype from public relations, more demand for your models, and incidents that blow over.",
  buildings: "Building upgrades, data centers, more people and server racks in every building, built faster and cheaper to run.",
  law: "Protect yourself in court and from government cases, and use the courts against rival labs.",
  finance: "Interest on your cash, better investor offers and lower monthly costs.",
  recon: "Spying, bribery, poaching and sabotage. Also makes your talent better at covert jobs.",
};
const FIELDS: { id: Field; name: string; blurb: string }[] = (Object.keys(FIELD_NAMES) as Field[]).map((id) => ({ id, name: FIELD_NAMES[id], blurb: BLURBS[id] }));

const TASK_WORDS: Record<string, string> = {
  ml: "ML research",
  alignment: "alignment research",
  data: "data gathering",
  security: "security",
  pr: "public relations",
  fundraising: "fundraising",
  training: "model training",
  recruiting: "recruiting",
  law: "legal work",
  recon: "covert operations",
};

// Tree layout, in pixels.
const NODE_W = 124;
const NODE_H = 60;
const GAP_X = 10; // between neighbouring nodes
const GAP_Y = 30; // between a node and its children
const COL_GAP = 40; // between the page's columns
const LABEL_H = 26; // a branch's name above its root
const BRANCH_GAP = 36; // between branches stacked in one column

type Props = { game: GameState; update: (fn: (g: GameState) => GameState) => void };

interface Placed {
  id: string;
  x: number;
  y: number;
}
interface BranchBlock {
  branch: Branch;
  x: number;
  y: number;
  width: number;
  nodes: Placed[];
}

/** Lay one branch out as a tree: each upgrade is centred over its children, and leaves sit side by side. */
function layoutBranch(branch: Branch): { nodes: Placed[]; width: number; height: number } {
  const members = ALGORITHMS.filter((a) => a.branch === branch.id && !a.starting);
  const roots = members.filter((a) => !a.parent || ALGORITHM_BY_ID[a.parent]?.branch !== branch.id);
  const kids = (id: string) => childrenOf(id).filter((c) => c.branch === branch.id);
  const leaves = (id: string): number => Math.max(1, kids(id).reduce((n, c) => n + leaves(c.id), 0));
  const nodes: Placed[] = [];
  let depthMax = 0;
  const place = (id: string, left: number, depth: number) => {
    const w = leaves(id);
    nodes.push({ id, x: left + ((w - 1) * (NODE_W + GAP_X)) / 2, y: depth * (NODE_H + GAP_Y) });
    depthMax = Math.max(depthMax, depth);
    let at = left;
    for (const c of kids(id)) {
      place(c.id, at, depth + 1);
      at += leaves(c.id) * (NODE_W + GAP_X);
    }
  };
  let at = 0;
  for (const r of roots) {
    place(r.id, at, 0);
    at += leaves(r.id) * (NODE_W + GAP_X);
  }
  return { nodes, width: at - GAP_X, height: (depthMax + 1) * (NODE_H + GAP_Y) - GAP_Y };
}

/** The whole page: three columns, each a stack of trees. */
function layoutField(field: Field): { blocks: BranchBlock[]; width: number; height: number; cols: { x: number; width: number }[] } {
  const branches = branchesOf(field);
  const ncols = Math.max(...branches.map((b) => b.col)) + 1;
  const laid = branches.map((b) => ({ branch: b, ...layoutBranch(b) }));
  const cols: { x: number; width: number }[] = [];
  let x = 0;
  for (let c = 0; c < ncols; c++) {
    const width = Math.max(NODE_W, ...laid.filter((l) => l.branch.col === c).map((l) => l.width));
    cols.push({ x, width });
    x += width + COL_GAP;
  }
  const blocks: BranchBlock[] = [];
  let height = 0;
  for (let c = 0; c < ncols; c++) {
    let y = 0;
    for (const l of laid.filter((l) => l.branch.col === c)) {
      const bx = cols[c].x + (cols[c].width - l.width) / 2;
      blocks.push({ branch: l.branch, x: bx, y, width: l.width, nodes: l.nodes.map((n) => ({ ...n, x: n.x + bx, y: n.y + y + LABEL_H })) });
      y += LABEL_H + l.height + BRANCH_GAP;
    }
    height = Math.max(height, y - BRANCH_GAP);
  }
  return { blocks, width: x - COL_GAP, height, cols };
}

export function ResearchView({ game, update }: Props) {
  const [pick, setField] = useState<Field>("ml");
  const field: Field = fieldOpen(game, pick) ? pick : "ml";
  const shown = FIELDS.filter((f) => fieldOpen(game, f.id));
  const [picked, setPicked] = useState<string | null>(null);
  const perDay = pointsPerDay(game);
  const { blocks, width, height, cols } = layoutField(field);
  const pos: Record<string, Placed> = Object.fromEntries(blocks.flatMap((b) => b.nodes.map((n) => [n.id, n])));
  const active = activeAlgorithms(game);
  const sel = picked && ALGORITHM_BY_ID[picked]?.field === field ? ALGORITHM_BY_ID[picked] : null;
  // shrink the page to fit the screen, down to 70%; past that it scrolls sideways
  const wrap = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(width);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setRoom(el.clientWidth));
    obs.observe(el);
    setRoom(el.clientWidth);
    return () => obs.disconnect();
  }, []);
  const scale = Math.max(0.7, Math.min(1, room / width));

  const edges = Object.values(pos).flatMap((n) => {
    const a = ALGORITHM_BY_ID[n.id];
    const from = a.parent ? pos[a.parent] : undefined;
    if (!from) return [];
    const x1 = from.x + NODE_W / 2;
    const y1 = from.y + NODE_H;
    const x2 = n.x + NODE_W / 2;
    const y2 = n.y;
    const mid = y1 + GAP_Y / 2;
    const d = x1 === x2 ? `M${x1} ${y1} V${y2}` : `M${x1} ${y1} V${mid} H${x2} V${y2}`;
    return [{ key: `${a.parent}-${n.id}`, d, done: game.algorithms.includes(a.parent!) }];
  });

  const sealedRoot = (id: string) => {
    const a = ALGORITHM_BY_ID[id];
    return !a.parent && !!BRANCH_BY_ID[a.branch].gate && !branchOpen(game, a.branch) && !game.algorithms.includes(id);
  };

  return (
    <div className="research">
      <aside className="research-side" aria-label="Skills">
        {shown.map((f) => (
          <button key={f.id} id={`field-${f.id}`} className={`field-btn ${f.id === field ? "is-on" : ""}`} aria-pressed={f.id === field} onClick={() => setField(f.id)}>
            <span className="field-name">{f.name}</span>
            <span className="mono field-points">{Math.floor(game.points[f.id]).toLocaleString("en-US")} pts</span>
            <span className="small muted">+{perDay[f.id] < 10 ? perDay[f.id].toFixed(2) : Math.round(perDay[f.id]).toLocaleString("en-US")} a day</span>
          </button>
        ))}
      </aside>

      <section className="research-main">
        <header className="research-head">
          <h2>{FIELDS.find((f) => f.id === field)!.name}</h2>
          <p className="muted small">
            {FIELDS.find((f) => f.id === field)!.blurb} Start from any root at the top of a column; each upgrade opens the ones below it. Sealed branches open when something happens in your game.
            Points come from {Object.keys(FIELD_SOURCES[field]).map((t) => TASK_WORDS[t]).join(" and ")}, and from your own AI if you give it compute on {FIELDS.find((f) => f.id === field)!.name.toLowerCase()}.
            {perDay[field] <= 0 && <span className="why"> Nobody is earning these right now.</span>}
          </p>
        </header>
        {sel && sealedRoot(sel.id) ? (
          <div className="node-detail side-card">
            <h3>Sealed: {BRANCH_BY_ID[sel.branch].name}</h3>
            <p>Opens when: {gateText(BRANCH_BY_ID[sel.branch].gate!)}</p>
            {BRANCH_BY_ID[sel.branch].why && <p className="muted small">{BRANCH_BY_ID[sel.branch].why}</p>}
          </div>
        ) : sel && isLocked(game, sel.id) ? (
          <div className="node-detail side-card">
            <h3>Locked</h3>
            <p className="muted">Learn the upgrade above it first, and you'll see what it is.</p>
          </div>
        ) : sel ? (
          <div className="node-detail side-card">
            <h3>{sel.name} <span className="muted small">{sel.year > LAST_REAL_YEAR ? "· theoretical" : `· ${sel.year}`}</span></h3>
            <p>{sel.description}</p>
            <p className="mono small">{describeAlgorithm(sel)}</p>
            {(sel.requires ?? []).filter((r) => !ALGORITHM_BY_ID[r].starting).length > 0 && (
              <p className="small muted">Also needs {(sel.requires ?? []).filter((r) => !ALGORITHM_BY_ID[r].starting).map((r) => `${ALGORITHM_BY_ID[r].name} (${FIELD_NAMES[ALGORITHM_BY_ID[r].field]}, ${BRANCH_BY_ID[ALGORITHM_BY_ID[r].branch].name})`).join(" and ")}.</p>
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
                  Learn · {unlockCost(sel.id).toLocaleString("en-US")} points
                </button>
                {whyNotUnlock(game, sel.id) && <span className="why small">{whyNotUnlock(game, sel.id)}</span>}
              </>
            )}
          </div>
        ) : (
          <p className="muted small node-hint">Click an upgrade to see what it does and buy it. Green ones you can buy now.</p>
        )}
        {field === "ml" && !game.algorithms.includes("transformer") && (
          <p className="small warn-note">The transformer hasn't been invented yet, so Generative pretraining is closed. It opens for everyone the day the paper is published.</p>
        )}
        <div className="tree-scroll" ref={wrap}>
          <div style={{ width: width * scale, height: height * scale }}>
          <div className="tree" style={{ width, height, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
            {cols.slice(1).map((c, i) => (
              <div key={i} className="tree-col-line" style={{ left: c.x - COL_GAP / 2, height }} aria-hidden="true" />
            ))}
            <svg className="tree-lines" width={width} height={height} aria-hidden="true">
              {edges.map((ed) => (
                <path key={ed.key} d={ed.d} className={ed.done ? "is-done" : ""} />
              ))}
            </svg>
            {blocks.map((b) => (
              <div
                key={b.branch.id}
                className={`tree-branch-label ${b.branch.gate && !branchOpen(game, b.branch.id) ? "is-sealed" : ""}`}
                style={{ left: b.x, top: b.y, width: Math.max(b.width, NODE_W) }}
                title={b.branch.description}
              >
                {b.branch.name}
              </div>
            ))}
            {Object.values(pos).map((p) => {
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
                  <span className="node-cost mono">{owned ? "Researched" : sealed ? gateShort(BRANCH_BY_ID[a.branch].gate!) : locked ? "" : `${unlockCost(a.id).toLocaleString("en-US")} pts`}</span>
                </button>
              );
            })}
          </div>
          </div>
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
  return !!a.parent && !game.algorithms.includes(a.parent) && prerequisites(id).length > 0;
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
      return `Raise ${gate.n} rounds`;
    case "agent":
      return "A spy at a rival";
  }
}
