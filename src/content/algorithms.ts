// Skills. A shared core every lab needs (Machine learning, Data, Alignment, Security, Business, Company expansion and,
// after AGI, Science) and five doctrines, one per strategy (Frontier, Trust and Policy, Market, Covert, Commons).
// Doctrine skills have tiers 1 to 4: tiers 3 and 4 need the doctrine in your charter (engine/doctrine.ts), and
// doctrines outside your charter cost more. Research earns points in each field, and you spend them on upgrades. Each field is a page of small trees (branches): a few roots you can
// buy from the start, each branching down into children, and sealed branches whose first upgrade only opens when
// something happens in your game (the branch's gate). An upgrade needs its parent, and sometimes one from another
// branch too. Prices follow the year a discovery was made, from tens of points in 2017 to millions for discoveries
// nobody has made yet. The design and the history behind every upgrade are in docs/skill-trees.md.

import type { BuildingType } from "./buildings";
import type { TaskId } from "./tasks";

export type Rarity = "common" | "uncommon" | "rare" | "legendary";
/** The five strategies' skill trees. */
export type Doctrine = "frontier" | "trust" | "market" | "covert" | "commons";
export type Field = "ml" | "alignment" | "data" | "security" | "marketing" | "buildings" | Doctrine | "science";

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
  demandAll?: number; // multiplies demand for every model you serve
  approvalShield?: number; // multiplies approval lost to incidents
  approvalBase?: number; // points added to where approval settles (50)
  campaignPower?: number; // added to every campaign's skills factor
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
  unlock?: string; // a building tier ("ml_lab:2"), a data center ("farm:small") it lets you build, or a marketing operation ("op:image")
  starting?: boolean; // every lab starts with it
  year: number; // when it happened in the real world (after 2026: theoretical); sets the price
  cost: number; // research points
  researchMult?: number; // multiplies research points earned in its field
  requires?: string[]; // upgrades from other branches needed as well as the parent
  effect?: string; // what it does, when that lives in engine code rather than in the keys above
  stage?: "pre" | "post"; // picked for pretraining runs or for post-training; the rest work on their own
  tier?: number; // doctrine skills: 1–4. Tiers 3 and 4 need the doctrine in your charter
  gate?: Gate; // something that has to have happened before this one skill can be learned
  researchField?: Field; // its researchMult speeds up this field instead of its own
}

export const BRANCHES: Branch[] = [
  // ---------- the shared core: every lab needs these ----------
  { id: "foundations", field: "ml", row: 0, hidden: true, name: "Foundations" },
  { id: "pretrain", field: "ml", row: 0, name: "Pretraining" },
  { id: "parallel", field: "ml", row: 0, name: "Bigger models" },
  { id: "scaling", field: "ml", row: 0, name: "Scaling laws" },
  { id: "compute", field: "ml", row: 1, name: "Compute" },
  { id: "kernels", field: "ml", row: 1, name: "Kernels" },
  { id: "clusters", field: "ml", row: 1, name: "Clusters" },
  { id: "feedback", field: "ml", row: 2, name: "Post-training" },
  { id: "reasoning", field: "ml", row: 2, name: "Reasoning", gate: { kind: "iq", iq: 20 }, why: "Chain of thought only starts working in models about as smart as GPT-3. Smaller ones have nothing to reason with." },
  { id: "prefs", field: "alignment", row: 0, name: "Preferences" },
  { id: "values", field: "alignment", row: 1, name: "Values" },
  { id: "interp", field: "alignment", row: 2, name: "Interpretability" },
  { id: "evals", field: "alignment", row: 2, name: "Evaluations", gate: { kind: "iq", iq: 7 }, why: "Testing for harm became a job when models got good enough to cause some. GPT-2 was the first model held back over misuse." },
  { id: "crawl", field: "data", row: 0, name: "Crawling" },
  { id: "quality", field: "data", row: 1, name: "Data quality" },
  { id: "licensing", field: "data", row: 2, name: "Licensing" },
  { id: "defense", field: "security", row: 0, name: "Cyber defense" },
  { id: "counterintel", field: "security", row: 1, name: "Counterintelligence" },
  { id: "image", field: "marketing", row: 0, name: "Image" },
  { id: "events", field: "marketing", row: 0, name: "Events" },
  { id: "counsel", field: "marketing", row: 1, name: "Legal defense" },
  { id: "pitch", field: "marketing", row: 2, name: "Pitching" },
  { id: "treasury", field: "marketing", row: 2, name: "Treasury" },
  { id: "space", field: "buildings", row: 0, name: "Office space" },
  { id: "researchbldg", field: "buildings", row: 0, name: "Research buildings" },
  { id: "opsbldg", field: "buildings", row: 0, name: "Operations buildings" },
  { id: "farms", field: "buildings", row: 1, name: "Data centers" },
  { id: "cooling", field: "buildings", row: 1, name: "Cooling" },
  { id: "construction", field: "buildings", row: 2, name: "Construction" },
  { id: "frontbldg", field: "buildings", row: 2, name: "Front-office buildings" },
  { id: "frontier", field: "buildings", row: 1, name: "Frontier labs", gate: { kind: "iq", iq: 150 }, why: "Nobody builds a lab for self-replicating machines on a hunch. Once an AGI can design the experiments, these are worth building." },
  // ---------- Frontier (the Race strategy) ----------
  { id: "fr_scale", field: "frontier", row: 0, name: "Scale" },
  { id: "fr_speed", field: "frontier", row: 1, name: "Speed" },
  { id: "fr_capability", field: "frontier", row: 2, name: "Capability" },
  { id: "fr_synth", field: "frontier", row: 1, name: "Synthetic data", gate: { kind: "iq", iq: 30 }, why: "Model-written data only helps when the writer is good. It took off with GPT-3.5-class models." },
  { id: "fr_research", field: "frontier", row: 2, name: "Self-improvement", gate: { kind: "aiResearch", iq: 70 }, why: "AI started speeding up AI research in 2025, once models around this level were put to work on code." },
  { id: "fr_beyond", field: "frontier", row: 0, name: "Beyond people" },
  // ---------- Trust and Policy (the Safety strategy) ----------
  { id: "tp_cert", field: "trust", row: 0, name: "Certification" },
  { id: "tp_public", field: "trust", row: 0, name: "Public trust" },
  { id: "tp_gov", field: "trust", row: 1, name: "Government" },
  { id: "tp_defence", field: "trust", row: 1, name: "Defence" },
  { id: "tp_science", field: "trust", row: 2, name: "Alignment science" },
  { id: "tp_evals", field: "trust", row: 2, name: "Evaluations" },
  // ---------- Market (the Product strategy) ----------
  { id: "mk_features", field: "market", row: 0, name: "Features", gate: { kind: "release" }, why: "You can't sell features for a product that doesn't exist. The first AI API came weeks after the first model worth selling." },
  { id: "mk_serving", field: "market", row: 1, name: "Serving" },
  { id: "mk_gtm", field: "market", row: 1, name: "Go-to-market" },
  { id: "mk_money", field: "market", row: 2, name: "Money as a weapon" },
  // ---------- Covert (the Shadow strategy) ----------
  { id: "cv_intel", field: "covert", row: 0, name: "Intelligence" },
  { id: "cv_influence", field: "covert", row: 0, name: "Influence" },
  { id: "cv_cover", field: "covert", row: 1, name: "Cover" },
  { id: "cv_theft", field: "covert", row: 1, name: "Theft" },
  { id: "cv_sabotage", field: "covert", row: 2, name: "Sabotage" },
  { id: "cv_lawfare", field: "covert", row: 2, name: "Lawfare" },
  // ---------- Commons (the Open strategy) ----------
  { id: "cm_release", field: "commons", row: 0, name: "Release" },
  { id: "cm_community", field: "commons", row: 1, name: "Community" },
  { id: "cm_transparency", field: "commons", row: 2, name: "Transparency" },
  { id: "cm_funding", field: "commons", row: 2, name: "Funding" },
  // ---------- after AGI ----------
  { id: "physics", field: "science", row: 0, name: "Physics", gate: { kind: "building", type: "physics_lab" }, why: "Opens with a Physics Laboratory." },
  { id: "nano", field: "science", row: 0, name: "Nanotechnology", gate: { kind: "building", type: "physics_lab" }, why: "Opens with a Physics Laboratory." },
  { id: "robotics", field: "science", row: 1, name: "Robotics", gate: { kind: "building", type: "robotics_lab" }, why: "Opens with a Robotics Laboratory." },
  { id: "chipdesign", field: "science", row: 1, name: "Chip design", gate: { kind: "building", type: "chip_foundry" }, why: "Opens with a Chip Foundry." },
  { id: "biology", field: "science", row: 2, name: "Biology", gate: { kind: "building", type: "bio_lab" }, why: "Opens with a Biology Laboratory." },
  { id: "pathogens", field: "science", row: 2, name: "Pathogens", gate: { kind: "building", type: "bio_lab" }, why: "Opens with a Biology Laboratory." },
];

/** What each skill is called in the game. Buildings is called Company expansion, and marketing is Business. */
export const FIELD_NAMES: Record<Field, string> = {
  ml: "Machine learning",
  data: "Data",
  alignment: "Alignment",
  security: "Security",
  marketing: "Business",
  buildings: "Company expansion",
  science: "Science",
  frontier: "Frontier",
  trust: "Trust and Policy",
  market: "Market",
  covert: "Covert",
  commons: "Commons",
};

/** The five doctrines, one per strategy. Every other field is the shared core. */
export const DOCTRINES: Doctrine[] = ["frontier", "trust", "market", "covert", "commons"];

export function isDoctrine(f: Field): f is Doctrine {
  return (DOCTRINES as Field[]).includes(f);
}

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
    { id: "longctx", parent: "parallel", requires: ["rotary"], year: 2023, name: "Long context", stage: "pre", scoreMult: 1.1, feature: true, demandMult: 1.2 },
  ],
  scaling: [
    { id: "scaling", requires: ["webcorpus"], family: "scaling", year: 2020, name: "Scaling laws I", stage: "pre", scoreMult: 1.15, effect: "shows a range for each run's intelligence before it starts" },
    { id: "scaling2", parent: "scaling", family: "scaling", year: 2022, name: "Scaling laws II", stage: "pre", scoreMult: 1.25, dataCap: 3 },
    { id: "dedup", parent: "scaling", year: 2021, name: "Data deduplication", stage: "pre", scoreMult: 1.1 },
    { id: "curriculum", parent: "dedup", year: 2024, name: "Curriculum learning", stage: "pre", scoreMult: 1.1, dataCap: 3 },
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
  clusters: [
    { id: "stable", requires: ["ddp"], year: 2019, name: "Stable training", stage: "pre", scoreMult: 1.1 },
    { id: "faulttol", parent: "stable", year: 2024, name: "Fault-tolerant clusters", computeEff: 1.3 },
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
  prefs: [
    { id: "prefs", year: 2017, name: "Learning human preferences", stage: "post", alignBonus: 10 },
    { id: "debate", parent: "prefs", year: 2018, name: "AI debate", stage: "post", alignBonus: 15, riskMult: 0.67, detect: 0.2 },
    { id: "rmensemble", parent: "prefs", year: 2023, name: "Reward model ensembles", stage: "post", alignBonus: 10, riskMult: 0.67 },
  ],
  values: [
    { id: "valuelearning", year: 2017, name: "Value learning", stage: "post", alignBonus: 8 },
    { id: "aligntune", parent: "valuelearning", year: 2021, name: "Alignment post-training", effect: "unlocks alignment post-training: may raise alignment, costs about 4% intelligence" },
    { id: "charter", parent: "aligntune", year: 2022, name: "Training on a written charter", stage: "post", alignBonus: 30, riskMult: 0.41 },
    { id: "character", parent: "charter", year: 2024, name: "Character training", stage: "post", alignBonus: 22, riskMult: 0.52 },
  ],
  interp: [
    { id: "saliency", year: 2017, name: "Saliency maps", detect: 0.1 },
    { id: "probes", parent: "saliency", year: 2018, name: "Linear probes", detect: 0.2 },
    { id: "steering", parent: "probes", year: 2023, name: "Activation steering", stage: "post", alignBonus: 20, riskMult: 0.52, detect: 0.2 },
    { id: "circuits0", parent: "saliency", year: 2020, name: "Circuit analysis", stage: "post", alignBonus: 10, detect: 0.2 },
  ],
  evals: [
    { id: "harmbench", year: 2020, name: "Harm benchmarks", detect: 0.2 },
    { id: "redteam", parent: "harmbench", year: 2022, name: "Red-teaming playbook", stage: "post", alignBonus: 15 },
  ],
  crawl: [
    { id: "crawl1", family: "crawl", year: 2017, name: "Web crawler I", dataMult: 1.5 },
    { id: "crawl2", parent: "crawl1", family: "crawl", year: 2019, name: "Web crawler II", dataMult: 1.9 },
    { id: "crawl3", parent: "crawl2", family: "crawl", year: 2022, name: "Web crawler III", dataMult: 2.5 },
    { id: "coderepos", parent: "crawl1", year: 2021, name: "Code repositories", dataMult: 1.2 },
  ],
  quality: [
    { id: "filter1", family: "filter", year: 2018, name: "Quality filters I", dataMult: 1.2 },
    { id: "filter2", parent: "filter1", family: "filter", year: 2021, name: "Quality filters II", dataMult: 1.5 },
    { id: "filter3", parent: "filter2", family: "filter", year: 2024, name: "Quality filters III", dataMult: 1.9 },
    { id: "datamix", parent: "filter1", year: 2023, name: "Data mixing", dataMult: 1.3 },
  ],
  licensing: [
    { id: "license1", family: "license", year: 2018, name: "Licensing deals I", dataMult: 1.3 },
    { id: "license2", parent: "license1", family: "license", year: 2021, name: "Licensing deals II", dataMult: 1.6 },
    { id: "license3", parent: "license2", family: "license", year: 2024, name: "Licensing deals III", dataMult: 2.1 },
  ],
  defense: [
    { id: "defense1", family: "defense", year: 2017, name: "Network hardening I", defense: 0.15 },
    { id: "defense2", parent: "defense1", family: "defense", year: 2020, name: "Network hardening II", defense: 0.3 },
    { id: "defense3", parent: "defense2", family: "defense", year: 2024, name: "Network hardening III", defense: 0.5 },
    { id: "bugbounty", parent: "defense1", year: 2019, name: "Bug bounty", defense: 0.05 },
  ],
  counterintel: [
    { id: "counter1", family: "counter", year: 2018, name: "Counterintelligence I", counterintel: 0.1 },
  ],
  image: [
    { id: "imagecamp", year: 2017, name: "Image campaigns", unlock: "op:image" },
    { id: "storytelling", parent: "imagecamp", year: 2021, name: "Brand storytelling", campaignPower: 0.25 },
  ],
  events: [
    { id: "fundevents", year: 2017, name: "Fundraising events", unlock: "op:fund" },
    { id: "recruitevents", parent: "fundevents", year: 2017, name: "Recruiting events", unlock: "op:recruit" },
    { id: "careerfairs", parent: "recruitevents", year: 2020, name: "Career fairs", recruitEventBonus: 0.15 },
    { id: "demoday", parent: "fundevents", year: 2019, name: "Demo days", fundEventMult: 1.5 },
  ],
  counsel: [
    { id: "counsel1", family: "counsel", year: 2017, name: "Outside counsel", legalDefense: 5 },
    { id: "counsel2", parent: "counsel1", family: "counsel", year: 2020, name: "In-house legal team", legalDefense: 10 },
    { id: "counsel3", parent: "counsel2", family: "counsel", year: 2024, name: "Litigation powerhouse", legalDefense: 20 },
  ],
  pitch: [
    { id: "pitch1", family: "pitch", year: 2017, name: "Better pitch deck", valuationMult: 1.1 },
    { id: "pitch2", parent: "pitch1", family: "pitch", year: 2020, name: "Financial models", valuationMult: 1.2 },
    { id: "updates", parent: "pitch1", year: 2018, name: "Investor updates", valuationMult: 1.05 },
  ],
  treasury: [
    { id: "treasury1", family: "treasury", year: 2017, name: "Treasury management", cashYield: 0.02 },
    { id: "treasury2", parent: "treasury1", family: "treasury", year: 2020, name: "Investment office", cashYield: 0.04 },
    { id: "taxes", parent: "treasury1", year: 2019, name: "Tax strategy", costMult: 0.95 },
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
    { id: "recruiting_office_t2", requires: ["space1"], year: 2018, name: "Recruiting Office II", unlock: "recruiting_office:2" },
    { id: "recruiting_office_t3", parent: "recruiting_office_t2", year: 2021, name: "Recruiting Office III", unlock: "recruiting_office:3" },
  ],
  farms: [
    { id: "farm_small", starting: true, year: 2017, name: "Small data centers", unlock: "farm:small" },
    { id: "farm_medium", parent: "farm_small", year: 2019, name: "Medium data centers", unlock: "farm:medium" },
    { id: "farm_large", parent: "farm_medium", year: 2021, name: "Large data centers", unlock: "farm:large" },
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
  fr_scale: [
    { id: "fr_hyperbets", tier: 1, year: 2019, name: "Hyperscale bets", effect: "pretraining runs that take more than 60 days come out 8% stronger" },
    { id: "fr_contracts", parent: "fr_hyperbets", tier: 2, year: 2021, name: "Compute contracts", effect: "Envy sets aside 2.5 times as many of each new chip for you" },
    { id: "farm_hyperscale", parent: "farm_large", year: 2024, name: "Hyperscale data centers", unlock: "farm:hyperscale", tier: 2 },
    { id: "moe2", parent: "moe", family: "moe", year: 2024, name: "Mixture of experts II", stage: "pre", scoreMult: 1.25, paramCap: 10, serveMult: 2, tier: 2 },
    { id: "hybrid", parent: "longctx", requires: ["flash2"], year: 2025, name: "Hybrid attention", stage: "pre", scoreMult: 1.2, paramCap: 10, tier: 2 },
    { id: "farm_gigawatt", parent: "farm_hyperscale", year: 2026, name: "Gigawatt data centers", unlock: "farm:gigawatt", tier: 3 },
    { id: "optical", parent: "faulttol", year: 2027, name: "Optical interconnects", computeEff: 1.5, tier: 3 },
    { id: "reversible", parent: "optical", year: 2030, name: "Reversible computing", computeEff: 3, tier: 3 },
  ],
  fr_speed: [
    { id: "fr_shipit", tier: 1, year: 2020, name: "Ship it", effect: "a release that reaches a new capability step brings a launch rush: 30% more users for 30 days" },
    { id: "fr_parallel", parent: "fr_shipit", tier: 2, year: 2021, name: "Parallel experiments", effect: "training runs go 30% faster" },
    { id: "fr_crunch", parent: "fr_shipit", tier: 2, year: 2022, name: "Crunch culture", effect: "ML researchers, data engineers and anyone on model training work 30% harder; approval settles 3 lower and standing 5 lower" },
    { id: "fr_demos", parent: "fr_parallel", tier: 3, year: 2023, name: "Capability demos", effect: "each release that reaches a new capability step adds 5 approval" },
  ],
  fr_capability: [
    { id: "reasoning", requires: ["rlvr"], family: "reasoning", year: 2024, name: "Reasoning by reinforcement I", stage: "post", scoreMult: 1.5, riskMult: 1.15, tier: 1 },
    { id: "reasoning2", parent: "reasoning", family: "reasoning", year: 2025, name: "Reasoning by reinforcement II", stage: "post", scoreMult: 1.4, riskMult: 1.15, tier: 2 },
    { id: "latent", parent: "reasoning2", year: 2028, name: "Latent reasoning", stage: "post", scoreMult: 1.4, tier: 3 },
  ],
  fr_synth: [
    { id: "synthgen1", family: "synthgen", year: 2022, name: "Synthetic data pipeline I", dataMult: 1.5, tier: 2 },
    { id: "synthgen2", parent: "synthgen1", family: "synthgen", year: 2024, name: "Synthetic data pipeline II", dataMult: 2.2, tier: 2 },
    { id: "synthgen3", parent: "synthgen2", family: "synthgen", year: 2026, name: "Synthetic data pipeline III", dataMult: 3.3, tier: 3 },
    { id: "synthetic", requires: ["scaling2"], family: "synthetic", year: 2023, name: "Training on synthetic data I", stage: "pre", scoreMult: 1.1, dataCap: 4, tier: 2 },
    { id: "synthetic2", parent: "synthetic", family: "synthetic", year: 2025, name: "Training on synthetic data II", stage: "pre", scoreMult: 1.1, dataCap: 5, tier: 2 },
    { id: "world", parent: "synthetic2", year: 2027, name: "Learning from the physical world", stage: "pre", scoreMult: 1.2, dataCap: 10, tier: 3 },
  ],
  fr_research: [
    { id: "researchagents", year: 2025, name: "AI research agents", researchMult: 3, tier: 3, researchField: "ml" },
    { id: "continual", parent: "researchagents", year: 2026, name: "Continual learning", stage: "post", effect: "models post-trained with it grow 0.05% smarter each day they serve or research (about +20% a year)", tier: 3 },
    { id: "rsi", parent: "continual", year: 2027, name: "Recursive self-improvement", effect: "models in recursive self-improvement grow 50% faster", tier: 3 },
    { id: "autoresearch", parent: "researchagents", year: 2028, name: "Automated AI research", researchMult: 10, riskMult: 1.2, tier: 4, researchField: "ml" },
  ],
  fr_beyond: [
    { id: "selfplay", requires: ["researchagents", "search"], year: 2027, name: "Self-play", stage: "post", scoreMult: 1.5, riskMult: 1.3, tier: 3 },
    { id: "openended", parent: "selfplay", year: 2029, name: "Open-ended learning", stage: "post", scoreMult: 1.6, riskMult: 1.3, tier: 4 },
    { id: "selfdesign", parent: "selfplay", year: 2029, name: "Self-designed architectures", stage: "pre", scoreMult: 1.5, riskMult: 1.3, tier: 4 },
  ],
  tp_cert: [
    { id: "tp_rsp", tier: 1, year: 2019, name: "Responsible scaling policy", approvalBase: 5, effect: "a public promise to test every model before release: standing rises each month you keep it; releasing an untested model breaks it (approval −15, standing −20)" },
    { id: "tp_audits", parent: "tp_rsp", tier: 2, year: 2021, name: "Third-party audits", effect: "a model that passes an alignment test can be certified, which opens the enterprise market, and the government market once a law is on the books" },
    { id: "tp_tracker", parent: "tp_rsp", tier: 2, year: 2022, name: "Incident tracker", effect: "you keep the record: every bill you propose gains 4 support a month while it's in Congress" },
  ],
  tp_public: [
    { id: "community", parent: "imagecamp", year: 2019, name: "Community programs", approvalBase: 3, tier: 1 },
    { id: "transparency", parent: "community", year: 2023, name: "Transparency reports", approvalBase: 4, tier: 2 },
    { id: "crisis1", family: "crisis", year: 2018, name: "Crisis playbook", approvalShield: 0.8, tier: 1 },
    { id: "crisis2", parent: "crisis1", family: "crisis", year: 2022, name: "Rapid response team", approvalShield: 0.6, tier: 2 },
    { id: "crisis3", parent: "crisis2", family: "crisis", year: 2025, name: "Narrative control", approvalShield: 0.4, tier: 3 },
  ],
  tp_gov: [
    { id: "tp_policy", tier: 1, year: 2018, name: "Policy office", effect: "opens briefings for the government (Operations → Government); policy advisers earn standing" },
    { id: "compliance1", family: "compliance", year: 2018, name: "Compliance office", caseShield: 0.85, tier: 1 },
    { id: "compliance2", parent: "compliance1", family: "compliance", year: 2021, name: "Lobbyists", caseShield: 0.7, tier: 2 },
    { id: "tp_lobby", parent: "tp_policy", tier: 2, year: 2020, name: "Lobbying for bills", effect: "propose bills to Congress and spend policy capital on them" },
    { id: "tp_whistle", parent: "tp_policy", tier: 2, year: 2021, name: "Whistleblower hotline", effect: "people at reckless labs (low alignment, many incidents, crunch culture) may come to you with evidence" },
    { id: "tp_contracts", parent: "tp_lobby", requires: ["tp_audits"], tier: 3, year: 2023, name: "Government contracts", effect: "certified models can serve the government market once a law has passed" },
    { id: "tp_revolving", parent: "tp_whistle", tier: 3, year: 2024, name: "Revolving door", effect: "evidence you pass to the government counts double" },
    { id: "tp_authority", parent: "tp_contracts", tier: 4, year: 2026, name: "Global AI authority", effect: "lets you propose the international treaty: every lab past the compute line needs your licence within 180 days or is seized (the Treaty victory)" },
  ],
  tp_defence: [
    { id: "counter2", parent: "counter1", family: "counter", year: 2021, name: "Counterintelligence II", counterintel: 0.2, tier: 1 },
    { id: "counter3", parent: "counter2", family: "counter", year: 2025, name: "Counterintelligence III", counterintel: 0.35, tier: 2 },
    { id: "weightsec", year: 2024, name: "Weight security", defense: 0.15, counterintel: 0.1, tier: 2 },
    { id: "insider", parent: "weightsec", year: 2025, name: "Insider threat program", counterintel: 0.15, tier: 2 },
    { id: "enclaves", parent: "weightsec", year: 2025, name: "Secure enclaves", defense: 0.1, tier: 2 },
    { id: "tp_honeypot", parent: "weightsec", tier: 3, year: 2024, name: "Honeypot weights", effect: "a lab that steals your model gets a crippled copy, and leaves evidence behind" },
  ],
  tp_science: [
    { id: "oversight", requires: ["debate"], year: 2022, name: "Scalable oversight", stage: "post", alignBonus: 38, riskMult: 0.22, detect: 0.38, tier: 1 },
    { id: "weak2strong", parent: "oversight", year: 2023, name: "Weak-to-strong generalization", stage: "post", alignBonus: 22, riskMult: 0.41, tier: 2 },
    { id: "aioversight", parent: "weak2strong", year: 2028, name: "Superhuman oversight", researchMult: 3, alignBonus: 38, riskMult: 0.1, stage: "post", tier: 3 },
    { id: "organisms", year: 2024, name: "Model organisms of misalignment", riskMult: 0.52, detect: 0.38, tier: 2 },
    { id: "honeypots", parent: "organisms", year: 2024, name: "Honeypot tests", detect: 0.55, tier: 2 },
    { id: "elk", parent: "organisms", requires: ["debate"], year: 2027, name: "Eliciting latent knowledge", stage: "post", alignBonus: 55, riskMult: 0.05, detect: 0.95, tier: 3 },
    { id: "corrigibility", parent: "elk", requires: ["features"], year: 2028, name: "Provable corrigibility", stage: "post", alignBonus: 75, riskMult: 0.05, tier: 4, effect: "with the international treaty in force, an aligned AGI may ascend (the safe ascension victory)" },
  ],
  tp_evals: [
    { id: "evals", parent: "redteam", family: "evals", year: 2023, name: "Dangerous capability evals I", riskMult: 0.52, detect: 0.55, tier: 2 },
    { id: "evals2", parent: "evals", requires: ["circuits"], family: "evals", year: 2025, name: "Dangerous capability evals II", riskMult: 0.41, detect: 0.75, tier: 3 },
    { id: "features", requires: ["circuits0"], year: 2023, name: "Sparse feature dictionaries", stage: "post", alignBonus: 30, riskMult: 0.1, detect: 0.55, tier: 2 },
    { id: "circuits", parent: "features", year: 2025, name: "Circuit tracing", stage: "post", alignBonus: 20, riskMult: 0.52, detect: 0.55, tier: 2 },
    { id: "autointerp", parent: "features", year: 2023, name: "Automated interpretability", researchMult: 2, tier: 2 },
  ],
  mk_features: [
    { id: "api", year: 2020, name: "Developer API", stage: "post", feature: true, demandMult: 1.05, revenueMult: 1.2, tier: 1 },
    { id: "coding", parent: "api", year: 2021, name: "Coding assistants", researchMult: 2, tier: 1, researchField: "ml" },
    { id: "chat", requires: ["api"], year: 2022, name: "Chat interface", stage: "post", feature: true, demandMult: 1.5, tier: 1 },
    { id: "tools", parent: "api", year: 2023, name: "Tool use", stage: "post", feature: true, demandMult: 1.15, revenueMult: 1.2, tier: 2 },
    { id: "vision", parent: "chat", year: 2023, name: "Multimodal vision", stage: "post", feature: true, demandMult: 1.2, tier: 2 },
    { id: "memory", parent: "chat", year: 2024, name: "Long-term memory", stage: "post", feature: true, demandMult: 1.3, tier: 2 },
    { id: "voice", parent: "memory", year: 2024, name: "Voice mode", stage: "post", feature: true, demandMult: 1.1, tier: 2 },
    { id: "computeruse", parent: "tools", year: 2024, name: "Computer use", stage: "post", feature: true, demandMult: 1.3, revenueMult: 1.4, riskMult: 1.1, tier: 3 },
    { id: "agents", parent: "computeruse", year: 2025, name: "Agentic AI", stage: "post", feature: true, demandMult: 1.5, revenueMult: 1.5, riskMult: 1.1, tier: 3, gate: { kind: "iq", iq: 80 } },
  ],
  mk_serving: [
    { id: "int8", requires: ["mixed"], year: 2018, name: "Quantization", effect: "unlocks quantization: a copy serves 2× the users per GPU, about 3% less smart", tier: 1 },
    { id: "distill", parent: "int8", year: 2019, name: "Distillation", effect: "unlocks distillation: a smaller student keeps 70–85% of its teacher's intelligence", tier: 1 },
    { id: "specdec", parent: "distill", year: 2022, name: "Speculative decoding", serveMult: 1.5, tier: 2 },
    { id: "budgets", parent: "specdec", year: 2025, name: "Thinking budgets", stage: "post", scoreMult: 1.2, serveMult: 1.3, tier: 2 },
  ],
  mk_gtm: [
    { id: "mk_pricing", tier: 1, year: 2019, name: "Pricing", effect: "set your own price for each released model (cheaper models win more users in every market)" },
    { id: "reach1", family: "reach", year: 2018, name: "Search ads", demandAll: 1.08, tier: 1 },
    { id: "reach2", parent: "reach1", family: "reach", year: 2021, name: "Referral program", demandAll: 1.18, tier: 2 },
    { id: "mk_freemium", parent: "mk_pricing", tier: 2, year: 2020, name: "Freemium", effect: "a free tier: consumers and developers flock to you (+40% pull there), and each user earns 15% less" },
    { id: "mk_usage", parent: "mk_pricing", tier: 2, year: 2021, name: "Usage data", effect: "your users produce training data every month: more users, more data" },
    { id: "reach3", parent: "reach2", family: "reach", year: 2024, name: "Distribution deals", demandAll: 1.35, tier: 3, effect: "you can pay a platform to make your model its default assistant" },
    { id: "mk_enterprise", parent: "mk_freemium", tier: 3, year: 2022, name: "Enterprise sales", effect: "sells to companies without a safety certificate, at a lower trust score" },
  ],
  mk_money: [
    { id: "costs1", family: "costs", year: 2018, name: "Procurement", costMult: 0.95, tier: 1 },
    { id: "costs2", parent: "costs1", family: "costs", year: 2021, name: "Lean operations", costMult: 0.9, tier: 2 },
    { id: "costs3", parent: "costs2", family: "costs", year: 2024, name: "Automated back office", costMult: 0.8, tier: 3 },
    { id: "mk_assoc", parent: "costs1", tier: 2, year: 2020, name: "Industry association", effect: "spend money against bills in Congress" },
    { id: "compliance3", parent: "mk_assoc", family: "compliance", year: 2025, name: "Regulatory capture", caseShield: 0.5, tier: 3 },
    { id: "pitch3", family: "pitch", year: 2023, name: "Investment bankers", valuationMult: 1.35, tier: 2, requires: ["pitch1"] },
    { id: "treasury3", parent: "pitch3", family: "treasury", year: 2024, name: "Sovereign-style fund", cashYield: 0.06, tier: 3 },
    { id: "secondaries", parent: "pitch3", year: 2021, name: "Secondary sales", valuationMult: 1.1, tier: 2 },
    { id: "mk_pricewar", parent: "mk_assoc", requires: ["mk_pricing"], tier: 3, year: 2023, name: "Price war", effect: "price a model below cost for 60 days: its pull jumps in every market, and the lab with less cash breaks first" },
    { id: "mk_acquire", parent: "pitch3", tier: 3, year: 2023, name: "Acquisitions", effect: "buy a lab worth less than a fifth of you, at 1.5 times its value (less what you already own): it's out of the race" },
    { id: "mk_takeover", parent: "mk_acquire", tier: 4, year: 2026, name: "Hostile takeover", effect: "buy another lab's stock on the market; owning half makes it yours (the Buyout victory)" },
    { id: "mk_lockin", parent: "reach3", tier: 4, year: 2026, name: "Platform lock-in", effect: "your users stay: retention can't fall below 90%, and new AI users try your models first" },
  ],
  cv_intel: [
    { id: "recon1", family: "recon", year: 2017, name: "Tradecraft I", recon: 0.1, tier: 1 },
    { id: "recon2", parent: "recon1", family: "recon", year: 2020, name: "Tradecraft II", recon: 0.2, tier: 1 },
    { id: "recon3", parent: "recon2", family: "recon", year: 2024, name: "Tradecraft III", recon: 0.3, tier: 2 },
    { id: "cv_insider", parent: "recon1", tier: 2, year: 2019, name: "Plant an insider", effect: "lets you plant an agent inside another lab: its plans stay visible, and every other operation against it is 45 points likelier to work" },
    { id: "cv_deepcover", parent: "cv_insider", tier: 4, year: 2026, name: "Deep cover", effect: "your operations are a 27th as likely to be traced" },
  ],
  cv_influence: [
    { id: "smear1", year: 2018, name: "Smear campaigns", unlock: "op:smear", tier: 1 },
    { id: "oppo", parent: "smear1", year: 2019, name: "Opposition research", smearPower: 0.4, tier: 1 },
    { id: "astroturf", parent: "oppo", year: 2022, name: "Astroturfing", smearStealth: 0.1, smearPower: 0.3, tier: 3 },
    { id: "disinfo", parent: "oppo", year: 2022, name: "Disinformation", tier: 3, smearPower: 0.3 },
    { id: "cv_leak", parent: "oppo", tier: 3, year: 2021, name: "Leak to the government", effect: "evidence you pass to the government counts 2.5 times as much" },
  ],
  cv_cover: [
    { id: "cv_spyschool", year: 2017, name: "Spy school", researchMult: 2, tier: 1 },
    { id: "cutouts", parent: "smear1", year: 2020, name: "Cutout agencies", smearStealth: 0.1, tier: 1, effect: "every covert operation is 30 points less likely to be traced to you" },
    { id: "shellcos", parent: "bribe1", year: 2020, name: "Shell companies", bribeShield: 0.85, tier: 2 },
    { id: "bribe1", family: "bribe", year: 2018, name: "Discreet payments", bribeShield: 0.7, tier: 2 },
    { id: "bribe2", parent: "bribe1", family: "bribe", year: 2022, name: "Offshore accounts", bribeShield: 0.4, tier: 3 },
  ],
  cv_theft: [
    { id: "poach1", family: "poach", year: 2018, name: "Headhunters", poachBonus: 0.05, tier: 2 },
    { id: "poach2", parent: "poach1", family: "poach", year: 2021, name: "Exploding offers", poachBonus: 0.1, tier: 2 },
    { id: "poach3", parent: "poach2", family: "poach", year: 2024, name: "Acqui-hires", poachBonus: 0.2, tier: 3 },
    { id: "cv_research", parent: "poach1", tier: 2, year: 2020, name: "Steal research", effect: "take a big share of another lab's skill points in one field (45%)" },
    { id: "cv_data", parent: "poach1", tier: 2, year: 2020, name: "Steal data", effect: "copy 60% of another lab's training data" },
    { id: "cv_weights", parent: "cv_research", tier: 3, year: 2023, name: "Weight theft", effect: "copy another lab's best model at 95 to 100% of its intelligence; harder against Weight security" },
  ],
  cv_sabotage: [
    { id: "sabotage1", family: "sabotage", year: 2020, name: "Dirty tricks", sabotagePower: 1, tier: 2 },
    { id: "sabotage2", parent: "sabotage1", family: "sabotage", year: 2023, name: "Supply-chain attacks", sabotagePower: 1.8, tier: 3 },
    { id: "cv_poison", parent: "sabotage1", tier: 3, year: 2023, name: "Poison a training run", effect: "the target's pretraining run comes out 45% weaker (a scripted lab loses 90 days), or quietly misaligned" },
    { id: "cv_kompromat", parent: "cv_poison", requires: ["cv_leak"], tier: 4, year: 2026, name: "Kompromat", effect: "with 20 evidence on a lab, make it pay you off (6% of what it's worth) and hold kompromat on it; hold every lab at once for 90 days to win (Puppet master)" },
  ],
  cv_lawfare: [
    { id: "lawfare1", family: "lawfare", year: 2019, name: "Patent portfolio", lawsuitPower: 1, tier: 2 },
    { id: "lawfare2", parent: "lawfare1", family: "lawfare", year: 2022, name: "Litigation team", lawsuitPower: 1.6, tier: 2 },
    { id: "lawfare3", parent: "lawfare2", family: "lawfare", year: 2025, name: "Injunctions", lawsuitPower: 2.5, tier: 3 },
  ],
  cm_release: [
    { id: "cm_weights", tier: 1, year: 2019, name: "Open weights", effect: "release a model's weights for anyone: it sets a price floor (closed models no smarter than it earn only the low price), developers love it, and every lab can build on it" },
    { id: "cm_datasets", parent: "cm_weights", tier: 2, year: 2021, name: "Open datasets", effect: "release your training data: approval and Commons points, and every other lab may take it" },
    { id: "cm_standards", parent: "cm_datasets", tier: 3, year: 2023, name: "Open standards", effect: "features in your open models become standards: they count 50% more" },
    { id: "cm_commons", parent: "cm_standards", tier: 4, year: 2026, name: "The commons", effect: "release an AGI's weights, even under the open weights ban: no lab anywhere can charge more than the low price (the Commons victory)" },
  ],
  cm_community: [
    { id: "cm_hub", parent: "cm_weights", tier: 1, year: 2020, name: "Model hub", effect: "the community fine-tunes your open models: they grow 3% smarter every three months" },
    { id: "cm_research", parent: "cm_hub", tier: 2, year: 2021, name: "Community research", effect: "people using your open models earn you Commons and Machine learning points" },
    { id: "cm_fellows", parent: "cm_hub", tier: 2, year: 2021, name: "Fellowships", effect: "researchers want to work for you: recruiting finds talent 50% more often" },
    { id: "cm_distributed", parent: "cm_research", tier: 3, year: 2024, name: "Distributed training", effect: "volunteers lend their GPUs to your training runs: faster the more people use your open models" },
  ],
  cm_transparency: [
    { id: "cm_audits", tier: 2, year: 2020, name: "Public audits", approvalShield: 0.8, effect: "smears against you are a third as strong" },
    { id: "cm_openresearch", parent: "cm_audits", tier: 3, year: 2023, name: "Open research", effect: "publish a paper every few months for Machine learning points: approval, standing and Commons points" },
  ],
  cm_funding: [
    { id: "cm_foundation", tier: 1, year: 2019, name: "Foundation", effect: "donations every month, more with approval and with people using your open models" },
    { id: "cm_hosting", parent: "cm_foundation", tier: 2, year: 2021, name: "Hosting", effect: "your open models earn the low price from people who use them through you" },
    { id: "cm_grants", parent: "cm_hosting", tier: 3, year: 2023, name: "Grants", effect: "governments and charities fund you every month, as long as your main doctrine is Commons" },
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

/** Covert skills cost this much of the usual price... */
export const COVERT_COST_MULT = 0.25;
/** ...and do this many times as much. Added bonuses scale by it; multipliers that cut something (bribeShield) are raised to its power. */
export const COVERT_POWER = 3;
/** Weight theft costs a fifth of what it would. */
export const WEIGHT_THEFT_COST_CUT = 5;
const COVERT_ADDED = ["recon", "smearPower", "smearStealth", "poachBonus", "sabotagePower", "lawsuitPower"] as const;

function covertBoost(a: Draft): Draft {
  const out: Draft = { ...a };
  for (const k of COVERT_ADDED) if (out[k] !== undefined) out[k] = Math.round(out[k]! * COVERT_POWER * 1000) / 1000;
  if (out.bribeShield !== undefined) out.bribeShield = Math.round(out.bribeShield ** COVERT_POWER * 1000) / 1000;
  return out;
}

export const ALGORITHMS: Algorithm[] = BRANCHES.flatMap((b) =>
  (BY_BRANCH[b.id] ?? []).map((raw) => {
    const a = b.field === "covert" ? covertBoost(raw) : raw;
    const cost = a.cost ?? (a.starting ? 0 : a.id === "frameworks" ? 10 : a.id === "transformer" ? 15 : costForYear(a.year) * (b.field === "science" ? SCIENCE_COST_MULT : 1));
    const covertCost = Math.max(1, Math.round((cost * COVERT_COST_MULT) / (a.id === "cv_weights" ? WEIGHT_THEFT_COST_CUT : 1)));
    return { ...a, branch: b.id, field: b.field, rarity: rarityFor(a.year), cost: b.field === "covert" ? covertCost : cost };
  }),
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
