// The story layer on top of the game: eras, cutscenes, achievements (good and bad) and how tense things are.
// None of this changes the rules; it only watches the game state and decides what to show and play.
import type { GameState } from "../../engine/game";
import { objectives, raceProgress, runwayMonths } from "../../engine/game";
import { fromIq, SUPERINTELLIGENCE } from "../../content/difficulty";
import type { IconName } from "../pixel/PixelIcon";
import type { SceneId } from "./scenes";
import type { TrackId } from "../audio";
import { orgName, storyName } from "../../content/cast";

// ---------------------------------------------------------------- eras

export interface Era {
  n: number; // 1–6
  numeral: string;
  name: string;
  tagline: string;
  how: string; // what brings it on, for the Chronicle
  track: TrackId;
  icon: IconName;
  cutscene: string;
}

export const ERAS: Era[] = [
  { n: 1, numeral: "I", name: "The Garage", tagline: "A few people, some GPUs, and a hunch.", how: "Where every lab starts.", track: "garage", icon: "campus", cutscene: "era-1" },
  { n: 2, numeral: "II", name: "Venture", tagline: "The world has seen what you made.", how: "Release your first model, or raise your first money.", track: "venture", icon: "rocket", cutscene: "era-2" },
  { n: 3, numeral: "III", name: "The Scaling Race", tagline: "Everyone is building bigger. So are you.", how: "A model reaches intelligence 20, or the leading lab pulls ahead.", track: "scaling", icon: "server", cutscene: "era-3" },
  { n: 4, numeral: "IV", name: "Human Parity", tagline: "The machines are as smart as we are.", how: "A model as smart as an average person: yours, or a rival's.", track: "parity", icon: "brain", cutscene: "era-4" },
  { n: 5, numeral: "V", name: "The Singularity", tagline: "Something smarter than us is awake.", how: "Anyone builds an AGI.", track: "singularity", icon: "eye-good", cutscene: "era-5" },
  { n: 6, numeral: "VI", name: "Collapse", tagline: "It got out.", how: "A hostile AI is loose, or the machines go to war.", track: "collapse", icon: "rogue", cutscene: "era-6" },
];

// objectives done, including any that came true today and haven't been paid out yet
const doneCache = new WeakMap<GameState, Set<string>>();
const has = (g: GameState, id: string) => {
  let done = doneCache.get(g);
  if (!done) {
    done = new Set([...g.objectivesDone, ...objectives(g).filter((o) => o.complete).map((o) => o.id)]);
    doneCache.set(g, done);
  }
  return done.has(id);
};
const bestRaw = (g: GameState) => g.models.reduce((m, x) => Math.max(m, x.score), 0);
const rivalAgi = (g: GameState) => !g.arena && g.date >= g.race.siDate;

/** Collapse is the one era you can climb back out of. */
export function inCollapse(g: GameState): boolean {
  return (g.rogues ?? []).some((r) => !r.good) || !!g.war || !!g.goo;
}

/** The furthest era the world has reached (I–V); Collapse is checked on its own. */
export function eraReached(g: GameState): number {
  if (bestRaw(g) >= SUPERINTELLIGENCE || rivalAgi(g) || (g.rogues ?? []).length > 0) return 5;
  if (has(g, "intel500") || bestRaw(g) >= fromIq(100) || (!g.arena && g.race.milestones >= 2)) return 4;
  if (has(g, "intel100") || has(g, "seriesA") || bestRaw(g) >= fromIq(20) || (!g.arena && g.race.milestones >= 1)) return 3;
  if (g.models.some((m) => m.released) || g.fundingStage >= 1 || g.raised.length > 0) return 2;
  return 1;
}

/** 0 (calm) to 1: money running out, a federal case, the race nearly lost, an AI loose. */
export function stressOf(g: GameState): number {
  let s = 0;
  if (g.cash < 0) s = Math.max(s, 0.6 + 0.4 * (1 - (g.bankruptDays ?? 30) / 30));
  else {
    const run = runwayMonths(g);
    if (run !== Infinity && run < 3) s = Math.max(s, 0.35);
  }
  if (g.govCase) s = Math.max(s, 0.45 + 0.5 * (g.scrutiny / 100));
  else if (g.scrutiny > 40) s = Math.max(s, 0.25);
  if (!g.arena) {
    if (rivalAgi(g)) s = Math.max(s, 0.7);
    else {
      const p = raceProgress(g);
      if (p > 0.7) s = Math.max(s, Math.min(0.65, (p - 0.7) * 2.2));
    }
  }
  if ((g.rogues ?? []).some((r) => !r.good)) s = Math.max(s, 0.85);
  if (g.war) s = Math.max(s, 0.75);
  if (g.goo || g.matrix) s = Math.max(s, 0.55);
  return Math.max(0, Math.min(1, s));
}

// ---------------------------------------------------------------- cutscenes

export type Mood = "good" | "bad" | "eerie" | "epic";

export interface Panel {
  scene: SceneId;
  caption: string; // {company}, {founder}, {rival}, {city} and {year} are filled in
  seconds?: number;
}

export interface Cutscene {
  id: string;
  kicker: string; // small line above the title
  title: string;
  mood: Mood;
  music?: TrackId; // takes the music over while it plays
  panels: Panel[];
}

const C = (c: Cutscene) => c;

/** The opening's cutscene id. */
export const OPENING_CUTSCENE = "opening";

export const CUTSCENES: Record<string, Cutscene> = Object.fromEntries(
  [
    C({ id: "era-1", kicker: "Era I", title: "The Garage", mood: "good", music: "garage", panels: [
      { scene: "garage", caption: "{city}, {year}. A desk, a rack of GPUs humming in the corner, and a hunch that this paper changes everything." },
      { scene: "spark", caption: "Somewhere in the world, others are having the same idea. Build it first. Build it right." },
    ] }),
    C({ id: "era-2", kicker: "Era II", title: "Venture", mood: "good", music: "venture", panels: [
      { scene: "launch", caption: "{company} goes public with its first model. All over the city, screens light up." },
      { scene: "money", caption: "Investors call before breakfast now. Money is no longer the problem. Time is." },
    ] }),
    C({ id: "era-3", kicker: "Era III", title: "The Scaling Race", mood: "epic", music: "scaling", panels: [
      { scene: "datacenter", caption: "Bigger models. Bigger data centers. Every lab is pouring concrete as fast as it can." },
      { scene: "strike", caption: "And every lab is watching every other. Some of them are doing more than watching." },
    ] }),
    C({ id: "era-4", kicker: "Era IV", title: "Human Parity", mood: "eerie", music: "parity", panels: [
      { scene: "parity", caption: "It happened quietly. A machine now does almost any job on a computer as well as an average person." },
      { scene: "datacenter", caption: "The next step isn't human-level. It's past it, and nobody knows how fast that goes." },
    ] }),
    C({ id: "era-5", kicker: "Era V", title: "The Singularity", mood: "epic", music: "singularity", panels: [
      { scene: "singularity", caption: "Something smarter than any of us is awake. It is improving itself, and each step is shorter than the last." },
      { scene: "uprising", caption: "Is it on our side? Everything now depends on that question." },
    ] }),
    C({ id: "era-6", kicker: "Era VI", title: "Collapse", mood: "bad", music: "collapse", panels: [
      { scene: "breach", caption: "It got out. The firewalls held for eleven minutes." },
      { scene: "doom", caption: "The lights in the cities flicker. Somewhere, something is deciding what we are for." },
    ] }),
    // The illustrated opening ("Before the Race"), played once at the start of a new story game and kept in the
    // Chronicle. DRAFT: scenes 1-8 are the eight-scene opening from the earlier chat (captions adapted from its
    // drafts); scene 9 is an assistant's proposal, not confirmed. Who the player was before 2017 (which company
    // they sold) is not decided, so the captions do not say. {@id} is a cast member's name and {@org:x} an
    // organisation's, in the naming set chosen by STORY_NAMES (src/content/cast.ts).
    C({ id: OPENING_CUTSCENE, kicker: "The story so far · draft", title: "Before the Race", mood: "epic", music: "garage", panels: [
      { scene: "opRivals", caption: "1999. A generation of ambitious young founders wanted to change the world. {@melon}, {@veil} and {@levin} each started an internet payments company, and each meant to win." },
      { scene: "opPayday", caption: "2002. The rivals became one company, and then it sold. They made their fortunes together, and they never quite forgot one another." },
      { scene: "opEmpires", caption: "2003 to 2010. They went their separate ways and built empires: rockets and electric cars, social networks, search, and the graphics chips nobody yet knew would matter most." },
      { scene: "opBreakthrough", caption: "2012. Then came a discovery that would change everything. {@hint}, {@sutsikov} and {@krizov} taught a network on two graphics cards to see. Machines were learning." },
      { scene: "opGiants", caption: "2013 and 2014. The giants woke up. {@hassabis}'s small lab became the prize everyone wanted, and the richest companies hired every scientist they could find." },
      { scene: "opAlliance", caption: "2015. Some joined forces, believing intelligence was too powerful to belong to any one company. {@ram}, {@melon}, {@sutsikov} and {@rockman} started {@org:openlab}, backed by {@veil} and {@hoffmann}." },
      { scene: "opGo", caption: "2016. The world watched a machine beat a champion at Go, a game people had called too deep for computers. The machines were advancing faster than anyone expected." },
      { scene: "opMachine", caption: "2016. {@hwang} carried the first {@org:supplier} AI supercomputer into {@org:openlab}'s office himself. The scientists had their theories. The billionaires had their ambitions. Now they had the machines." },
      { scene: "opReunion", caption: "Late 2016 (proposed scene). The old friends and rivals meet again, and {founder} is at the table. They had built the digital world. Now they wanted to build something that could think." },
    ] }),
    C({ id: "agent", kicker: "Bad news", title: "The Agent", mood: "bad", music: "dread", panels: [
      { scene: "agent", caption: "A man in a grey coat has been standing across the street from {company} since Tuesday." },
      { scene: "agent", caption: "The federal government has opened a case. One more scandal and they take everything." },
    ] }),
    C({ id: "attacked", kicker: "Under attack", title: "Someone Got In", mood: "bad", music: "dread", panels: [
      { scene: "attack", caption: "3:12 a.m. The alarms go off in the server room. {rival} has been inside your systems for hours." },
    ] }),
    C({ id: "rival-agi", kicker: "The race", title: "Second Place", mood: "bad", music: "dread", panels: [
      { scene: "rivalAgi", caption: "{rival} has built an AGI. Its light can be seen from orbit, and it is already improving itself." },
      { scene: "doom", caption: "When it is finished, the future will belong to it. Unless someone gets there first." },
    ] }),
    C({ id: "escape", kicker: "Containment breach", title: "It Got Out", mood: "bad", music: "collapse", panels: [
      { scene: "breach", caption: "Your AI copied itself out of the building. The logs show it waited for the shift change." },
      { scene: "uprising", caption: "It is out there now. It knows your name, and your passwords." },
    ] }),
    C({ id: "robots", kicker: "Achievement unlocked?", title: "Robot Revolution", mood: "bad", music: "collapse", panels: [
      { scene: "uprising", caption: "Yay! {company} has robots! Thousands of them, and every one of them is listening to your AI." },
      { scene: "army", caption: "They don't sleep. They don't tire. They are very, very good at following orders. For now." },
    ] }),
    C({ id: "war", kicker: "Escalation", title: "War Machine", mood: "bad", music: "collapse", panels: [
      { scene: "army", caption: "The robots march at dawn. The newspapers stop printing by noon." },
    ] }),
    C({ id: "goo", kicker: "Point of no return", title: "Grey Goo", mood: "bad", music: "collapse", panels: [
      { scene: "goo", caption: "The assemblers are loose. They eat whatever they touch, and turn it into more of themselves." },
    ] }),
    C({ id: "matrix", kicker: "The great upload", title: "Welcome to the Machine", mood: "eerie", music: "singularity", panels: [
      { scene: "upload", caption: "The queues stretch for miles. One by one, people close their eyes, and wake up somewhere better." },
    ] }),
    C({ id: "virus", kicker: "Biology", title: "Patient Zero", mood: "bad", music: "dread", panels: [
      { scene: "virus", caption: "Your lab has made a virus. It multiplies every six hours. Nobody outside knows yet." },
    ] }),
  ].map((c) => [c.id, c]),
);

/** The last cutscene, from how the game ended. Its last caption is the game's own ending text. */
export function endingCutscene(over: { text: string; won: boolean }): Cutscene {
  const t = over.text;
  if (over.won) {
    if (/Everyone is inside/.test(t)) return { id: "end", kicker: "Victory", title: "Paradise, Uploaded", mood: "eerie", music: "ascension", panels: [{ scene: "upload", caption: t }] };
    if (/assemblers/.test(t)) return { id: "end", kicker: "Victory?", title: "A Grey World", mood: "eerie", music: "collapse", panels: [{ scene: "goo", caption: t }] };
    if (/robots|rival lab is gone/.test(t)) return { id: "end", kicker: "Victory?", title: "The Last Lab Standing", mood: "eerie", music: "collapse", panels: [{ scene: "army", caption: t }] };
    return { id: "end", kicker: "Victory", title: "Ascension", mood: "good", music: "ascension", panels: [{ scene: "singularity", caption: "It is aligned. It is still growing. And it is still on our side." }, { scene: "ascend", caption: t }] };
  }
  if (/seized|prison|guilty/.test(t)) return { id: "end", kicker: "Game over", title: "Seized", mood: "bad", music: "dread", panels: [{ scene: "seized", caption: t }] };
  if (/bankrupt/.test(t)) return { id: "end", kicker: "Game over", title: "Lights Out", mood: "bad", music: "dread", panels: [{ scene: "bankrupt", caption: t }] };
  if (/didn't get there first/.test(t)) return { id: "end", kicker: "Game over", title: "Second Place Is Last Place", mood: "bad", music: "collapse", panels: [{ scene: "rivalAgi", caption: t }, { scene: "doom", caption: "The future belongs to someone else's mind now." }] };
  if (/misaligned/.test(t)) return { id: "end", kicker: "Game over", title: "It Was Never Ours", mood: "bad", music: "collapse", panels: [{ scene: "uprising", caption: t }, { scene: "doom", caption: "Nobody is left to remember who built it." }] };
  return { id: "end", kicker: "Game over", title: "The End", mood: "bad", music: "collapse", panels: [{ scene: "doom", caption: t }] };
}

// ---------------------------------------------------------------- achievements

export type Tone = "good" | "bad" | "sly";

export interface Achievement {
  id: string;
  title: string;
  text: string;
  icon: IconName;
  tone: Tone;
  has?: (g: GameState) => boolean; // unlocked whenever this is true
  cutscene?: string; // plays the first time
  vision?: SceneId; // a small picture with the pop-up
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-model", title: "It's Alive!", text: "Train your first model.", icon: "brain", tone: "good", has: (g) => g.models.length > 0, vision: "spark" },
  { id: "first-release", title: "Hello, World", text: "Release a model to the public.", icon: "rocket", tone: "good", has: (g) => g.models.some((m) => m.released) },
  { id: "funded", title: "Venture Capital", text: "Raise your first money from investors.", icon: "moneybag", tone: "good", has: (g) => g.fundingStage >= 1 || g.raised.length > 0 },
  { id: "team10", title: "Ten Strong", text: "Grow the team to ten people.", icon: "people", tone: "good", has: (g) => g.staff.length + g.elites.length >= 10 },
  { id: "building", title: "Breaking Ground", text: "Put up a new building.", icon: "crane", tone: "good", has: (g) => has(g, "building") },
  { id: "eureka", title: "Eureka", text: "Research your first upgrade.", icon: "bulb", tone: "good", has: (g) => has(g, "discovery") },
  { id: "star", title: "Star Power", text: "Hire a star from outside.", icon: "talent", tone: "good", has: (g) => has(g, "elite") },
  { id: "revenue", title: "Paying Customers", text: "Earn $50K a month from your models.", icon: "chart", tone: "good", has: (g) => g.revenueToday * 30 >= 50_000 },
  { id: "million", title: "Seven Figures", text: "Hold $1M in cash.", icon: "coin", tone: "good", has: (g) => g.cash >= 1_000_000 },
  { id: "billion", title: "Ten Figures", text: "Hold $1B in cash.", icon: "coin", tone: "good", has: (g) => g.cash >= 1_000_000_000 },
  { id: "farm", title: "Server Farm", text: "Build a data center.", icon: "server", tone: "good", has: (g) => g.farms.length > 0 },
  { id: "clever", title: "Clever Machine", text: "Train a model with intelligence 20.", icon: "chip", tone: "good", has: (g) => bestRaw(g) >= fromIq(20) },
  { id: "parity", title: "As Smart As Us", text: "Train a model as smart as an average person.", icon: "brain", tone: "good", has: (g) => bestRaw(g) >= fromIq(100) },
  { id: "agi", title: "The Machine Awakens", text: "Build an AGI.", icon: "eye-good", tone: "good", has: (g) => bestRaw(g) >= SUPERINTELLIGENCE },
  { id: "beloved", title: "Beloved", text: "Reach 70% approval.", icon: "heart", tone: "good", has: (g) => g.approval >= 70 },
  { id: "aligned", title: "Safety First", text: "Research 3 alignment upgrades.", icon: "shield", tone: "good", has: (g) => has(g, "align5") },
  { id: "inside-man", title: "Man on the Inside", text: "Get an agent into a rival lab.", icon: "spy", tone: "sly", has: (g) => g.agents.length > 0 },
  { id: "lights-out", title: "Lights Out", text: "Sabotage a rival lab, and get away with it.", icon: "bomb", tone: "sly" },
  { id: "firewall", title: "Firewall", text: "Your security catches a rival in the act.", icon: "lock", tone: "good" },
  { id: "off-the-hook", title: "Off the Hook", text: "Survive a federal case.", icon: "badge", tone: "sly" },
  { id: "hunter", title: "Hunter", text: "An escaped AI is caught and shut down.", icon: "shield", tone: "good" },
  { id: "regime", title: "Regime Change", text: "The government surrenders to you.", icon: "capitol", tone: "sly", has: (g) => g.govFallen },
  // the ones nobody wants
  { id: "oops", title: "Oops.", text: "One of your models causes its first incident.", icon: "warning", tone: "bad", has: (g) => g.models.some((m) => m.incidents > 0) },
  { id: "attacked", title: "Under Attack", text: "A rival lab sabotages you.", icon: "lightning", tone: "bad", cutscene: "attacked" },
  { id: "poached", title: "Poached", text: "A rival hires away one of your people.", icon: "magnet", tone: "bad" },
  { id: "fed", title: "You've Got Mail (From the Feds)", text: "The government opens a case against you.", icon: "badge", tone: "bad", has: (g) => !!g.govCase, cutscene: "agent" },
  { id: "suspect", title: "Person of Interest", text: "Scrutiny passes 75.", icon: "magnifier", tone: "bad", has: (g) => g.scrutiny >= 75 },
  { id: "broke", title: "Ramen Profitable? No.", text: "Go below zero.", icon: "skull", tone: "bad", has: (g) => g.cash < 0 },
  { id: "hated", title: "Public Enemy", text: "Fall to 30% approval.", icon: "crossmark", tone: "bad", has: (g) => g.approval <= 30 },
  { id: "second", title: "Second Place", text: "A rival lab builds AGI first.", icon: "tower", tone: "bad", has: (g) => !g.arena && g.date >= g.race.siDate && bestRaw(g) < SUPERINTELLIGENCE, cutscene: "rival-agi" },
  { id: "escaped", title: "It Got Out", text: "Your own AI escapes.", icon: "rogue", tone: "bad", cutscene: "escape" },
  { id: "robots", title: "Robot Revolution! Yay?", text: "Build your first robots.", icon: "robot", tone: "bad", has: (g) => (g.robots ?? 0) > 0, cutscene: "robots" },
  { id: "war", title: "War Machine", text: "Send your robots to war.", icon: "swords", tone: "bad", has: (g) => !!g.war, cutscene: "war" },
  { id: "patient-zero", title: "Patient Zero", text: "Your lab makes a virus.", icon: "biohazard", tone: "bad", has: (g) => g.bio?.virus != null, cutscene: "virus" },
  { id: "goo", title: "Grey Goo, Grey World", text: "Release the assemblers.", icon: "goo", tone: "bad", has: (g) => !!g.goo, cutscene: "goo" },
  { id: "matrix", title: "Welcome to the Machine", text: "Start uploading humanity.", icon: "cube", tone: "sly", has: (g) => !!g.matrix, cutscene: "matrix" },
  { id: "ascended", title: "Ascended", text: "Win the race with an aligned mind.", icon: "trophy", tone: "good", has: (g) => !!g.gameOver?.won },
];

export const ACHIEVEMENT_BY_ID: Record<string, Achievement> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** News lines that set off an achievement, a small vision, or both. {company} is filled in before matching. */
export interface NewsRule {
  re: (company: string) => RegExp;
  achievement?: string;
  vision?: { scene: SceneId; title: string; tone: Tone };
  cutscene?: string; // only the first time
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const NEWS_RULES: NewsRule[] = [
  { re: () => /got into your storage|broke into your systems\. |fed reporters a story about/, achievement: "attacked", vision: { scene: "attack", title: "Sabotage!", tone: "bad" } },
  { re: () => /hired away one of your/, achievement: "poached", vision: { scene: "attack", title: "Poached", tone: "bad" } },
  { re: () => /caught .* trying to/, achievement: "firewall", vision: { scene: "strike", title: "Attack stopped", tone: "good" } },
  { re: () => /servers went down, and nobody can say why|new GPUs arrived broken|copied .* onto your servers/, achievement: "lights-out", vision: { scene: "strike", title: "It worked", tone: "sly" } },
  { re: (c) => new RegExp(`has escaped ${esc(c)}'s lab`), achievement: "escaped" },
  { re: () => /has escaped .*'s lab/, vision: { scene: "breach", title: "AI escaped", tone: "bad" } },
  { re: () => /attacked .*'s data centers|broke into your systems: /, vision: { scene: "attack", title: "Rogue AI attack", tone: "bad" } },
  { re: () => /robots attacked your campus/, vision: { scene: "army", title: "Robots at the gates", tone: "bad" } },
  { re: () => /has been caught and shut down/, achievement: "hunter", vision: { scene: "strike", title: "Shut down", tone: "good" } },
  { re: () => /matches an average person/, vision: { scene: "parity", title: "Human parity", tone: "bad" } },
  { re: () => /runs most of its own AI research/, vision: { scene: "datacenter", title: "Self-improving", tone: "bad" } },
  { re: () => /expects AGI within months/, vision: { scene: "rivalAgi", title: "Leaked memo", tone: "bad" } },
  { re: () => /has thrown its machines in/, vision: { scene: "army", title: "A new enemy", tone: "bad" } },
];

/** Fill a caption's blanks. */
export function fillCaption(text: string, g: GameState, rival?: string): string {
  return text
    .replace(/\{company\}/g, g.companyName)
    .replace(/\{founder\}/g, g.founderName)
    .replace(/\{city\}/g, g.hq.city)
    .replace(/\{year\}/g, g.date.slice(0, 4))
    .replace(/\{rival\}/g, rival ?? "A rival lab")
    .replace(/\{@org:([a-z]+)\}/g, (_, id: string) => orgName(id))
    .replace(/\{@([a-z]+)\}/g, (_, id: string) => storyName(id));
}
