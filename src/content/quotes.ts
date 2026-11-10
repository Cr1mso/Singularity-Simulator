// Loading-screen quotes. Add new ones to this list; one is picked at random each load.
export interface Quote {
  text: string;
  author: string;
  source?: string;
}

/** The shape of a speaker's silhouette behind their quote (`QuoteSilhouette.tsx`). */
export interface SpeakerLook {
  hair: "tousled" | "receding" | "cropped" | "curly" | "wild" | "wavy" | "none";
  /** Face proportions in the drawing's head grid (defaults suit an average oval face). */
  face?: { top?: number; height?: number; temple?: number; cheek?: number; jaw?: number };
  build: "slim" | "medium" | "heavy" | "big";
  neck?: "short" | "normal";
  wear: "suit" | "collar" | "tee" | "jacket";
  hat?: "trilby";
  glasses?: "rimless" | "round" | "panto";
  beard?: "full";
  /** Head size, 1 = normal. */
  scale?: number;
}

/** Silhouettes by author. Anyone missing gets a plain one. */
export const SPEAKERS: Record<string, SpeakerLook> = {
  // Short hair, a little height on top pushed forward over the forehead; always casual (crew-neck sweater).
  "Sam Altman": { hair: "tousled", build: "medium", wear: "tee" },
  // Long, slightly oblong face; a mop of tight curls; thick glasses, flat on top and round at the bottom.
  "Dario Amodei": { hair: "curly", face: { top: 50, height: 57, temple: 19.5, cheek: 19.5, jaw: 13 }, build: "medium", wear: "collar", glasses: "panto" },
  // Broad, heavy jaw; combed-back receding hair; short thick neck; suit and tie.
  "John von Neumann": { hair: "receding", face: { top: 53, height: 52, temple: 20.5, cheek: 22.5, jaw: 16 }, build: "heavy", neck: "short", wear: "suit" },
  // Big man: wide face, trilby, rimless glasses, a full beard down past the chin.
  "Eliezer Yudkowsky": { hair: "none", hat: "trilby", face: { top: 55, height: 49, temple: 22, cheek: 22.5, jaw: 16 }, build: "big", neck: "short", wear: "collar", glasses: "rimless", beard: "full", scale: 1.08 },
  // Defined jaw, wavy hair with volume at the sides ending about jaw length, zip jacket.
  "Lev Lee": { hair: "wavy", face: { top: 52, height: 52, temple: 19.5, cheek: 19.5, jaw: 13.5 }, build: "medium", wear: "jacket" },
  // Narrow face and chin; close-cropped hair, thin on top; T-shirt.
  "Ilya Sutskever": { hair: "cropped", face: { top: 53, height: 53, temple: 20, cheek: 19, jaw: 11.5 }, build: "medium", wear: "tee" },
  "Alex Karp": { hair: "wild", build: "slim", wear: "tee", glasses: "round" },
};

export const QUOTES: Quote[] = [
  {
    text:
      "The ever-accelerating progress of technology and changes in the mode of human life gives the appearance of approaching some essential singularity in the history of the race beyond which human affairs, as we know them, could not continue.",
    author: "John von Neumann",
    source: "as recalled by Stanislaw Ulam, 1958",
  },
  {
    text: "AI will make you free. That's free as in free beer, not free speech.",
    author: "Eliezer Yudkowsky",
  },
  {
    text: "The Turing test went whooshing by and everyone mostly went about their lives.",
    author: "Sam Altman",
  },
  {
    text: "Blink, and you'll miss it.",
    author: "Lev Lee",
  },
  {
    text: "We are assembling a lean, cracked team of the world's best engineers and researchers dedicated to focusing on SSI and nothing else.",
    author: "Ilya Sutskever",
  },
  {
    text: "AI will most likely lead to the end of the world, but in the meantime there will be great companies created with serious machine learning.",
    author: "Sam Altman",
  },
  {
    text: "Eventually the models are gonna get to the point where they look like a country of geniuses in a data center.",
    author: "Dario Amodei",
  },
  {
    text: "Our product is used, on occasion, to kill people.",
    author: "Alex Karp",
  },
];
