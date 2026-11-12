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

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Deep learning | start | every lab starts with it |  |
| Transformer architecture | start | every lab starts with it; intelligence +19.3% when picked for a pretraining run; size limit ×10: bigger models keep paying off; data limit ×4: more data keeps paying off | smarter models |
| Reinforcement learning | start | every lab starts with it; intelligence +1.8% when picked for post-training | smarter models |

**Pretraining**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Generative pretraining | 65 | intelligence +5.4% when picked for a pretraining run | smarter models |
| Byte-pair tokenizer | 65 | intelligence +3.6% when picked for a pretraining run; data limit ×2: more data keeps paying off | smarter models |
| Web-scale corpora | 170 | data limit ×3: more data keeps paying off | smarter models |
| Rotary position encoding | 1,100 | intelligence +3.6% when picked for a pretraining run | smarter models |

**Bigger models**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Model parallelism | 170 | size limit ×10: bigger models keep paying off | smarter models |
| Mixture of experts I | 1,100 | intelligence +7.1% when picked for a pretraining run; size limit ×10: bigger models keep paying off; each GPU serves 1.5× the users | smarter models, money |
| Mixture of experts II | 20,000 | intelligence +8.7% when picked for a pretraining run; size limit ×10: bigger models keep paying off; each GPU serves 2× the users | smarter models, money |
| Long context | 7,700 | intelligence +3.6% when picked for a pretraining run; product feature: pull ×1.2, for models trained with it | smarter models, money |
| Hybrid attention | 52,000 | intelligence +7.1% when picked for a pretraining run; size limit ×10: bigger models keep paying off | smarter models |

**Scaling laws**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Scaling laws I | 440 | intelligence +5.4% when picked for a pretraining run | smarter models |
| Scaling laws II | 3,000 | intelligence +8.7% when picked for a pretraining run; data limit ×3: more data keeps paying off | smarter models |
| Data deduplication | 1,100 | intelligence +3.6% when picked for a pretraining run | smarter models |
| Curriculum learning | 20,000 | intelligence +3.6% when picked for a pretraining run; data limit ×3: more data keeps paying off | smarter models |

**Synthetic data**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Training on synthetic data I | 7,700 | intelligence +3.6% when picked for a pretraining run; data limit ×4: more data keeps paying off | smarter models |
| Training on synthetic data II | 52,000 | intelligence +3.6% when picked for a pretraining run; data limit ×5: more data keeps paying off | smarter models |
| Learning from the physical world | 350,000 | intelligence +7.1% when picked for a pretraining run; data limit ×10: more data keeps paying off | smarter models |

**Compute**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Deep learning frameworks | 10 | Machine learning points ×1.5 | faster research |
| Mixed precision | 25 | training needs 17% less compute (shorter and cheaper runs) | cheaper training |
| Distributed training | 65 | training needs 13% less compute (shorter and cheaper runs); Machine learning points ×1.15 | cheaper training, faster research |

**Kernels**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Fused attention kernels I | 3,000 | training needs 29% less compute (shorter and cheaper runs) | cheaper training |
| Fused attention kernels II | 7,700 | training needs 23% less compute (shorter and cheaper runs) | cheaper training |
| Low-precision training | 7,700 | training needs 33% less compute (shorter and cheaper runs) | cheaper training |

**Serving**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Quantization | 65 | Unlocks quantization in post-training: a copy of a model in fewer bits serves twice the users on each GPU, and is a little less smart. |  |
| Distillation | 170 | Unlocks distillation in post-training: a big model teaches a smaller one, which keeps most of its intelligence and is far cheaper to run. |  |
| Speculative decoding | 3,000 | each GPU serves 1.5× the users | money |

**Clusters**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Stable training | 170 | intelligence +3.6% when picked for a pretraining run | smarter models |
| Fault-tolerant clusters | 20,000 | training needs 23% less compute (shorter and cheaper runs) | cheaper training |
| Optical interconnects | 350,000 | training needs 33% less compute (shorter and cheaper runs) | cheaper training |
| Reversible computing | 6,200,000 | training needs 67% less compute (shorter and cheaper runs) | cheaper training |

**Products** (sealed until: You can't sell features for a product that doesn't exist. The first AI API came weeks after the first model worth selling.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Developer API | 440 | product feature: pull ×1.05, money per user ×1.2, for models post-trained with it | money |
| Coding assistants | 1,100 | Machine learning points ×2 | faster research |
| Tool use | 7,700 | product feature: pull ×1.15, money per user ×1.2, for models post-trained with it | money |
| Computer use | 20,000 | product feature: pull ×1.3, money per user ×1.4, for models post-trained with it; chance a model comes out misaligned ×1.1 (riskier) | money, risk |
| Agentic AI | 52,000 | product feature: pull ×1.5, money per user ×1.5, for models post-trained with it; chance a model comes out misaligned ×1.1 (riskier) | money, risk |

**Consumer**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Chat interface | 3,000 | product feature: pull ×1.5, for models post-trained with it | money |
| Multimodal vision | 7,700 | product feature: pull ×1.2, for models post-trained with it | money |
| Long-term memory | 20,000 | product feature: pull ×1.3, for models post-trained with it | money |
| Voice mode | 20,000 | product feature: pull ×1.1, for models post-trained with it | money |

**Post-training**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Learning from human feedback | 170 | intelligence +5.4% when picked for post-training; +10 alignment in post-training | smarter models, alignment |
| Instruction tuning | 1,100 | intelligence +7.1% when picked for post-training; +5 alignment in post-training | smarter models, alignment |
| Iterated post-training | 3,000 | Unlocks more rounds of post-training for a model that's had its first. Each round adds less than the last: about +5% intelligence, then +2%, then +1%, then almost nothing. |  |
| Direct preference optimization | 7,700 | intelligence +2.9% when picked for post-training; +4 alignment in post-training | smarter models, alignment |

**Reasoning** (sealed until: Chain of thought only starts working in models about as smart as GPT-3. Smaller ones have nothing to reason with.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Chain of thought | 3,000 | intelligence +16.4% when picked for post-training | smarter models |
| Test-time search | 7,700 | intelligence +10.3% when picked for post-training | smarter models |
| Verifiable rewards | 20,000 | intelligence +10.3% when picked for post-training | smarter models |

**Reasoning models**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Reasoning by reinforcement I | 20,000 | intelligence +16.4% when picked for post-training; chance a model comes out misaligned ×1.15 (riskier) | smarter models, risk |
| Reasoning by reinforcement II | 52,000 | intelligence +13.4% when picked for post-training; chance a model comes out misaligned ×1.15 (riskier) | smarter models, risk |
| Thinking budgets | 52,000 | intelligence +7.1% when picked for post-training; each GPU serves 1.3× the users | smarter models, money |
| Latent reasoning | 920,000 | intelligence +13.4% when picked for post-training | smarter models |

**Self-improvement** (sealed until: AI started speeding up AI research in 2025, once models around this level were put to work on code.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| AI research agents | 52,000 | Machine learning points ×3 | faster research |
| Continual learning | 140,000 | Post-train a model with it and it keeps learning on the job: a little smarter every day it serves users or does research. |  |
| Recursive self-improvement | 350,000 | Models in recursive self-improvement (Operations, AGI) grow 50% faster. |  |
| Automated AI research | 920,000 | Machine learning points ×10; chance a model comes out misaligned ×1.2 (riskier) | faster research, risk |

**Beyond people**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Self-play | 350,000 | intelligence +16.4% when picked for post-training; chance a model comes out misaligned ×1.3 (riskier) | smarter models, risk |
| Open-ended learning | 2,400,000 | intelligence +19.3% when picked for post-training; chance a model comes out misaligned ×1.3 (riskier) | smarter models, risk |
| Self-designed architectures | 2,400,000 | intelligence +16.4% when picked for a pretraining run; chance a model comes out misaligned ×1.3 (riskier) | smarter models, risk |

## Alignment


**Preferences**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Learning human preferences | 25 | +3 alignment in post-training | alignment |
| AI debate | 65 | +4 alignment in post-training; chance a model comes out misaligned ×0.9; alignment tests +5 points likelier to catch a misaligned model | alignment |
| Reward model ensembles | 7,700 | +3 alignment in post-training; chance a model comes out misaligned ×0.9 | alignment |

**Oversight**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Scalable oversight | 3,000 | +10 alignment in post-training; chance a model comes out misaligned ×0.7; alignment tests +10 points likelier to catch a misaligned model | alignment |
| Weak-to-strong generalization | 7,700 | +6 alignment in post-training; chance a model comes out misaligned ×0.8 | alignment |
| Superhuman oversight | 920,000 | Alignment points ×3; +10 alignment in post-training; chance a model comes out misaligned ×0.6 | faster research, alignment |

**Evaluations** (sealed until: Testing for harm became a job when models got good enough to cause some. GPT-2 was the first model held back over misuse.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Harm benchmarks | 440 | alignment tests +5 points likelier to catch a misaligned model | alignment |
| Red-teaming playbook | 3,000 | +4 alignment in post-training | alignment |
| Dangerous capability evals I | 7,700 | chance a model comes out misaligned ×0.85; alignment tests +15 points likelier to catch a misaligned model | alignment |
| Dangerous capability evals II | 52,000 | chance a model comes out misaligned ×0.8; alignment tests +20 points likelier to catch a misaligned model | alignment |

**Values**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Value learning | 25 | +2 alignment in post-training | alignment |
| Alignment post-training | 1,100 | Unlocks alignment post-training: a round of training on safety alone. It may raise a model's alignment, and costs a little intelligence. You can repeat it. |  |
| Training on a written charter | 3,000 | +8 alignment in post-training; chance a model comes out misaligned ×0.8 | alignment |
| Character training | 20,000 | +6 alignment in post-training; chance a model comes out misaligned ×0.85 | alignment |

**Misalignment science** (sealed until: The field took deception seriously once it saw real models do it. Yours just did.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Model organisms of misalignment | 20,000 | chance a model comes out misaligned ×0.85; alignment tests +10 points likelier to catch a misaligned model | alignment |
| Honeypot tests | 20,000 | alignment tests +15 points likelier to catch a misaligned model | alignment |
| Eliciting latent knowledge | 350,000 | +15 alignment in post-training; chance a model comes out misaligned ×0.4; alignment tests +25 points likelier to catch a misaligned model | alignment |
| Provable corrigibility | 920,000 | +20 alignment in post-training; chance a model comes out misaligned ×0.25 | alignment |

**Interpretability**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Saliency maps | 25 | alignment tests +3 points likelier to catch a misaligned model | alignment |
| Linear probes | 65 | alignment tests +5 points likelier to catch a misaligned model | alignment |
| Activation steering | 7,700 | +5 alignment in post-training; chance a model comes out misaligned ×0.85; alignment tests +5 points likelier to catch a misaligned model | alignment |
| Circuit analysis | 440 | +3 alignment in post-training; alignment tests +5 points likelier to catch a misaligned model | alignment |

**Features**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Sparse feature dictionaries | 7,700 | +8 alignment in post-training; chance a model comes out misaligned ×0.6; alignment tests +15 points likelier to catch a misaligned model | alignment |
| Circuit tracing | 52,000 | +5 alignment in post-training; chance a model comes out misaligned ×0.85; alignment tests +15 points likelier to catch a misaligned model | alignment |
| Automated interpretability | 7,700 | Alignment points ×2 | faster research |

## Data


**Crawling**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Web crawler I | 25 | every data haul ×1.3 | data |
| Web crawler II | 170 | every data haul ×1.6 | data |
| Web crawler III | 3,000 | every data haul ×2 | data |
| Code repositories | 1,100 | every data haul ×1.15 | data |

**Data quality**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Quality filters I | 65 | every data haul ×1.15 | data |
| Quality filters II | 1,100 | every data haul ×1.35 | data |
| Quality filters III | 20,000 | every data haul ×1.6 | data |
| Data mixing | 7,700 | every data haul ×1.2 | data |

**Licensing**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Licensing deals I | 65 | every data haul ×1.2 | data |
| Licensing deals II | 1,100 | every data haul ×1.4 | data |
| Licensing deals III | 20,000 | every data haul ×1.7 | data |

**Synthetic data** (sealed until: Model-written data only helps when the writer is good. It took off with GPT-3.5-class models.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Synthetic data pipeline I | 3,000 | every data haul ×1.3 | data |
| Synthetic data pipeline II | 20,000 | every data haul ×1.8 | data |
| Synthetic data pipeline III | 140,000 | every data haul ×2.5 | data |

## Security


**Cyber defense**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Network hardening I | 25 | blocks 15% more sabotage | security |
| Network hardening II | 440 | blocks 30% more sabotage | security |
| Network hardening III | 20,000 | blocks 50% more sabotage | security |
| Bug bounty | 170 | blocks 5% more sabotage | security |

**Counterintelligence**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Counterintelligence I | 65 | +10 points a month to catch a rival spy | security |
| Counterintelligence II | 1,100 | +20 points a month to catch a rival spy | security |
| Counterintelligence III | 52,000 | +35 points a month to catch a rival spy | security |

**Weight security** (sealed until: Nobody steals the second-best weights. Once yours are the best, they're a target.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Weight security | 20,000 | blocks 15% more sabotage; +10 points a month to catch a rival spy | security |
| Insider threat program | 52,000 | +15 points a month to catch a rival spy | security |
| Secure enclaves | 52,000 | blocks 10% more sabotage | security |

## Marketing


**Hype**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Hype campaigns | 25 | unlocks an operation in Marketing |  |
| Launch events I | 25 | hype from releases, campaigns and PR ×1.3 | hype |
| Launch events II | 440 | hype from releases, campaigns and PR ×1.6 | hype |
| Household name | 20,000 | hype from releases, campaigns and PR ×2.2 | hype |
| Influencer program | 1,100 | hype from releases, campaigns and PR ×1.15 | hype |

**Smear campaigns**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Smear campaigns | 65 | unlocks an operation in Marketing |  |
| Opposition research | 170 | smears hit +0.4 harder | rivals |
| Astroturfing | 3,000 | smears hit +0.3 harder; smears 10 points less likely to be traced | rivals |
| Cutout agencies | 440 | smears 10 points less likely to be traced | rivals |

**Image**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Image campaigns | 25 | unlocks an operation in Marketing |  |
| Community programs | 170 | approval settles 3 points higher | approval |
| Transparency reports | 7,700 | approval settles 4 points higher | approval |
| Brand storytelling | 1,100 | campaigns push +0.25 | marketing |

**Advertising**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Ad campaigns | 25 | unlocks an operation in Marketing |  |
| Search ads | 65 | every model's pull ×1.08 | money |
| Referral program | 1,100 | every model's pull ×1.18 | money |
| Distribution deals | 20,000 | every model's pull ×1.35 | money |

**Events**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Fundraising events | 25 | unlocks an operation in Marketing |  |
| Recruiting events | 25 | unlocks an operation in Marketing |  |
| Career fairs | 440 | recruiting events +15 points likelier to find talent | talent |
| Demo days | 170 | fundraising events raise ×1.5 | money |

**Crisis communications** (sealed until: Nobody builds a crisis team before their first crisis.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Crisis playbook | 65 | incidents cost ×0.8 approval | approval |
| Rapid response team | 3,000 | incidents cost ×0.6 approval | approval |
| Narrative control | 52,000 | incidents cost ×0.4 approval | approval |

## Company expansion


**Office space**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Open-plan offices | 25 | desks in buildings ×1.25 | campus |
| Mezzanine floors | 440 | desks in buildings ×1.5 | campus |
| Campus towers | 20,000 | desks in buildings ×2 | campus |
| Headquarters II | 65 | unlocks a building tier |  |
| Headquarters III | 3,000 | unlocks a building tier |  |

**Research buildings**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Research Lab II | 65 | unlocks a building tier |  |
| Research Lab III | 1,100 | unlocks a building tier |  |
| Alignment Center II | 170 | unlocks a building tier |  |
| Alignment Center III | 3,000 | unlocks a building tier |  |

**Operations buildings**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Data Lab II | 65 | unlocks a building tier |  |
| Data Lab III | 1,100 | unlocks a building tier |  |
| Recruiting Office II | 65 | unlocks a building tier |  |
| Recruiting Office III | 1,100 | unlocks a building tier |  |

**Data centers**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Small data centers | 25 | unlocks a data center size |  |
| Medium data centers | 170 | unlocks a data center size |  |
| Large data centers | 1,100 | unlocks a data center size |  |
| Hyperscale data centers | 20,000 | unlocks a data center size |  |
| Gigawatt data centers | 140,000 | unlocks a data center size |  |

**Cooling**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Dense racks | 65 | +1 server rack in buildings with two or more | compute |
| Liquid cooling | 3,000 | +2 server rack in buildings with two or more | compute |
| Immersion cooling | 52,000 | +4 server rack in buildings with two or more | compute |

**Construction**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Prefab construction | 65 | building 1.5× faster | campus |
| Efficient buildings | 1,100 | building upkeep ×0.75 | money |
| Modular construction | 7,700 | building 2.5× faster | campus |

**Front-office buildings**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Marketing Center II | 65 | unlocks a building tier |  |
| Marketing Center III | 1,100 | unlocks a building tier |  |
| Law Office II | 170 | unlocks a building tier |  |
| Law Office III | 3,000 | unlocks a building tier |  |

## Law


**Legal defense**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Outside counsel | 25 | +5 defense at trial | law |
| In-house legal team | 440 | +10 defense at trial | law |
| Litigation powerhouse | 20,000 | +20 defense at trial | law |

**Compliance**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Compliance office | 65 | harm adds ×0.85 to a government case | law |
| Lobbyists | 1,100 | harm adds ×0.7 to a government case | law |
| Regulatory capture | 52,000 | harm adds ×0.5 to a government case | law |

**Lawfare** (sealed until: Suing rivals takes a legal department, not a lawyer on retainer.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Patent portfolio | 170 | lawsuits against rivals ×1 (any lets you sue) | rivals |
| Litigation team | 3,000 | lawsuits against rivals ×1.6 (any lets you sue) | rivals |
| Injunctions | 52,000 | lawsuits against rivals ×2.5 (any lets you sue) | rivals |

## Finance


**Treasury**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Treasury management | 25 | 2% a year interest on cash | money |
| Investment office | 440 | 4% a year interest on cash | money |
| Tax strategy | 170 | monthly costs ×0.95 | money |

**Pitching**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Better pitch deck | 25 | investor offers ×1.1 | money |
| Financial models | 440 | investor offers ×1.2 | money |
| Investor updates | 65 | investor offers ×1.05 | money |

**Cost control**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Procurement | 65 | monthly costs ×0.95 | money |
| Lean operations | 1,100 | monthly costs ×0.9 | money |
| Automated back office | 20,000 | monthly costs ×0.8 | money |

**Capital markets** (sealed until: Banks only deal with companies that have already proven they can raise.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Investment bankers | 7,700 | investor offers ×1.35 | money |
| Sovereign-style fund | 20,000 | 6% a year interest on cash | money |
| Secondary sales | 1,100 | investor offers ×1.1 | money |

## Reconnaissance


**Tradecraft**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Tradecraft I | 25 | spies +10 points likelier to succeed | spying |
| Tradecraft II | 440 | spies +20 points likelier to succeed | spying |
| Tradecraft III | 20,000 | spies +30 points likelier to succeed | spying |

**Headhunting**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Headhunters | 65 | poaching +5 points likelier | talent |
| Exploding offers | 1,100 | poaching +10 points likelier | talent |
| Acqui-hires | 20,000 | poaching +20 points likelier | talent |

**Bribery**

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Discreet payments | 65 | a failed bribe costs ×0.7 | spying |
| Offshore accounts | 3,000 | a failed bribe costs ×0.4 | spying |
| Shell companies | 440 | a failed bribe costs ×0.85 | spying |

**Sabotage** (sealed until: You can't sabotage what you can't reach. Once someone is inside, you can.)

| Skill | Cost | What it does in the game | Helps with |
|---|---|---|---|
| Dirty tricks | 440 | sabotage ×1 (any lets you sabotage) | rivals |
| Supply-chain attacks | 7,700 | sabotage ×1.8 (any lets you sabotage) | rivals |
| Disinformation | 3,000 | sabotage ×0.5 (any lets you sabotage) | rivals |


## Frontier labs (Company expansion) and Science

The Frontier labs branch in Company expansion opens once you own a model at intelligence 150. Automated laboratories (100,000) leads to four skills (150,000 each) that let you build a Biology Laboratory, Physics Laboratory, Robotics Laboratory and Chip Foundry. Any finished lab opens the Science skill. Science points come only from your AI (aptitude 1.2) and from the labs (`LAB_SCIENCE` effort each, scaled by your smartest model's intelligence / 150). Science skills cost `SCIENCE_COST_MULT` (10) times a skill of the same year. Each tree opens with its building.

| Tree | Skills (year) | What they do |
| --- | --- | --- |
| Physics | Room-temperature superconductors (2028), Fusion power (2029), Quantum computing (2030) | training needs a third less compute; costs ×0.85; self-improvement ×1.3 |
| Nanotechnology | Molecular manufacturing (2031, needs superconductors), Nanotechnology (2033), Self-replicating assemblers (2041) | construction ×2 speed; assemblers open grey goo (ecophagy) |
| Robotics | Dexterous hands (2028), General-purpose humanoids (2029), Lights-out factories (2030), Robot army (2031) | costs ×0.9; construction ×1.5; robot factories and robot wars |
| Chip design | Custom AI accelerators (2028), 3D chip stacking (2029), Photonic chips (2031), Neuromorphic chips (2033) | each: new GPUs one Envy chip faster (`chipDesign`), self-improvement +25% |
| Biology | Protein design (2028), Connectomics (2030), Mind uploading (2032), Full-dive virtual reality (2035) | approval settles 3 higher; uploading means losing your lab isn't the end; full-dive VR lets you upload humanity (a victory) |
| Pathogens | Engineered pathogens (2029), Rapid vaccines (2029) | design a virus; a vaccine and vaccinating your people |
