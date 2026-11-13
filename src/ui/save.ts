// Autosave: one saved game, kept in this browser's local storage.
import { ARENA_START, STARTS } from "../content/starts";
import type { World } from "../engine/arena";
import { SAVE_VERSION, upgradeSave, type GameState } from "../engine/game";

const KEY = "sis.save";

interface SaveFile {
  version: number;
  savedAt: string;
  game: GameState;
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const file = JSON.parse(raw) as SaveFile;
    const start = STARTS.find((s) => s.id === file.game?.startId);
    if (!start || !file.game?.date) return null;
    // Older saves are upgraded so updates to the game don't wipe a run in progress.
    return file.version === SAVE_VERSION ? file.game : upgradeSave(start, file.game, file.version);
  } catch {
    return null;
  }
}

export function saveGame(game: GameState) {
  try {
    const file: SaveFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), game };
    localStorage.setItem(KEY, JSON.stringify(file));
  } catch {
    // Storage unavailable (private window etc.): the game still plays, it just won't be saved.
  }
}

// Equal-start games save separately, so they never replace your singleplayer run.
const ARENA_KEY = "sis.arena";

interface ArenaFile {
  version: number;
  savedAt: string;
  world: World;
}

export function loadArena(): World | null {
  try {
    const raw = localStorage.getItem(ARENA_KEY);
    if (!raw) return null;
    const file = JSON.parse(raw) as ArenaFile;
    if (!file.world?.labs?.length) return null;
    if (file.version === SAVE_VERSION) return file.world;
    // older saves: upgrade every lab, or drop the game if any can't be
    const labs = file.world.labs.map((l) => ({ ...l, state: upgradeSave(ARENA_START, l.state, file.version) }));
    if (labs.some((l) => !l.state)) return null;
    return { ...file.world, labs: labs.map((l) => ({ ...l, state: { ...l.state!, arena: l.state!.arena ?? { self: l.id, peers: [], taken: [] } } })) };
  } catch {
    return null;
  }
}

export function saveArena(world: World) {
  try {
    const file: ArenaFile = { version: SAVE_VERSION, savedAt: new Date().toISOString(), world };
    localStorage.setItem(ARENA_KEY, JSON.stringify(file));
  } catch {
    // no storage: it still plays
  }
}

export function clearArena() {
  try {
    localStorage.removeItem(ARENA_KEY);
  } catch {
    // nothing to clear
  }
}

function savedAt(key: string): string {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ((JSON.parse(raw) as { savedAt?: string }).savedAt ?? "") : "";
  } catch {
    return "";
  }
}

/** The game you played last, whichever kind it is: Continue opens this one. */
export type LastGame = { kind: "solo"; game: GameState } | { kind: "arena"; world: World };

export function loadLastGame(): LastGame | null {
  const solo = loadGame();
  const world = loadArena();
  if (world && !world.over && (!solo || savedAt(ARENA_KEY) >= savedAt(KEY))) return { kind: "arena", world };
  if (solo) return { kind: "solo", game: solo };
  return world ? { kind: "arena", world } : null;
}
