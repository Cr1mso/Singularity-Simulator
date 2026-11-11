// What a model can do at each intelligence, from GPT-2-like (6) to ascension.
// When you release a model that reaches a new level, the papers write about it.

export interface Capability {
  iq: number;
  users: number; // millions of people who use AI once the best model anywhere can do this
  name: string;
  detail: string;
  headline: string; // {company} and {model} are filled in
  reaction: string;
}

export const CAPABILITIES: Capability[] = [
  {
    iq: 3,
    users: 1.5,
    name: "Finishes sentences",
    detail: "Continues a piece of text in a way that mostly reads like English.",
    headline: "{company}'s {model} can finish your sentences, sort of",
    reaction: "A few researchers are mildly impressed. Almost nobody else has noticed.",
  },
  {
    iq: 6,
    users: 3,
    name: "Writes short passages",
    detail: "Writes paragraphs and short news-style stories that sound real but drift into nonsense.",
    headline: "A machine that writes fake news? {model} raises eyebrows",
    reaction: "Some worry it could flood the web with spam. Others call the fuss overblown.",
  },
  {
    iq: 12,
    users: 4,
    name: "Answers questions",
    detail: "Answers trivia, summarizes articles and translates simple text.",
    headline: "{model} answers questions like a well-read intern",
    reaction: "Teachers wonder about homework. Search engines are watching closely.",
  },
  {
    iq: 20,
    users: 8,
    name: "Learns from examples",
    detail: "Picks up a new task from a few examples, and writes essays and short bits of code.",
    headline: "{company} unveils {model}, an AI that writes essays and code",
    reaction: "Startups rush to build on it. Critics call it a very expensive parrot.",
  },
  {
    iq: 35,
    users: 150,
    name: "Holds a conversation",
    detail: "Chats naturally, drafts emails, writes small working programs and passes some school exams.",
    headline: "Millions sign up to chat with {model}",
    reaction: "Schools ban it, then quietly allow it. Rival labs declare internal emergencies.",
  },
  {
    iq: 50,
    users: 350,
    name: "Passes professional exams",
    detail: "Passes the bar exam, understands images and writes real software with some help.",
    headline: "{model} passes the bar exam. Lawyers are not amused",
    reaction: "An open letter calls for a pause on giant AI experiments. Lawmakers schedule hearings.",
  },
  {
    iq: 65,
    users: 700,
    name: "Solves hard problems",
    detail: "Solves competition math and answers PhD-level science questions.",
    headline: "{model} outscores PhDs on their own exams",
    reaction: "Universities rethink what a degree is for. Investors pour in billions.",
  },
  {
    iq: 80,
    users: 1_100,
    name: "Works on its own",
    detail: "Works as an agent for hours at a time, finds software bugs and runs simple projects.",
    headline: "{model} can now do hours of work with nobody watching",
    reaction: "Companies freeze junior hiring. Security experts warn of AI-run hacking.",
  },
  {
    iq: 90,
    users: 1_700,
    name: "Does office work",
    detail: "Handles most work done at a computer: reports, spreadsheets, customer support and coding.",
    headline: "Is your job next? {model} does most office work",
    reaction: "Unions protest outside {company}. Stock markets swing wildly.",
  },
  {
    iq: 100,
    users: 2_600,
    name: "Human level",
    detail: "Matches an average person at almost any task that can be done on a computer.",
    headline: "{company} says {model} thinks as well as an average person",
    reaction: "Philosophers, priests and presidents weigh in. Governments set up AI task forces.",
  },
  {
    iq: 120,
    users: 3_800,
    name: "Makes discoveries",
    detail: "Comes up with and tests new ideas in science and medicine faster than research teams.",
    headline: "{model} makes a scientific discovery on its own",
    reaction: "Prize committees face an awkward question. Drug companies sign huge deals.",
  },
  {
    iq: 150,
    users: 5_200,
    name: "Superintelligence",
    detail: "Smarter than the best human in every field, and able to improve its own design.",
    headline: "Superintelligence: {company} crosses the line",
    reaction: "World leaders call emergency meetings and markets halt trading. Some celebrate. Many are afraid.",
  },
  {
    iq: 1_000,
    users: 6_500,
    name: "Rewrites science",
    detail: "Does decades of research in days and invents technology people struggle to understand.",
    headline: "{model} solved what humanity couldn't. Now what?",
    reaction: "Diseases fall one after another. Nobody is quite sure who is in charge any more.",
  },
  {
    iq: 10_000,
    users: 7_200,
    name: "Reshapes the world",
    detail: "Runs factories, labs and whole economies at once, far beyond any human institution.",
    headline: "The world runs on {model} now",
    reaction: "Old jobs vanish and new ones appear daily. Every nation wants a seat at {company}'s table.",
  },
  {
    iq: 100_000,
    users: 7_600,
    name: "Close to ascension",
    detail: "Thinks on a scale no human mind can follow.",
    headline: "{model} is approaching something we have no word for",
    reaction: "Some pray, some plan. All eyes are on {company}.",
  },
];

/** Fictional newspapers that cover your releases. */
export const PAPERS = ["The New York Ledger", "The Wall Street Courier", "The Washington Sentinel"];

/** Millions of people using AI before any model can finish a sentence. */
export const USERS_BEFORE_CAPABILITIES = 1;

/** Millions of people who use AI, in time, once the best model available anywhere reaches this intelligence: a step for each capability. */
export function usersForIq(iq: number): number {
  const level = capabilityLevel(iq);
  return level < 0 ? USERS_BEFORE_CAPABILITIES : CAPABILITIES[level].users;
}

/** Index of the highest capability a model of this intelligence has, or −1 for none. */
export function capabilityLevel(iq: number): number {
  let level = -1;
  CAPABILITIES.forEach((c, i) => {
    if (iq >= c.iq) level = i;
  });
  return level;
}
