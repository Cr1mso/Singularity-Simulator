// Autosave: one saved game, kept in this browser's local storage.
import { STARTS } from "../content/starts";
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
