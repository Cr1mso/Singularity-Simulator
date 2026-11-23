// The director watches your lab day by day and decides what to show: era cutscenes, cutscenes for big events,
// small "vision" cards for smaller ones, and achievement pop-ups. It also picks the music and how tense it is.
// What you've unlocked and seen is kept per run in local storage, so a reload doesn't replay anything.
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameState, NewsItem } from "../../engine/game";
import { raceLeader } from "../../engine/game";
import { RIVALS } from "../../content/rivals";
import { musicOverride, playSfx, setMusic, setMusicStress } from "../audio";
import { getSettings } from "../settings";
import type { SceneId } from "./scenes";
import {
  ACHIEVEMENTS,
  CUTSCENES,
  ERAS,
  NEWS_RULES,
  OPENING_CUTSCENE,
  endingCutscene,
  eraReached,
  inCollapse,
  stressOf,
  type Achievement,
  type Cutscene,
  type Tone,
} from "./story";

export interface Playing {
  key: number;
  cut: Cutscene;
  rival?: string;
  replay?: boolean;
}

export interface Vision {
  key: number;
  scene: SceneId;
  title: string;
  text: string;
  tone: Tone;
}

export interface Toast {
  key: number;
  a: Achievement;
}

export interface CinemaSave {
  v: 1;
  unlocked: Record<string, string>; // achievement id -> game date
  seen: string[]; // cutscene ids already played
  maxEra: number;
}

const fresh = (): CinemaSave => ({ v: 1, unlocked: {}, seen: [], maxEra: 1 });
const keyOf = (g: GameState) => `sis.cinema.v1.${g.startId}.${g.founderName}`;

function load(g: GameState): CinemaSave | null {
  try {
    const raw = localStorage.getItem(keyOf(g));
    return raw ? ({ ...fresh(), ...JSON.parse(raw) } as CinemaSave) : null;
  } catch {
    return null;
  }
}

function store(g: GameState, s: CinemaSave) {
  try {
    localStorage.setItem(keyOf(g), JSON.stringify(s));
  } catch {
    // storage full or off: the run just forgets what it has seen
  }
}

/** News items that are new since the last day we looked. */
function newNews(prev: NewsItem[], next: NewsItem[]): NewsItem[] {
  if (prev === next) return [];
  const top = prev[0];
  const out: NewsItem[] = [];
  for (const n of next) {
    if (top && (n === top || (n.date === top.date && n.text === top.text))) break;
    out.push(n);
    if (out.length > 8) break;
  }
  return out.reverse();
}

function rivalIn(text: string): string | undefined {
  return RIVALS.find((r) => text.includes(r.name))?.name;
}

let nextKey = 1;

interface Options {
  game: GameState; // your lab (in a watch-only game, the one on screen)
  active: boolean; // false when you're only watching AI labs: music only
  resumed: boolean;
  ready: boolean; // nothing else in the way (the opening briefing)
}

export function useCinema({ game, active, resumed, ready }: Options) {
  const saveRef = useRef<CinemaSave | null>(null);
  const prevRef = useRef<GameState | null>(null);
  const [queue, setQueue] = useState<Playing[]>([]);
  const [visions, setVisions] = useState<Vision[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [save, setSave] = useState<CinemaSave>(fresh);

  const pushVision = useCallback((v: Omit<Vision, "key">) => {
    const key = nextKey++;
    setVisions((list) => [...list.slice(-1), { ...v, key }]);
    playSfx("vision");
    window.setTimeout(() => setVisions((list) => list.filter((x) => x.key !== key)), 7000);
  }, []);

  const pushToast = useCallback((a: Achievement) => {
    const key = nextKey++;
    setToasts((list) => [...list.slice(-3), { a, key }]);
    window.setTimeout(() => setToasts((list) => list.filter((x) => x.key !== key)), 6000);
  }, []);

  // Watch the game.
  useEffect(() => {
    if (!active) {
      prevRef.current = game;
      return;
    }
    const settings = getSettings().general;
    let s = saveRef.current;
    const queued: Playing[] = [];
    const queueCut = (id: string, rival?: string, front = false) => {
      const cut = CUTSCENES[id];
      if (!cut || !s || s.seen.includes(id)) return false;
      s.seen = [...s.seen, id];
      if (!settings.cutscenes) return false;
      const p = { key: nextKey++, cut, rival };
      if (front) queued.unshift(p);
      else queued.push(p);
      return true;
    };

    // First look at this run: start fresh, or pick up where it was left.
    if (!s) {
      const loaded = resumed ? load(game) : null;
      if (loaded) s = loaded;
      else {
        s = fresh();
        const era = eraReached(game);
        s.maxEra = era;
        if (resumed) {
          // an older save, or one from before this version: everything already true counts, quietly
          for (const a of ACHIEVEMENTS) if (a.has?.(game)) s.unlocked[a.id] = game.date;
          s.seen = [OPENING_CUTSCENE, ...ERAS.filter((e) => e.n <= era).map((e) => e.cutscene)];
          for (const a of ACHIEVEMENTS) if (s.unlocked[a.id] && a.cutscene) s.seen.push(a.cutscene);
        } else {
          for (const a of ACHIEVEMENTS) if (a.has?.(game)) s.unlocked[a.id] = game.date;
          if (!game.arena) queueCut(OPENING_CUTSCENE); // the story so far, once, before the first era (not in Vanilla)
          queueCut(ERAS[era - 1].cutscene);
        }
      }
      saveRef.current = s;
      prevRef.current = game;
      setSave({ ...s });
      store(game, s);
      if (queued.length) setQueue((q) => [...q, ...queued]);
      return;
    }

    const p = prevRef.current;
    prevRef.current = game;
    if (!p || p === game) return;
    let changed = false;

    const unlock = (a: Achievement, rival?: string, fromNews?: string) => {
      if (s!.unlocked[a.id]) return false;
      s!.unlocked = { ...s!.unlocked, [a.id]: game.date };
      changed = true;
      if (settings.achievements) {
        pushToast(a);
        playSfx(a.tone === "good" ? "achieve-good" : a.tone === "bad" ? "achieve-bad" : "achieve-sly");
      }
      const played = a.cutscene ? queueCut(a.cutscene, rival) : false;
      if (!played && a.vision) pushVision({ scene: a.vision, title: a.title, text: fromNews ?? a.text, tone: a.tone });
      return played;
    };

    // 1. News that sets something off.
    for (const item of newNews(p.news, game.news)) {
      let cut = false;
      for (const rule of NEWS_RULES) {
        if (!rule.re(game.companyName).test(item.text)) continue;
        const rival = rivalIn(item.text);
        if (rule.achievement) {
          const a = ACHIEVEMENTS.find((x) => x.id === rule.achievement);
          if (a && unlock(a, rival, item.text)) cut = true;
        }
        if (rule.vision && !cut) {
          pushVision({ ...rule.vision, text: item.text });
          cut = true; // one picture per headline
        }
      }
    }

    // 2. Milestones that are simply true now.
    for (const a of ACHIEVEMENTS) if (a.has && !s.unlocked[a.id] && a.has(game)) unlock(a, a.id === "second" ? raceLeader(game).name : undefined);

    // a federal case that ends without the game ending
    if (p.govCase && !game.govCase && !game.gameOver) {
      const a = ACHIEVEMENTS.find((x) => x.id === "off-the-hook")!;
      unlock(a);
    }

    // 3. Eras.
    const reached = eraReached(game);
    if (reached > s.maxEra) {
      s.maxEra = reached;
      changed = true;
      queueCut(ERAS[reached - 1].cutscene);
    }
    if (inCollapse(game)) changed = queueCut("era-6") || changed;

    // 4. The end.
    if (game.gameOver && !p.gameOver) {
      const cut = endingCutscene(game.gameOver);
      if (settings.cutscenes) queued.unshift({ key: nextKey++, cut });
    }

    if (queued.length) {
      changed = true;
      setQueue((q) => (game.gameOver ? queued : [...q, ...queued]));
    }
    if (changed) {
      setSave({ ...s, seen: [...s.seen] });
      store(game, s);
    }
  }, [game, active, resumed, pushToast, pushVision]);

  // Music follows the era, the end, and how much trouble you're in.
  const playing = ready ? (queue[0] ?? null) : null;
  useEffect(() => {
    const g = game;
    const track = g.gameOver ? (g.gameOver.won ? "ascension" : "dread") : inCollapse(g) ? "collapse" : ERAS[Math.max(1, Math.min(5, saveRef.current?.maxEra ?? eraReached(g))) - 1].track;
    setMusic(track);
    setMusicStress(g.gameOver ? 0 : stressOf(g));
  }, [game, save]);
  useEffect(
    () => () => {
      setMusic("menu");
      setMusicStress(0);
      musicOverride(null);
    },
    [],
  );
  useEffect(() => {
    if (!playing) {
      musicOverride(null);
      return;
    }
    musicOverride(playing.cut.music ?? null);
    playSfx(`sting-${playing.cut.mood}` as const);
  }, [playing?.key]);

  const finish = useCallback(() => setQueue((q) => q.slice(1)), []);
  const replay = useCallback((id: string) => {
    const cut = CUTSCENES[id];
    if (cut) setQueue((q) => [{ key: nextKey++, cut, replay: true }, ...q]);
  }, []);
  const dismissVision = useCallback((key: number) => setVisions((list) => list.filter((x) => x.key !== key)), []);

  return { playing, visions, toasts, save, finish, replay, dismissVision };
}
