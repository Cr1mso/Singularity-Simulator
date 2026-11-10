// Loading-screen quotes. Add new ones to this list; one is picked at random each load.
export interface Quote {
  text: string;
  author: string;
  source?: string;
}

/** How a speaker's poster is drawn on the loading screen (`QuotePoster.tsx`). */
export interface SpeakerLook {
  hair: "short" | "receding" | "dome" | "curly" | "wild" | "long";
  build: "slim" | "medium" | "heavy";
  pose?: "arms" | "chin" | "chalk" | "book";
  suit?: boolean;
  glasses?: boolean;
  beard?: boolean;
  emblem: "rings" | "spark" | "math" | "snap" | "eye" | "star" | "orb";
  /** Poster background, figure and rim-light colours. */
  bg: string;
  figure: string;
  rim: string;
}

/** Posters by author. Anyone missing gets a plain one. */
export const SPEAKERS: Record<string, SpeakerLook> = {
  "Sam Altman": { hair: "short", build: "medium", pose: "arms", emblem: "rings", bg: "#b0101c", figure: "#0a0a0a", rim: "#ffd6cc" },
  "Dario Amodei": { hair: "curly", build: "medium", pose: "chin", glasses: true, emblem: "spark", bg: "#143c8c", figure: "#070b14", rim: "#cfe0ff" },
  "John von Neumann": { hair: "receding", build: "heavy", pose: "chalk", suit: true, emblem: "math", bg: "#4a1d6b", figure: "#0b0710", rim: "#e7d4ff" },
  "Eliezer Yudkowsky": { hair: "receding", build: "heavy", pose: "book", glasses: true, beard: true, emblem: "snap", bg: "#1d6a45", figure: "#06100b", rim: "#d4f5df" },
  "Lev Lee": { hair: "long", build: "slim", emblem: "eye", bg: "#0b0b0d", figure: "#f2efe8", rim: "none" },
  "Ilya Sutskever": { hair: "dome", build: "medium", emblem: "star", bg: "#0f5f66", figure: "#041214", rim: "#cdf3f0" },
  "Alex Karp": { hair: "wild", build: "slim", glasses: true, emblem: "orb", bg: "#c2541a", figure: "#120804", rim: "#ffe0c7" },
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
