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
export const POWER_COST_PER_GPU_DAY = 15; // dollars to run one GPU for one training day
export const TRAINING_DURATIONS = [30, 60, 90, 180]; // days
