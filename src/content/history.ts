// What really happened in AI, with fictional names: the news on the day it happened, and how many people used AI.
// Labs: OpenIntelligence, Moodol (the search giant), Humane, Helix Social, Vantage, Meridian, Zephyr, Farseek.
// GreenCore makes the chips. After REAL_END the game extrapolates.

/** Real history runs up to here. After it, rival models and AI use are extrapolated. */
export const REAL_END = "2026-01-01";

export interface HistoryItem {
  date: string;
  text: string;
  paper?: { headline: string; deck: string }; // big moments also make the front page
  unlock?: string; // an algorithm everyone gets when this is published
}

export const HISTORY: HistoryItem[] = [
  { date: "2016-01-27", text: "Moodol's AI lab says its Go program has beaten the European champion, a decade before experts thought possible." },
  {
    date: "2016-03-15",
    text: "Moodol's Go program beats one of the world's best players four games to one. Two hundred million people watched.",
    paper: { headline: "Machine beats man at the world's hardest board game", deck: "Moodol's Go program wins 4–1. Its 37th move in game two stunned professionals." },
  },
  { date: "2016-04-27", text: "OpenIntelligence releases a free toolkit for training AI agents with reinforcement learning." },
  { date: "2016-09-27", text: "Moodol switches its translation service to a neural network. Translation errors fall by more than half overnight." },
  { date: "2016-11-16", text: "A Moodol lab model learns to lip-read better than professional human lip readers." },
  { date: "2017-01-30", text: "A university AI beats four of the world's best poker players over twenty days of no-limit hold'em." },
  { date: "2017-05-27", text: "Moodol's Go program beats the world's number one player three games to none, then retires from competition." },
  {
    date: "2017-06-12",
    text: "Moodol researchers publish a paper describing the transformer, a new neural network design built entirely on attention. Anyone can use it now.",
    unlock: "transformer",
  },
  { date: "2017-07-20", text: "OpenIntelligence publishes a simpler, steadier way to train with reinforcement learning. Labs everywhere adopt it." },
  { date: "2017-08-11", text: "OpenIntelligence's bot beats a top professional at a popular online battle game, one on one." },
  { date: "2017-12-05", text: "Moodol's new program teaches itself chess in four hours and crushes the strongest chess engine in the world." },
  { date: "2018-06-11", text: "OpenIntelligence shows that a transformer pretrained on thousands of books, then fine-tuned, beats specialized models at many language tasks." },
  { date: "2018-10-11", text: "Moodol's new reading model beats humans on a famous reading comprehension test." },
  { date: "2018-12-02", text: "Moodol's protein program wins the world's biggest protein-structure prediction contest by a wide margin." },
  {
    date: "2019-02-14",
    text: "OpenIntelligence says its new language model, OI-2, is too dangerous to release in full because it writes convincing fake news.",
    paper: { headline: "Lab says its AI writer is too dangerous to release", deck: "OpenIntelligence's OI-2 writes fake news stories good enough to fool readers. Critics call it a stunt." },
  },
  { date: "2019-03-11", text: "OpenIntelligence stops being a pure nonprofit, creating a 'capped-profit' company to raise billions." },
  { date: "2019-07-22", text: "A software giant invests $1 billion in OpenIntelligence and becomes its exclusive cloud provider." },
  { date: "2019-11-05", text: "OpenIntelligence releases the full OI-2 after all. The internet is not destroyed." },
  { date: "2020-01-23", text: "Researchers publish 'scaling laws': bigger models trained on more data get predictably better." },
  {
    date: "2020-06-11",
    text: "OpenIntelligence opens OI-3 to developers. With 175 billion parameters, it writes essays, poems and code from a few examples.",
    paper: { headline: "The AI that can write anything", deck: "OpenIntelligence's OI-3 is a hundred times bigger than its predecessor. Developers are stunned." },
  },
  {
    date: "2020-11-30",
    text: "Moodol's protein program predicts the 3D shapes of proteins almost perfectly, solving a fifty-year-old problem in biology.",
    paper: { headline: "AI cracks one of biology's grand challenges", deck: "Moodol's model predicts protein structures as well as lab experiments." },
  },
  { date: "2021-01-05", text: "OpenIntelligence shows an AI that draws pictures from a written description." },
  { date: "2021-05-28", text: "A group of OpenIntelligence's top researchers, led by Mario Amudhini, have quit to found Humane. They say OpenIntelligence is moving too fast." },
  { date: "2021-06-29", text: "A code-hosting site launches an AI pair programmer, built on OpenIntelligence models, that writes code as you type." },
  { date: "2022-04-06", text: "OpenIntelligence's new image model makes photorealistic pictures from any description. Artists are alarmed." },
  { date: "2022-06-11", text: "A Moodol engineer says the company's chatbot has become sentient. Moodol puts him on leave." },
  { date: "2022-08-22", text: "Open image models anyone can run at home are released. Within weeks, millions are making AI art." },
  {
    date: "2022-11-30",
    text: "OpenIntelligence releases OIChat, a free chatbot anyone can talk to. A million people sign up in five days.",
    paper: { headline: "The chatbot everyone is talking about", deck: "OpenIntelligence's OIChat writes essays, code and poems on request. A million users in five days." },
  },
  { date: "2023-01-23", text: "The software giant invests another $10 billion in OpenIntelligence." },
  { date: "2023-02-01", text: "OIChat becomes the fastest-growing app in history, with 100 million users in two months." },
  {
    date: "2023-03-14",
    text: "OpenIntelligence releases OI-4, which passes the bar exam in the top tenth. Humane launches its first model, Clarion, the same day.",
    paper: { headline: "AI passes the bar exam", deck: "OI-4 scores in the top 10% of test takers. Lawyers, doctors and coders wonder what's next." },
  },
  { date: "2023-03-22", text: "An open letter signed by thousands of researchers calls for a six-month pause on giant AI experiments." },
  { date: "2023-05-30", text: "Hundreds of AI scientists sign a one-line statement: reducing the risk of extinction from AI should be a global priority." },
  { date: "2023-10-30", text: "The US president signs a sweeping executive order on AI safety." },
  { date: "2023-11-01", text: "World leaders meet in England for the first global summit on AI safety." },
  {
    date: "2023-11-17",
    text: "OpenIntelligence's board fires CEO Ram Shiftman without warning. Chief scientist Ivan Sevinchi, who built its models, voted with the board. Almost every employee threatens to quit.",
    paper: { headline: "Chaos at OpenIntelligence", deck: "The board ousts Ram Shiftman. His own chief scientist, Ivan Sevinchi, cast a deciding vote." },
  },
  { date: "2023-11-20", text: "Ivan Sevinchi says he deeply regrets his part in Ram Shiftman's firing, and signs the staff letter asking for him back." },
  { date: "2023-11-22", text: "Ram Shiftman is back as CEO of OpenIntelligence. Most of the board that fired him is gone, and Ivan Sevinchi is off it." },
  { date: "2024-02-15", text: "OpenIntelligence shows a model that makes realistic minute-long videos from text. Hollywood takes notice." },
  { date: "2024-03-13", text: "The European Parliament passes the world's first comprehensive AI law." },
  { date: "2024-05-14", text: "Ivan Sevinchi leaves OpenIntelligence after almost a decade. He hasn't been seen in the office since November." },
  {
    date: "2024-06-19",
    text: "Ivan Sevinchi founds Bastion Superintelligence in Palo Alto. It will have one product, a safe superintelligence, and release nothing until it's ready. Every lab wants him back; nobody expects to get him.",
    paper: { headline: "OpenIntelligence's lost genius starts his own lab", deck: "Ivan Sevinchi's Bastion promises a safe superintelligence and nothing else." },
  },
  { date: "2024-05-13", text: "OI-4o talks in real time with a natural voice, and can see through your phone's camera." },
  {
    date: "2024-06-18",
    text: "GreenCore becomes the most valuable company in the world. Everyone needs its chips.",
    paper: { headline: "GreenCore is now the world's most valuable company", deck: "The chipmaker behind the AI boom passes $3.3 trillion." },
  },
  {
    date: "2024-09-12",
    text: "OpenIntelligence releases OI-r1, a model that thinks before it answers. It solves competition math and PhD science questions.",
    paper: { headline: "The AI that stops to think", deck: "OI-r1 reasons step by step and beats PhDs on their own exams." },
  },
  { date: "2024-10-09", text: "Moodol's protein team wins the Nobel Prize in Chemistry. A day earlier, two neural network pioneers won the Nobel in Physics." },
  {
    date: "2025-01-20",
    text: "Farseek releases Tianma R1, which matches OpenIntelligence's best reasoning model for a fraction of the cost. GreenCore's stock falls 17% in a day.",
    paper: { headline: "A Chinese lab shocks Silicon Valley", deck: "Farseek's Tianma R1 matches the best American models, trained for a fraction of the price." },
  },
  { date: "2025-01-21", text: "OpenIntelligence and partners announce a $500 billion plan to build AI data centers across America." },
  { date: "2025-02-24", text: "Humane releases Clarion 3.7, which can reason for as long as you let it. Programmers start handing it whole features." },
  { date: "2025-07-19", text: "AI models from OpenIntelligence and Moodol score gold-medal results at the International Mathematical Olympiad." },
  {
    date: "2025-08-07",
    text: "OpenIntelligence releases OI-5 to hundreds of millions of users at once.",
    paper: { headline: "OI-5 arrives", deck: "OpenIntelligence's new model is smarter, faster and free for everyone. Rivals scramble to respond." },
  },
  { date: "2025-11-18", text: "Moodol releases Cortex 3 and tops almost every benchmark. The search giant is back in the lead, for now." },
  { date: "2025-12-15", text: "AI agents now do hours of software work on their own. Companies begin to cut junior hiring." },
];

/** World population in millions. */
export function worldPopulation(date: string): number {
  const year = Number(date.slice(0, 4)) + Number(date.slice(5, 7)) / 12;
  return 7_400 + 75 * (year - 2016);
}

/**
 * People using AI (chatbots, assistants, AI writing and coding tools) in millions, by date. Before 2022 it
 * is developers and early adopters; it explodes with OIChat, then follows reported usage. After real
 * history it keeps growing towards most of the world.
 */
const AI_USERS: [string, number][] = [
  ["2016-01-01", 0.05],
  ["2017-06-01", 1],
  ["2018-01-01", 1.5],
  ["2020-06-01", 5],
  ["2022-11-29", 15],
  ["2023-01-31", 100],
  ["2023-06-01", 180],
  ["2024-01-01", 250],
  ["2024-08-01", 400],
  ["2025-02-01", 600],
  ["2025-08-01", 900],
  ["2026-01-01", 1_200],
  ["2027-01-01", 2_000],
  ["2028-01-01", 3_000],
  ["2030-01-01", 4_500],
  ["2035-01-01", 6_000],
  ["2045-01-01", 7_000],
];

export function aiUsersOn(date: string): number {
  const t = Date.parse(date);
  for (let i = 1; i < AI_USERS.length; i++) {
    const [d1, v1] = AI_USERS[i];
    if (t <= Date.parse(d1)) {
      const [d0, v0] = AI_USERS[i - 1];
      const f = Math.max(0, (t - Date.parse(d0)) / (Date.parse(d1) - Date.parse(d0)));
      return v0 * (v1 / v0) ** f;
    }
  }
  return AI_USERS[AI_USERS.length - 1][1];
}
