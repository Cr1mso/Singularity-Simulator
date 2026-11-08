// Algorithms your ML research can discover. Each one multiplies the score of models trained after it.

export type Rarity = "common" | "uncommon" | "rare" | "legendary";

export interface Algorithm {
  id: string;
  name: string;
  rarity: Rarity;
  scoreMult: number; // multiplies model score
  alignBonus?: number; // added to model alignment (percentage points)
  description: string;
}

export const ALGORITHMS: Algorithm[] = [
  { id: "warmup", name: "Learning-rate warmup", rarity: "common", scoreMult: 1.1, description: "Start slow, then speed up. Training stops blowing up." },
  { id: "tokenizer", name: "Better tokenizer", rarity: "common", scoreMult: 1.1, description: "Chops text into smarter pieces." },
  { id: "mixed", name: "Mixed precision", rarity: "common", scoreMult: 1.12, description: "Half the bits, nearly the same answers, twice the speed." },
  { id: "dedup", name: "Data deduplication", rarity: "common", scoreMult: 1.1, description: "Stop training on the same web page a thousand times." },
  { id: "clipping", name: "Gradient clipping", rarity: "common", scoreMult: 1.08, description: "Keeps one bad batch from wrecking a week of training." },
  { id: "scaling", name: "Scaling laws", rarity: "uncommon", scoreMult: 1.25, description: "Predict how good a model will be before you train it." },
  { id: "rotary", name: "Rotary position encoding", rarity: "uncommon", scoreMult: 1.2, description: "Models finally understand word order properly." },
  { id: "moe", name: "Mixture of experts", rarity: "uncommon", scoreMult: 1.3, description: "Only wake up the parts of the model you need." },
  { id: "instruct", name: "Instruction tuning", rarity: "uncommon", scoreMult: 1.2, alignBonus: 5, description: "Teach the model to follow instructions instead of rambling." },
  { id: "flash", name: "Fused attention kernels", rarity: "uncommon", scoreMult: 1.25, description: "Rewrite attention to stop wasting memory." },
  { id: "rlhf", name: "Learning from human feedback", rarity: "rare", scoreMult: 1.35, alignBonus: 15, description: "People rate answers and the model learns what they like." },
  { id: "cot", name: "Chain of thought", rarity: "rare", scoreMult: 1.5, description: "Let the model think out loud before answering." },
  { id: "synthetic", name: "Synthetic data", rarity: "rare", scoreMult: 1.4, description: "The model writes its own homework. Surprisingly, it works." },
  { id: "longctx", name: "Long context", rarity: "rare", scoreMult: 1.4, description: "Read a whole book at once." },
  { id: "reasoning", name: "Reasoning by reinforcement", rarity: "legendary", scoreMult: 2.0, description: "Reward the model for getting hard problems right and it learns to reason." },
  { id: "ivan", name: "What Ivan saw", rarity: "legendary", scoreMult: 2.5, alignBonus: -10, description: "Nobody else fully understands it. It works terrifyingly well." },
];

export const ALGORITHM_BY_ID: Record<string, Algorithm> = Object.fromEntries(ALGORITHMS.map((a) => [a.id, a]));

export const RARITY_COLORS: Record<Rarity, string> = { common: "#a9b4b0", uncommon: "#7fb87a", rare: "#5f9fe0", legendary: "#d9a441" };

// Kinds of ML research project. Bigger projects take longer but find rarer things.
export interface ResearchKind {
  id: "quick" | "moonshot";
  name: string;
  days: number;
  effortNeeded: number; // research effort for about a 63% chance of success
  weights: Record<Rarity, number>;
}

export const RESEARCH_KINDS: ResearchKind[] = [
  { id: "quick", name: "Quick experiment", days: 45, effortNeeded: 300, weights: { common: 60, uncommon: 30, rare: 9, legendary: 1 } },
  { id: "moonshot", name: "Moonshot", days: 120, effortNeeded: 900, weights: { common: 20, uncommon: 40, rare: 30, legendary: 10 } },
];
