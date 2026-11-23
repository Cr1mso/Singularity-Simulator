// Keeping the World Map still while the game runs. `mapSites` builds new site objects every game day; most days
// nothing on the map changed. These helpers hand back the previous objects when their data is the same, so the map
// (and every campus drawing on it, `CampusScene` is memoised) can skip re-rendering. Measured: re-rendering every
// campus each day was the main cost of the running game on the map (docs/PERFORMANCE.md).
import { useRef } from "react";

/** The data in a value, ignoring functions (click handlers are rebuilt every render but do the same thing). */
export const signature = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "function" ? undefined : x));

/** Each item keeps its old object while its data is unchanged; the array keeps its old identity when no item changed. */
export function useStableList<T>(list: T[], keyOf: (t: T) => string): T[] {
  const prev = useRef<{ list: T[]; items: Map<string, { sig: string; item: T }> } | null>(null);
  const items = new Map<string, { sig: string; item: T }>();
  let changed = !prev.current || prev.current.list.length !== list.length;
  const out = list.map((t, i) => {
    const k = keyOf(t), sig = signature(t), old = prev.current?.items.get(k);
    const item = old && old.sig === sig ? old.item : t;
    items.set(k, { sig, item });
    if (!changed && prev.current!.list[i] !== item) changed = true;
    return item;
  });
  const result = changed ? out : prev.current!.list;
  prev.current = { list: result, items };
  return result;
}

/** A value that keeps its identity while its data is unchanged. */
export function useStableValue<T>(v: T): T {
  const prev = useRef<{ sig: string; v: T } | null>(null);
  const sig = signature(v);
  if (!prev.current || prev.current.sig !== sig) prev.current = { sig, v };
  return prev.current.v;
}

/** A function whose identity never changes but always runs the newest version (for props of memoised components). */
export function useLatest<A extends unknown[], R>(fn: (...a: A) => R): (...a: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  const stable = useRef((...a: A) => ref.current(...a));
  return stable.current;
}
