// Loading-screen quotes. Add new ones to this list; one is picked at random each load.
export interface Quote {
  text: string;
  author: string;
  source?: string;
}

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
