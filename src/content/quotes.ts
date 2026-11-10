// Loading-screen quotes. Add new ones to this list; one is picked at random each load.
export interface Quote {
  text: string;
  author: string;
  source?: string;
}

/** How a speaker's silhouette is drawn on the loading screen (`Silhouette.tsx`). */
export interface SpeakerLook {
  hair: "short" | "receding" | "dome" | "fedora" | "curly" | "wild" | "long";
  build: "slim" | "medium" | "heavy";
  wear: "suit" | "crew" | "hoodie" | "zip";
  glasses?: boolean;
  beard?: boolean;
}

/** Silhouettes by author. Anyone missing gets a plain one. */
export const SPEAKERS: Record<string, SpeakerLook> = {
  "John von Neumann": { hair: "receding", build: "heavy", wear: "suit" },
  "Eliezer Yudkowsky": { hair: "fedora", build: "heavy", wear: "crew", beard: true },
  "Sam Altman": { hair: "short", build: "slim", wear: "hoodie" },
  "Lev Lee": { hair: "long", build: "slim", wear: "zip" },
  "Ilya Sutskever": { hair: "dome", build: "medium", wear: "crew" },
  "Dario Amodei": { hair: "curly", build: "medium", wear: "crew", glasses: true },
  "Alex Karp": { hair: "wild", build: "slim", wear: "crew", glasses: true },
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
