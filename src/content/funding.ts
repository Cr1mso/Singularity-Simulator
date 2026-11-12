// Investment rounds, in order. Investors want to see a released model at least as smart as `minIq`.

export interface FundingRound {
  name: string;
  minIq: number; // intelligence of the best released model needed
  baseValuation: number; // company valuation at exactly minIq and 50 hype
  stake: number; // fraction of the company investors buy
  closeDays: number; // due diligence time before the money arrives
}

// Only a seed round and a Series A for now: after that, money comes from your models and fundraising events.
// A round pays about baseValuation × stake at its minimum intelligence, 50 hype and 50% approval; a smarter
// model pays more, in proportion to intelligence, up to twice as much.
export const ROUNDS: FundingRound[] = [
  { name: "Seed round", minIq: 6, baseValuation: 4_000_000, stake: 0.15, closeDays: 30 },
  { name: "Series A", minIq: 16, baseValuation: 40_000_000, stake: 0.2, closeDays: 45 },
];

/** How big the company counts as, for prices that grow with it: one step per intelligence your best released model has passed. */
export const COMPANY_STAGE_IQS = [6, 12, 18, 30, 50];

// Compute economics.
export const GPU_PRICE_2017 = 6_000; // dollars per GPU, falls over time
export const GRID_NAME = "Pacific Grid";
export const POWER_COST_PER_GPU_DAY = 15; // dollars the grid charges to run one GPU for one day
export const OWN_POWER_DISCOUNT = 0.6; // with your own power plant

// Model sizes for training runs. Bigger models need more GPUs and more compute per terabyte of data.
export interface ModelSize {
  id: string;
  name: string;
  params: string; // parameter count, for display
  computeMult: number; // compute per TB relative to Small
  minCompute: number; // least compute a training run needs, in units (one unit is a 2017 GPU, 0.125 PFLOPS)
  usersPerGpu: number;
  demandMult: number;
}

export const MODEL_SIZES: ModelSize[] = [
  // Sizes follow real parameter counts. usersPerGpu: people one unit of compute (a 2017 GPU) can serve in a day.
  // demandMult: bigger models feel better to use. Compute per TB is close to real training runs
  // (a GPT-3-sized run on 1.2 TB is about 50,000 GPU-days; a GPT-4-sized one far more).
  { id: "s", name: "Small", params: "100M", computeMult: 1, minCompute: 1, usersPerGpu: 100_000, demandMult: 0.6 },
  { id: "m", name: "Medium", params: "1B", computeMult: 10, minCompute: 32, usersPerGpu: 20_000, demandMult: 0.8 },
  { id: "l", name: "Large", params: "10B", computeMult: 100, minCompute: 512, usersPerGpu: 4_000, demandMult: 1 },
  { id: "xl", name: "Huge", params: "100B", computeMult: 1_000, minCompute: 8_192, usersPerGpu: 800, demandMult: 1.15 },
  { id: "xxl", name: "Giant", params: "1T", computeMult: 10_000, minCompute: 65_536, usersPerGpu: 120, demandMult: 1.3 },
];

export const GPU_DAYS_PER_TB = 40; // 2017-GPU-days to pass one TB (about 250 billion tokens) through a Small model once
export const MAX_PASSES = 4; // how many times a run can go over its data

/** Incidents: daily chance ≈ users served (GPUs) × (1 − alignment)² × this. */
export const INCIDENT_RATE = 0.0165; // per square root of millions of users served, per day, at zero alignment
export const HELPFUL_RATE = 0.04; // good deeds: per square root of millions served, per day, at full alignment

// Serving released models.
export const DEMAND_EXPONENT = 2.5; // K in pull = intelligence^K × features × taste, on the intelligence scale players see (average person 100)

/** What people pay, per user a day (free and paid users together), set by what a model can do. Highest tier first. */
export interface PriceTier {
  id: "extreme" | "high" | "mid" | "low";
  name: string;
  minIq: number;
  price: number;
  detail: string;
}
export const PRICE_TIERS: PriceTier[] = [
  { id: "extreme", name: "Extreme capabilities", minIq: 100, price: 0.08, detail: "Human level or better. People and companies pay a lot for it." },
  { id: "high", name: "High capabilities", minIq: 50, price: 0.03, detail: "OI-4 level or better: good enough that people pay for it every month." },
  { id: "mid", name: "Mid capabilities", minIq: 20, price: 0.012, detail: "OI-3 level or better: useful, and people will pay a little." },
  { id: "low", name: "Low capabilities", minIq: 0, price: 0.008, detail: "A curiosity. Hardly anyone will pay for it." },
];

/** How fast people take up AI: the share of the gap to where usage is heading that closes each day. */
export const MARKET_ADOPT_RATE = 1 / 90;
/** How fast your models win users: the share of the gap to their share of the market that closes each day. */
export const ADOPT_RATE = 1 / 30;
/** How fast users leave a model that has more than it can keep, at zero retention. Retention slows it down. */
export const CHURN_RATE = 1 / 10;

// ---------- Stock ----------

/** Share of the company set aside at founding for executive staff. */
export const STARTING_POOL = 0.1;
/** How much one "grow the pool" adds, and the most the pool can hold. */
export const POOL_STEP = 0.05;
export const MAX_POOL = 0.2;

/** Going public: share sold to the public, and how long the roadshow takes. */
export const IPO_STAKE = 0.2;
export const IPO_DAYS = 90;
