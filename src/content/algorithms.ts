// Research. Four fields (ML, alignment, data, security), each split into tracks. Research earns points
// in its field, and you spend them on upgrades in a tree: each upgrade needs the one before it in its
// track (and sometimes one from another track), and costs more the deeper it is.
// Many upgrades come in tiers (I, II, III), and a higher tier replaces the lower one.

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
export type Field = "ml" | "alignment" | "data" | "security";

export interface Track {
  id: string;
  field: Field;
  name: string;
  description: string; // the real-world dimension it scales
}

export interface Algorithm {
  id: string;
  name: string;
  track: string;
  field: Field;
  rarity: Rarity;
  family?: string; // tiers of one idea share a family; only the highest tier counts
  scoreMult?: number; // multiplies model intelligence (raw)
  paramCap?: number; // multiplies the model size past which bigger stops helping much
  dataCap?: number; // multiplies the data past which more stops helping much
  computeEff?: number; // training needs this many times less compute
  alignBonus?: number; // added to model alignment (percentage points), in post-training
  riskMult?: number; // multiplies the chance a model comes out misaligned
  smallMult?: number; // multiplies the intelligence of Small and Medium models
  serveMult?: number; // each GPU serves this many times more users
  feature?: boolean; // a product feature, added in post-training, drives demand
  demandMult?: number; // (features) multiplies demand for models that have it
  revenueMult?: number; // (features) multiplies money per user
  dataMult?: number; // multiplies data gathered per day
  detect?: number; // added chance an alignment test catches a misaligned model
  defense?: number; // share of sabotage blocked on top of your security team
  counterintel?: number; // added chance each month of catching a rival spy
  recon?: number; // added chance your spies succeed and stay hidden
  starting?: boolean; // every lab starts with it
  requires?: string[]; // upgrades from other tracks needed first (the one before it in its own track always is)
  stage?: "pre" | "post"; // picked for pretraining runs or for post-training; the rest work on their own
  description: string;
}

export const TRACKS: Track[] = [
  { id: "arch", field: "ml", name: "Architecture", description: "How models are built. Raises how big a model can usefully get." },
  { id: "efficiency", field: "ml", name: "Training efficiency", description: "Squeezing more training out of each chip. Runs need less compute." },
  { id: "datascale", field: "ml", name: "Data scaling", description: "Learning more from each terabyte. Raises how much data a model can usefully use." },
  { id: "rl", field: "ml", name: "Reinforcement learning", description: "Training by reward after pretraining. Big gains in post-training." },
  { id: "inference", field: "ml", name: "Test-time compute", description: "Letting models think longer and run cheaper when they answer." },
  { id: "product", field: "ml", name: "Products", description: "Features people pay for: voice, vision, tools, memory, agents." },
  { id: "interp", field: "alignment", name: "Interpretability", description: "Reading what a model is really thinking." },
  { id: "oversight", field: "alignment", name: "Oversight", description: "Supervising models that may be smarter than the people checking them." },
  { id: "values", field: "alignment", name: "Values", description: "Giving models goals and character worth having." },
  { id: "evals", field: "alignment", name: "Evaluations", description: "Tests that catch dangerous or hidden behaviour before release." },
  { id: "crawl", field: "data", name: "Web crawling", description: "Collecting more of the public internet, faster." },
  { id: "licensing", field: "data", name: "Licensing", description: "Deals for books, news, code and video nobody can scrape." },
  { id: "synthgen", field: "data", name: "Synthetic data", description: "Models writing training data for other models." },
  { id: "quality", field: "data", name: "Data quality", description: "Filtering and cleaning, so every terabyte counts for more." },
  { id: "defense", field: "security", name: "Cyber defense", description: "Keeping rival AIs and hackers out of your systems." },
  { id: "counterintel", field: "security", name: "Counterintelligence", description: "Catching spies inside your lab." },
  { id: "recon", field: "security", name: "Reconnaissance", description: "Training your own spies, and keeping them hidden." },
];

export const TRACK_BY_ID: Record<string, Track> = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

type Draft = Omit<Algorithm, "track" | "field" | "rarity">;

// In each track, algorithms are found in this order.
const BY_TRACK: Record<string, Draft[]> = {
  arch: [
    { id: "transformer", name: "Transformer architecture", stage: "pre", starting: true, description: "Attention is all you need. Every lab starts here." },
    { id: "rotary", name: "Rotary position encoding", stage: "pre", scoreMult: 1.15, paramCap: 10, description: "Models finally understand word order properly, and stay stable at larger sizes." },
    { id: "moe", family: "moe", name: "Mixture of experts I", stage: "pre", scoreMult: 1.2, paramCap: 10, serveMult: 1.5, description: "Only wake up the parts of the model you need." },
    { id: "longctx", name: "Long context", stage: "pre", scoreMult: 1.1, feature: true, demandMult: 1.2, description: "Read a whole book at once." },
    { id: "moe2", family: "moe", name: "Mixture of experts II", stage: "pre", scoreMult: 1.25, paramCap: 10, serveMult: 2, description: "Hundreds of fine-grained experts. Huge models that run cheaply." },
    { id: "hybrid", requires: ["flash2"], name: "Hybrid attention", stage: "pre", scoreMult: 1.2, paramCap: 10, description: "Mix attention with faster memory layers. Scale keeps paying off." },
    { id: "selfdesign", requires: ["selfplay"], name: "Self-designed architectures", stage: "pre", scoreMult: 1.4, riskMult: 1.3, description: "Your models design the next model. Nobody fully understands the result." },
  ],
  efficiency: [
    { id: "mixed", family: "precision", name: "Mixed precision", computeEff: 1.5, description: "Half the bits, nearly the same answers." },
    { id: "stable", name: "Stable training", stage: "pre", scoreMult: 1.1, description: "Warmup and gradient clipping stop runs blowing up halfway." },
    { id: "flash", family: "flash", name: "Fused attention kernels I", computeEff: 1.4, description: "Rewrite attention to stop wasting memory." },
    { id: "fp8", family: "precision", name: "Low-precision training", computeEff: 1.5, description: "Train in 8 bits. Every chip does far more." },
    { id: "flash2", family: "flash", name: "Fused attention kernels II", computeEff: 1.3, description: "Hand-tuned for every new Envy chip." },
    { id: "faulttol", name: "Fault-tolerant clusters", computeEff: 1.3, description: "When one of a hundred thousand GPUs dies, the run doesn't." },
    { id: "optical", name: "Optical interconnects", computeEff: 1.5, description: "Chips talk with light. Giant runs stop waiting on the network." },
  ],
  datascale: [
    { id: "dedup", name: "Data deduplication", stage: "pre", scoreMult: 1.1, dataCap: 3, description: "Stop training on the same web page a thousand times." },
    { id: "scaling", family: "scaling", name: "Scaling laws I", stage: "pre", scoreMult: 1.15, description: "Predict how smart a model will be before you train it. Shows a range for each run." },
    { id: "tokenizer", name: "Better tokenizer", stage: "pre", scoreMult: 1.1, dataCap: 2, description: "Chops text into smarter pieces." },
    { id: "scaling2", family: "scaling", name: "Scaling laws II", stage: "pre", scoreMult: 1.25, dataCap: 3, description: "Compute-optimal training: the right size for the data you have." },
    { id: "synthetic", requires: ["distill"], family: "synthetic", name: "Training on synthetic data I", stage: "pre", scoreMult: 1.1, dataCap: 4, description: "The model writes its own homework. Surprisingly, it works." },
    { id: "curriculum", name: "Curriculum learning", stage: "pre", scoreMult: 1.1, dataCap: 3, description: "Easy things first, hard things later." },
    { id: "synthetic2", family: "synthetic", name: "Training on synthetic data II", stage: "pre", scoreMult: 1.1, dataCap: 5, description: "Whole synthetic worlds to learn from. The data wall is gone." },
  ],
  rl: [
    { id: "instruct", name: "Instruction tuning", stage: "post", scoreMult: 1.2, alignBonus: 5, description: "Teach the model to follow instructions instead of rambling." },
    { id: "rlhf", name: "Learning from human feedback", stage: "post", scoreMult: 1.15, alignBonus: 10, description: "People rate answers and the model learns what they like." },
    { id: "reasoning", requires: ["cot"], family: "reasoning", name: "Reasoning by reinforcement I", stage: "post", scoreMult: 1.5, riskMult: 1.15, description: "Reward the model for getting hard problems right and it learns to reason." },
    { id: "rlvr", name: "Verifiable rewards", stage: "post", scoreMult: 1.3, description: "Train on math and code where answers can be checked automatically." },
    { id: "reasoning2", family: "reasoning", name: "Reasoning by reinforcement II", stage: "post", scoreMult: 1.4, riskMult: 1.15, description: "Days of reasoning practice on every problem humanity can check." },
    { id: "selfplay", requires: ["search"], name: "Self-play", stage: "post", scoreMult: 1.5, riskMult: 1.3, description: "Models train against themselves, past any human teacher." },
  ],
  inference: [
    { id: "int8", name: "Low-precision inference", serveMult: 1.4, description: "Run models in 8 bits. Each GPU serves more people." },
    { id: "cot", name: "Chain of thought", stage: "post", scoreMult: 1.5, description: "Let the model think out loud before answering." },
    { id: "specdec", name: "Speculative decoding", serveMult: 1.5, description: "A tiny model guesses, the big one checks. More users per GPU." },
    { id: "distill", name: "Distillation", stage: "pre", smallMult: 1.4, description: "Big models teach small ones. Small and medium models get much smarter." },
    { id: "search", requires: ["instruct"], name: "Test-time search", stage: "post", scoreMult: 1.3, description: "Try many answers and keep the best one." },
    { id: "budgets", name: "Thinking budgets", stage: "post", scoreMult: 1.2, serveMult: 1.3, description: "Think hard only when the question needs it." },
  ],
  product: [
    { id: "voice", name: "Voice mode", stage: "post", feature: true, demandMult: 1.1, description: "Talk to it out loud. People use it in the car." },
    { id: "tools", name: "Tool use", stage: "post", feature: true, demandMult: 1.15, revenueMult: 1.2, description: "Models can search, calculate and call APIs." },
    { id: "vision", name: "Multimodal vision", stage: "post", feature: true, demandMult: 1.2, description: "Models can see pictures and documents." },
    { id: "memory", name: "Long-term memory", stage: "post", feature: true, demandMult: 1.3, description: "It remembers you between conversations. People come back every day." },
    { id: "agents", requires: ["reasoning"], name: "Agentic AI", stage: "post", feature: true, demandMult: 1.5, revenueMult: 1.5, riskMult: 1.1, description: "Models that take actions on their own for hours. Businesses pay a lot for it." },
    { id: "computeruse", name: "Computer use", stage: "post", feature: true, demandMult: 1.3, revenueMult: 1.4, riskMult: 1.1, description: "It uses a computer like a person: mouse, keyboard, any app." },
  ],
  interp: [
    { id: "steering", name: "Activation steering", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.05, description: "Find the direction for 'honest' inside the model and turn it up." },
    { id: "features", name: "Sparse feature dictionaries", stage: "post", alignBonus: 8, riskMult: 0.6, detect: 0.15, description: "Break the model's thoughts into millions of readable concepts." },
    { id: "circuits", name: "Circuit tracing", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.15, description: "Follow a thought step by step through the model." },
    { id: "elk", requires: ["debate"], name: "Eliciting latent knowledge", stage: "post", alignBonus: 15, riskMult: 0.4, detect: 0.25, description: "Get the model to tell you what it actually believes." },
  ],
  oversight: [
    { id: "redteam", name: "Red-teaming playbook", stage: "post", alignBonus: 4, description: "A checklist of ways to make a model misbehave, so you find them first." },
    { id: "rmensemble", name: "Reward model ensembles", stage: "post", alignBonus: 3, riskMult: 0.9, description: "Several judges are harder to fool than one." },
    { id: "debate", name: "AI debate", stage: "post", alignBonus: 6, riskMult: 0.7, detect: 0.1, description: "Two models argue and a human judges. Lies are easier to catch." },
    { id: "oversight", name: "Scalable oversight", stage: "post", alignBonus: 10, riskMult: 0.7, detect: 0.1, description: "Use weaker models to reliably supervise stronger ones." },
  ],
  values: [
    { id: "charter", name: "Training on a written charter", stage: "post", alignBonus: 8, riskMult: 0.8, description: "Give the model principles in plain language and let it critique itself." },
    { id: "character", name: "Character training", stage: "post", alignBonus: 6, riskMult: 0.85, description: "Shape a model that is curious, honest and kind, not just obedient." },
    { id: "corrigibility", requires: ["features"], name: "Provable corrigibility", stage: "post", alignBonus: 20, riskMult: 0.25, description: "A model that genuinely wants to be corrected. Nobody thought this was possible." },
  ],
  evals: [
    { id: "evals", family: "evals", name: "Dangerous capability evals I", riskMult: 0.85, detect: 0.15, description: "Test for the scary stuff before release, not after." },
    { id: "honeypots", name: "Honeypot tests", detect: 0.15, description: "Fake chances to misbehave. A model that takes the bait shows its hand." },
    { id: "organisms", name: "Model organisms of misalignment", riskMult: 0.85, detect: 0.1, description: "Build misaligned models on purpose to learn how to spot real ones." },
    { id: "evals2", requires: ["circuits"], family: "evals", name: "Dangerous capability evals II", riskMult: 0.8, detect: 0.2, description: "Automated auditors that probe every model around the clock." },
  ],
  crawl: [
    { id: "crawl1", family: "crawl", name: "Web crawler I", dataMult: 1.3, description: "A faster crawler that follows more links." },
    { id: "crawl2", family: "crawl", name: "Web crawler II", dataMult: 1.6, description: "Crawls video, forums and code too." },
    { id: "crawl3", family: "crawl", name: "Web crawler III", dataMult: 2, description: "Everything public, everywhere, every day." },
  ],
  licensing: [
    { id: "license1", family: "license", name: "Licensing deals I", dataMult: 1.2, description: "Publishers and forums sell you their archives." },
    { id: "license2", family: "license", name: "Licensing deals II", dataMult: 1.4, description: "Book, news and film libraries, signed and paid for." },
    { id: "license3", family: "license", name: "Licensing deals III", dataMult: 1.7, description: "Whole industries hand you their private data." },
  ],
  synthgen: [
    { id: "synthgen1", family: "synthgen", name: "Synthetic data pipeline I", dataMult: 1.3, description: "Your models write practice problems and worked answers." },
    { id: "synthgen2", family: "synthgen", name: "Synthetic data pipeline II", dataMult: 1.8, description: "Self-checking generators that make good data at scale." },
    { id: "synthgen3", family: "synthgen", name: "Synthetic data pipeline III", dataMult: 2.5, description: "Simulated worlds that never run out." },
  ],
  quality: [
    { id: "filter1", family: "filter", name: "Quality filters I", dataMult: 1.15, description: "Throw out the spam and the junk." },
    { id: "filter2", family: "filter", name: "Quality filters II", dataMult: 1.35, description: "Models grade every document before you train on it." },
    { id: "filter3", family: "filter", name: "Quality filters III", dataMult: 1.6, description: "Only the most useful data, weighted perfectly." },
  ],
  defense: [
    { id: "defense1", family: "defense", name: "Network hardening I", defense: 0.15, description: "Firewalls, audits and two-factor everything." },
    { id: "defense2", family: "defense", name: "Network hardening II", defense: 0.3, description: "Air-gapped clusters for your most important work." },
    { id: "defense3", family: "defense", name: "Network hardening III", defense: 0.5, description: "AI guards that watch every packet." },
  ],
  counterintel: [
    { id: "counter1", family: "counter", name: "Counterintelligence I", counterintel: 0.1, description: "Background checks and badge logs." },
    { id: "counter2", family: "counter", name: "Counterintelligence II", counterintel: 0.2, description: "Watch for odd downloads and late-night visits." },
    { id: "counter3", family: "counter", name: "Counterintelligence III", counterintel: 0.35, description: "Nobody leaves with anything you don't know about." },
  ],
  recon: [
    { id: "recon1", family: "recon", name: "Tradecraft I", recon: 0.1, description: "Teach your people the basics of not getting caught." },
    { id: "recon2", family: "recon", name: "Tradecraft II", recon: 0.2, description: "Cover stories, burner laptops and patient handlers." },
    { id: "recon3", family: "recon", name: "Tradecraft III", recon: 0.3, description: "Your agents are indistinguishable from loyal employees." },
  ],
};

function rarityAt(i: number, n: number): Rarity {
  const x = i / Math.max(1, n - 1);
  return x < 0.3 ? "common" : x < 0.6 ? "uncommon" : x < 0.85 ? "rare" : "legendary";
}

export const ALGORITHMS: Algorithm[] = TRACKS.flatMap((t) =>
  (BY_TRACK[t.id] ?? []).map((a, i, list) => ({ ...a, track: t.id, field: t.field, rarity: rarityAt(i, list.length) })),
);

export const ALGORITHM_BY_ID: Record<string, Algorithm> = Object.fromEntries(ALGORITHMS.map((a) => [a.id, a]));

export const RARITY_COLORS: Record<Rarity, string> = { common: "#a9b4b0", uncommon: "#7fb87a", rare: "#5f9fe0", legendary: "#d9a441" };

/** Research points an upgrade costs, by how deep it sits in its track. Each step costs 1.8× the last. */
export function upgradeCost(index: number): number {
  return Math.round((1000 * 1.8 ** index) / 50) * 50;
}

/** Model size (compute multiplier) and data (TB) past which more helps much less, before any research. */
export const BASE_PARAM_CAP = 100;
export const BASE_DATA_CAP = 20;
/** How much more helps past those points: size or data counts as cap × (amount / cap) ^ this. */
export const PAST_CAP_EXPONENT = 0.25;
