// Skills. Nine fields (ML, alignment, data, security, marketing, buildings, law, finance, reconnaissance). Research earns points
// in its field, and you spend them on upgrades. Each field is a page of small trees (branches): a few roots you can
// buy from the start, each branching down into children, and sealed branches whose first upgrade only opens when
// something happens in your game (the branch's gate). An upgrade needs its parent, and sometimes one from another
// branch too. Prices follow the year a discovery was made, from tens of points in 2017 to millions for discoveries
// nobody has made yet. The design and the history behind every upgrade are in docs/skill-trees.md.

import type { BuildingType } from "./buildings";
import type { TaskId } from "./tasks";

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
export type Field = "ml" | "alignment" | "data" | "security" | "marketing" | "buildings" | "law" | "finance" | "recon" | "science";

/** What opens a sealed branch. Once it's met the branch stays open. */
export type Gate =
  | { kind: "release" } // you've released a model
  | { kind: "iq"; iq: number } // you own a model at least this smart
  | { kind: "aiResearch"; iq: number } // a model this smart is doing ML research for you
  | { kind: "flagged" } // an alignment test caught one of your models being misaligned
  | { kind: "frontier" } // your best model is smarter than every rival's
  | { kind: "incident" } // one of your models has had a public incident
  | { kind: "building"; type: BuildingType } // you own one of these buildings
  | { kind: "staff"; task: TaskId; n: number } // this many people work on this task
  | { kind: "rounds"; n: number } // you've raised money from investors this many times
  | { kind: "agent" }; // you have a spy inside a rival lab

/** One small tree on a skill's page. */
export interface Branch {
  id: string;
  field: Field;
  name: string;
  row: number; // which of the page's three lanes it sits in
  gate?: Gate; // sealed until this happens
  why?: string; // why the gate is what it is
  hidden?: boolean; // foundations every lab starts with; not drawn
}

export interface Algorithm {
  id: string;
  name: string;
  branch: string;
  field: Field;
  rarity: Rarity;
  parent?: string; // the upgrade above it in its tree; none for a branch's root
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
  dataMult?: number; // multiplies the data each data operation brings in
  detect?: number; // added chance an alignment test catches a misaligned model
  defense?: number; // share of sabotage blocked on top of your security team
  counterintel?: number; // added chance each month of catching a rival spy
  recon?: number; // added chance your spies succeed and stay hidden
  hypeMult?: number; // multiplies hype from campaigns, releases and public relations
  demandAll?: number; // multiplies demand for every model you serve
  approvalShield?: number; // multiplies approval lost to incidents
  approvalBase?: number; // points added to where approval settles (50)
  campaignPower?: number; // added to how hard hype, image and ad campaigns push
  smearPower?: number; // added to how hard your smear campaigns hit
  smearStealth?: number; // taken off the chance a smear campaign is traced back to you
  recruitEventBonus?: number; // added chance a recruiting event finds talent
  fundEventMult?: number; // multiplies what a fundraising event raises
  deskMult?: number; // multiplies desks in campus buildings
  rackBonus?: number; // extra server racks in buildings that hold two or more
  buildSpeed?: number; // construction goes this many times faster
  upkeepMult?: number; // multiplies building upkeep
  legalDefense?: number; // added to your defense at trial
  caseShield?: number; // multiplies how much harm adds to a government case
  lawsuitPower?: number; // multiplies what suing a rival does; any of it lets you sue
  cashYield?: number; // share of your cash earned a year in interest
  valuationMult?: number; // multiplies investor offers
  costMult?: number; // multiplies monthly costs
  bribeShield?: number; // multiplies what a failed bribe costs you
  poachBonus?: number; // added chance a poaching attempt lands someone
  sabotagePower?: number; // multiplies what sabotaging a rival does; any of it lets you try
  unlock?: string; // a building tier ("ml_lab:2"), a data center ("farm:small") it lets you build, or a marketing operation ("op:hype")
  starting?: boolean; // every lab starts with it
  year: number; // when it happened in the real world (after 2026: theoretical); sets the price
  cost: number; // research points
  researchMult?: number; // multiplies research points earned in its field
  requires?: string[]; // upgrades from other branches needed as well as the parent
  effect?: string; // what it does, when that lives in engine code rather than in the keys above
  stage?: "pre" | "post"; // picked for pretraining runs or for post-training; the rest work on their own
}

export const BRANCHES: Branch[] = [
  { id: "foundations", field: "ml", row: 0, hidden: true, name: "Foundations" },
  { id: "pretrain", field: "ml", row: 0, name: "Pretraining" },
  { id: "parallel", field: "ml", row: 0, name: "Bigger models" },
  { id: "scaling", field: "ml", row: 0, name: "Scaling laws" },
  { id: "synthdata", field: "ml", row: 0, name: "Synthetic data" },
  { id: "compute", field: "ml", row: 1, name: "Compute" },
  { id: "kernels", field: "ml", row: 1, name: "Kernels" },
  { id: "serving", field: "ml", row: 1, name: "Serving" },
  { id: "clusters", field: "ml", row: 1, name: "Clusters" },
  { id: "products", field: "ml", row: 1, name: "Products", gate: { kind: "release" }, why: "You can't sell features for a product that doesn't exist. The first AI API came weeks after the first model worth selling." },
  { id: "consumer", field: "ml", row: 1, name: "Consumer" },
  { id: "feedback", field: "ml", row: 2, name: "Post-training" },
  { id: "reasoning", field: "ml", row: 2, name: "Reasoning", gate: { kind: "iq", iq: 20 }, why: "Chain of thought only starts working in models about as smart as GPT-3. Smaller ones have nothing to reason with." },
  { id: "deepreason", field: "ml", row: 2, name: "Reasoning models" },
  { id: "selfimprove", field: "ml", row: 2, name: "Self-improvement", gate: { kind: "aiResearch", iq: 70 }, why: "AI started speeding up AI research in 2025, once models around this level were put to work on code." },
  { id: "beyond", field: "ml", row: 2, name: "Beyond people" },
  { id: "prefs", field: "alignment", row: 0, name: "Preferences" },
  { id: "oversight", field: "alignment", row: 0, name: "Oversight" },
  { id: "evals", field: "alignment", row: 0, name: "Evaluations", gate: { kind: "iq", iq: 7 }, why: "Testing for harm became a job when models got good enough to cause some. GPT-2 was the first model held back over misuse." },
  { id: "values", field: "alignment", row: 1, name: "Values" },
  { id: "organisms", field: "alignment", row: 1, name: "Misalignment science", gate: { kind: "flagged" }, why: "The field took deception seriously once it saw real models do it. Yours just did." },
  { id: "interp", field: "alignment", row: 2, name: "Interpretability" },
  { id: "features", field: "alignment", row: 2, name: "Features" },
  { id: "crawl", field: "data", row: 0, name: "Crawling" },
  { id: "quality", field: "data", row: 1, name: "Data quality" },
  { id: "licensing", field: "data", row: 2, name: "Licensing" },
  { id: "synthgen", field: "data", row: 1, name: "Synthetic data", gate: { kind: "iq", iq: 30 }, why: "Model-written data only helps when the writer is good. It took off with GPT-3.5-class models." },
  { id: "defense", field: "security", row: 0, name: "Cyber defense" },
  { id: "counterintel", field: "security", row: 1, name: "Counterintelligence" },
  { id: "weights", field: "security", row: 2, name: "Weight security", gate: { kind: "frontier" }, why: "Nobody steals the second-best weights. Once yours are the best, they're a target." },
  { id: "brand", field: "marketing", row: 0, name: "Hype" },
  { id: "smear", field: "marketing", row: 0, name: "Smear campaigns" },
  { id: "image", field: "marketing", row: 1, name: "Image" },
  { id: "reach", field: "marketing", row: 1, name: "Advertising" },
  { id: "events", field: "marketing", row: 2, name: "Events" },
  { id: "crisis", field: "marketing", row: 2, name: "Crisis communications", gate: { kind: "incident" }, why: "Nobody builds a crisis team before their first crisis." },
  { id: "space", field: "buildings", row: 0, name: "Office space" },
  { id: "researchbldg", field: "buildings", row: 0, name: "Research buildings" },
  { id: "opsbldg", field: "buildings", row: 0, name: "Operations buildings" },
  { id: "farms", field: "buildings", row: 1, name: "Data centers" },
  { id: "cooling", field: "buildings", row: 1, name: "Cooling" },
  { id: "construction", field: "buildings", row: 2, name: "Construction" },
  { id: "frontbldg", field: "buildings", row: 2, name: "Front-office buildings" },
  { id: "frontier", field: "buildings", row: 1, name: "Frontier labs", gate: { kind: "iq", iq: 150 }, why: "Nobody builds a lab for self-replicating machines on a hunch. Once an AGI can design the experiments, these are worth building." },
  { id: "counsel", field: "law", row: 0, name: "Legal defense" },
  { id: "compliance", field: "law", row: 1, name: "Compliance" },
  { id: "lawfare", field: "law", row: 2, name: "Lawfare", gate: { kind: "staff", task: "law", n: 3 }, why: "Suing rivals takes a legal department, not a lawyer on retainer." },
  { id: "treasury", field: "finance", row: 0, name: "Treasury" },
  { id: "pitch", field: "finance", row: 1, name: "Pitching" },
  { id: "costs", field: "finance", row: 2, name: "Cost control" },
  { id: "markets", field: "finance", row: 1, name: "Capital markets", gate: { kind: "rounds", n: 2 }, why: "Banks only deal with companies that have already proven they can raise." },
  { id: "recon", field: "recon", row: 0, name: "Tradecraft" },
  { id: "poaching", field: "recon", row: 1, name: "Headhunting" },
  { id: "bribery", field: "recon", row: 2, name: "Bribery" },
  { id: "sabotage", field: "recon", row: 0, name: "Sabotage", gate: { kind: "agent" }, why: "You can't sabotage what you can't reach. Once someone is inside, you can." },
  { id: "physics", field: "science", row: 0, name: "Physics", gate: { kind: "building", type: "physics_lab" }, why: "Opens with a Physics Laboratory." },
  { id: "nano", field: "science", row: 0, name: "Nanotechnology", gate: { kind: "building", type: "physics_lab" }, why: "Opens with a Physics Laboratory." },
  { id: "robotics", field: "science", row: 1, name: "Robotics", gate: { kind: "building", type: "robotics_lab" }, why: "Opens with a Robotics Laboratory." },
  { id: "chipdesign", field: "science", row: 1, name: "Chip design", gate: { kind: "building", type: "chip_foundry" }, why: "Opens with a Chip Foundry." },
  { id: "biology", field: "science", row: 2, name: "Biology", gate: { kind: "building", type: "bio_lab" }, why: "Opens with a Biology Laboratory." },
  { id: "pathogens", field: "science", row: 2, name: "Pathogens", gate: { kind: "building", type: "bio_lab" }, why: "Opens with a Biology Laboratory." },
];

/** What each skill is called in the game. Buildings is called Company expansion. */
export const FIELD_NAMES: Record<Field, string> = {
  ml: "Machine learning",
  alignment: "Alignment",
  data: "Data",
  security: "Security",
  marketing: "Marketing",
  buildings: "Company expansion",
  law: "Law",
  finance: "Finance",
  recon: "Reconnaissance",
  science: "Science",
};

export const BRANCH_BY_ID: Record<string, Branch> = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

type Draft = Omit<Algorithm, "branch" | "field" | "rarity" | "cost"> & { cost?: number };

// Each branch's upgrades, root first; every other upgrade names its parent.
const BY_BRANCH: Record<string, Draft[]> = {
  frontier: [
    { id: "labauto", year: 2027, cost: 100_000, name: "Automated laboratories", effect: "opens the frontier labs (bio, physics, robotics, chip foundry), which open the Science skill" },
    { id: "biolab", parent: "labauto", year: 2027, cost: 150_000, name: "Biology Laboratories", unlock: "build:bio_lab" },
    { id: "physlab", parent: "labauto", year: 2027, cost: 150_000, name: "Physics Laboratories", unlock: "build:physics_lab" },
    { id: "robolab", parent: "labauto", year: 2027, cost: 150_000, name: "Robotics Laboratories", unlock: "build:robotics_lab" },
    { id: "foundry", parent: "labauto", year: 2027, cost: 150_000, name: "Chip Foundries", unlock: "build:chip_foundry" },
  ],
  physics: [
    { id: "superconductors", year: 2028, name: "Room-temperature superconductors", computeEff: 1.5 },
    { id: "fusion", parent: "superconductors", year: 2029, name: "Fusion power", costMult: 0.85 },
    { id: "quantumcomp", parent: "fusion", year: 2030, name: "Quantum computing", effect: "models in recursive self-improvement grow 30% faster" },
  ],
  nano: [
    { id: "molecular", requires: ["superconductors"], year: 2031, name: "Molecular manufacturing", buildSpeed: 2 },
    { id: "nanotech", parent: "molecular", year: 2033, name: "Nanotechnology", effect: "leads to self-replicating assemblers (grey goo)" },
    { id: "assemblers", parent: "nanotech", year: 2041, name: "Self-replicating assemblers", unlock: "op:ecophagy" },
  ],
  robotics: [
    { id: "dexterity", year: 2028, name: "Dexterous hands", effect: "leads to humanoid robots and the robot army" },
    { id: "humanoids", parent: "dexterity", year: 2029, name: "General-purpose humanoids", costMult: 0.9 },
    { id: "lightsout", parent: "humanoids", year: 2030, name: "Lights-out factories", buildSpeed: 1.5 },
    { id: "robotarmy", parent: "lightsout", year: 2031, name: "Robot army", unlock: "op:robots" },
  ],
  chipdesign: [
    { id: "chip1", year: 2028, name: "Custom AI accelerators", effect: "new GPUs you install are 2× as fast; self-improvement +25%" },
    { id: "chip2", parent: "chip1", year: 2029, name: "3D chip stacking", effect: "new GPUs you install are 3× as fast; self-improvement another +25%" },
    { id: "chip3", parent: "chip2", year: 2031, name: "Photonic chips", effect: "new GPUs you install are 4× as fast; self-improvement another +25%" },
    { id: "chip4", parent: "chip3", year: 2033, name: "Neuromorphic chips", effect: "new GPUs you install are 5× as fast; self-improvement another +25%" },
  ],
  biology: [
    { id: "proteins", year: 2028, name: "Protein design", approvalBase: 3 },
    { id: "connectomics", parent: "proteins", year: 2030, name: "Connectomics", effect: "leads to mind uploading" },
    { id: "uploading", parent: "connectomics", year: 2032, name: "Mind uploading", effect: "you survive losing your lab to a virus or a robot army (your campus is lost); leads to full-dive VR" },
    { id: "fdvr", parent: "uploading", year: 2035, name: "Full-dive virtual reality", unlock: "op:matrix" },
  ],
  pathogens: [
    { id: "pathogensk", year: 2029, name: "Engineered pathogens", unlock: "op:virus" },
    { id: "vaccines", parent: "pathogensk", year: 2029, name: "Rapid vaccines", unlock: "op:vaccine" },
  ],
  foundations: [
    { id: "deeplearning", year: 2012, name: "Deep learning", stage: "pre", starting: true },
    { id: "transformer", starting: true, year: 2017, name: "Transformer architecture", stage: "pre", scoreMult: 1.6, paramCap: 10, dataCap: 4 },
    { id: "ppo", starting: true, year: 2017, name: "Reinforcement learning", stage: "post", scoreMult: 1.05 },
  ],
  pretrain: [
    { id: "pretraining", requires: ["transformer"], year: 2018, name: "Generative pretraining", stage: "pre", scoreMult: 1.15 },
    { id: "tokenizer", parent: "pretraining", year: 2018, name: "Byte-pair tokenizer", stage: "pre", scoreMult: 1.1, dataCap: 2 },
    { id: "webcorpus", parent: "tokenizer", year: 2019, name: "Web-scale corpora", stage: "pre", dataCap: 3 },
    { id: "rotary", parent: "pretraining", year: 2021, name: "Rotary position encoding", stage: "pre", scoreMult: 1.1 },
  ],
  parallel: [
    { id: "parallel", requires: ["pretraining"], year: 2019, name: "Model parallelism", stage: "pre", paramCap: 10 },
    { id: "moe", parent: "parallel", family: "moe", year: 2021, name: "Mixture of experts I", stage: "pre", scoreMult: 1.2, paramCap: 10, serveMult: 1.5 },
    { id: "moe2", parent: "moe", family: "moe", year: 2024, name: "Mixture of experts II", stage: "pre", scoreMult: 1.25, paramCap: 10, serveMult: 2 },
    { id: "longctx", parent: "parallel", requires: ["rotary"], year: 2023, name: "Long context", stage: "pre", scoreMult: 1.1, feature: true, demandMult: 1.2 },
    { id: "hybrid", parent: "longctx", requires: ["flash2"], year: 2025, name: "Hybrid attention", stage: "pre", scoreMult: 1.2, paramCap: 10 },
  ],
  scaling: [
    { id: "scaling", requires: ["webcorpus"], family: "scaling", year: 2020, name: "Scaling laws I", stage: "pre", scoreMult: 1.15, effect: "shows a range for each run's intelligence before it starts" },
    { id: "scaling2", parent: "scaling", family: "scaling", year: 2022, name: "Scaling laws II", stage: "pre", scoreMult: 1.25, dataCap: 3 },
    { id: "dedup", parent: "scaling", year: 2021, name: "Data deduplication", stage: "pre", scoreMult: 1.1 },
    { id: "curriculum", parent: "dedup", year: 2024, name: "Curriculum learning", stage: "pre", scoreMult: 1.1, dataCap: 3 },
  ],
  synthdata: [
    { id: "synthetic", requires: ["scaling2", "distill"], family: "synthetic", year: 2023, name: "Training on synthetic data I", stage: "pre", scoreMult: 1.1, dataCap: 4 },
    { id: "synthetic2", parent: "synthetic", family: "synthetic", year: 2025, name: "Training on synthetic data II", stage: "pre", scoreMult: 1.1, dataCap: 5 },
    { id: "world", parent: "synthetic2", year: 2027, name: "Learning from the physical world", stage: "pre", scoreMult: 1.2, dataCap: 10 },
  ],
  compute: [
    { id: "frameworks", year: 2017, name: "Deep learning frameworks", researchMult: 1.5 },
    { id: "mixed", parent: "frameworks", family: "precision", year: 2017, name: "Mixed precision", computeEff: 1.2 },
    { id: "ddp", parent: "frameworks", year: 2018, name: "Distributed training", computeEff: 1.15, researchMult: 1.15 },
  ],
  kernels: [
    { id: "flash", requires: ["mixed"], family: "flash", year: 2022, name: "Fused attention kernels I", computeEff: 1.4 },
    { id: "flash2", parent: "flash", family: "flash", year: 2023, name: "Fused attention kernels II", computeEff: 1.3 },
    { id: "fp8", parent: "flash2", family: "precision", year: 2023, name: "Low-precision training", computeEff: 1.5 },
  ],
  serving: [
    { id: "int8", requires: ["mixed"], year: 2018, name: "Quantization", effect: "unlocks quantization: a copy serves 2× the users per GPU, about 3% less smart" },
    { id: "distill", parent: "int8", year: 2019, name: "Distillation", effect: "unlocks distillation: a smaller student keeps 70–85% of its teacher's intelligence" },
    { id: "specdec", parent: "distill", year: 2022, name: "Speculative decoding", serveMult: 1.5 },
  ],
  clusters: [
    { id: "stable", requires: ["ddp"], year: 2019, name: "Stable training", stage: "pre", scoreMult: 1.1 },
    { id: "faulttol", parent: "stable", year: 2024, name: "Fault-tolerant clusters", computeEff: 1.3 },
    { id: "optical", parent: "faulttol", year: 2027, name: "Optical interconnects", computeEff: 1.5 },
    { id: "reversible", parent: "optical", year: 2030, name: "Reversible computing", computeEff: 3 },
  ],
  products: [
    { id: "api", year: 2020, name: "Developer API", stage: "post", feature: true, demandMult: 1.05, revenueMult: 1.2 },
    { id: "coding", parent: "api", year: 2021, name: "Coding assistants", researchMult: 2 },
    { id: "tools", parent: "api", year: 2023, name: "Tool use", stage: "post", feature: true, demandMult: 1.15, revenueMult: 1.2 },
    { id: "computeruse", parent: "tools", year: 2024, name: "Computer use", stage: "post", feature: true, demandMult: 1.3, revenueMult: 1.4, riskMult: 1.1 },
    { id: "agents", parent: "computeruse", requires: ["reasoning"], year: 2025, name: "Agentic AI", stage: "post", feature: true, demandMult: 1.5, revenueMult: 1.5, riskMult: 1.1 },
  ],
  consumer: [
    { id: "chat", requires: ["api"], year: 2022, name: "Chat interface", stage: "post", feature: true, demandMult: 1.5 },
    { id: "vision", parent: "chat", year: 2023, name: "Multimodal vision", stage: "post", feature: true, demandMult: 1.2 },
    { id: "memory", parent: "chat", year: 2024, name: "Long-term memory", stage: "post", feature: true, demandMult: 1.3 },
    { id: "voice", parent: "memory", year: 2024, name: "Voice mode", stage: "post", feature: true, demandMult: 1.1 },
  ],
  feedback: [
    { id: "rlhf", year: 2019, name: "Learning from human feedback", stage: "post", scoreMult: 1.15, alignBonus: 10 },
    { id: "instruct", parent: "rlhf", year: 2021, name: "Instruction tuning", stage: "post", scoreMult: 1.2, alignBonus: 5 },
    { id: "iterated", parent: "instruct", year: 2022, name: "Iterated post-training", effect: "unlocks more rounds of post-training: about +5%, +2%, +1% intelligence" },
    { id: "dpo", parent: "instruct", year: 2023, name: "Direct preference optimization", stage: "post", scoreMult: 1.08, alignBonus: 4 },
  ],
  reasoning: [
    { id: "cot", year: 2022, name: "Chain of thought", stage: "post", scoreMult: 1.5 },
    { id: "search", parent: "cot", requires: ["instruct"], year: 2023, name: "Test-time search", stage: "post", scoreMult: 1.3 },
    { id: "rlvr", parent: "cot", year: 2024, name: "Verifiable rewards", stage: "post", scoreMult: 1.3 },
  ],
  deepreason: [
    { id: "reasoning", requires: ["rlvr"], family: "reasoning", year: 2024, name: "Reasoning by reinforcement I", stage: "post", scoreMult: 1.5, riskMult: 1.15 },
    { id: "reasoning2", parent: "reasoning", family: "reasoning", year: 2025, name: "Reasoning by reinforcement II", stage: "post", scoreMult: 1.4, riskMult: 1.15 },
    { id: "budgets", parent: "reasoning", year: 2025, name: "Thinking budgets", stage: "post", scoreMult: 1.2, serveMult: 1.3 },
    { id: "latent", parent: "budgets", year: 2028, name: "Latent reasoning", stage: "post", scoreMult: 1.4 },
  ],
  selfimprove: [
    { id: "researchagents", year: 2025, name: "AI research agents", researchMult: 3 },
    { id: "continual", parent: "researchagents", year: 2026, name: "Continual learning", stage: "post", effect: "models post-trained with it grow 0.05% smarter each day they serve or research (about +20% a year)" },
    { id: "rsi", parent: "continual", year: 2027, name: "Recursive self-improvement", effect: "models in recursive self-improvement grow 50% faster" },
    { id: "autoresearch", parent: "researchagents", year: 2028, name: "Automated AI research", researchMult: 10, riskMult: 1.2 },
  ],
  beyond: [
    { id: "selfplay", requires: ["autoresearch", "search"], year: 2027, name: "Self-play", stage: "post", scoreMult: 1.5, riskMult: 1.3 },
    { id: "openended", parent: "selfplay", year: 2029, name: "Open-ended learning", stage: "post", scoreMult: 1.6, riskMult: 1.3 },
    { id: "selfdesign", parent: "selfplay", year: 2029, name: "Self-designed architectures", stage: "pre", scoreMult: 1.5, riskMult: 1.3 },
  ],
  prefs: [
    { id: "prefs", year: 2017, name: "Learning human preferences", stage: "post", alignBonus: 3 },
    { id: "debate", parent: "prefs", year: 2018, name: "AI debate", stage: "post", alignBonus: 4, riskMult: 0.9, detect: 0.05 },
    { id: "rmensemble", parent: "prefs", year: 2023, name: "Reward model ensembles", stage: "post", alignBonus: 3, riskMult: 0.9 },
  ],
  oversight: [
    { id: "oversight", requires: ["debate"], year: 2022, name: "Scalable oversight", stage: "post", alignBonus: 10, riskMult: 0.7, detect: 0.1 },
    { id: "weak2strong", parent: "oversight", year: 2023, name: "Weak-to-strong generalization", stage: "post", alignBonus: 6, riskMult: 0.8 },
    { id: "aioversight", parent: "weak2strong", year: 2028, name: "Superhuman oversight", researchMult: 3, alignBonus: 10, riskMult: 0.6, stage: "post" },
  ],
  evals: [
    { id: "harmbench", year: 2020, name: "Harm benchmarks", detect: 0.05 },
    { id: "redteam", parent: "harmbench", year: 2022, name: "Red-teaming playbook", stage: "post", alignBonus: 4 },
    { id: "evals", parent: "redteam", family: "evals", year: 2023, name: "Dangerous capability evals I", riskMult: 0.85, detect: 0.15 },
    { id: "evals2", parent: "evals", requires: ["circuits"], family: "evals", year: 2025, name: "Dangerous capability evals II", riskMult: 0.8, detect: 0.2 },
  ],
  values: [
    { id: "valuelearning", year: 2017, name: "Value learning", stage: "post", alignBonus: 2 },
    { id: "aligntune", parent: "valuelearning", year: 2021, name: "Alignment post-training", effect: "unlocks alignment post-training: may raise alignment, costs about 4% intelligence" },
    { id: "charter", parent: "aligntune", year: 2022, name: "Training on a written charter", stage: "post", alignBonus: 8, riskMult: 0.8 },
    { id: "character", parent: "charter", year: 2024, name: "Character training", stage: "post", alignBonus: 6, riskMult: 0.85 },
  ],
  organisms: [
    { id: "organisms", year: 2024, name: "Model organisms of misalignment", riskMult: 0.85, detect: 0.1 },
    { id: "honeypots", parent: "organisms", year: 2024, name: "Honeypot tests", detect: 0.15 },
    { id: "elk", parent: "organisms", requires: ["debate"], year: 2027, name: "Eliciting latent knowledge", stage: "post", alignBonus: 15, riskMult: 0.4, detect: 0.25 },
    { id: "corrigibility", parent: "elk", requires: ["features"], year: 2028, name: "Provable corrigibility", stage: "post", alignBonus: 20, riskMult: 0.25 },
  ],
  interp: [
    { id: "saliency", year: 2017, name: "Saliency maps", detect: 0.03 },
    { id: "probes", parent: "saliency", year: 2018, name: "Linear probes", detect: 0.05 },
    { id: "steering", parent: "probes", year: 2023, name: "Activation steering", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.05 },
    { id: "circuits0", parent: "saliency", year: 2020, name: "Circuit analysis", stage: "post", alignBonus: 3, detect: 0.05 },
  ],
  features: [
    { id: "features", requires: ["circuits0"], year: 2023, name: "Sparse feature dictionaries", stage: "post", alignBonus: 8, riskMult: 0.6, detect: 0.15 },
    { id: "circuits", parent: "features", year: 2025, name: "Circuit tracing", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.15 },
    { id: "autointerp", parent: "features", year: 2023, name: "Automated interpretability", researchMult: 2 },
  ],
  crawl: [
    { id: "crawl1", family: "crawl", year: 2017, name: "Web crawler I", dataMult: 1.3 },
    { id: "crawl2", parent: "crawl1", family: "crawl", year: 2019, name: "Web crawler II", dataMult: 1.6 },
    { id: "crawl3", parent: "crawl2", family: "crawl", year: 2022, name: "Web crawler III", dataMult: 2 },
    { id: "coderepos", parent: "crawl1", year: 2021, name: "Code repositories", dataMult: 1.15 },
  ],
  quality: [
    { id: "filter1", family: "filter", year: 2018, name: "Quality filters I", dataMult: 1.15 },
    { id: "filter2", parent: "filter1", family: "filter", year: 2021, name: "Quality filters II", dataMult: 1.35 },
    { id: "filter3", parent: "filter2", family: "filter", year: 2024, name: "Quality filters III", dataMult: 1.6 },
    { id: "datamix", parent: "filter1", year: 2023, name: "Data mixing", dataMult: 1.2 },
  ],
  licensing: [
    { id: "license1", family: "license", year: 2018, name: "Licensing deals I", dataMult: 1.2 },
    { id: "license2", parent: "license1", family: "license", year: 2021, name: "Licensing deals II", dataMult: 1.4 },
    { id: "license3", parent: "license2", family: "license", year: 2024, name: "Licensing deals III", dataMult: 1.7 },
  ],
  synthgen: [
    { id: "synthgen1", family: "synthgen", year: 2022, name: "Synthetic data pipeline I", dataMult: 1.3 },
    { id: "synthgen2", parent: "synthgen1", family: "synthgen", year: 2024, name: "Synthetic data pipeline II", dataMult: 1.8 },
    { id: "synthgen3", parent: "synthgen2", family: "synthgen", year: 2026, name: "Synthetic data pipeline III", dataMult: 2.5 },
  ],
  defense: [
    { id: "defense1", family: "defense", year: 2017, name: "Network hardening I", defense: 0.15 },
    { id: "defense2", parent: "defense1", family: "defense", year: 2020, name: "Network hardening II", defense: 0.3 },
    { id: "defense3", parent: "defense2", family: "defense", year: 2024, name: "Network hardening III", defense: 0.5 },
    { id: "bugbounty", parent: "defense1", year: 2019, name: "Bug bounty", defense: 0.05 },
  ],
  counterintel: [
    { id: "counter1", family: "counter", year: 2018, name: "Counterintelligence I", counterintel: 0.1 },
    { id: "counter2", parent: "counter1", family: "counter", year: 2021, name: "Counterintelligence II", counterintel: 0.2 },
    { id: "counter3", parent: "counter2", family: "counter", year: 2025, name: "Counterintelligence III", counterintel: 0.35 },
  ],
  weights: [
    { id: "weightsec", year: 2024, name: "Weight security", defense: 0.15, counterintel: 0.1 },
    { id: "insider", parent: "weightsec", year: 2025, name: "Insider threat program", counterintel: 0.15 },
    { id: "enclaves", parent: "weightsec", year: 2025, name: "Secure enclaves", defense: 0.1 },
  ],
  brand: [
    { id: "hypecamp", year: 2017, name: "Hype campaigns", unlock: "op:hype" },
    { id: "brand1", parent: "hypecamp", family: "brand", year: 2017, name: "Launch events I", hypeMult: 1.3 },
    { id: "brand2", parent: "brand1", family: "brand", year: 2020, name: "Launch events II", hypeMult: 1.6 },
    { id: "brand3", parent: "brand2", family: "brand", year: 2024, name: "Household name", hypeMult: 2.2 },
    { id: "influencer", parent: "hypecamp", year: 2021, name: "Influencer program", hypeMult: 1.15 },
  ],
  smear: [
    { id: "smear1", requires: ["hypecamp"], year: 2018, name: "Smear campaigns", unlock: "op:smear" },
    { id: "oppo", parent: "smear1", year: 2019, name: "Opposition research", smearPower: 0.4 },
    { id: "astroturf", parent: "oppo", year: 2022, name: "Astroturfing", smearStealth: 0.1, smearPower: 0.3 },
    { id: "cutouts", parent: "smear1", year: 2020, name: "Cutout agencies", smearStealth: 0.1 },
  ],
  image: [
    { id: "imagecamp", year: 2017, name: "Image campaigns", unlock: "op:image" },
    { id: "community", parent: "imagecamp", year: 2019, name: "Community programs", approvalBase: 3 },
    { id: "transparency", parent: "community", year: 2023, name: "Transparency reports", approvalBase: 4 },
    { id: "storytelling", parent: "imagecamp", year: 2021, name: "Brand storytelling", campaignPower: 0.25 },
  ],
  reach: [
    { id: "adcamp", year: 2017, name: "Ad campaigns", unlock: "op:ad" },
    { id: "reach1", parent: "adcamp", family: "reach", year: 2018, name: "Search ads", demandAll: 1.08 },
    { id: "reach2", parent: "reach1", family: "reach", year: 2021, name: "Referral program", demandAll: 1.18 },
    { id: "reach3", parent: "reach2", family: "reach", year: 2024, name: "Distribution deals", demandAll: 1.35 },
  ],
  events: [
    { id: "fundevents", year: 2017, name: "Fundraising events", unlock: "op:fund" },
    { id: "recruitevents", parent: "fundevents", year: 2017, name: "Recruiting events", unlock: "op:recruit" },
    { id: "careerfairs", parent: "recruitevents", year: 2020, name: "Career fairs", recruitEventBonus: 0.15 },
    { id: "demoday", parent: "fundevents", year: 2019, name: "Demo days", fundEventMult: 1.5 },
  ],
  crisis: [
    { id: "crisis1", family: "crisis", year: 2018, name: "Crisis playbook", approvalShield: 0.8 },
    { id: "crisis2", parent: "crisis1", family: "crisis", year: 2022, name: "Rapid response team", approvalShield: 0.6 },
    { id: "crisis3", parent: "crisis2", family: "crisis", year: 2025, name: "Narrative control", approvalShield: 0.4 },
  ],
  space: [
    { id: "space1", family: "space", year: 2017, name: "Open-plan offices", deskMult: 1.25 },
    { id: "space2", parent: "space1", family: "space", year: 2020, name: "Mezzanine floors", deskMult: 1.5 },
    { id: "space3", parent: "space2", family: "space", year: 2024, name: "Campus towers", deskMult: 2 },
    { id: "hq_t2", parent: "space1", year: 2018, name: "Headquarters II", unlock: "hq:2" },
    { id: "hq_t3", parent: "hq_t2", year: 2022, name: "Headquarters III", unlock: "hq:3" },
  ],
  researchbldg: [
    { id: "ml_lab_t2", requires: ["space1"], year: 2018, name: "Research Lab II", unlock: "ml_lab:2" },
    { id: "ml_lab_t3", parent: "ml_lab_t2", year: 2021, name: "Research Lab III", unlock: "ml_lab:3" },
    { id: "alignment_center_t2", parent: "ml_lab_t2", year: 2019, name: "Alignment Center II", unlock: "alignment_center:2" },
    { id: "alignment_center_t3", parent: "alignment_center_t2", year: 2022, name: "Alignment Center III", unlock: "alignment_center:3" },
  ],
  opsbldg: [
    { id: "datacenter_t2", requires: ["space1"], year: 2018, name: "Data Lab II", unlock: "datacenter:2" },
    { id: "datacenter_t3", parent: "datacenter_t2", year: 2021, name: "Data Lab III", unlock: "datacenter:3" },
    { id: "recruiting_office_t2", parent: "datacenter_t2", year: 2018, name: "Recruiting Office II", unlock: "recruiting_office:2" },
    { id: "recruiting_office_t3", parent: "recruiting_office_t2", year: 2021, name: "Recruiting Office III", unlock: "recruiting_office:3" },
  ],
  farms: [
    { id: "farm_small", year: 2017, name: "Small data centers", unlock: "farm:small" },
    { id: "farm_medium", parent: "farm_small", year: 2019, name: "Medium data centers", unlock: "farm:medium" },
    { id: "farm_large", parent: "farm_medium", year: 2021, name: "Large data centers", unlock: "farm:large" },
    { id: "farm_hyperscale", parent: "farm_large", year: 2024, name: "Hyperscale data centers", unlock: "farm:hyperscale" },
    { id: "farm_gigawatt", parent: "farm_hyperscale", year: 2026, name: "Gigawatt data centers", unlock: "farm:gigawatt" },
  ],
  cooling: [
    { id: "racks1", requires: ["farm_small"], family: "racks", year: 2018, name: "Dense racks", rackBonus: 1 },
    { id: "racks2", parent: "racks1", family: "racks", year: 2022, name: "Liquid cooling", rackBonus: 2 },
    { id: "racks3", parent: "racks2", family: "racks", year: 2025, name: "Immersion cooling", rackBonus: 4 },
  ],
  construction: [
    { id: "build1", family: "build", year: 2018, name: "Prefab construction", buildSpeed: 1.5 },
    { id: "upkeep1", parent: "build1", year: 2021, name: "Efficient buildings", upkeepMult: 0.75 },
    { id: "build2", parent: "build1", family: "build", year: 2023, name: "Modular construction", buildSpeed: 2.5 },
  ],
  frontbldg: [
    { id: "marketing_pod_t2", requires: ["hq_t2"], year: 2018, name: "Marketing Center II", unlock: "marketing_pod:2" },
    { id: "marketing_pod_t3", parent: "marketing_pod_t2", year: 2021, name: "Marketing Center III", unlock: "marketing_pod:3" },
    { id: "law_office_t2", parent: "marketing_pod_t2", year: 2019, name: "Law Office II", unlock: "law_office:2" },
    { id: "law_office_t3", parent: "law_office_t2", year: 2022, name: "Law Office III", unlock: "law_office:3" },
  ],
  counsel: [
    { id: "counsel1", family: "counsel", year: 2017, name: "Outside counsel", legalDefense: 5 },
    { id: "counsel2", parent: "counsel1", family: "counsel", year: 2020, name: "In-house legal team", legalDefense: 10 },
    { id: "counsel3", parent: "counsel2", family: "counsel", year: 2024, name: "Litigation powerhouse", legalDefense: 20 },
  ],
  compliance: [
    { id: "compliance1", family: "compliance", year: 2018, name: "Compliance office", caseShield: 0.85 },
    { id: "compliance2", parent: "compliance1", family: "compliance", year: 2021, name: "Lobbyists", caseShield: 0.7 },
    { id: "compliance3", parent: "compliance2", family: "compliance", year: 2025, name: "Regulatory capture", caseShield: 0.5 },
  ],
  lawfare: [
    { id: "lawfare1", family: "lawfare", year: 2019, name: "Patent portfolio", lawsuitPower: 1 },
    { id: "lawfare2", parent: "lawfare1", family: "lawfare", year: 2022, name: "Litigation team", lawsuitPower: 1.6 },
    { id: "lawfare3", parent: "lawfare2", family: "lawfare", year: 2025, name: "Injunctions", lawsuitPower: 2.5 },
  ],
  treasury: [
    { id: "treasury1", family: "treasury", year: 2017, name: "Treasury management", cashYield: 0.02 },
    { id: "treasury2", parent: "treasury1", family: "treasury", year: 2020, name: "Investment office", cashYield: 0.04 },
    { id: "taxes", parent: "treasury1", year: 2019, name: "Tax strategy", costMult: 0.95 },
  ],
  pitch: [
    { id: "pitch1", family: "pitch", year: 2017, name: "Better pitch deck", valuationMult: 1.1 },
    { id: "pitch2", parent: "pitch1", family: "pitch", year: 2020, name: "Financial models", valuationMult: 1.2 },
    { id: "updates", parent: "pitch1", year: 2018, name: "Investor updates", valuationMult: 1.05 },
  ],
  costs: [
    { id: "costs1", family: "costs", year: 2018, name: "Procurement", costMult: 0.95 },
    { id: "costs2", parent: "costs1", family: "costs", year: 2021, name: "Lean operations", costMult: 0.9 },
    { id: "costs3", parent: "costs2", family: "costs", year: 2024, name: "Automated back office", costMult: 0.8 },
  ],
  markets: [
    { id: "pitch3", family: "pitch", year: 2023, name: "Investment bankers", valuationMult: 1.35 },
    { id: "treasury3", parent: "pitch3", family: "treasury", year: 2024, name: "Sovereign-style fund", cashYield: 0.06 },
    { id: "secondaries", parent: "pitch3", year: 2021, name: "Secondary sales", valuationMult: 1.1 },
  ],
  recon: [
    { id: "recon1", family: "recon", year: 2017, name: "Tradecraft I", recon: 0.1 },
    { id: "recon2", parent: "recon1", family: "recon", year: 2020, name: "Tradecraft II", recon: 0.2 },
    { id: "recon3", parent: "recon2", family: "recon", year: 2024, name: "Tradecraft III", recon: 0.3 },
  ],
  poaching: [
    { id: "poach1", family: "poach", year: 2018, name: "Headhunters", poachBonus: 0.05 },
    { id: "poach2", parent: "poach1", family: "poach", year: 2021, name: "Exploding offers", poachBonus: 0.1 },
    { id: "poach3", parent: "poach2", family: "poach", year: 2024, name: "Acqui-hires", poachBonus: 0.2 },
  ],
  bribery: [
    { id: "bribe1", family: "bribe", year: 2018, name: "Discreet payments", bribeShield: 0.7 },
    { id: "bribe2", parent: "bribe1", family: "bribe", year: 2022, name: "Offshore accounts", bribeShield: 0.4 },
    { id: "shellcos", parent: "bribe1", year: 2020, name: "Shell companies", bribeShield: 0.85 },
  ],
  sabotage: [
    { id: "sabotage1", family: "sabotage", year: 2020, name: "Dirty tricks", sabotagePower: 1 },
    { id: "sabotage2", parent: "sabotage1", family: "sabotage", year: 2023, name: "Supply-chain attacks", sabotagePower: 1.8 },
    { id: "disinfo", parent: "sabotage1", year: 2022, name: "Disinformation", sabotagePower: 0.5 },
  ],
};

/** Research points an upgrade costs, from the year it was discovered: about 2.6 times more each year. */
export function costForYear(year: number): number {
  const raw = 25 * 2.6 ** (year - 2017);
  const step = raw < 100 ? 5 : raw < 1000 ? 10 : raw < 10_000 ? 100 : raw < 100_000 ? 1000 : raw < 1_000_000 ? 10_000 : 100_000;
  return Math.max(5, Math.round(raw / step) * step);
}

/** Science skills cost this many times a skill of the same year elsewhere: an AGI earns science points fast. */
export const SCIENCE_COST_MULT = 10;

/** The last real year; anything later is a discovery nobody has made yet. */
export const LAST_REAL_YEAR = 2026;

function rarityFor(year: number): Rarity {
  return year <= 2019 ? "common" : year <= 2022 ? "uncommon" : year <= LAST_REAL_YEAR ? "rare" : "legendary";
}

export const ALGORITHMS: Algorithm[] = BRANCHES.flatMap((b) =>
  (BY_BRANCH[b.id] ?? []).map((a) => ({ ...a, branch: b.id, field: b.field, rarity: rarityFor(a.year), cost: a.cost ?? (a.starting ? 0 : a.id === "frameworks" ? 10 : a.id === "transformer" ? 15 : costForYear(a.year) * (b.field === "science" ? SCIENCE_COST_MULT : 1)) })),
);

export const ALGORITHM_BY_ID: Record<string, Algorithm> = Object.fromEntries(ALGORITHMS.map((a) => [a.id, a]));

export const RARITY_COLORS: Record<Rarity, string> = { common: "#a9b4b0", uncommon: "#7fb87a", rare: "#5f9fe0", legendary: "#d9a441" };

/** Research points a day for each point of research effort, before upgrades. */
export const POINTS_PER_EFFORT = 0.1;

/** Model size (compute multiplier) and data (TB) past which more helps much less, before any research. */
export const BASE_PARAM_CAP = 10;
export const BASE_DATA_CAP = 5;
/** How much more helps past those points: size or data counts as cap × (amount / cap) ^ this. */
export const PAST_CAP_EXPONENT = 0.25;
