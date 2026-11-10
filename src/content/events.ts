// World events: things happening in the wider world that make the game harder. Each happens at most once and
// pops up when it does. Ones with a date happened in real life and come on that day; the rest can happen
// after real history ends, in their stage of the game (by the smartest released model anywhere).
export type Stage = "early" | "mid" | "late" | "any";

export interface WorldEvent {
  id: string;
  stage: Stage;
  date?: string; // when it really happened
  title: string;
  text: string; // {company} is your company
  effect: {
    cashPct?: number; // share of cash lost
    cash?: number; // flat cash lost
    dataPct?: number; // share of data lost
    approval?: number; // added to approval (negative hurts)
    hype?: number;
    scrutiny?: number;
    chipShock?: number; // multiplies GPU prices
    chipSupply?: number; // multiplies GPUs left on the market
    trainingDays?: number; // days added to a training run in progress
    gpusPct?: number; // share of your GPUs destroyed
    aiUsersPct?: number; // change in people using AI
    raceDays?: number; // moves the leading lab's superintelligence date (positive = later)
  };
}

export const WORLD_EVENTS: WorldEvent[] = [
  // ---------- Early game ----------
  {
    id: "crypto",
    stage: "early",
    date: "2017-12-08",
    title: "Crypto mining boom",
    text: "Coin prices are soaring and miners are buying every GPU they can find. Envy's chips are sold out for months, and what's left costs far more.",
    effect: { chipShock: 1.8, chipSupply: 0.5 },
  },
  {
    id: "pandemic",
    stage: "early",
    date: "2020-03-11",
    title: "Global pandemic",
    text: "A new virus shuts down offices around the world. Markets crash, and {company} loses money on its reserves. The upside: everyone is online, and more people try AI.",
    effect: { cashPct: 0.15, hype: -5, aiUsersPct: 0.2 },
  },
  {
    id: "privacy",
    stage: "early",
    date: "2018-05-25",
    title: "Data privacy crackdown",
    text: "Europe's new privacy law takes effect, and it forces AI labs to delete personal data they scraped. A quarter of your training data has to go, and regulators are paying attention.",
    effect: { dataPct: 0.25, scrutiny: 8 },
  },
  // ---------- Mid game ----------
  {
    id: "copyright",
    stage: "mid",
    date: "2023-12-27",
    title: "Copyright lawsuits",
    text: "Publishers, authors and artists sue every major AI lab at once. {company} settles, pays out, and throws away data it can't prove it was allowed to use.",
    effect: { cashPct: 0.1, dataPct: 0.15, approval: -4 },
  },
  {
    id: "export",
    stage: "mid",
    date: "2022-10-07",
    title: "Chip export controls",
    text: "Washington bans exports of advanced Envy AI chips to China and tightens the rules on who else can buy them. Envy has to vet every order, supply shrinks, and prices climb.",
    effect: { chipShock: 1.3, chipSupply: 0.5, scrutiny: 5 },
  },
  {
    id: "deepfake",
    stage: "mid",
    title: "Election deepfake scandal",
    text: "A flood of AI-made fake videos swings a national election. Every lab gets the blame, and the public turns on AI.",
    effect: { approval: -10, scrutiny: 6 },
  },
  // ---------- Late game ----------
  {
    id: "greenland",
    stage: "late",
    title: "China invades Greenland",
    text: "Chinese forces have landed in Nuuk and taken GSM's chip plants. The world's supply of advanced chips has all but stopped. Envy's prices have quadrupled, and there's almost nothing left to buy.",
    effect: { chipShock: 4, chipSupply: 0.1, scrutiny: 5 },
  },
  {
    id: "moratorium",
    stage: "late",
    title: "AI safety moratorium",
    text: "Congress passes an emergency pause on large training runs. Every lab has to stop and submit to audits. Your run in progress is frozen for two months, and so is everyone else's.",
    effect: { trainingDays: 60, scrutiny: 20, raceDays: 45 },
  },
  {
    id: "protests",
    stage: "late",
    title: "Mass unemployment protests",
    text: "Millions have lost their jobs to AI, and the anger has spilled into the streets. Protesters break into one of your data centers and smash a tenth of your GPUs.",
    effect: { gpusPct: 0.1, approval: -12, hype: -10 },
  },
  // ---------- Any time ----------
  {
    id: "solarstorm",
    stage: "any",
    title: "Solar storm",
    text: "The strongest solar storm in a century knocks out power grids across North America. Your data centers go dark, and your training run loses three weeks.",
    effect: { trainingDays: 21, cashPct: 0.02 },
  },
];
