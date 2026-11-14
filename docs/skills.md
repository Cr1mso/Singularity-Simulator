# What every skill does

This is generated from the game's own numbers (`src/content/algorithms.ts`). Costs are research points. "Pull" is how strongly a model draws users: its share of the market is its pull over everyone's (see `economy.md`).

## How to read the effects

- **Intelligence.** Skills that make models stronger multiply a model's raw score. Intelligence grows with raw score to the 0.375 power, so "+10% raw" is about **+3.6% intelligence**. The tables already show the intelligence change. Since pull grows with intelligence^2.5, +3.6% intelligence is about +9% users against the same rivals.
- **"When picked for a pretraining run / post-training".** These only count if you tick them in the Train a model window (pretraining) or the post-training window. Each extra one you tick adds 3% to the run's compute. Skills without this work on their own once learned.
- **Size limit and data limit.** A run's strength comes from model size × data × passes, to the 0.405 power. Past the size limit or the data limit, more size or data only counts to the 0.25 power, so it barely helps. You start with a size limit of 10 (Medium). Transformers raise it to 100 (Large), and Model parallelism to 1,000 (Huge). The data limit starts at 5 TB, and Transformers make it 20 TB.
- **Compute savings** (Mixed precision, Distributed training, kernels, clusters). They multiply together. Each one makes every run shorter and cheaper on the power bill by the same amount. They don't make models smarter, but they let you afford a bigger run on the same GPUs.
- **Research multipliers** multiply the points that field earns, from people and from your own AI.

## Your questions

**Deep learning frameworks.** Machine learning points ×1.5, for 10 points. It's the cheapest big research speed-up in the game, and it opens the Compute tree (Mixed precision, Distributed training).

**Model parallelism.** It raises the size limit from Large to Huge (×10). Without it, a Huge model counts as if it were only about 1.8 times a Large one instead of 10 times, so it comes out about 23% less intelligent. A Giant model also comes out about 23% less intelligent than it would with Model parallelism. Strategically, it's the skill that makes Huge and Giant models worth their compute. Before it, the best use of extra compute is more data or more passes on a Large model.

**Mixed precision and Distributed training.** I agree they were too strong for their price: 25 and 65 points for runs about 49% cheaper and faster combined, plus +30% ML research. I've cut them. Mixed precision now makes runs 17% cheaper (was 33%). Distributed training now makes runs 13% cheaper (was 23%) and gives ML points ×1.15 (was ×1.3). Low-precision training later replaces Mixed precision and still makes runs 33% cheaper.

**Stable training.** +3.6% intelligence when picked for a pretraining run. Its real value is that it opens the Clusters tree: Fault-tolerant clusters (runs 23% cheaper), then Optical interconnects (33%) and Reversible computing (67%).

**Why your distilled model out-researched the big one.** Research from your own AI is copies × skill. Copies are GPUs × users each GPU can serve ÷ 500,000, and a smaller model serves 5 times as many users per GPU (Medium 20,000, Large 4,000, Huge 800). Skill is 3 × (intelligence/100)². So a distilled Medium at 80% of a Large model's intelligence has 0.64 of the skill but 5 times the copies: about 3.2 times the research on the same GPUs. In short, the game treats many cheap copies as worth more than a few smart ones. Quantizing doubles copies again.

## Machine learning

**Foundations**

| Skill | Cost | What it does in the game |
|---|---|---|
| Deep learning | start | the foundation everything else builds on |
| Transformer architecture | start | the foundation everything else builds on, models 60% stronger, bigger models keep paying off (size limit ×10), more data keeps paying off (data limit ×4) |
| Reinforcement learning | start | the foundation everything else builds on, models 5% stronger |

**Pretraining**

| Skill | Cost | What it does in the game |
|---|---|---|
| Generative pretraining | 65 | models 15% stronger |
| Byte-pair tokenizer | 65 | models 10% stronger, more data keeps paying off (data limit ×2) |
| Web-scale corpora | 170 | more data keeps paying off (data limit ×3) |
| Rotary position encoding | 1,100 | models 10% stronger |

**Bigger models**

| Skill | Cost | What it does in the game |
|---|---|---|
| Model parallelism | 170 | bigger models keep paying off (size limit ×10) |
| Mixture of experts I | 1,100 | models 20% stronger, each GPU serves 1.5× the users, bigger models keep paying off (size limit ×10) |
| Long context | 7,700 | a product feature you add in post-training, models 10% stronger, 20% more demand for models that have it |

**Scaling laws**

| Skill | Cost | What it does in the game |
|---|---|---|
| Scaling laws I | 440 | shows a range for each run's intelligence before it starts, models 15% stronger |
| Scaling laws II | 3,000 | models 25% stronger, more data keeps paying off (data limit ×3), replaces the tier below |
| Data deduplication | 1,100 | models 10% stronger |
| Curriculum learning | 20,000 | models 10% stronger, more data keeps paying off (data limit ×3) |

**Compute**

| Skill | Cost | What it does in the game |
|---|---|---|
| Deep learning frameworks | 10 | +50% Machine learning points |
| Mixed precision | 25 | training needs 17% less compute |
| Distributed training | 65 | +15% Machine learning points, training needs 13% less compute |

**Kernels**

| Skill | Cost | What it does in the game |
|---|---|---|
| Fused attention kernels I | 3,000 | training needs 29% less compute |
| Fused attention kernels II | 7,700 | training needs 23% less compute, replaces the tier below |
| Low-precision training | 7,700 | training needs 33% less compute, replaces the tier below |

**Clusters**

| Skill | Cost | What it does in the game |
|---|---|---|
| Stable training | 170 | models 10% stronger |
| Fault-tolerant clusters | 20,000 | training needs 23% less compute |

**Post-training**

| Skill | Cost | What it does in the game |
|---|---|---|
| Learning from human feedback | 170 | models 15% stronger, +10% alignment |
| Instruction tuning | 1,100 | models 20% stronger, +5% alignment |
| Iterated post-training | 3,000 | unlocks more rounds of post-training: about +5%, +2%, +1% intelligence |
| Direct preference optimization | 7,700 | models 8% stronger, +4% alignment |

**Reasoning**

| Skill | Cost | What it does in the game |
|---|---|---|
| Chain of thought | 3,000 | models 50% stronger |
| Test-time search | 7,700 | models 30% stronger |
| Verifiable rewards | 20,000 | models 30% stronger |

## Data

**Crawling**

| Skill | Cost | What it does in the game |
|---|---|---|
| Web crawler I | 25 | data operations bring in ×1.5 |
| Web crawler II | 170 | data operations bring in ×1.9, replaces the tier below |
| Web crawler III | 3,000 | data operations bring in ×2.5, replaces the tier below |
| Code repositories | 1,100 | data operations bring in ×1.2 |

**Data quality**

| Skill | Cost | What it does in the game |
|---|---|---|
| Quality filters I | 65 | data operations bring in ×1.2 |
| Quality filters II | 1,100 | data operations bring in ×1.5, replaces the tier below |
| Quality filters III | 20,000 | data operations bring in ×1.9, replaces the tier below |
| Data mixing | 7,700 | data operations bring in ×1.3 |

**Licensing**

| Skill | Cost | What it does in the game |
|---|---|---|
| Licensing deals I | 65 | data operations bring in ×1.3, unlocks “Buy a dataset” in Operations → Data |
| Licensing deals II | 1,100 | data operations bring in ×1.6, unlocks “Data partnership” in Operations → Data, replaces the tier below |
| Licensing deals III | 20,000 | data operations bring in ×2.1, replaces the tier below |

## Alignment

**Preferences**

| Skill | Cost | What it does in the game |
|---|---|---|
| Learning human preferences | 25 | +10% alignment |
| AI debate | 65 | +15% alignment, misalignment risk down 33%, alignment tests 20% likelier to catch a hidden problem |
| Reward model ensembles | 7,700 | +10% alignment, misalignment risk down 33% |

**Values**

| Skill | Cost | What it does in the game |
|---|---|---|
| Value learning | 25 | +8% alignment |
| Alignment post-training | 1,100 | unlocks alignment post-training: may raise alignment, costs about 4% intelligence |
| Training on a written charter | 3,000 | +30% alignment, misalignment risk down 59% |
| Character training | 20,000 | +22% alignment, misalignment risk down 48% |

**Interpretability**

| Skill | Cost | What it does in the game |
|---|---|---|
| Saliency maps | 25 | alignment tests 10% likelier to catch a hidden problem |
| Linear probes | 65 | alignment tests 20% likelier to catch a hidden problem |
| Activation steering | 7,700 | +20% alignment, misalignment risk down 48%, alignment tests 20% likelier to catch a hidden problem |
| Circuit analysis | 440 | +10% alignment, alignment tests 20% likelier to catch a hidden problem |

**Evaluations**

| Skill | Cost | What it does in the game |
|---|---|---|
| Harm benchmarks | 440 | alignment tests 20% likelier to catch a hidden problem |
| Red-teaming playbook | 3,000 | +15% alignment |

## Security

**Cyber defense**

| Skill | Cost | What it does in the game |
|---|---|---|
| Network hardening I | 25 | blocks 15% more sabotage |
| Network hardening II | 440 | blocks 30% more sabotage, replaces the tier below |
| Network hardening III | 20,000 | blocks 50% more sabotage, replaces the tier below |
| Bug bounty | 170 | blocks 5% more sabotage |

**Counterintelligence**

| Skill | Cost | What it does in the game |
|---|---|---|
| Counterintelligence I | 65 | +10% a month to catch rival spies |

## Business

**Image**

| Skill | Cost | What it does in the game |
|---|---|---|
| Image campaigns | 25 | lets your Marketing Center run image campaigns |
| Brand storytelling | 1,100 | every campaign's skills factor +0.25 |

**Events**

| Skill | Cost | What it does in the game |
|---|---|---|
| Fundraising events | 25 | lets your Marketing Center run fundraising events |
| Recruiting events | 25 | lets your Marketing Center run recruiting events |
| Career fairs | 440 | recruiting events 15 points likelier to find talent |
| Demo days | 170 | fundraising events raise 50% more |

**Legal defense**

| Skill | Cost | What it does in the game |
|---|---|---|
| Outside counsel | 25 | +5 defense at trial |
| In-house legal team | 440 | +10 defense at trial, replaces the tier below |
| Litigation powerhouse | 20,000 | +20 defense at trial, replaces the tier below |

**Pitching**

| Skill | Cost | What it does in the game |
|---|---|---|
| Better pitch deck | 25 | investor offers 10% higher |
| Financial models | 440 | investor offers 20% higher, replaces the tier below |
| Investor updates | 65 | investor offers 5% higher |

**Treasury**

| Skill | Cost | What it does in the game |
|---|---|---|
| Treasury management | 25 | your cash earns 2% a year |
| Investment office | 440 | your cash earns 4% a year, replaces the tier below |
| Tax strategy | 170 | monthly costs 5% lower |

## Company expansion

**Office space**

| Skill | Cost | What it does in the game |
|---|---|---|
| Open-plan offices | 25 | campus buildings hold 25% more people |
| Mezzanine floors | 440 | campus buildings hold 50% more people, replaces the tier below |
| Campus towers | 20,000 | campus buildings hold 100% more people, replaces the tier below |
| Headquarters II | 65 | lets you upgrade Headquarters to tier II |
| Headquarters III | 3,000 | lets you upgrade Headquarters to tier III |

**Research buildings**

| Skill | Cost | What it does in the game |
|---|---|---|
| Research Lab II | 65 | lets you upgrade Research Labs to tier II |
| Research Lab III | 1,100 | lets you upgrade Research Labs to tier III |
| Alignment Center II | 170 | lets you upgrade Alignment Centers to tier II |
| Alignment Center III | 3,000 | lets you upgrade Alignment Centers to tier III |

**Operations buildings**

| Skill | Cost | What it does in the game |
|---|---|---|
| Recruiting Office II | 65 | lets you upgrade Recruiting Offices to tier II |
| Recruiting Office III | 1,100 | lets you upgrade Recruiting Offices to tier III |

**Data centers**

| Skill | Cost | What it does in the game |
|---|---|---|
| Small data centers | start | the foundation everything else builds on, lets you build Small data centers |
| Medium data centers | 170 | lets you upgrade data centers to Medium data centers |
| Large data centers | 1,100 | lets you upgrade data centers to Large data centers |

**Cooling**

| Skill | Cost | What it does in the game |
|---|---|---|
| Dense racks | 65 | +1 server rack in every building that has room for two |
| Liquid cooling | 3,000 | +2 server racks in every building that has room for two, replaces the tier below |
| Immersion cooling | 52,000 | +4 server racks in every building that has room for two, replaces the tier below |

**Construction**

| Skill | Cost | What it does in the game |
|---|---|---|
| Prefab construction | 65 | buildings go up 1.5× faster |
| Efficient buildings | 1,100 | building upkeep 25% lower |
| Modular construction | 7,700 | buildings go up 2.5× faster, replaces the tier below |

**Front-office buildings**

| Skill | Cost | What it does in the game |
|---|---|---|
| Marketing Center II | 65 | lets you upgrade Sales and Marketings to tier II |
| Marketing Center III | 1,100 | lets you upgrade Sales and Marketings to tier III |
| Law Office II | 170 | lets you upgrade Law Offices to tier II |
| Law Office III | 3,000 | lets you upgrade Law Offices to tier III |

**Frontier labs**

| Skill | Cost | What it does in the game |
|---|---|---|
| Automated laboratories | 100,000 | opens the frontier labs (bio, physics, robotics, chip foundry), which open the Science skill |
| Biology Laboratories | 150,000 | lets you build Biology Laboratories |
| Physics Laboratories | 150,000 | lets you build Physics Laboratories |
| Robotics Laboratories | 150,000 | lets you build Robotics Laboratories |
| Chip Foundries | 150,000 | lets you build Chip Foundries |

## Science

**Physics**

| Skill | Cost | What it does in the game |
|---|---|---|
| Room-temperature superconductors | 9,200,000 | training needs 33% less compute |
| Fusion power | 24,000,000 | monthly costs 15% lower |
| Quantum computing | 62,000,000 | models in recursive self-improvement grow 30% faster |

**Nanotechnology**

| Skill | Cost | What it does in the game |
|---|---|---|
| Molecular manufacturing | 161,000,000 | buildings go up 2× faster |
| Nanotechnology | 1,090,000,000 | leads to self-replicating assemblers (grey goo) |
| Self-replicating assemblers | 2,276,671,000,000 | unlocks releasing grey goo, in Operations |

**Robotics**

| Skill | Cost | What it does in the game |
|---|---|---|
| Dexterous hands | 9,200,000 | leads to humanoid robots and the robot army |
| General-purpose humanoids | 24,000,000 | monthly costs 10% lower |
| Lights-out factories | 62,000,000 | buildings go up 1.5× faster |
| Robot army | 161,000,000 | unlocks robot factories and robot wars, in Operations |

**Chip design**

| Skill | Cost | What it does in the game |
|---|---|---|
| Custom AI accelerators | 9,200,000 | new GPUs you install are 2× as fast; self-improvement +25% |
| 3D chip stacking | 24,000,000 | new GPUs you install are 3× as fast; self-improvement another +25% |
| Photonic chips | 161,000,000 | new GPUs you install are 4× as fast; self-improvement another +25% |
| Neuromorphic chips | 1,090,000,000 | new GPUs you install are 5× as fast; self-improvement another +25% |

**Biology**

| Skill | Cost | What it does in the game |
|---|---|---|
| Protein design | 9,200,000 | approval settles 3 points higher |
| Connectomics | 62,000,000 | leads to mind uploading |
| Mind uploading | 419,000,000 | you survive losing your lab to a virus or a robot army (your campus is lost); leads to full-dive VR |
| Full-dive virtual reality | 7,370,000,000 | unlocks uploading all of humanity into a world your AGI builds, in Operations |

**Pathogens**

| Skill | Cost | What it does in the game |
|---|---|---|
| Engineered pathogens | 24,000,000 | unlocks designing a virus and sending it to a rival lab, in Operations |
| Rapid vaccines | 24,000,000 | unlocks a vaccine for your virus, in Operations |

## Frontier

The Race doctrine. Be first to every capability. Bigger runs, faster releases, and the frontier market that pays for the smartest model. Wins: Grey goo, or robots that take every other lab. Outside your charter its skills cost 2.5× and stop at tier 2.

**Scale**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Hyperscale bets | 1 | 170 | pretraining runs that take more than 60 days come out 8% stronger |
| Compute contracts | 2 | 1,100 | Envy sets aside 2.5 times as many of each new chip for you |
| Hyperscale data centers | 2 | 20,000 | lets you upgrade data centers to Hyperscale campuses |
| Mixture of experts II | 2 | 20,000 | models 25% stronger, each GPU serves 2× the users, bigger models keep paying off (size limit ×10), replaces the tier below |
| Hybrid attention | 2 | 52,000 | models 20% stronger, bigger models keep paying off (size limit ×10) |
| Gigawatt data centers | 3 | 140,000 | lets you upgrade data centers to Gigawatt sites |
| Optical interconnects | 3 | 350,000 | training needs 33% less compute |
| Reversible computing | 3 | 6,200,000 | training needs 67% less compute |

**Speed**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Ship it | 1 | 440 | a release that reaches a new capability step brings a launch rush: 30% more users for 30 days |
| Parallel experiments | 2 | 1,100 | training runs go 30% faster |
| Crunch culture | 2 | 3,000 | ML researchers, data engineers and anyone on model training work 30% harder; approval settles 3 lower and standing 5 lower |
| Capability demos | 3 | 7,700 | each release that reaches a new capability step adds 5 approval |

**Capability**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Reasoning by reinforcement I | 1 | 20,000 | models 50% stronger, misalignment risk up 15% |
| Reasoning by reinforcement II | 2 | 52,000 | models 40% stronger, misalignment risk up 15%, replaces the tier below |
| Latent reasoning | 3 | 920,000 | models 40% stronger |

**Synthetic data**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Synthetic data pipeline I | 2 | 3,000 | data operations bring in ×1.5, unlocks “Generate synthetic data” in Operations → Data |
| Synthetic data pipeline II | 2 | 20,000 | data operations bring in ×2.2, replaces the tier below |
| Synthetic data pipeline III | 3 | 140,000 | data operations bring in ×3.3, replaces the tier below |
| Training on synthetic data I | 2 | 7,700 | models 10% stronger, more data keeps paying off (data limit ×4) |
| Training on synthetic data II | 2 | 52,000 | models 10% stronger, more data keeps paying off (data limit ×5), replaces the tier below |
| Learning from the physical world | 3 | 350,000 | models 20% stronger, more data keeps paying off (data limit ×10) |

**Self-improvement**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| AI research agents | 3 | 52,000 | 3× Machine learning points |
| Continual learning | 3 | 140,000 | models post-trained with it grow 0.05% smarter each day they serve or research (about +20% a year) |
| Recursive self-improvement | 3 | 350,000 | models in recursive self-improvement grow 50% faster |
| Automated AI research | 4 | 920,000 | 10× Machine learning points, misalignment risk up 20% |

**Beyond people**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Self-play | 3 | 350,000 | models 50% stronger, misalignment risk up 30% |
| Open-ended learning | 4 | 2,400,000 | models 60% stronger, misalignment risk up 30% |
| Self-designed architectures | 4 | 2,400,000 | models 50% stronger, misalignment risk up 30% |

## Trust and Policy

The Safety doctrine. Turn alignment into standing with the government, certified models into enterprise and government contracts, and standing into laws that hurt reckless labs. Wins: The Treaty: every other lab licensed by you, merged or seized. Or an aligned AGI ascending under the treaty. Outside your charter its skills cost 2.5× and stop at tier 2.

**Certification**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Responsible scaling policy | 1 | 170 | a public promise to test every model before release: standing rises each month you keep it; releasing an untested model breaks it (approval −15, standing −20), approval settles 5 points higher |
| Third-party audits | 2 | 1,100 | a model that passes an alignment test can be certified, which opens the enterprise market, and the government market once a law is on the books |
| Incident tracker | 2 | 3,000 | you keep the record: every bill you propose gains 4 support a month while it's in Congress |

**Public trust**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Community programs | 1 | 170 | approval settles 3 points higher |
| Transparency reports | 2 | 7,700 | approval settles 4 points higher |
| Crisis playbook | 1 | 65 | incidents cost 20% less approval |
| Rapid response team | 2 | 3,000 | incidents cost 40% less approval, replaces the tier below |
| Narrative control | 3 | 52,000 | incidents cost 60% less approval, replaces the tier below |

**Government**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Policy office | 1 | 65 | opens briefings for the government (Operations → Government); policy advisers earn standing |
| Compliance office | 1 | 65 | harm adds 15% less scrutiny |
| Lobbyists | 2 | 1,100 | harm adds 30% less scrutiny, replaces the tier below |
| Lobbying for bills | 2 | 440 | propose bills to Congress and spend policy capital on them |
| Whistleblower hotline | 2 | 1,100 | people at reckless labs (low alignment, many incidents, crunch culture) may come to you with evidence |
| Government contracts | 3 | 7,700 | certified models can serve the government market once a law has passed |
| Revolving door | 3 | 20,000 | evidence you pass to the government counts double |
| Global AI authority | 4 | 140,000 | lets you propose the international treaty: every lab past the compute line needs your licence within 180 days or is seized (the Treaty victory) |

**Defence**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Counterintelligence II | 1 | 1,100 | +20% a month to catch rival spies, replaces the tier below |
| Counterintelligence III | 2 | 52,000 | +35% a month to catch rival spies, replaces the tier below |
| Weight security | 2 | 20,000 | blocks 15% more sabotage, +10% a month to catch rival spies |
| Insider threat program | 2 | 52,000 | +15% a month to catch rival spies |
| Secure enclaves | 2 | 52,000 | blocks 10% more sabotage |
| Honeypot weights | 3 | 20,000 | a lab that steals your model gets a crippled copy, and leaves evidence behind |

**Alignment science**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Scalable oversight | 1 | 3,000 | +38% alignment, misalignment risk down 78%, alignment tests 38% likelier to catch a hidden problem |
| Weak-to-strong generalization | 2 | 7,700 | +22% alignment, misalignment risk down 59% |
| Superhuman oversight | 3 | 920,000 | 3× Trust and Policy points, +38% alignment, misalignment risk down 90% |
| Model organisms of misalignment | 2 | 20,000 | misalignment risk down 48%, alignment tests 38% likelier to catch a hidden problem |
| Honeypot tests | 2 | 20,000 | alignment tests 55% likelier to catch a hidden problem |
| Eliciting latent knowledge | 3 | 350,000 | +55% alignment, misalignment risk down 95%, alignment tests 95% likelier to catch a hidden problem |
| Provable corrigibility | 4 | 920,000 | with the international treaty in force, an aligned AGI may ascend (the safe ascension victory), +75% alignment, misalignment risk down 95% |

**Evaluations**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Dangerous capability evals I | 2 | 7,700 | misalignment risk down 48%, alignment tests 55% likelier to catch a hidden problem |
| Dangerous capability evals II | 3 | 52,000 | misalignment risk down 59%, alignment tests 75% likelier to catch a hidden problem, replaces the tier below |
| Sparse feature dictionaries | 2 | 7,700 | +30% alignment, misalignment risk down 90%, alignment tests 55% likelier to catch a hidden problem |
| Circuit tracing | 2 | 52,000 | +20% alignment, misalignment risk down 48%, alignment tests 55% likelier to catch a hidden problem |
| Automated interpretability | 2 | 7,700 | 2× Trust and Policy points |

## Market

The Product doctrine. Good-enough models, cheap to serve and hard to leave. Then turn the cash into weapons: price wars, lobbying and buyouts. Wins: The Buyout: own half of every other lab. Outside your charter its skills cost 2.5× and stop at tier 2.

**Features**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Developer API | 1 | 440 | a product feature you add in post-training, 5% more demand for models that have it, 20% more money per user |
| Coding assistants | 1 | 1,100 | 2× Machine learning points |
| Chat interface | 1 | 3,000 | a product feature you add in post-training, 50% more demand for models that have it |
| Tool use | 2 | 7,700 | a product feature you add in post-training, 15% more demand for models that have it, 20% more money per user |
| Multimodal vision | 2 | 7,700 | a product feature you add in post-training, 20% more demand for models that have it |
| Long-term memory | 2 | 20,000 | a product feature you add in post-training, 30% more demand for models that have it |
| Voice mode | 2 | 20,000 | a product feature you add in post-training, 10% more demand for models that have it |
| Computer use | 3 | 20,000 | a product feature you add in post-training, 30% more demand for models that have it, 40% more money per user, misalignment risk up 10% |
| Agentic AI | 3 | 52,000 | a product feature you add in post-training, 50% more demand for models that have it, 50% more money per user, misalignment risk up 10% |

**Serving**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Quantization | 1 | 65 | unlocks quantization: a copy serves 2× the users per GPU, about 3% less smart |
| Distillation | 1 | 170 | unlocks distillation: a smaller student keeps 70–85% of its teacher's intelligence |
| Speculative decoding | 2 | 3,000 | each GPU serves 1.5× the users |
| Thinking budgets | 2 | 52,000 | models 20% stronger, each GPU serves 1.3× the users |

**Go-to-market**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Pricing | 1 | 170 | set your own price for each released model (cheaper models win more users in every market) |
| Search ads | 1 | 65 | 8% more demand for every model |
| Referral program | 2 | 1,100 | 18% more demand for every model, replaces the tier below |
| Freemium | 2 | 440 | a free tier: consumers and developers flock to you (+40% pull there), and each user earns 15% less |
| Usage data | 2 | 1,100 | your users produce training data every month: more users, more data |
| Distribution deals | 3 | 20,000 | you can pay a platform to make your model its default assistant, 35% more demand for every model, replaces the tier below |
| Enterprise sales | 3 | 3,000 | sells to companies without a safety certificate, at a lower trust score |

**Money as a weapon**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Procurement | 1 | 65 | monthly costs 5% lower |
| Lean operations | 2 | 1,100 | monthly costs 10% lower, replaces the tier below |
| Automated back office | 3 | 20,000 | monthly costs 20% lower, replaces the tier below |
| Industry association | 2 | 440 | spend money against bills in Congress |
| Regulatory capture | 3 | 52,000 | harm adds 50% less scrutiny, replaces the tier below |
| Investment bankers | 2 | 7,700 | investor offers 35% higher, replaces the tier below |
| Sovereign-style fund | 3 | 20,000 | your cash earns 6% a year, replaces the tier below |
| Secondary sales | 2 | 1,100 | investor offers 10% higher |
| Price war | 3 | 7,700 | price a model below cost for 60 days: its pull jumps in every market, and the lab with less cash breaks first |
| Acquisitions | 3 | 7,700 | buy a lab worth less than a fifth of you, at 1.5 times its value (less what you already own): it's out of the race |
| Hostile takeover | 4 | 140,000 | buy another lab's stock on the market; owning half makes it yours (the Buyout victory) |
| Platform lock-in | 4 | 140,000 | your users stay: retention can't fall below 90%, and new AI users try your models first |

## Covert

The Shadow doctrine. Take other labs' work without paying for it, and get them in trouble with the government. Wins: Puppet master: kompromat on every other lab at once, held for 90 days. Outside your charter its skills cost 2.5× and stop at tier 2.

**Intelligence**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Tradecraft I | 1 | 13 | your spies and covert jobs 20% likelier to succeed |
| Tradecraft II | 1 | 220 | your spies and covert jobs 40% likelier to succeed, replaces the tier below |
| Tradecraft III | 2 | 10,000 | your spies and covert jobs 60% likelier to succeed, replaces the tier below |
| Plant an insider | 2 | 85 | lets you plant an agent inside another lab: its plans stay visible, and every other operation against it is 30 points likelier to work |
| Deep cover | 4 | 70,000 | your operations are a ninth as likely to be traced |

**Influence**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Smear campaigns | 1 | 33 | lets your Marketing Center run smear campaigns against rival labs |
| Opposition research | 1 | 85 | smear campaigns' skills factor +0.8 |
| Astroturfing | 3 | 1,500 | smear campaigns' skills factor +0.6, smear campaigns 20 points less likely to be traced to you |
| Disinformation | 3 | 1,500 | smear campaigns' skills factor +0.6 |
| Leak to the government | 3 | 550 | evidence you pass to the government counts twice as much |

**Cover**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Spy school | 1 | 13 | 2× Covert points |
| Cutout agencies | 1 | 220 | every covert operation is 20 points less likely to be traced to you, smear campaigns 20 points less likely to be traced to you |
| Shell companies | 2 | 220 | a refused bribe hurts 28% less |
| Discreet payments | 2 | 33 | a refused bribe hurts 51% less |
| Offshore accounts | 3 | 1,500 | a refused bribe hurts 84% less, replaces the tier below |

**Theft**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Headhunters | 2 | 33 | +10% chance poaching lands someone |
| Exploding offers | 2 | 550 | +20% chance poaching lands someone, replaces the tier below |
| Acqui-hires | 3 | 10,000 | +40% chance poaching lands someone, replaces the tier below |
| Steal research | 2 | 220 | take a big share of another lab's skill points in one field (30%) |
| Steal data | 2 | 220 | copy 40% of another lab's training data |
| Weight theft | 3 | 770 | copy another lab's best model at 90 to 97% of its intelligence; much harder against Weight security |

**Sabotage**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Dirty tricks | 2 | 220 | sabotage 2× as strong |
| Supply-chain attacks | 3 | 3,850 | sabotage 3.6× as strong, replaces the tier below |
| Poison a training run | 3 | 3,850 | the target's pretraining run comes out 30% weaker (a scripted lab loses 60 days), or quietly misaligned |
| Kompromat | 4 | 70,000 | with 20 evidence on a lab, make it pay you off (4% of what it's worth) and hold kompromat on it; hold every lab at once for 90 days to win (Puppet master) |

**Lawfare**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Patent portfolio | 2 | 85 | lawsuits 2× as strong |
| Litigation team | 2 | 1,500 | lawsuits 3.2× as strong, replaces the tier below |
| Injunctions | 3 | 26,000 | lawsuits 5× as strong, replaces the tier below |

## Commons

The Open doctrine. Give your models away and make the world build on them. Open weights set a price floor that starves closed labs. Wins: The Commons: open models serve 60% of AI users for 180 days. The upload is cheapest for you too. Outside your charter its skills cost 2.5× and stop at tier 2.

**Release**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Open weights | 1 | 170 | release a model's weights for anyone: it sets a price floor (closed models no smarter than it earn only the low price), developers love it, and every lab can build on it |
| Open datasets | 2 | 1,100 | release your training data: approval and Commons points, and every other lab may take it |
| Open standards | 3 | 7,700 | features in your open models become standards: they count 50% more |
| The commons | 4 | 140,000 | release an AGI's weights, even under the open weights ban: no lab anywhere can charge more than the low price (the Commons victory) |

**Community**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Model hub | 1 | 440 | the community fine-tunes your open models: they grow 3% smarter every three months |
| Community research | 2 | 1,100 | people using your open models earn you Commons and Machine learning points |
| Fellowships | 2 | 1,100 | researchers want to work for you: recruiting finds talent 50% more often |
| Distributed training | 3 | 20,000 | volunteers lend their GPUs to your training runs: faster the more people use your open models |

**Transparency**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Public audits | 2 | 440 | smears against you are a third as strong, incidents cost 20% less approval |
| Open research | 3 | 7,700 | publish a paper every few months for Machine learning points: approval, standing and Commons points |

**Funding**

| Skill | Tier | Cost | What it does in the game |
|---|---|---|---|
| Foundation | 1 | 170 | donations every month, more with approval and with people using your open models |
| Hosting | 2 | 1,100 | your open models earn the low price from people who use them through you |
| Grants | 3 | 7,700 | governments and charities fund you every month, as long as your main doctrine is Commons |
