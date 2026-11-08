// Investment rounds, in order. Investors want to see a model at least as good as `minScore`.

export interface FundingRound {
  name: string;
  minScore: number; // best model capability score needed
  baseValuation: number; // company valuation at exactly minScore and 50 hype
  stake: number; // fraction of the company investors buy
  closeDays: number; // due diligence time before the money arrives
}

export const ROUNDS: FundingRound[] = [
  { name: "Seed round", minScore: 15, baseValuation: 12_000_000, stake: 0.15, closeDays: 30 },
  { name: "Series A", minScore: 80, baseValuation: 120_000_000, stake: 0.2, closeDays: 45 },
  { name: "Series B", minScore: 250, baseValuation: 800_000_000, stake: 0.18, closeDays: 60 },
  { name: "Series C", minScore: 1000, baseValuation: 5_000_000_000, stake: 0.15, closeDays: 60 },
  { name: "Series D", minScore: 4000, baseValuation: 30_000_000_000, stake: 0.12, closeDays: 75 },
];

// Compute economics.
export const GPU_PRICE_2017 = 6_000; // dollars per GPU, falls over time
export const GRID_NAME = "Pacific Grid";
export const POWER_COST_PER_GPU_DAY = 15; // dollars the grid charges to run one GPU for one day
export const OWN_POWER_DISCOUNT = 0.6; // with your own power plant

// Model sizes for training runs. Bigger models need more GPUs and more compute per terabyte of data.
export interface ModelSize {
  id: string;
  name: string;
  computeMult: number; // compute per TB relative to Small
  minGpus: number;
  usersPerGpu: number;
  demandMult: number;
}

export const MODEL_SIZES: ModelSize[] = [
  // usersPerGpu: people one 2017 GPU can serve in a day. demandMult: bigger models feel better to use.
  { id: "s", name: "Small", computeMult: 1, minGpus: 1, usersPerGpu: 4000, demandMult: 0.6 },
  { id: "m", name: "Medium", computeMult: 4, minGpus: 32, usersPerGpu: 2000, demandMult: 0.8 },
  { id: "l", name: "Large", computeMult: 16, minGpus: 256, usersPerGpu: 900, demandMult: 1 },
  { id: "xl", name: "Huge", computeMult: 64, minGpus: 2048, usersPerGpu: 350, demandMult: 1.15 },
  { id: "xxl", name: "Giant", computeMult: 256, minGpus: 16384, usersPerGpu: 120, demandMult: 1.3 },
];

export const GPU_DAYS_PER_TB = 25; // 2017-GPU-days to pass one TB through a Small model once
export const MAX_PASSES = 4; // how many times a run can go over its data

/** Incidents: daily chance ≈ users served (GPUs) × (1 − alignment)² × this. */
export const INCIDENT_RATE = 0.09; // per square root of millions of users served, per day, at zero alignment

// Serving released models.
export const AI_USERS_2017 = 2; // millions of people using AI chat in mid-2017
export const AI_USERS_GROWTH = 0.45; // more people use AI every year, on top of each release
export const REVENUE_PER_USER_DAY = 0.03; // dollars a typical user brings in per day (free and paid together)
export const DEMAND_EXPONENT = 3; // how strongly users flock to the smartest model: most go to the best one

// ---------- Stock ----------

/** Share of the company set aside at founding for elite staff. */
export const STARTING_POOL = 0.1;
/** How much one "grow the pool" adds, and the most the pool can hold. */
export const POOL_STEP = 0.05;
export const MAX_POOL = 0.2;

/** Going public: share sold to the public, and how long the roadshow takes. */
export const IPO_STAKE = 0.2;
export const IPO_DAYS = 90;
