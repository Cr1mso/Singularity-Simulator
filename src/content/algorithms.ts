// Discoveries your research can make. Every day of ML or alignment research has a small chance of
// finding one; rarer finds are worth more. Each affects models trained after it.

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
export type Field = "ml" | "alignment";

export interface Algorithm {
  id: string;
  name: string;
  field: Field;
  rarity: Rarity;
  scoreMult?: number; // multiplies model score
  alignBonus?: number; // added to model alignment (percentage points)
  riskMult?: number; // multiplies the chance a model comes out misaligned
  smallMult?: number; // multiplies the score of Small and Medium models
  serveMult?: number; // each GPU serves this many times more users
  feature?: boolean; // a product feature: built into models trained after it, drives demand
  demandMult?: number; // (features) multiplies demand for models that have it
  revenueMult?: number; // (features) multiplies money per user
  starting?: boolean; // every lab starts with it
  stage?: "pre" | "post"; // picked for pretraining runs or for post-training; the rest work on their own
  description: string;
}

export const ALGORITHMS: Algorithm[] = [
  // ML
  { id: "transformer", stage: "pre", field: "ml", name: "Transformer architecture", rarity: "common", starting: true, description: "Attention is all you need. Every lab starts here." },
  { id: "int8", field: "ml", name: "Low-precision inference", rarity: "common", serveMult: 1.4, description: "Run models in 8 bits. Each GPU serves more people." },
  { id: "voice", stage: "post", field: "ml", name: "Voice mode", rarity: "common", feature: true, demandMult: 1.1, description: "Talk to it out loud. People use it in the car." },
  { id: "distill", stage: "pre", field: "ml", name: "Distillation", rarity: "uncommon", smallMult: 1.4, description: "Big models teach small ones. Small and medium models get much smarter." },
  { id: "specdec", field: "ml", name: "Speculative decoding", rarity: "uncommon", serveMult: 1.5, description: "A tiny model guesses, the big one checks. Faster answers, more users per GPU." },
  { id: "tools", stage: "post", field: "ml", name: "Tool use", rarity: "uncommon", feature: true, demandMult: 1.15, revenueMult: 1.2, description: "Models can search, calculate and call APIs." },
  { id: "vision", stage: "post", field: "ml", name: "Multimodal vision", rarity: "uncommon", feature: true, demandMult: 1.2, description: "Models can see pictures and documents." },
  { id: "memory", stage: "post", field: "ml", name: "Long-term memory", rarity: "rare", feature: true, demandMult: 1.3, description: "It remembers you between conversations. People come back every day." },
  { id: "agents", stage: "post", field: "ml", name: "Agentic AI", rarity: "rare", feature: true, demandMult: 1.5, revenueMult: 1.5, riskMult: 1.1, description: "Models that take actions on their own for hours. Businesses pay a lot for it." },
  { id: "warmup", stage: "pre", field: "ml", name: "Learning-rate warmup", rarity: "common", scoreMult: 1.1, description: "Start slow, then speed up. Training stops blowing up." },
  { id: "tokenizer", stage: "pre", field: "ml", name: "Better tokenizer", rarity: "common", scoreMult: 1.1, description: "Chops text into smarter pieces." },
  { id: "mixed", stage: "pre", field: "ml", name: "Mixed precision", rarity: "common", scoreMult: 1.12, description: "Half the bits, nearly the same answers, twice the speed." },
  { id: "dedup", stage: "pre", field: "ml", name: "Data deduplication", rarity: "common", scoreMult: 1.1, description: "Stop training on the same web page a thousand times." },
  { id: "clipping", stage: "pre", field: "ml", name: "Gradient clipping", rarity: "common", scoreMult: 1.08, description: "Keeps one bad batch from wrecking a week of training." },
  { id: "scaling", stage: "pre", field: "ml", name: "Scaling laws", rarity: "uncommon", scoreMult: 1.25, description: "Predict how smart a model will be before you train it. Shows a range for each training run." },
  { id: "rotary", stage: "pre", field: "ml", name: "Rotary position encoding", rarity: "uncommon", scoreMult: 1.2, description: "Models finally understand word order properly." },
  { id: "moe", stage: "pre", field: "ml", name: "Mixture of experts", rarity: "uncommon", scoreMult: 1.3, serveMult: 2, description: "Only wake up the parts of the model you need." },
  { id: "instruct", stage: "post", field: "ml", name: "Instruction tuning", rarity: "uncommon", scoreMult: 1.2, alignBonus: 5, description: "Teach the model to follow instructions instead of rambling." },
  { id: "flash", stage: "pre", field: "ml", name: "Fused attention kernels", rarity: "uncommon", scoreMult: 1.25, description: "Rewrite attention to stop wasting memory." },
  { id: "cot", stage: "post", field: "ml", name: "Chain of thought", rarity: "rare", scoreMult: 1.5, description: "Let the model think out loud before answering." },
  { id: "synthetic", stage: "pre", field: "ml", name: "Synthetic data", rarity: "rare", scoreMult: 1.4, description: "The model writes its own homework. Surprisingly, it works." },
  { id: "longctx", stage: "pre", field: "ml", name: "Long context", rarity: "rare", scoreMult: 1.4, feature: true, demandMult: 1.2, description: "Read a whole book at once." },
  { id: "reasoning", stage: "post", field: "ml", name: "Reasoning by reinforcement", rarity: "legendary", scoreMult: 2.0, riskMult: 1.2, description: "Reward the model for getting hard problems right and it learns to reason." },
  { id: "ivan", stage: "pre", field: "ml", name: "What Ivan saw", rarity: "legendary", scoreMult: 2.5, riskMult: 1.5, description: "Nobody else fully understands it. It works terrifyingly well." },

  // Alignment
  { id: "redteam", stage: "post", field: "alignment", name: "Red-teaming playbook", rarity: "common", alignBonus: 4, description: "A checklist of ways to make a model misbehave, so you find them first." },
  { id: "rmensemble", stage: "post", field: "alignment", name: "Reward model ensembles", rarity: "common", alignBonus: 3, riskMult: 0.9, description: "Several judges are harder to fool than one." },
  { id: "evals", field: "alignment", name: "Dangerous capability evals", rarity: "common", riskMult: 0.85, description: "Test for the scary stuff before release, not after. Alignment tests catch hidden problems more often." },
  { id: "rlhf", stage: "post", field: "alignment", name: "Learning from human feedback", rarity: "uncommon", scoreMult: 1.15, alignBonus: 10, description: "People rate answers and the model learns what they like." },
  { id: "charter", stage: "post", field: "alignment", name: "Training on a written charter", rarity: "uncommon", alignBonus: 8, riskMult: 0.8, description: "Give the model principles in plain language and let it critique itself." },
  { id: "steering", stage: "post", field: "alignment", name: "Activation steering", rarity: "uncommon", alignBonus: 5, riskMult: 0.85, description: "Find the direction for 'honest' inside the model and turn it up." },
  { id: "debate", stage: "post", field: "alignment", name: "AI debate", rarity: "rare", alignBonus: 6, riskMult: 0.7, description: "Two models argue and a human judges. Lies are easier to catch." },
  { id: "features", stage: "post", field: "alignment", name: "Sparse feature dictionaries", rarity: "rare", alignBonus: 8, riskMult: 0.6, description: "Break the model's thoughts into millions of readable concepts." },
  { id: "oversight", stage: "post", field: "alignment", name: "Scalable oversight", rarity: "rare", alignBonus: 10, riskMult: 0.7, description: "Use weaker models to reliably supervise stronger ones." },
  { id: "elk", stage: "post", field: "alignment", name: "Eliciting latent knowledge", rarity: "legendary", alignBonus: 15, riskMult: 0.4, description: "Get the model to tell you what it actually believes." },
  { id: "corrigibility", stage: "post", field: "alignment", name: "Provable corrigibility", rarity: "legendary", alignBonus: 20, riskMult: 0.25, description: "A model that genuinely wants to be corrected. Nobody thought this was possible." },
];

export const ALGORITHM_BY_ID: Record<string, Algorithm> = Object.fromEntries(ALGORITHMS.map((a) => [a.id, a]));

export const RARITY_COLORS: Record<Rarity, string> = { common: "#a9b4b0", uncommon: "#7fb87a", rare: "#5f9fe0", legendary: "#d9a441" };

/** How likely each rarity is, when a discovery happens. */
export const RARITY_WEIGHTS: Record<Rarity, number> = { common: 60, uncommon: 28, rare: 10, legendary: 2 };

/** Chance per day of a discovery, per point of research effort. Discoveries are rare. */
export const DISCOVERY_PER_EFFORT = 0.0006;
export const MAX_DISCOVERY_CHANCE = 0.05;
