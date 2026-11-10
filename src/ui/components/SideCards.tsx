import { useState, type ReactNode } from "react";

export interface SideCardDef {
  id: string;
  title: string;
  body: ReactNode;
}

interface Layout {
  order: string[];
  closed: string[];
}

function load(key: string): Layout | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Layout) : null;
  } catch {
    return null;
  }
}

function save(key: string, layout: Layout) {
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    // layout is only a convenience
  }
}

/** Side cards you can fold up and drag into any order. The layout is remembered in this browser. */
export function SideCards({ storageKey, cards }: { storageKey: string; cards: SideCardDef[] }) {
  const [layout, setLayout] = useState<Layout>(() => load(storageKey) ?? { order: [], closed: [] });
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const ids = cards.map((c) => c.id);
  const order = [...layout.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !layout.order.includes(id))];
  const set = (next: Layout) => (setLayout(next), save(storageKey, next));
  const toggle = (id: string) => set({ order, closed: layout.closed.includes(id) ? layout.closed.filter((x) => x !== id) : [...layout.closed, id] });
  const moveTo = (id: string, target: string) => {
    if (id === target) return;
    const rest = order.filter((x) => x !== id);
    const from = order.indexOf(id);
    const to = order.indexOf(target);
    rest.splice(rest.indexOf(target) + (from < to ? 1 : 0), 0, id);
    set({ ...layout, order: rest });
  };
  const step = (id: string, d: number) => {
    const i = order.indexOf(id);
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    set({ ...layout, order: next });
  };

  return (
    <>
      {order.map((id) => {
        const card = cards.find((c) => c.id === id)!;
        const open = !layout.closed.includes(id);
        return (
          <section
            key={id}
            id={id}
            className={`side-card fold-card${open ? "" : " is-closed"}${dragging === id ? " is-dragging" : ""}${over === id && dragging && dragging !== id ? " is-over" : ""}`}
            onDragOver={(e) => dragging && (e.preventDefault(), setOver(id))}
            onDragLeave={() => over === id && setOver(null)}
            onDrop={(e) => (e.preventDefault(), dragging && moveTo(dragging, id), setDragging(null), setOver(null))}
          >
            <div className="fold-head">
              <span
                className="fold-grip"
                draggable
                tabIndex={0}
                role="button"
                aria-label={`Move ${card.title}. Drag, or use the up and down arrow keys.`}
                title="Drag to move"
                onDragStart={(e) => (e.dataTransfer.setData("text/plain", id), (e.dataTransfer.effectAllowed = "move"), setDragging(id))}
                onDragEnd={() => (setDragging(null), setOver(null))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") (e.preventDefault(), step(id, -1));
                  if (e.key === "ArrowDown") (e.preventDefault(), step(id, 1));
                }}
              >
                ⋮⋮
              </span>
              <button id={`fold-${id}`} className="fold-toggle" aria-expanded={open} onClick={() => toggle(id)}>
                <h3>{card.title}</h3>
                <span className="fold-chevron" aria-hidden="true">{open ? "▾" : "▸"}</span>
              </button>
            </div>
            {open && card.body}
          </section>
        );
      })}
    </>
  );
}
