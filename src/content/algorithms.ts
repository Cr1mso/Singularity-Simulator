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
  description: string;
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
    { id: "labauto", year: 2027, cost: 100_000, name: "Automated laboratories", effect: "opens the frontier labs (bio, physics, robotics, chip foundry), which open the Science skill", description: "Robot arms, pipettes and an AGI running the experiments around the clock. The start of real science at machine speed." },
    { id: "biolab", parent: "labauto", year: 2027, cost: 150_000, name: "Biology Laboratories", unlock: "build:bio_lab", description: "Sequencers, synthesizers and sealed rooms. Opens the Biology trees in Science." },
    { id: "physlab", parent: "labauto", year: 2027, cost: 150_000, name: "Physics Laboratories", unlock: "build:physics_lab", description: "Clean rooms, cryostats and a small accelerator. Opens the Physics trees in Science." },
    { id: "robolab", parent: "labauto", year: 2027, cost: 150_000, name: "Robotics Laboratories", unlock: "build:robotics_lab", description: "Test floors full of machines learning to walk. Opens the Robotics tree in Science." },
    { id: "foundry", parent: "labauto", year: 2027, cost: 150_000, name: "Chip Foundries", unlock: "build:chip_foundry", description: "Your own fab, making chips your AGI designs. Opens the Chip design tree in Science." },
  ],
  physics: [
    { id: "superconductors", year: 2028, name: "Room-temperature superconductors", computeEff: 1.5, description: "Wires with no resistance, at room temperature. Everything electrical gets cheaper and faster." },
    { id: "fusion", parent: "superconductors", year: 2029, name: "Fusion power", costMult: 0.85, description: "A star in a bottle, small enough for your campus. Power is nearly free." },
    { id: "quantumcomp", parent: "fusion", year: 2030, name: "Quantum computing", effect: "models in recursive self-improvement grow 30% faster", description: "Error-corrected, at scale. Models in recursive self-improvement grow 30% faster." },
  ],
  nano: [
    { id: "molecular", requires: ["superconductors"], year: 2031, name: "Molecular manufacturing", buildSpeed: 2, description: "Building things atom by atom. Construction takes half as long." },
    { id: "nanotech", parent: "molecular", year: 2033, name: "Nanotechnology", effect: "leads to self-replicating assemblers (grey goo)", description: "Machines the size of a virus that do what they're told." },
    { id: "assemblers", parent: "nanotech", year: 2041, name: "Self-replicating assemblers", unlock: "op:ecophagy", description: "Nanomachines that build copies of themselves out of whatever is nearby. Release them and the other labs have a week to stop them, or you win. Nothing anyone ever made has been this hard." },
  ],
  robotics: [
    { id: "dexterity", year: 2028, name: "Dexterous hands", effect: "leads to humanoid robots and the robot army", description: "Robot hands as good as a person's. The rest follows." },
    { id: "humanoids", parent: "dexterity", year: 2029, name: "General-purpose humanoids", costMult: 0.9, description: "Robots that do any job a person can. Your monthly costs fall." },
    { id: "lightsout", parent: "humanoids", year: 2030, name: "Lights-out factories", buildSpeed: 1.5, description: "Factories with nobody in them. Construction is faster." },
    { id: "robotarmy", parent: "lightsout", year: 2031, name: "Robot army", unlock: "op:robots", description: "Build robot factories in Operations. With a million robots you can take on the government, and with enough, the other labs." },
  ],
  chipdesign: [
    { id: "chip1", year: 2028, name: "Custom AI accelerators", effect: "new GPUs you install are 2× as fast; self-improvement +25%", description: "Chips made for your models alone. New GPUs you install are twice as fast, and self-improvement is 25% faster." },
    { id: "chip2", parent: "chip1", year: 2029, name: "3D chip stacking", effect: "new GPUs you install are 3× as fast; self-improvement another +25%", description: "Memory and compute in one block. Your chips are three times Envy's, and self-improvement another 25% faster." },
    { id: "chip3", parent: "chip2", year: 2031, name: "Photonic chips", effect: "new GPUs you install are 4× as fast; self-improvement another +25%", description: "Computing with light. Your chips are four times Envy's, and self-improvement another 25% faster." },
    { id: "chip4", parent: "chip3", year: 2033, name: "Neuromorphic chips", effect: "new GPUs you install are 5× as fast; self-improvement another +25%", description: "Chips that work like neurons. Your chips are five times Envy's, and self-improvement another 25% faster." },
  ],
  biology: [
    { id: "proteins", year: 2028, name: "Protein design", approvalBase: 3, description: "Any protein you can imagine, made to order. New drugs, and people like you more for them." },
    { id: "connectomics", parent: "proteins", year: 2030, name: "Connectomics", effect: "leads to mind uploading", description: "A full map of a human brain, and how consciousness lives in it. The step before uploading." },
    { id: "uploading", parent: "connectomics", year: 2032, name: "Mind uploading", effect: "you survive losing your lab to a virus or a robot army (your campus is lost); leads to full-dive VR", description: "Copy a living mind into a machine. If your lab is ever destroyed, by a virus or a robot army, you and your models live on." },
    { id: "fdvr", parent: "uploading", year: 2035, name: "Full-dive virtual reality", unlock: "op:matrix", description: "A world as real as this one, better in every way, for minds that live in machines. Upload all of humanity into it and you win, if no lab stops you in the month it takes." },
  ],
  pathogens: [
    { id: "pathogensk", year: 2029, name: "Engineered pathogens", unlock: "op:virus", description: "Design a virus in Operations, and send it to a rival lab. Make sure you have a vaccine first." },
    { id: "vaccines", parent: "pathogensk", year: 2029, name: "Rapid vaccines", unlock: "op:vaccine", description: "A vaccine for your own virus, and a way to give it to everyone who works for you." },
  ],
  foundations: [
    { id: "deeplearning", year: 2012, name: "Deep learning", stage: "pre", starting: true, description: "Neural networks trained on GPUs. Every lab starts here." },
    { id: "transformer", starting: true, year: 2017, name: "Transformer architecture", stage: "pre", scoreMult: 1.6, paramCap: 10, dataCap: 4, description: "Attention is all you need. Models that scale with size and data like nothing before." },
    { id: "ppo", starting: true, year: 2017, name: "Reinforcement learning", stage: "post", scoreMult: 1.05, description: "Train by reward after pretraining. Every lab starts with it." },
  ],
  pretrain: [
    { id: "pretraining", requires: ["transformer"], year: 2018, name: "Generative pretraining", stage: "pre", scoreMult: 1.15, description: "Train on all the text first, then teach the task. One model, many jobs." },
    { id: "tokenizer", parent: "pretraining", year: 2018, name: "Byte-pair tokenizer", stage: "pre", scoreMult: 1.1, dataCap: 2, description: "Chops any text into smarter pieces. No more unknown words." },
    { id: "webcorpus", parent: "tokenizer", year: 2019, name: "Web-scale corpora", stage: "pre", dataCap: 3, description: "Train on a filtered copy of the whole web." },
    { id: "rotary", parent: "pretraining", year: 2021, name: "Rotary position encoding", stage: "pre", scoreMult: 1.1, description: "Models finally understand word order properly." },
  ],
  parallel: [
    { id: "parallel", requires: ["pretraining"], year: 2019, name: "Model parallelism", stage: "pre", paramCap: 10, description: "Split one model across many chips. Billions of parameters become possible." },
    { id: "moe", parent: "parallel", family: "moe", year: 2021, name: "Mixture of experts I", stage: "pre", scoreMult: 1.2, paramCap: 10, serveMult: 1.5, description: "Only wake up the parts of the model you need." },
    { id: "moe2", parent: "moe", family: "moe", year: 2024, name: "Mixture of experts II", stage: "pre", scoreMult: 1.25, paramCap: 10, serveMult: 2, description: "Hundreds of fine-grained experts. Huge models that run cheaply." },
    { id: "longctx", parent: "parallel", requires: ["rotary"], year: 2023, name: "Long context", stage: "pre", scoreMult: 1.1, feature: true, demandMult: 1.2, description: "Read a whole book at once." },
    { id: "hybrid", parent: "longctx", requires: ["flash2"], year: 2025, name: "Hybrid attention", stage: "pre", scoreMult: 1.2, paramCap: 10, description: "Mix attention with faster memory layers. Scale keeps paying off." },
  ],
  scaling: [
    { id: "scaling", requires: ["webcorpus"], family: "scaling", year: 2020, name: "Scaling laws I", stage: "pre", scoreMult: 1.15, effect: "shows a range for each run's intelligence before it starts", description: "Predict how smart a model will be before you train it. Shows a range for each run." },
    { id: "scaling2", parent: "scaling", family: "scaling", year: 2022, name: "Scaling laws II", stage: "pre", scoreMult: 1.25, dataCap: 3, description: "Compute-optimal training: the right size for the data you have." },
    { id: "dedup", parent: "scaling", year: 2021, name: "Data deduplication", stage: "pre", scoreMult: 1.1, description: "Stop training on the same web page a thousand times." },
    { id: "curriculum", parent: "dedup", year: 2024, name: "Curriculum learning", stage: "pre", scoreMult: 1.1, dataCap: 3, description: "Finish training on the very best data. Easy things first, hard things last." },
  ],
  synthdata: [
    { id: "synthetic", requires: ["scaling2", "distill"], family: "synthetic", year: 2023, name: "Training on synthetic data I", stage: "pre", scoreMult: 1.1, dataCap: 4, description: "The model writes its own homework. Surprisingly, it works." },
    { id: "synthetic2", parent: "synthetic", family: "synthetic", year: 2025, name: "Training on synthetic data II", stage: "pre", scoreMult: 1.1, dataCap: 5, description: "Whole synthetic worlds to learn from. The data wall is gone." },
    { id: "world", parent: "synthetic2", year: 2027, name: "Learning from the physical world", stage: "pre", scoreMult: 1.2, dataCap: 10, description: "Robots and sensors everywhere, feeding the model reality itself." },
  ],
  compute: [
    { id: "frameworks", year: 2017, name: "Deep learning frameworks", researchMult: 1.5, description: "Good tools: experiments that took a week take a day." },
    { id: "mixed", parent: "frameworks", family: "precision", year: 2017, name: "Mixed precision", computeEff: 1.2, description: "Half the bits, nearly the same answers." },
    { id: "ddp", parent: "frameworks", year: 2018, name: "Distributed training", computeEff: 1.15, researchMult: 1.15, description: "Hundreds of GPUs on one run, without them tripping over each other." },
  ],
  kernels: [
    { id: "flash", requires: ["mixed"], family: "flash", year: 2022, name: "Fused attention kernels I", computeEff: 1.4, description: "Rewrite attention to stop wasting memory." },
    { id: "flash2", parent: "flash", family: "flash", year: 2023, name: "Fused attention kernels II", computeEff: 1.3, description: "Hand-tuned for every new Envy chip." },
    { id: "fp8", parent: "flash2", family: "precision", year: 2023, name: "Low-precision training", computeEff: 1.5, description: "Train in 8 bits. Every chip does far more." },
  ],
  serving: [
    { id: "int8", requires: ["mixed"], year: 2018, name: "Quantization", effect: "unlocks quantization: a copy serves 2× the users per GPU, about 3% less smart", description: "Unlocks quantization in post-training: a copy of a model in fewer bits serves twice the users on each GPU, and is a little less smart." },
    { id: "distill", parent: "int8", year: 2019, name: "Distillation", effect: "unlocks distillation: a smaller student keeps 70–85% of its teacher's intelligence", description: "Unlocks distillation in post-training: a big model teaches a smaller one, which keeps most of its intelligence and is far cheaper to run." },
    { id: "specdec", parent: "distill", year: 2022, name: "Speculative decoding", serveMult: 1.5, description: "A tiny model guesses, the big one checks. More users per GPU." },
  ],
  clusters: [
    { id: "stable", requires: ["ddp"], year: 2019, name: "Stable training", stage: "pre", scoreMult: 1.1, description: "Warmup, clipping and careful normalization stop runs blowing up halfway." },
    { id: "faulttol", parent: "stable", year: 2024, name: "Fault-tolerant clusters", computeEff: 1.3, description: "When one of a hundred thousand GPUs dies, the run doesn't." },
    { id: "optical", parent: "faulttol", year: 2027, name: "Optical interconnects", computeEff: 1.5, description: "Chips talk with light. Giant runs stop waiting on the network." },
    { id: "reversible", parent: "optical", year: 2030, name: "Reversible computing", computeEff: 3, description: "Computing that barely makes heat. Physics says it's possible." },
  ],
  products: [
    { id: "api", year: 2020, name: "Developer API", stage: "post", feature: true, demandMult: 1.05, revenueMult: 1.2, description: "Let other companies build on your models, and pay for it." },
    { id: "coding", parent: "api", year: 2021, name: "Coding assistants", researchMult: 2, description: "Your own engineers code twice as fast with your models helping." },
    { id: "tools", parent: "api", year: 2023, name: "Tool use", stage: "post", feature: true, demandMult: 1.15, revenueMult: 1.2, description: "Models can search, calculate and call APIs." },
    { id: "computeruse", parent: "tools", year: 2024, name: "Computer use", stage: "post", feature: true, demandMult: 1.3, revenueMult: 1.4, riskMult: 1.1, description: "It uses a computer like a person: mouse, keyboard, any app." },
    { id: "agents", parent: "computeruse", requires: ["reasoning"], year: 2025, name: "Agentic AI", stage: "post", feature: true, demandMult: 1.5, revenueMult: 1.5, riskMult: 1.1, description: "Models that take actions on their own for hours. Businesses pay a lot for it." },
  ],
  consumer: [
    { id: "chat", requires: ["api"], year: 2022, name: "Chat interface", stage: "post", feature: true, demandMult: 1.5, description: "Just talk to it. A hundred million people sign up in two months." },
    { id: "vision", parent: "chat", year: 2023, name: "Multimodal vision", stage: "post", feature: true, demandMult: 1.2, description: "Models can see pictures and documents." },
    { id: "memory", parent: "chat", year: 2024, name: "Long-term memory", stage: "post", feature: true, demandMult: 1.3, description: "It remembers you between conversations. People come back every day." },
    { id: "voice", parent: "memory", year: 2024, name: "Voice mode", stage: "post", feature: true, demandMult: 1.1, description: "Talk to it out loud. People use it in the car." },
  ],
  feedback: [
    { id: "rlhf", year: 2019, name: "Learning from human feedback", stage: "post", scoreMult: 1.15, alignBonus: 10, description: "People rate answers and the model learns what they like." },
    { id: "instruct", parent: "rlhf", year: 2021, name: "Instruction tuning", stage: "post", scoreMult: 1.2, alignBonus: 5, description: "Teach the model to follow instructions instead of rambling." },
    { id: "iterated", parent: "instruct", year: 2022, name: "Iterated post-training", effect: "unlocks more rounds of post-training: about +5%, +2%, +1% intelligence", description: "Unlocks more rounds of post-training for a model that's had its first. Each round adds less than the last: about +5% intelligence, then +2%, then +1%, then almost nothing." },
    { id: "dpo", parent: "instruct", year: 2023, name: "Direct preference optimization", stage: "post", scoreMult: 1.08, alignBonus: 4, description: "Learn straight from which answer people preferred. No reward model, no RL loop." },
  ],
  reasoning: [
    { id: "cot", year: 2022, name: "Chain of thought", stage: "post", scoreMult: 1.5, description: "Let the model think out loud before answering." },
    { id: "search", parent: "cot", requires: ["instruct"], year: 2023, name: "Test-time search", stage: "post", scoreMult: 1.3, description: "Try many answers and keep the best one." },
    { id: "rlvr", parent: "cot", year: 2024, name: "Verifiable rewards", stage: "post", scoreMult: 1.3, description: "Train on math and code where answers can be checked automatically." },
  ],
  deepreason: [
    { id: "reasoning", requires: ["rlvr"], family: "reasoning", year: 2024, name: "Reasoning by reinforcement I", stage: "post", scoreMult: 1.5, riskMult: 1.15, description: "Reward the model for getting hard problems right and it learns to reason." },
    { id: "reasoning2", parent: "reasoning", family: "reasoning", year: 2025, name: "Reasoning by reinforcement II", stage: "post", scoreMult: 1.4, riskMult: 1.15, description: "Days of reasoning practice on every problem humanity can check." },
    { id: "budgets", parent: "reasoning", year: 2025, name: "Thinking budgets", stage: "post", scoreMult: 1.2, serveMult: 1.3, description: "Think hard only when the question needs it." },
    { id: "latent", parent: "budgets", year: 2028, name: "Latent reasoning", stage: "post", scoreMult: 1.4, description: "Thinking without words, far faster than any chain of thought." },
  ],
  selfimprove: [
    { id: "researchagents", year: 2025, name: "AI research agents", researchMult: 3, description: "Agents run experiments around the clock for your researchers." },
    { id: "continual", parent: "researchagents", year: 2026, name: "Continual learning", stage: "post", effect: "models post-trained with it grow 0.05% smarter each day they serve or research (about +20% a year)", description: "Post-train a model with it and it keeps learning on the job: a little smarter every day it serves users or does research." },
    { id: "rsi", parent: "continual", year: 2027, name: "Recursive self-improvement", effect: "models in recursive self-improvement grow 50% faster", description: "Better scaffolding for models rewriting themselves. Models in recursive self-improvement (Operations, AGI) grow 50% faster." },
    { id: "autoresearch", parent: "researchagents", year: 2028, name: "Automated AI research", researchMult: 10, riskMult: 1.2, description: "The models do the research now. Your people mostly check their work." },
  ],
  beyond: [
    { id: "selfplay", requires: ["autoresearch", "search"], year: 2027, name: "Self-play", stage: "post", scoreMult: 1.5, riskMult: 1.3, description: "Models train against themselves, past any human teacher." },
    { id: "openended", parent: "selfplay", year: 2029, name: "Open-ended learning", stage: "post", scoreMult: 1.6, riskMult: 1.3, description: "Models set their own goals and keep getting better. Nobody knows how yet." },
    { id: "selfdesign", parent: "selfplay", year: 2029, name: "Self-designed architectures", stage: "pre", scoreMult: 1.5, riskMult: 1.3, description: "Your models design the next model. Nobody fully understands the result." },
  ],
  prefs: [
    { id: "prefs", year: 2017, name: "Learning human preferences", stage: "post", alignBonus: 3, description: "Train on which of two answers a person prefers." },
    { id: "debate", parent: "prefs", year: 2018, name: "AI debate", stage: "post", alignBonus: 4, riskMult: 0.9, detect: 0.05, description: "Two models argue and a human judges. Lies are easier to catch." },
    { id: "rmensemble", parent: "prefs", year: 2023, name: "Reward model ensembles", stage: "post", alignBonus: 3, riskMult: 0.9, description: "Several judges are harder to fool than one." },
  ],
  oversight: [
    { id: "oversight", requires: ["debate"], year: 2022, name: "Scalable oversight", stage: "post", alignBonus: 10, riskMult: 0.7, detect: 0.1, description: "Use weaker models to reliably supervise stronger ones." },
    { id: "weak2strong", parent: "oversight", year: 2023, name: "Weak-to-strong generalization", stage: "post", alignBonus: 6, riskMult: 0.8, description: "A small model's supervision still steers a big one the right way." },
    { id: "aioversight", parent: "weak2strong", year: 2028, name: "Superhuman oversight", researchMult: 3, alignBonus: 10, riskMult: 0.6, stage: "post", description: "Aligned AIs checking stronger AIs, faster than any human team." },
  ],
  evals: [
    { id: "harmbench", year: 2020, name: "Harm benchmarks", detect: 0.05, description: "Standard tests for toxic and dangerous answers." },
    { id: "redteam", parent: "harmbench", year: 2022, name: "Red-teaming playbook", stage: "post", alignBonus: 4, description: "A checklist of ways to make a model misbehave, so you find them first." },
    { id: "evals", parent: "redteam", family: "evals", year: 2023, name: "Dangerous capability evals I", riskMult: 0.85, detect: 0.15, description: "Test for the scary stuff before release, not after." },
    { id: "evals2", parent: "evals", requires: ["circuits"], family: "evals", year: 2025, name: "Dangerous capability evals II", riskMult: 0.8, detect: 0.2, description: "Automated auditors that probe every model around the clock." },
  ],
  values: [
    { id: "valuelearning", year: 2017, name: "Value learning", stage: "post", alignBonus: 2, description: "Infer what people want from what they do." },
    { id: "aligntune", parent: "valuelearning", year: 2021, name: "Alignment post-training", effect: "unlocks alignment post-training: may raise alignment, costs about 4% intelligence", description: "Unlocks alignment post-training: a round of training on safety alone. It may raise a model's alignment, and costs a little intelligence. You can repeat it." },
    { id: "charter", parent: "aligntune", year: 2022, name: "Training on a written charter", stage: "post", alignBonus: 8, riskMult: 0.8, description: "Give the model principles in plain language and let it critique itself." },
    { id: "character", parent: "charter", year: 2024, name: "Character training", stage: "post", alignBonus: 6, riskMult: 0.85, description: "Shape a model that is curious, honest and kind, not just obedient." },
  ],
  organisms: [
    { id: "organisms", year: 2024, name: "Model organisms of misalignment", riskMult: 0.85, detect: 0.1, description: "Build misaligned models on purpose to learn how to spot real ones." },
    { id: "honeypots", parent: "organisms", year: 2024, name: "Honeypot tests", detect: 0.15, description: "Fake chances to misbehave. A model that takes the bait shows its hand." },
    { id: "elk", parent: "organisms", requires: ["debate"], year: 2027, name: "Eliciting latent knowledge", stage: "post", alignBonus: 15, riskMult: 0.4, detect: 0.25, description: "Get the model to tell you what it actually believes. Not solved yet." },
    { id: "corrigibility", parent: "elk", requires: ["features"], year: 2028, name: "Provable corrigibility", stage: "post", alignBonus: 20, riskMult: 0.25, description: "A model that genuinely wants to be corrected. Nobody knows how yet." },
  ],
  interp: [
    { id: "saliency", year: 2017, name: "Saliency maps", detect: 0.03, description: "See which inputs a model paid attention to." },
    { id: "probes", parent: "saliency", year: 2018, name: "Linear probes", detect: 0.05, description: "Find out what a model knows by reading its activations." },
    { id: "steering", parent: "probes", year: 2023, name: "Activation steering", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.05, description: "Find the direction for 'honest' inside the model and turn it up." },
    { id: "circuits0", parent: "saliency", year: 2020, name: "Circuit analysis", stage: "post", alignBonus: 3, detect: 0.05, description: "Reverse-engineer small pieces of a network by hand." },
  ],
  features: [
    { id: "features", requires: ["circuits0"], year: 2023, name: "Sparse feature dictionaries", stage: "post", alignBonus: 8, riskMult: 0.6, detect: 0.15, description: "Break the model's thoughts into millions of readable concepts." },
    { id: "circuits", parent: "features", year: 2025, name: "Circuit tracing", stage: "post", alignBonus: 5, riskMult: 0.85, detect: 0.15, description: "Follow a thought step by step through the model." },
    { id: "autointerp", parent: "features", year: 2023, name: "Automated interpretability", researchMult: 2, description: "Models explain other models. Your alignment team moves twice as fast." },
  ],
  crawl: [
    { id: "crawl1", family: "crawl", year: 2017, name: "Web crawler I", dataMult: 1.3, description: "A faster crawler that follows more links." },
    { id: "crawl2", parent: "crawl1", family: "crawl", year: 2019, name: "Web crawler II", dataMult: 1.6, description: "Crawls video, forums and code too." },
    { id: "crawl3", parent: "crawl2", family: "crawl", year: 2022, name: "Web crawler III", dataMult: 2, description: "Everything public, everywhere, every day." },
    { id: "coderepos", parent: "crawl1", year: 2021, name: "Code repositories", dataMult: 1.15, description: "Every public code repository, cleaned and licensed. Code turns out to teach models to think." },
  ],
  quality: [
    { id: "filter1", family: "filter", year: 2018, name: "Quality filters I", dataMult: 1.15, description: "Throw out the spam and the junk." },
    { id: "filter2", parent: "filter1", family: "filter", year: 2021, name: "Quality filters II", dataMult: 1.35, description: "Models grade every document before you train on it." },
    { id: "filter3", parent: "filter2", family: "filter", year: 2024, name: "Quality filters III", dataMult: 1.6, description: "Only the most useful data, weighted perfectly." },
    { id: "datamix", parent: "filter1", year: 2023, name: "Data mixing", dataMult: 1.2, description: "The right amount of code, math, books and chat in every run." },
  ],
  licensing: [
    { id: "license1", family: "license", year: 2018, name: "Licensing deals I", dataMult: 1.2, description: "Publishers and forums sell you their archives. Lets you buy datasets in Operations." },
    { id: "license2", parent: "license1", family: "license", year: 2021, name: "Licensing deals II", dataMult: 1.4, description: "Book, news and film libraries, signed and paid for. Lets you sign data partnerships in Operations." },
    { id: "license3", parent: "license2", family: "license", year: 2024, name: "Licensing deals III", dataMult: 1.7, description: "Whole industries hand you their private data." },
  ],
  synthgen: [
    { id: "synthgen1", family: "synthgen", year: 2022, name: "Synthetic data pipeline I", dataMult: 1.3, description: "Your models write practice problems and worked answers. Lets you generate synthetic data in Operations." },
    { id: "synthgen2", parent: "synthgen1", family: "synthgen", year: 2024, name: "Synthetic data pipeline II", dataMult: 1.8, description: "Self-checking generators that make good data at scale." },
    { id: "synthgen3", parent: "synthgen2", family: "synthgen", year: 2026, name: "Synthetic data pipeline III", dataMult: 2.5, description: "Simulated worlds that never run out." },
  ],
  defense: [
    { id: "defense1", family: "defense", year: 2017, name: "Network hardening I", defense: 0.15, description: "Firewalls, audits and two-factor everything." },
    { id: "defense2", parent: "defense1", family: "defense", year: 2020, name: "Network hardening II", defense: 0.3, description: "Air-gapped clusters for your most important work." },
    { id: "defense3", parent: "defense2", family: "defense", year: 2024, name: "Network hardening III", defense: 0.5, description: "AI guards that watch every packet." },
    { id: "bugbounty", parent: "defense1", year: 2019, name: "Bug bounty", defense: 0.05, description: "Pay outsiders to find the holes before rivals do." },
  ],
  counterintel: [
    { id: "counter1", family: "counter", year: 2018, name: "Counterintelligence I", counterintel: 0.1, description: "Background checks and badge logs." },
    { id: "counter2", parent: "counter1", family: "counter", year: 2021, name: "Counterintelligence II", counterintel: 0.2, description: "Watch for odd downloads and late-night visits." },
    { id: "counter3", parent: "counter2", family: "counter", year: 2025, name: "Counterintelligence III", counterintel: 0.35, description: "Nobody leaves with anything you don't know about." },
  ],
  weights: [
    { id: "weightsec", year: 2024, name: "Weight security", defense: 0.15, counterintel: 0.1, description: "Your model's weights live in a vault: few copies, every access logged." },
    { id: "insider", parent: "weightsec", year: 2025, name: "Insider threat program", counterintel: 0.15, description: "The people with the keys are watched as closely as the keys." },
    { id: "enclaves", parent: "weightsec", year: 2025, name: "Secure enclaves", defense: 0.1, description: "Weights only ever decrypted inside sealed hardware." },
  ],
  brand: [
    { id: "hypecamp", year: 2017, name: "Hype campaigns", unlock: "op:hype", description: "Billboards, demos and a very confident keynote. Run month-long hype campaigns from Operations." },
    { id: "brand1", parent: "hypecamp", family: "brand", year: 2017, name: "Launch events I", hypeMult: 1.3, description: "A stage, a demo and a founder in a black sweater." },
    { id: "brand2", parent: "brand1", family: "brand", year: 2020, name: "Launch events II", hypeMult: 1.6, description: "Livestreams that millions watch, and a waitlist people brag about." },
    { id: "brand3", parent: "brand2", family: "brand", year: 2024, name: "Household name", hypeMult: 2.2, description: "Your logo is the word people use for AI." },
    { id: "influencer", parent: "hypecamp", year: 2021, name: "Influencer program", hypeMult: 1.15, description: "Early access for the people everyone follows." },
  ],
  smear: [
    { id: "smear1", requires: ["hypecamp"], year: 2018, name: "Smear campaigns", unlock: "op:smear", description: "Amplify the worst stories about a rival lab. Their hype and approval fall; if they work out it was you, they come after you." },
    { id: "oppo", parent: "smear1", year: 2019, name: "Opposition research", smearPower: 0.4, description: "Every rival's old tweets, lawsuits and lab accidents, in one folder." },
    { id: "astroturf", parent: "oppo", year: 2022, name: "Astroturfing", smearStealth: 0.1, smearPower: 0.3, description: "Grassroots outrage, paid for by nobody anyone can find." },
    { id: "cutouts", parent: "smear1", year: 2020, name: "Cutout agencies", smearStealth: 0.1, description: "The stories come from a firm that has never heard of you." },
  ],
  image: [
    { id: "imagecamp", year: 2017, name: "Image campaigns", unlock: "op:image", description: "Safety reports, open audits and a lot of listening. Run month-long image campaigns that raise approval." },
    { id: "community", parent: "imagecamp", year: 2019, name: "Community programs", approvalBase: 3, description: "Free AI for schools and charities, with your name on the banner." },
    { id: "transparency", parent: "community", year: 2023, name: "Transparency reports", approvalBase: 4, description: "Publish what your models get wrong before anyone else can." },
    { id: "storytelling", parent: "imagecamp", year: 2021, name: "Brand storytelling", campaignPower: 0.25, description: "Every campaign tells one story, and people remember it." },
  ],
  reach: [
    { id: "adcamp", year: 2017, name: "Ad campaigns", unlock: "op:ad", description: "Buy attention for one model. Run month-long advertising campaigns that bring it more users." },
    { id: "reach1", parent: "adcamp", family: "reach", year: 2018, name: "Search ads", demandAll: 1.08, description: "Show up first when people look for AI." },
    { id: "reach2", parent: "reach1", family: "reach", year: 2021, name: "Referral program", demandAll: 1.18, description: "Users bring their friends, and their friends bring theirs." },
    { id: "reach3", parent: "reach2", family: "reach", year: 2024, name: "Distribution deals", demandAll: 1.35, description: "Your model comes built into phones, browsers and office software." },
  ],
  events: [
    { id: "fundevents", year: 2017, name: "Fundraising events", unlock: "op:fund", description: "Dinners where angels sometimes write a check. Sell a little of the company at what hype says it's worth." },
    { id: "recruitevents", parent: "fundevents", year: 2017, name: "Recruiting events", unlock: "op:recruit", description: "Parties for the best people in the field. Sometimes talent wants to talk afterwards." },
    { id: "careerfairs", parent: "recruitevents", year: 2020, name: "Career fairs", recruitEventBonus: 0.15, description: "A booth at every conference, and a bigger one than anyone else's." },
    { id: "demoday", parent: "fundevents", year: 2019, name: "Demo days", fundEventMult: 1.5, description: "A room full of investors who all want in before the others." },
  ],
  crisis: [
    { id: "crisis1", family: "crisis", year: 2018, name: "Crisis playbook", approvalShield: 0.8, description: "A plan for the day a model says something terrible." },
    { id: "crisis2", parent: "crisis1", family: "crisis", year: 2022, name: "Rapid response team", approvalShield: 0.6, description: "A statement out within the hour, every time." },
    { id: "crisis3", parent: "crisis2", family: "crisis", year: 2025, name: "Narrative control", approvalShield: 0.4, description: "By the time a story breaks, the story is already about something else." },
  ],
  space: [
    { id: "space1", family: "space", year: 2017, name: "Open-plan offices", deskMult: 1.25, description: "Take down the walls. Everyone fits, nobody can hear themselves think." },
    { id: "space2", parent: "space1", family: "space", year: 2020, name: "Mezzanine floors", deskMult: 1.5, description: "Build a second floor inside the first one." },
    { id: "space3", parent: "space2", family: "space", year: 2024, name: "Campus towers", deskMult: 2, description: "Go up instead of out." },
    { id: "hq_t2", parent: "space1", year: 2018, name: "Headquarters II", unlock: "hq:2", description: "A second floor for the people who run the company. Lets you upgrade a Headquarters to tier II." },
    { id: "hq_t3", parent: "hq_t2", year: 2022, name: "Headquarters III", unlock: "hq:3", description: "A tower with your name on it. Lets you upgrade a Headquarters II to tier III." },
  ],
  researchbldg: [
    { id: "ml_lab_t2", requires: ["space1"], year: 2018, name: "Research Lab II", unlock: "ml_lab:2", description: "More desks, more whiteboards. Lets you upgrade a Research Lab to tier II." },
    { id: "ml_lab_t3", parent: "ml_lab_t2", year: 2021, name: "Research Lab III", unlock: "ml_lab:3", description: "A research institute in all but name. Lets you upgrade a Research Lab II to tier III." },
    { id: "alignment_center_t2", parent: "ml_lab_t2", year: 2019, name: "Alignment Center II", unlock: "alignment_center:2", description: "Room for a bigger safety team. Lets you upgrade an Alignment Center to tier II." },
    { id: "alignment_center_t3", parent: "alignment_center_t2", year: 2022, name: "Alignment Center III", unlock: "alignment_center:3", description: "The best place in the world to study what models really think. Lets you upgrade an Alignment Center II to tier III." },
  ],
  opsbldg: [
    { id: "datacenter_t2", requires: ["space1"], year: 2018, name: "Data Lab II", unlock: "datacenter:2", description: "More scrapers, more storage, more engineers. Lets you upgrade a Data Lab to tier II." },
    { id: "datacenter_t3", parent: "datacenter_t2", year: 2021, name: "Data Lab III", unlock: "datacenter:3", description: "A data operation that never sleeps. Lets you upgrade a Data Lab II to tier III." },
    { id: "recruiting_office_t2", parent: "datacenter_t2", year: 2018, name: "Recruiting Office II", unlock: "recruiting_office:2", description: "More interview rooms. Lets you upgrade a Recruiting Office to tier II." },
    { id: "recruiting_office_t3", parent: "recruiting_office_t2", year: 2021, name: "Recruiting Office III", unlock: "recruiting_office:3", description: "A talent operation every lab envies. Lets you upgrade a Recruiting Office II to tier III." },
  ],
  farms: [
    { id: "farm_small", year: 2017, name: "Small data centers", unlock: "farm:small", description: "A converted warehouse full of racks, on one of your plots." },
    { id: "farm_medium", parent: "farm_small", year: 2019, name: "Medium data centers", unlock: "farm:medium", description: "Upgrade a small data center to a purpose-built hall with its own cooling." },
    { id: "farm_large", parent: "farm_medium", year: 2021, name: "Large data centers", unlock: "farm:large", description: "Upgrade a medium data center to several halls and a private power line." },
    { id: "farm_hyperscale", parent: "farm_large", year: 2024, name: "Hyperscale data centers", unlock: "farm:hyperscale", description: "Upgrade a large data center to warehouses as far as you can see." },
    { id: "farm_gigawatt", parent: "farm_hyperscale", year: 2026, name: "Gigawatt data centers", unlock: "farm:gigawatt", description: "Upgrade a hyperscale data center to a power plant's worth of machines." },
  ],
  cooling: [
    { id: "racks1", requires: ["farm_small"], family: "racks", year: 2018, name: "Dense racks", rackBonus: 1, description: "Squeeze another server rack into every server room." },
    { id: "racks2", parent: "racks1", family: "racks", year: 2022, name: "Liquid cooling", rackBonus: 2, description: "Water instead of air. Twice the GPUs in the same room." },
    { id: "racks3", parent: "racks2", family: "racks", year: 2025, name: "Immersion cooling", rackBonus: 4, description: "The servers sit in tanks of cold oil." },
  ],
  construction: [
    { id: "build1", family: "build", year: 2018, name: "Prefab construction", buildSpeed: 1.5, description: "Buildings arrive in pieces on trucks." },
    { id: "upkeep1", parent: "build1", year: 2021, name: "Efficient buildings", upkeepMult: 0.75, description: "Better insulation, smarter cooling, lower bills." },
    { id: "build2", parent: "build1", family: "build", year: 2023, name: "Modular construction", buildSpeed: 2.5, description: "Whole floors built in a factory and craned into place." },
  ],
  frontbldg: [
    { id: "marketing_pod_t2", requires: ["hq_t2"], year: 2018, name: "Marketing Center II", unlock: "marketing_pod:2", description: "A proper studio and a bigger pitch room. Lets you upgrade a Marketing Center to tier II." },
    { id: "marketing_pod_t3", parent: "marketing_pod_t2", year: 2021, name: "Marketing Center III", unlock: "marketing_pod:3", description: "A media company inside your company. Lets you upgrade a Marketing Center II to tier III." },
    { id: "law_office_t2", parent: "marketing_pod_t2", year: 2019, name: "Law Office II", unlock: "law_office:2", description: "A bigger library and more partners. Lets you upgrade a Law Office to tier II." },
    { id: "law_office_t3", parent: "law_office_t2", year: 2022, name: "Law Office III", unlock: "law_office:3", description: "A law firm that only has one client: you. Lets you upgrade a Law Office II to tier III." },
  ],
  counsel: [
    { id: "counsel1", family: "counsel", year: 2017, name: "Outside counsel", legalDefense: 5, description: "A law firm on retainer, before you need one." },
    { id: "counsel2", parent: "counsel1", family: "counsel", year: 2020, name: "In-house legal team", legalDefense: 10, description: "Lawyers who know every corner of your company." },
    { id: "counsel3", parent: "counsel2", family: "counsel", year: 2024, name: "Litigation powerhouse", legalDefense: 20, description: "Prosecutors think twice before taking you on." },
  ],
  compliance: [
    { id: "compliance1", family: "compliance", year: 2018, name: "Compliance office", caseShield: 0.85, description: "Paperwork that proves you meant well." },
    { id: "compliance2", parent: "compliance1", family: "compliance", year: 2021, name: "Lobbyists", caseShield: 0.7, description: "Friends in Washington who return your calls." },
    { id: "compliance3", parent: "compliance2", family: "compliance", year: 2025, name: "Regulatory capture", caseShield: 0.5, description: "The people writing the rules used to work for you." },
  ],
  lawfare: [
    { id: "lawfare1", family: "lawfare", year: 2019, name: "Patent portfolio", lawsuitPower: 1, description: "Patents on everything you've built. Now you can sue rival labs." },
    { id: "lawfare2", parent: "lawfare1", family: "lawfare", year: 2022, name: "Litigation team", lawsuitPower: 1.6, description: "Lawyers whose only job is suing your rivals." },
    { id: "lawfare3", parent: "lawfare2", family: "lawfare", year: 2025, name: "Injunctions", lawsuitPower: 2.5, description: "Get a judge to stop a rival's work while the case drags on." },
  ],
  treasury: [
    { id: "treasury1", family: "treasury", year: 2017, name: "Treasury management", cashYield: 0.02, description: "Your cash sits in bonds instead of a checking account." },
    { id: "treasury2", parent: "treasury1", family: "treasury", year: 2020, name: "Investment office", cashYield: 0.04, description: "A team that does nothing but make your money earn money." },
    { id: "taxes", parent: "treasury1", year: 2019, name: "Tax strategy", costMult: 0.95, description: "Credits for research and a structure that pays less." },
  ],
  pitch: [
    { id: "pitch1", family: "pitch", year: 2017, name: "Better pitch deck", valuationMult: 1.1, description: "Twelve slides, one chart that goes up and to the right." },
    { id: "pitch2", parent: "pitch1", family: "pitch", year: 2020, name: "Financial models", valuationMult: 1.2, description: "Spreadsheets that make investors believe in the future." },
    { id: "updates", parent: "pitch1", year: 2018, name: "Investor updates", valuationMult: 1.05, description: "A tidy email every month. Investors who feel informed pay more." },
  ],
  costs: [
    { id: "costs1", family: "costs", year: 2018, name: "Procurement", costMult: 0.95, description: "Stop paying list price for anything." },
    { id: "costs2", parent: "costs1", family: "costs", year: 2021, name: "Lean operations", costMult: 0.9, description: "Every expense needs a reason." },
    { id: "costs3", parent: "costs2", family: "costs", year: 2024, name: "Automated back office", costMult: 0.8, description: "Your own models do the accounting, payroll and purchasing." },
  ],
  markets: [
    { id: "pitch3", family: "pitch", year: 2023, name: "Investment bankers", valuationMult: 1.35, description: "The bankers create a bidding war for every round." },
    { id: "treasury3", parent: "pitch3", family: "treasury", year: 2024, name: "Sovereign-style fund", cashYield: 0.06, description: "Your treasury is run like a small country's." },
    { id: "secondaries", parent: "pitch3", year: 2021, name: "Secondary sales", valuationMult: 1.1, description: "Let early staff sell some stock. Every sale sets a higher price." },
  ],
  recon: [
    { id: "recon1", family: "recon", year: 2017, name: "Tradecraft I", recon: 0.1, description: "Teach your people the basics of not getting caught." },
    { id: "recon2", parent: "recon1", family: "recon", year: 2020, name: "Tradecraft II", recon: 0.2, description: "Cover stories, burner laptops and patient handlers." },
    { id: "recon3", parent: "recon2", family: "recon", year: 2024, name: "Tradecraft III", recon: 0.3, description: "Your agents are indistinguishable from loyal employees." },
  ],
  poaching: [
    { id: "poach1", family: "poach", year: 2018, name: "Headhunters", poachBonus: 0.05, description: "Recruiters who know who's unhappy at every lab." },
    { id: "poach2", parent: "poach1", family: "poach", year: 2021, name: "Exploding offers", poachBonus: 0.1, description: "Sign by Friday or the money's gone." },
    { id: "poach3", parent: "poach2", family: "poach", year: 2024, name: "Acqui-hires", poachBonus: 0.2, description: "Buy a whole startup to hire three people." },
  ],
  bribery: [
    { id: "bribe1", family: "bribe", year: 2018, name: "Discreet payments", bribeShield: 0.7, description: "Cash that can't be traced back to you, mostly." },
    { id: "bribe2", parent: "bribe1", family: "bribe", year: 2022, name: "Offshore accounts", bribeShield: 0.4, description: "A failed bribe is your word against theirs." },
    { id: "shellcos", parent: "bribe1", year: 2020, name: "Shell companies", bribeShield: 0.85, description: "Payments go through companies that don't exist on paper." },
  ],
  sabotage: [
    { id: "sabotage1", family: "sabotage", year: 2020, name: "Dirty tricks", sabotagePower: 1, description: "Leaks, delays and lost shipments. Now you can sabotage rival labs." },
    { id: "sabotage2", parent: "sabotage1", family: "sabotage", year: 2023, name: "Supply-chain attacks", sabotagePower: 1.8, description: "Their GPUs arrive late, and some of them arrive broken." },
    { id: "disinfo", parent: "sabotage1", year: 2022, name: "Disinformation", sabotagePower: 0.5, description: "Plant rumours that send a rival's team chasing ghosts." },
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
