// Player settings, saved in this browser. Read with useSettings(); change with updateSettings().
import { useSyncExternalStore } from "react";
import type { TwidRate } from "../content/twids";

export type DateFormat = "dmy" | "mdy" | "iso";
export type Theme = "arcade" | "dark" | "light" | "color" | "parchment" | "contrast";
export type Autosave = "off" | "monthly" | "yearly";

export interface Settings {
  general: { autoPauseOnEvents: boolean; tutorialTips: boolean; autosave: Autosave; language: "en"; twidRate: TwidRate; cutscenes: boolean; achievements: boolean };
  audio: { master: number; music: number; effects: number; muteInBackground: boolean };
  visual: { theme: Theme; animatedBackground: boolean; dateFormat: DateFormat; countryNamesOnHover: boolean; labLabels: boolean; labGuides: boolean; mapColors: boolean };
}

export const DEFAULT_SETTINGS: Settings = {
  general: { autoPauseOnEvents: true, tutorialTips: true, autosave: "monthly", language: "en", twidRate: "normal", cutscenes: true, achievements: true },
  audio: { master: 80, music: 70, effects: 80, muteInBackground: true },
  visual: { theme: "arcade", animatedBackground: true, dateFormat: "dmy", countryNamesOnHover: true, labLabels: true, labGuides: true, mapColors: true },
};

const KEY = "sis.settings.v2";
// v1 settings are carried over, all but the theme: this version's pixel-art look is the new default.
const OLD_KEY = "sis.settings.v1";
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    const old = raw ? null : localStorage.getItem(OLD_KEY);
    if (!raw && !old) return DEFAULT_SETTINGS;
    const saved = JSON.parse((raw ?? old)!) as Partial<Settings>;
    if (!raw && saved.visual) saved.visual = { ...saved.visual, theme: DEFAULT_SETTINGS.visual.theme };
    return {
      general: { ...DEFAULT_SETTINGS.general, ...saved.general },
      audio: { ...DEFAULT_SETTINGS.audio, ...saved.audio },
      visual: { ...DEFAULT_SETTINGS.visual, ...saved.visual },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: Settings = load();

/** Run `fn` whenever settings change. Returns an unsubscribe function. */
export function onSettingsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getSettings(): Settings {
  return current;
}

export function updateSettings<K extends keyof Settings>(section: K, patch: Partial<Settings[K]>) {
  current = { ...current, [section]: { ...current[section], ...patch } };
  save();
}

export function resetSettings() {
  current = DEFAULT_SETTINGS;
  save();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable (private window etc.): settings still apply for this session.
  }
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
