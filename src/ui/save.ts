// Autosave: one saved game, kept in this browser's local storage.
import { ARENA_START, STARTS } from "../content/starts";
import type { World } from "../engine/arena";
import { compressToUTF16, decompressFromUTF16 } from "lz-string";
import { SAVE_VERSION, upgradeSave, type GameState } from "../engine/game";

const KEY = "sis.save";

// A save is plain JSON, or, when that's too big for the browser's storage, compressed and marked with this.
const PACKED = "lz:";

function readFile<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  return JSON.parse(raw.startsWith(PACKED) ? decompressFromUTF16(raw.slice(PACKED.length)) ?? "null" : raw) as T;
}

/** Plain JSON is quick to write; long games can outgrow storage, so those are compressed (about ten times smaller). */
function writeFile(key: string, file: unknown) {
  const json = JSON.stringify(file);
  try {
    localStorage.setItem(key, json);
  } catch {
    localStorage.removeItem(key); // make room: the old copy and the new one may not fit together
    localStorage.setItem(key, PACKED + compressToUTF16(json));
  }
}

interface SaveFile {
  version: number;
  savedAt: string;
  game: GameState;
}

export function loadGame(): GameState | null {
  try {
    const file = readFile<SaveFile>(KEY);
    if (!file) return null;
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
    writeFile(KEY, file);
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
    const file = readFile<ArenaFile>(ARENA_KEY);
    if (!file?.world?.labs?.length) return null;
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
    writeFile(ARENA_KEY, file);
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
    return readFile<{ savedAt?: string }>(key)?.savedAt ?? "";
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

// ---------------------------------------------------------------- save files (export / import)
// Everything the game keeps in local storage (the singleplayer and Vanilla saves, settings, profile, what cutscenes
// you've seen), as one .json file. Used to move a save between the browser and the desktop app, or to back it up.
const STORE_PREFIXES = ["sis.", "ss-"];
export interface SaveBundle { kind: "singulator-save"; version: number; exportedAt: string; keys: Record<string, string> }

export function exportSaveBundle(): SaveBundle {
  const keys: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && STORE_PREFIXES.some((p) => k.startsWith(p))) keys[k] = localStorage.getItem(k) ?? "";
  }
  return { kind: "singulator-save", version: SAVE_VERSION, exportedAt: new Date().toISOString(), keys };
}

/** Write a bundle back. Returns what was imported, or throws with a reason the player can read. */
export function importSaveBundle(text: string): { keys: number; hasGame: boolean } {
  let b: SaveBundle;
  try { b = JSON.parse(text); } catch { throw new Error("That file is not a save file (it isn't JSON)."); }
  if (b?.kind !== "singulator-save" || !b.keys || typeof b.keys !== "object") throw new Error("That file is not a Singulator save file.");
  const entries = Object.entries(b.keys).filter(([k, v]) => STORE_PREFIXES.some((p) => k.startsWith(p)) && typeof v === "string");
  if (!entries.length) throw new Error("That save file is empty.");
  for (const [k, v] of entries) localStorage.setItem(k, v);
  return { keys: entries.length, hasGame: entries.some(([k]) => k === KEY || k === ARENA_KEY) };
}
