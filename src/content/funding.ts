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
}

export const MODEL_SIZES: ModelSize[] = [
  { id: "s", name: "Small", computeMult: 1, minGpus: 1 },
  { id: "m", name: "Medium", computeMult: 4, minGpus: 32 },
  { id: "l", name: "Large", computeMult: 16, minGpus: 256 },
  { id: "xl", name: "Huge", computeMult: 64, minGpus: 2048 },
  { id: "xxl", name: "Giant", computeMult: 256, minGpus: 16384 },
];

export const GPU_DAYS_PER_TB = 25; // 2017-GPU-days to pass one TB through a Small model once
export const MAX_PASSES = 4; // how many times a run can go over its data

/** Incidents: daily chance ≈ users served (GPUs) × (1 − alignment)² × this. */
export const INCIDENT_RATE = 0.005;

// Serving released models.
export const GPUS_PER_ECONOMY = 50; // GPUs of total demand per unit of AI economy (1 = mid-2017)
export const REVENUE_PER_GPU_DAY = 60; // dollars users pay per GPU-day of a model they use
export const ECONOMY_GROWTH = 0.45; // the AI economy grows this much a year on its own

// ---------- Stock ----------

/** Share of the company set aside at founding for elite staff. */
export const STARTING_POOL = 0.1;
/** How much one "grow the pool" adds, and the most the pool can hold. */
export const POOL_STEP = 0.05;
export const MAX_POOL = 0.2;

/** Going public: share sold to the public, and how long the roadshow takes. */
export const IPO_STAKE = 0.2;
export const IPO_DAYS = 90;
