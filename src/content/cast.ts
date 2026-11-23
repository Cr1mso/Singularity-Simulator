// The cast: fictional, stylised parody characters for portraits (phone, Twiddle, talent cards) and cutscenes.
// Looks are broad traits only (hair, glasses, clothes, build), drawn in one pixel style by src/ui/people/pixelPeople.ts.
// No real photos are stored anywhere; nothing here is a likeness of a real person.
//
// NAMES ARE NOT RECONCILED. The earlier chat (docs/GAME_AND_STORY.md) and the game (twids.ts, rivals.ts, elites.ts)
// use different fictional names for the same parody role. Each entry keeps its PDF name as `name` and lists the
// game's name in `game`; the game keeps showing its own names until the team decides (open question in the doc).
// status: "confirmed" = the user named this character in the PDF; "proposed" = an assistant's proposal in the PDF;
// "new" = proposed in this merge pass, needs approval; "game" = a character only the game (singulator113) has.

export type HairStyle = "short" | "messy" | "curly" | "crop" | "receding" | "wild" | "swept" | "combed" | "thin" | "bald" | "long" | "bob" | "bun" | "pompadour" | "slick" | "buzz";
export type Outfit = "suit" | "hoodie" | "tee" | "leather" | "blazer" | "sweater" | "shirt" | "tux" | "cardigan" | "dress";
export type Mouth = "neutral" | "smile" | "grin" | "smirk" | "frown" | "open";

export interface PixelLook {
  skin: number; // 0 (lightest) to 5 (darkest)
  hair: HairStyle;
  hairColor: "black" | "darkbrown" | "brown" | "auburn" | "blond" | "orange" | "grey" | "white" | "salt";
  eyes?: "dark" | "blue" | "green";
  glasses?: "round" | "square" | "thin" | "shades";
  face?: "stubble" | "beard" | "mustache" | "goatee";
  outfit: Outfit;
  color: string; // main clothing colour name from the people palette
  inner?: string; // shirt/tee under a jacket
  tie?: string;
  cap?: string; // cap colour
  capText?: string; // 3-4 letters, fictional
  lanyard?: string;
  build?: "slim" | "average" | "broad";
  age?: "young" | "mid" | "old";
  mouth?: Mouth;
  bg: string; // portrait background colour name
}

export interface CastMember {
  id: string;
  name: string;
  game?: string; // the name the game (singulator113) uses for the same parody role, if any
  role: string;
  status: "confirmed" | "proposed" | "new" | "game";
  look: PixelLook;
}

const C = (c: CastMember) => c;

export const CAST: CastMember[] = [
  // ---- named by the user in the PDF
  C({ id: "ram", name: "Ram Shiftman", game: "Stan Alan", role: "Founder; runs the lab the game calls OpenIntelligence", status: "confirmed",
    look: { skin: 1, hair: "messy", hairColor: "brown", eyes: "blue", outfit: "suit", color: "navy", inner: "white", tie: "navy", mouth: "neutral", build: "slim", bg: "teal" } }),
  C({ id: "melon", name: "Melon Eusk", game: "Leon Rusk", role: "Rockets, cars, memes; founder of the lab the game calls Vantage", status: "confirmed",
    look: { skin: 0, hair: "swept", hairColor: "darkbrown", outfit: "blazer", color: "black", inner: "black", cap: "black", capText: "MARS", mouth: "smirk", build: "broad", bg: "slate" } }),
  C({ id: "mario", name: "Mario Amudhini", game: "Dorian Amsel", role: "Research leader; founder of the lab the game calls Humane", status: "confirmed",
    look: { skin: 1, hair: "curly", hairColor: "darkbrown", glasses: "round", outfit: "sweater", color: "blue", inner: "white", mouth: "smile", build: "average", bg: "sand" } }),
  C({ id: "tump", name: "Donal Tump", game: "President Duck", role: "Politician", status: "confirmed",
    look: { skin: 2, hair: "pompadour", hairColor: "blond", outfit: "suit", color: "navy", inner: "white", tie: "red", mouth: "frown", build: "broad", age: "old", bg: "red" } }),
  C({ id: "jole", name: "Eepy Jole", game: "President Coffee", role: "Politician", status: "confirmed",
    look: { skin: 0, hair: "thin", hairColor: "white", eyes: "blue", glasses: "shades", outfit: "suit", color: "navy", inner: "white", tie: "blue", mouth: "grin", build: "slim", age: "old", bg: "blue" } }),
  // ---- proposed in the PDF (assistant drafts)
  C({ id: "veil", name: "Peter Veil", role: "Investor and connector (Veil Capital)", status: "proposed",
    look: { skin: 0, hair: "receding", hairColor: "darkbrown", eyes: "blue", outfit: "suit", color: "navy", inner: "white", tie: "grey", mouth: "neutral", build: "average", age: "mid", bg: "plum" } }),
  C({ id: "hwang", name: "Jinsen Hwang", role: "GreenCore's founder (the GPU supplier)", status: "proposed",
    look: { skin: 2, hair: "combed", hairColor: "salt", glasses: "thin", outfit: "leather", color: "black", inner: "black", mouth: "grin", build: "average", age: "mid", bg: "green" } }),
  C({ id: "hint", name: "Professor Geoffrey Hint", role: "Scientist, mentor, commentator", status: "proposed",
    look: { skin: 0, hair: "thin", hairColor: "white", eyes: "blue", outfit: "suit", color: "charcoal", inner: "grey", tie: "brown", mouth: "neutral", build: "slim", age: "old", bg: "night" } }),
  C({ id: "sutsikov", name: "Ilya Sutsikov", game: "Ivan Sevinchi", role: "Research leader", status: "proposed",
    look: { skin: 0, hair: "bald", hairColor: "darkbrown", eyes: "dark", outfit: "shirt", color: "charcoal", mouth: "neutral", build: "slim", bg: "night" } }),
  C({ id: "rockman", name: "Greg Rockman", role: "Engineering leader", status: "proposed",
    look: { skin: 1, hair: "curly", hairColor: "brown", glasses: "square", outfit: "hoodie", color: "grey", inner: "navy", mouth: "grin", build: "average", bg: "sand" } }),
  C({ id: "hassabis", name: "Demos Hassabis", role: "Scientist-founder (the game's Moodol research lab)", status: "proposed",
    look: { skin: 2, hair: "crop", hairColor: "black", outfit: "sweater", color: "navy", inner: "white", mouth: "smile", build: "slim", bg: "teal" } }),
  C({ id: "zuckenberg", name: "Mark Zuckenberg", role: "Platform founder (the game's Helix)", status: "proposed",
    look: { skin: 0, hair: "crop", hairColor: "brown", outfit: "tee", color: "grey", mouth: "neutral", build: "average", bg: "blue" } }),
  C({ id: "levin", name: "Max Levin", role: "Earlier payment-company history", status: "proposed",
    look: { skin: 1, hair: "short", hairColor: "black", glasses: "thin", outfit: "shirt", color: "white", mouth: "smile", build: "slim", bg: "slate" } }),
  C({ id: "hoffmann", name: "Reed Hoffmann", role: "Founder network and investment", status: "proposed",
    look: { skin: 1, hair: "short", hairColor: "brown", glasses: "round", outfit: "shirt", color: "blue", mouth: "smile", build: "broad", bg: "sand" } }),
  C({ id: "stacks", name: "David Stacks", role: "Business and political connections", status: "proposed",
    look: { skin: 0, hair: "slick", hairColor: "salt", outfit: "suit", color: "charcoal", inner: "white", mouth: "smirk", build: "average", age: "mid", bg: "plum" } }),
  C({ id: "pages", name: "Larry Pages", role: "Search-company background (Moodol)", status: "proposed",
    look: { skin: 0, hair: "short", hairColor: "grey", face: "stubble", outfit: "tee", color: "green", mouth: "neutral", build: "slim", age: "mid", bg: "green" } }),
  C({ id: "brinn", name: "Sergei Brinn", role: "Search-company background (Moodol)", status: "proposed",
    look: { skin: 0, hair: "buzz", hairColor: "brown", outfit: "tee", color: "black", mouth: "grin", build: "average", age: "mid", bg: "teal" } }),
  C({ id: "lekun", name: "Yann LeKun", role: "Research leader", status: "proposed",
    look: { skin: 0, hair: "slick", hairColor: "salt", glasses: "square", outfit: "blazer", color: "black", inner: "white", mouth: "smile", build: "average", age: "mid", bg: "blue" } }),
  C({ id: "krizov", name: "Alex Krizov", role: "The deep-learning breakthrough (2012 scene)", status: "proposed",
    look: { skin: 0, hair: "short", hairColor: "darkbrown", outfit: "hoodie", color: "green", inner: "grey", mouth: "smile", build: "slim", age: "young", bg: "slate" } }),
  C({ id: "gram", name: "Paul Gram", role: "Startup-network background", status: "proposed",
    look: { skin: 0, hair: "bald", hairColor: "grey", glasses: "round", outfit: "tee", color: "red", mouth: "smile", build: "slim", age: "mid", bg: "sand" } }),
  C({ id: "voss", name: "Director Voss", role: "Government official (original character)", status: "proposed",
    look: { skin: 3, hair: "buzz", hairColor: "grey", glasses: "shades", outfit: "suit", color: "black", inner: "white", tie: "black", mouth: "frown", build: "broad", age: "mid", bg: "night" } }),
  // ---- proposed in this pass (from a reference photo Mo shared; no parody name existed for this role)
  C({ id: "carp", name: "Alex Carp", role: "Defence-software founder (name proposed in this pass, needs approval)", status: "new",
    look: { skin: 0, hair: "wild", hairColor: "salt", glasses: "thin", outfit: "blazer", color: "charcoal", inner: "white", lanyard: "blue", mouth: "neutral", build: "slim", age: "mid", bg: "night" } }),
  // ---- characters only the game has (twids, texts)
  C({ id: "yudin", name: "Eleazar Yudin", role: "Decision theorist, on Twiddle", status: "game",
    look: { skin: 0, hair: "short", hairColor: "brown", face: "beard", outfit: "tee", color: "black", mouth: "frown", build: "broad", bg: "plum" } }),
  C({ id: "marken", name: "Garth Marken", role: "The skeptic, on Twiddle", status: "game",
    look: { skin: 0, hair: "receding", hairColor: "grey", glasses: "square", outfit: "shirt", color: "blue", mouth: "smirk", build: "average", age: "mid", bg: "sand" } }),
  C({ id: "rooz", name: "rooz", role: "Anonymous account on Twiddle", status: "game",
    look: { skin: 1, hair: "messy", hairColor: "black", glasses: "shades", outfit: "hoodie", color: "black", inner: "black", mouth: "smirk", build: "slim", bg: "night" } }),
  C({ id: "lyke", name: "Jonas Lyke", role: "Alignment researcher, on Twiddle", status: "game",
    look: { skin: 0, hair: "short", hairColor: "blond", glasses: "square", outfit: "tee", color: "blue", mouth: "neutral", build: "slim", bg: "teal" } }),
  C({ id: "kovac", name: "Daniel Kovac", role: "Forecaster, on Twiddle", status: "game",
    look: { skin: 0, hair: "short", hairColor: "brown", face: "beard", outfit: "sweater", color: "green", mouth: "neutral", build: "slim", bg: "green" } }),
  C({ id: "aschen", name: "Leo Aschen", role: "Writer, on Twiddle", status: "game",
    look: { skin: 0, hair: "swept", hairColor: "blond", outfit: "shirt", color: "white", mouth: "smile", build: "slim", age: "young", bg: "blue" } }),
  C({ id: "brannock", name: "Miles Brannock", role: "AI policy, on Twiddle", status: "game",
    look: { skin: 0, hair: "short", hairColor: "auburn", face: "beard", outfit: "blazer", color: "navy", inner: "white", mouth: "smile", build: "average", bg: "slate" } }),
  C({ id: "lindqvist", name: "Rosa Lindqvist", role: "Safety researcher, on Twiddle", status: "game",
    look: { skin: 0, hair: "long", hairColor: "blond", outfit: "sweater", color: "plum", mouth: "smile", build: "slim", bg: "teal" } }),
  C({ id: "leftthelab", name: "anon safety researcher", role: "Anonymous account on Twiddle", status: "game",
    look: { skin: 2, hair: "bob", hairColor: "black", glasses: "square", outfit: "hoodie", color: "grey", inner: "grey", mouth: "frown", build: "slim", bg: "night" } }),
  C({ id: "carolyne", name: "Carolyne", role: "Your ex (texts, Twiddle)", status: "game",
    look: { skin: 1, hair: "long", hairColor: "auburn", outfit: "dress", color: "pink", mouth: "smile", build: "slim", bg: "pink" } }),
  C({ id: "grampa", name: "Grampa", role: "Your grandfather (texts)", status: "game",
    look: { skin: 1, hair: "thin", hairColor: "white", glasses: "square", cap: "navy", capText: "VFW", outfit: "cardigan", color: "brown", inner: "white", mouth: "smile", build: "average", age: "old", bg: "sand" } }),
  C({ id: "pond", name: "Jameson Pond", role: "The spy (talent)", status: "game",
    look: { skin: 0, hair: "slick", hairColor: "darkbrown", outfit: "tux", color: "black", inner: "white", tie: "black", mouth: "smirk", build: "broad", bg: "night" } }),
  C({ id: "rex", name: "Rex Calloway", role: "Your first marketing lead (talent)", status: "game",
    look: { skin: 1, hair: "pompadour", hairColor: "darkbrown", outfit: "blazer", color: "red", inner: "white", mouth: "grin", build: "average", bg: "red" } }),
];

export const CAST_BY_ID: Record<string, CastMember> = Object.fromEntries(CAST.map((c) => [c.id, c]));

/** Twiddle accounts and texters (twids.ts, texts.ts) -> cast portraits. Accounts not listed get a drawn look made from their id. */
export const TWID_PORTRAIT: Record<string, string> = {
  stan: "ram", leon: "melon", dorian: "mario", duck: "tump", coffee: "jole", ivan: "sutsikov",
  eleazar: "yudin", garth: "marken", rooz: "rooz", jonas: "lyke", kovac: "kovac", aschen: "aschen",
  brannock: "brannock", lindqvist: "lindqvist", noname: "leftthelab", carolyne: "carolyne", grampa: "grampa",
};
/** Talent (elites.ts) -> cast portraits. Others get a drawn look made from their id. */
export const ELITE_PORTRAIT: Record<string, string> = { ivan: "sutsikov", pond: "pond", rex: "rex" };

// ---------------------------------------------------------------- names in story text
/** Which naming set story captions use: the PDF's (Ram Shiftman, OpenMind, GreenCore) or the game's (Stan Alan,
 * OpenIntelligence, Envy Solutions). NOT DECIDED: see docs/GAME_AND_STORY.md, open questions. One line to switch. */
export const STORY_NAMES: "pdf" | "game" = "pdf";
/** Organisations named in story text, in both naming sets. */
export const ORGS: Record<string, { pdf: string; game: string }> = {
  openlab: { pdf: "OpenMind", game: "OpenIntelligence" },
  supplier: { pdf: "GreenCore", game: "Envy Solutions" },
  deeplab: { pdf: "DeepThought", game: "Moodol" },
  social: { pdf: "FaceWorld", game: "Helix" },
};
/** A cast member's name in the chosen naming set. short: first name only (for name tags). */
export function storyName(id: string, short = false): string {
  const c = CAST_BY_ID[id];
  if (!c) return id;
  const full = STORY_NAMES === "game" && c.game ? c.game : c.name;
  if (!short) return full;
  const words = full.split(" ").filter((w) => !/^(Professor|Director|President|Dr\.)$/.test(w));
  return words[0] ?? full;
}
export function orgName(id: string): string { const o = ORGS[id]; return o ? o[STORY_NAMES] : id; }
