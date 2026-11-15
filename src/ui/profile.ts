// Your player profile, saved in this browser: the name new games start with and how your character looks.
// Read with useProfile(); change with updateProfile().
import { useSyncExternalStore } from "react";

export interface Look {
  skin: number; // index into the palettes in Avatar.tsx
  hairStyle: number;
  hairColor: number;
  shirt: number;
  background: number;
  glasses: boolean;
  beard: boolean;
}

export interface Profile {
  name: string;
  company: string; // the company name new games start with (blank: each start's own suggestion)
  look: Look;
}

export const DEFAULT_PROFILE: Profile = {
  name: "",
  company: "",
  look: { skin: 1, hairStyle: 0, hairColor: 2, shirt: 1, background: 0, glasses: false, beard: false },
};

const KEY = "sis.profile.v1";
const listeners = new Set<() => void>();

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PROFILE;
    const saved = JSON.parse(raw) as Partial<Profile>;
    return { name: typeof saved.name === "string" ? saved.name : "", company: typeof saved.company === "string" ? saved.company : "", look: { ...DEFAULT_PROFILE.look, ...saved.look } };
  } catch {
    return DEFAULT_PROFILE;
  }
}

let current: Profile = load();

export function getProfile(): Profile {
  return current;
}

export function updateProfile(patch: Partial<Profile>) {
  current = { ...current, ...patch, look: { ...current.look, ...patch.look } };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable (private window etc.): the profile still applies for this session.
  }
  listeners.forEach((l) => l());
}

export function useProfile(): Profile {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
