// Autosave: one saved game, kept in this browser's local storage.
import { STARTS } from "../content/starts";
import { SAVE_VERSION, type GameState } from "../engine/game";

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
    if (file.version !== SAVE_VERSION || !file.game?.date || !STARTS.some((s) => s.id === file.game.startId)) return null;
    return file.game;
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
