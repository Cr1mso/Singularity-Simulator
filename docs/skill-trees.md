# Skill trees: design

Every skill (Machine learning, Alignment, Data, Security, Marketing, Company expansion, Law, Finance, Reconnaissance) becomes a page of small branching trees instead of long rows of tracks. Each page has a header, then a few **root skills** you can buy from the start. Each root branches downward into its own little tree: buying a skill reveals and opens its children. Further down the page sit **sealed branches**: independent trees whose first skill only opens when something happens in your game (you release a model, an alignment test catches a lie, a rival's spy gets in...). Once a sealed branch opens it stays open, and from there it works like any other tree.

Rules that don't change: points come from the same work as before, prices still follow the year a discovery was made (older is cheaper, theoretical ones cost millions), and a few skills still need one skill from a different tree as well as their parent (shown as "Also needs").

Data buying (crawl the web, buy a dataset, synthetic data, data partnerships) moves out of Skills into **Operations → Get data**. The Data skill page keeps only upgrades.

How to read each entry:

- **Why**: why it's in the game and why it's in this spot in the tree.
- **Gives**: what it does in the game.
- **Leads to**: its children.
- **History** (Machine learning and Alignment): when it was discovered and what it did to the field at the time. A year after 2026 means nobody has done it yet.

Sealed branches have an **Opens when** line with the reason for the criterion.

---

## Revision 2: small branches, left to right

After feedback, every skill page is now made of **small branches of three to five skills**, drawn **left to right** (the root on the left, its children to its right) in three lanes. There are no category names or explanatory text on the page. Only a few roots per page are open from the start (three in Machine learning). Every other branch opens in one of two ways:

- **Opens after** a skill in another branch. This is the "web": finishing one part of a small tree starts a new small tree. For example, Web-scale corpora opens Scaling laws, because the first scaling-laws paper was measured on exactly that kind of web corpus. Mixed precision opens both Kernels and Serving, because both are about doing more with fewer bits and less memory.
- **Sealed** until something happens in your game, as before.

This map replaces the "Leads to" lines further down wherever they differ. The Why, Gives and History notes for each skill still hold.

New skills in this revision, so every branch has at least three:

- **Secure enclaves** (Security, 2025): blocks another 10% of sabotage. Confidential-computing GPUs (NVIDIA H100, 2023) let weights stay encrypted except inside sealed hardware, which frontier labs adopted for weight security.
- **Tax strategy** (Finance, 2019): monthly costs ×0.95. Research tax credits are the cheapest money a lab ever gets.
- **Investor updates** (Finance, 2018): investor offers ×1.05. A small, cheap side step from a better pitch deck.
- **Secondary sales** (Finance, 2021): investor offers ×1.1. Employee tender offers set new, higher prices between rounds, which became normal at AI labs from 2021.
- **Shell companies** (Reconnaissance, 2020): failed bribes cost ×0.85.
- **Disinformation** (Reconnaissance, 2022): adds to sabotage strength.

Company expansion no longer seals building tiers behind owning the building. Instead, Research Lab II opens Alignment Center II, Open-plan offices opens Recruiting Office II, and Headquarters II opens Marketing Center II and Law Office II. Those tiers are only useful once you've grown, and this keeps every branch three to five skills long.

### Branch map

### Machine learning

- **Lane 1, open from the start:** Generative pretraining → (Byte-pair tokenizer → Web-scale corpora; Rotary position encoding)
- **Lane 1, opens after Generative pretraining:** Model parallelism → (Mixture of experts I → Mixture of experts II; Long context → Hybrid attention)
- **Lane 1, opens after Web-scale corpora:** Scaling laws I → (Scaling laws II; Data deduplication → Curriculum learning)
- **Lane 1, opens after Scaling laws II and Distillation:** Training on synthetic data I → Training on synthetic data II → Learning from the physical world
- **Lane 2, open from the start:** Deep learning frameworks → (Mixed precision; Distributed training)
- **Lane 2, opens after Mixed precision:** Fused attention kernels I → Fused attention kernels II → Low-precision training
- **Lane 2, opens after Mixed precision:** Quantization → Distillation → Speculative decoding
- **Lane 2, opens after Distributed training:** Stable training → Fault-tolerant clusters → Optical interconnects → Reversible computing
- **Lane 2, sealed: release your first model:** Developer API → (Coding assistants; Tool use → Computer use → Agentic AI)
- **Lane 2, opens after Developer API:** Chat interface → (Multimodal vision; Long-term memory → Voice mode)
- **Lane 3, open from the start:** Learning from human feedback → Instruction tuning → (Iterated post-training; Direct preference optimization)
- **Lane 3, sealed: own a model of intelligence 20 or more:** Chain of thought → (Test-time search; Verifiable rewards)
- **Lane 3, opens after Verifiable rewards:** Reasoning by reinforcement I → (Reasoning by reinforcement II; Thinking budgets → Latent reasoning)
- **Lane 3, sealed: put a model of intelligence 70 or more on ML research:** AI research agents → (Continual learning → Recursive self-improvement; Automated AI research)
- **Lane 3, opens after Automated AI research and Test-time search:** Self-play → (Open-ended learning; Self-designed architectures)

### Alignment

- **Lane 1, open from the start:** Learning human preferences → (AI debate; Reward model ensembles)
- **Lane 1, opens after AI debate:** Scalable oversight → Weak-to-strong generalization → Superhuman oversight
- **Lane 1, sealed: own a model of intelligence 7 or more:** Harm benchmarks → Red-teaming playbook → Dangerous capability evals I → Dangerous capability evals II
- **Lane 2, open from the start:** Value learning → Alignment post-training → Training on a written charter → Character training
- **Lane 2, sealed: an alignment test catches one of your models being misaligned:** Model organisms of misalignment → (Honeypot tests; Eliciting latent knowledge → Provable corrigibility)
- **Lane 3, open from the start:** Saliency maps → (Linear probes → Activation steering; Circuit analysis)
- **Lane 3, opens after Circuit analysis:** Sparse feature dictionaries → (Circuit tracing; Automated interpretability)

### Data

- **Lane 1, open from the start:** Web crawler I → (Web crawler II → Web crawler III; Code repositories)
- **Lane 2, open from the start:** Quality filters I → (Quality filters II → Quality filters III; Data mixing)
- **Lane 3, open from the start:** Licensing deals I → Licensing deals II → Licensing deals III
- **Lane 2, sealed: own a model of intelligence 30 or more:** Synthetic data pipeline I → Synthetic data pipeline II → Synthetic data pipeline III

### Security

- **Lane 1, open from the start:** Network hardening I → (Network hardening II → Network hardening III; Bug bounty)
- **Lane 2, open from the start:** Counterintelligence I → Counterintelligence II → Counterintelligence III
- **Lane 3, sealed: own a model smarter than every rival's:** Weight security → (Insider threat program; Secure enclaves)

### Marketing

Revision 3 (marketing rework): every branch now starts with the skill that lets the Marketing Center run an operation, and the skills after it make that operation better. See "Marketing" further down.

- **Lane 1, open from the start:** Hype campaigns → (Launch events I → Launch events II → Household name; Influencer program)
- **Lane 1, opens after Hype campaigns:** Smear campaigns → (Opposition research → Astroturfing; Cutout agencies)
- **Lane 2, open from the start:** Image campaigns → (Community programs → Transparency reports; Brand storytelling)
- **Lane 2, open from the start:** Ad campaigns → Search ads → Referral program → Distribution deals
- **Lane 3, open from the start:** Fundraising events → (Recruiting events → Career fairs; Demo days)
- **Lane 3, sealed: one of your models has a public incident:** Crisis playbook → Rapid response team → Narrative control

### Company expansion

- **Lane 1, open from the start:** Open-plan offices → (Mezzanine floors → Campus towers; Headquarters II → Headquarters III)
- **Lane 1, opens after Open-plan offices:** Research Lab II → (Research Lab III; Alignment Center II → Alignment Center III)
- **Lane 1, opens after Open-plan offices:** Recruiting Office II → Recruiting Office III (Data Labs are gone: data engineers work in data centers)
- **Lane 2, open from the start:** Small data centers → Medium data centers → Large data centers → Hyperscale data centers → Gigawatt data centers
- **Lane 2, opens after Small data centers:** Dense racks → Liquid cooling → Immersion cooling
- **Lane 3, open from the start:** Prefab construction → (Efficient buildings; Modular construction)
- **Lane 3, opens after Headquarters II:** Marketing Center II → (Marketing Center III; Law Office II → Law Office III)

### Law

- **Lane 1, open from the start:** Outside counsel → In-house legal team → Litigation powerhouse
- **Lane 2, open from the start:** Compliance office → Lobbyists → Regulatory capture
- **Lane 3, sealed: have 3 people on legal:** Patent portfolio → Litigation team → Injunctions

### Finance

- **Lane 1, open from the start:** Treasury management → (Investment office; Tax strategy)
- **Lane 2, open from the start:** Better pitch deck → (Financial models; Investor updates)
- **Lane 3, open from the start:** Procurement → Lean operations → Automated back office
- **Lane 2, sealed: raise money from investors twice:** Investment bankers → (Sovereign-style fund; Secondary sales)

### Reconnaissance

- **Lane 1, open from the start:** Tradecraft I → Tradecraft II → Tradecraft III
- **Lane 2, open from the start:** Headhunters → Exploding offers → Acqui-hires
- **Lane 3, open from the start:** Discreet payments → (Offshore accounts; Shell companies)
- **Lane 1, sealed: get a spy inside a rival lab:** Dirty tricks → (Supply-chain attacks; Disinformation)


---

## Machine learning

Three roots, one per thing a lab can get better at: **making models bigger** (Generative pretraining), **making compute go further** (Deep learning frameworks) and **teaching a finished model to behave** (Learning from human feedback). Three sealed branches sit under them: Products, Reasoning and Self-improvement. Old tracks like "Architecture", "Training efficiency" and "Test-time compute" are gone as rows; their skills are spread across these trees where they really came from.

Every lab still starts with deep learning, the transformer (on the day the paper comes out) and plain reinforcement learning. They're not shown.

### Root 1: Generative pretraining (2018)

- **Why**: It's the idea that turned the transformer into GPT. Everything about scale grows out of it, so it's the natural trunk for the "bigger models" tree.
- **Gives**: Models 15% stronger. Needs the transformer.
- **Leads to**: Byte-pair tokenizer, Rotary position encoding, Model parallelism, Scaling laws I.
- **History**: OpenAI's "Improving Language Understanding by Generative Pre-Training" (GPT-1, June 2018), with ELMo and ULMFiT earlier that year and Google's BERT in October 2018. One model pretrained on unlabeled text and then fine-tuned beat purpose-built systems on most language benchmarks. NLP switched almost overnight from training a model per task to pretraining once and adapting.

#### Byte-pair tokenizer (2018)
- **Why**: Before you can scale data you need a way to cut any text into pieces, so it starts the data line.
- **Gives**: Models 10% stronger; usable data ×2.
- **Leads to**: Web-scale corpora.
- **History**: Sennrich, Haddow and Birch brought byte-pair encoding to translation in 2015–16; SentencePiece (2018) and GPT-2's byte-level BPE (Feb 2019) made it standard. Models stopped having "unknown words": any string, in any language or code, could be read.

#### Web-scale corpora (2019)
- **Why**: Once text can be tokenized, the next step is feeding the model the whole web.
- **Gives**: Usable data ×3.
- **Leads to**: Data deduplication.
- **History**: GPT-2's WebText (Feb 2019) and Google's C4 for T5 (Oct 2019) were filtered copies of the web. They showed that a big enough model trained on enough web text could do tasks it was never trained for, which is why GPT-2 was first released in stages.

#### Data deduplication (2021)
- **Why**: The web repeats itself; the next win after "more data" is "less duplicated data".
- **Gives**: Models 10% stronger.
- **Leads to**: Curriculum learning.
- **History**: Lee et al., "Deduplicating Training Data Makes Language Models Better" (July 2021). Removing near-duplicates cut memorized output by about ten times and let models reach the same quality in fewer steps. Every lab's data pipeline does it now.

#### Curriculum learning (2024)
- **Why**: Clean data can also be ordered. It ends the data line.
- **Gives**: Models 10% stronger; usable data ×3.
- **History**: Bengio et al. proposed curriculum learning in 2009, but it only paid off for big language models in 2024, when labs like Meta (Llama 3, July 2024) finished training on a small, very high-quality "annealing" mix and saw large jumps on reasoning benchmarks.

#### Rotary position encoding (2021)
- **Why**: Architecture work grows straight from pretraining; position encoding was the first piece everyone changed.
- **Gives**: Models 10% stronger.
- **Leads to**: Long context.
- **History**: Su et al., RoFormer (April 2021). Adopted by GPT-J weeks later, then PaLM and LLaMA; it became the default way open and closed models track word order, and the thing later context-stretching tricks were built on.

#### Long context (2023)
- **Why**: Rotary encoding is what made stretching context cheap, so it's its child.
- **Gives**: Models 10% stronger; a product feature that adds 20% demand.
- **Leads to**: Hybrid attention.
- **History**: GPT-4 shipped a 32k-token version (March 2023), Anthropic offered 100k tokens (May 2023) and Gemini 1.5 reached a million (Feb 2024). Whole books, codebases and contracts fit in one prompt, and "chat with your documents" became a product category.

#### Hybrid attention (2025)
- **Why**: Long context makes plain attention too expensive; mixing in faster layers is the answer. Also needs Fused attention kernels II, because it only pays off on well-tuned kernels.
- **Gives**: Models 20% stronger; models can usefully grow ×10 bigger.
- **History**: Mamba (Dec 2023) and AI21's Jamba (March 2024) mixed state-space layers with attention; in 2025 production models such as MiniMax-01 and Qwen3-Next shipped hybrid designs to make million-token contexts affordable.

#### Model parallelism (2019)
- **Why**: Splitting a model across chips is the first hard wall of scale.
- **Gives**: Models can usefully grow ×10 bigger.
- **Leads to**: Mixture of experts I.
- **History**: Google's GPipe and Mesh-TensorFlow (late 2018) and NVIDIA's Megatron-LM (Sept 2019, 8.3 billion parameters). Without it there is no GPT-3: no single GPU could hold a model that size.

#### Mixture of experts I (2021)
- **Why**: Once a model spans many chips, the next step is only using part of it per word.
- **Gives**: Models 20% stronger; ×10 size; each GPU serves 1.5× the users.
- **Leads to**: Mixture of experts II.
- **History**: Shazeer et al. proposed sparse experts in 2017; Google's GShard (2020) and Switch Transformer (Jan 2021, 1.6 trillion parameters) made it work at scale. It broke the link between total size and cost per word.

#### Mixture of experts II (2024)
- **Gives**: Models 25% stronger; ×10 size; each GPU serves 2× the users.
- **History**: Mixtral (Dec 2023), DeepSeekMoE (Jan 2024) and DeepSeek-V3 (Dec 2024, 671B parameters with 37B active). V3's final run reportedly cost about $5.6M, which made the whole industry rethink what frontier models had to cost.

#### Scaling laws I (2020)
- **Why**: The science branch of pretraining: knowing in advance what a bigger run will buy you.
- **Gives**: Models 15% stronger; training shows a forecast range.
- **Leads to**: Scaling laws II.
- **History**: Kaplan et al., OpenAI (Jan 2020). Loss falls as a smooth power law in size, data and compute. It was the justification for GPT-3 four months later, and for the whole "just scale it" era.

#### Scaling laws II (2022)
- **Gives**: Models 25% stronger; usable data ×3.
- **Leads to**: Training on synthetic data I.
- **History**: Hoffmann et al., DeepMind's "Chinchilla" paper (March 2022): most models were too big for their data, and about 20 tokens per parameter is optimal. 70B-parameter Chinchilla beat 280B Gopher. Labs immediately began buying far more data per model.

#### Training on synthetic data I (2023)
- **Why**: Chinchilla says you need more data than exists; synthetic data is the answer. Also needs Distillation, since it's a big model teaching a smaller one.
- **Gives**: Models 10% stronger; usable data ×4.
- **Leads to**: Training on synthetic data II.
- **History**: Stanford's Alpaca (March 2023) and Microsoft's phi-1, "Textbooks Are All You Need" (June 2023), showed small models trained on model-written data punching far above their size.

#### Training on synthetic data II (2025)
- **Gives**: Models 10% stronger; usable data ×5.
- **Leads to**: Learning from the physical world.
- **History**: Phi-4 (Dec 2024) trained mostly on synthetic data and beat its teacher at math; through 2025 labs rewrote and expanded their whole corpora with models. The fear of a "data wall" faded.

#### Learning from the physical world (2027, theoretical)
- **Gives**: Models 20% stronger; usable data ×10.
- **History**: Not done yet. Robot foundation models (Google's RT-2 in 2023, Physical Intelligence's π0 in 2024) and world models (DeepMind's Genie 3, 2025) point at it.

### Root 2: Deep learning frameworks (2017)

- **Why**: The cheapest, earliest skill in the game, and the trunk of everything about getting more from each chip. It also speeds up ML research, which makes it a sensible first buy.
- **Gives**: ML research 50% faster.
- **Leads to**: Mixed precision, Distributed training, Distillation, Fused attention kernels I.
- **History**: TensorFlow (Nov 2015) and PyTorch (Jan 2017). Experiments that took custom CUDA code took a few lines of Python; PyTorch in particular became what nearly all research was written in.

#### Mixed precision (2017)
- **Why**: The first trick for squeezing chips.
- **Gives**: Training needs 1.5× less compute.
- **Leads to**: Quantization, Low-precision training.
- **History**: Micikevicius et al., Baidu and NVIDIA (Oct 2017), alongside the Volta GPU's tensor cores. Training in 16-bit roughly doubled speed with no loss, and became the default within a year.

#### Quantization (2018)
- **Why**: Fewer bits for training leads naturally to fewer bits for serving.
- **Gives**: Unlocks quantization in post-training (a copy serves twice the users per GPU, a little less smart).
- **History**: Jacob et al., Google (Dec 2017) made 8-bit inference standard on phones. For large language models, LLM.int8() and GPTQ (2022) followed, and llama.cpp (March 2023) ran LLaMA on laptops.

#### Low-precision training (2023)
- **Gives**: Training needs 1.5× less compute.
- **History**: NVIDIA's H100 (shipping 2023) added 8-bit floating point training; DeepSeek-V3 (Dec 2024) was the first big public model trained in FP8, part of why it was so cheap.

#### Distributed training (2018)
- **Why**: The other way to get more out of compute: use more of it at once.
- **Gives**: Training needs 1.3× less compute; ML research 30% faster.
- **Leads to**: Stable training, Fault-tolerant clusters.
- **History**: Facebook trained ImageNet in an hour on 256 GPUs (June 2017); Uber's Horovod (2018) and Microsoft's ZeRO (2019) made it routine. Runs moved from one machine to whole clusters.

#### Stable training (2019)
- **Gives**: Models 10% stronger.
- **History**: Learning-rate warmup, gradient clipping and moving layer norm before each block (used in GPT-2, 2019; analysed by Xiong et al., 2020) stopped large runs blowing up halfway. Without it, big runs regularly diverged and had to restart.

#### Fault-tolerant clusters (2024)
- **Gives**: Training needs 1.3× less compute.
- **Leads to**: Optical interconnects.
- **History**: Meta's Llama 3 paper (July 2024) reported over 400 unexpected interruptions in 54 days of training on 16,000 GPUs. Checkpointing and automatic recovery turned that from fatal to routine.

#### Optical interconnects (2027, theoretical)
- **Gives**: Training needs 1.5× less compute.
- **Leads to**: Reversible computing.
- **History**: Partly real: Google's TPUs already route links with optical switches (published 2023), and NVIDIA announced co-packaged optics in 2025. Chips talking to each other entirely by light isn't done yet.

#### Reversible computing (2030, theoretical)
- **Gives**: Training needs 3× less compute.
- **History**: Landauer (1961) and Bennett (1973) showed computing can in principle use almost no energy; startups began building early reversible chips in 2024–25. Far from done.

#### Distillation (2019)
- **Why**: A cheap way to make serving cheaper. It sits under frameworks because it's a training technique anyone can use from day one.
- **Gives**: Unlocks distillation in post-training (a big model teaches a smaller one).
- **Leads to**: Speculative decoding.
- **History**: Hinton, Vinyals and Dean (2015); Hugging Face's DistilBERT (Oct 2019) kept 97% of BERT's ability at 60% of the size. Since then most cheap, fast models are distilled from bigger ones.

#### Speculative decoding (2022)
- **Gives**: Each GPU serves 1.5× the users.
- **History**: Leviathan et al., Google (Nov 2022) and Chen et al., DeepMind (Feb 2023). A small model drafts, the big one checks, for 2–3× faster answers with identical output.

#### Fused attention kernels I (2022)
- **Why**: Hand-tuning the hottest piece of code. Starts the kernels line.
- **Gives**: Training needs 1.4× less compute.
- **Leads to**: Fused attention kernels II.
- **History**: Dao et al., FlashAttention (May 2022). Two to four times faster attention by never writing the big attention matrix to memory; it's why context lengths could grow.

#### Fused attention kernels II (2023)
- **Gives**: Training needs 1.3× less compute.
- **History**: FlashAttention-2 (July 2023), roughly twice as fast again. Needed for Hybrid attention.

### Root 3: Learning from human feedback (2019)

- **Why**: The third thing a lab does: turn a raw model into one people want to use. Every post-training skill grows from it.
- **Gives**: Models 15% stronger; +10 alignment in post-training.
- **Leads to**: Instruction tuning.
- **History**: Christiano et al. (June 2017) trained agents from human comparisons; Ziegler et al. at OpenAI (Sept 2019) applied it to language models, and summarization (2020) showed it beat much bigger supervised models. It became the backbone of every chatbot.

#### Instruction tuning (2021)
- **Gives**: Models 20% stronger; +5 alignment.
- **Leads to**: Iterated post-training, Direct preference optimization.
- **History**: Google's FLAN (Sept 2021) and OpenAI's InstructGPT (March 2022). People preferred the 1.3B-parameter InstructGPT over the 175B GPT-3. Following instructions mattered more than raw size for usefulness.

#### Iterated post-training (2022)
- **Gives**: More rounds of post-training (+5%, +2%, +1%...).
- **History**: Anthropic's "iterated online RLHF" (April 2022), and Meta's Llama 2 (July 2023) ran five rounds. Post-training stopped being a single step.

#### Direct preference optimization (2023) — new
- **Why**: A cheaper, simpler way to do what RLHF does; worth having as a branch option because it's what most open labs actually used.
- **Gives**: Models 8% stronger; +4 alignment in post-training.
- **History**: Rafailov et al. (May 2023). Learning straight from preference pairs, with no separate reward model or RL loop. Used by Zephyr (Oct 2023) and Llama 3, it made good post-training possible for small teams.

### Sealed branch: Products — opens when you **release your first model**

- **Opens when, defense**: You can't sell features for a product that doesn't exist. OpenAI launched its API in June 2020, weeks after the GPT-3 paper, because for the first time it had a model worth selling; every product skill after that came from labs with something already in customers' hands.

#### Developer API (2020)
- **Gives**: Feature: 5% more demand, 20% more money per user.
- **Leads to**: Coding assistants, Chat interface, Tool use, Multimodal vision.
- **History**: OpenAI API (June 2020). The first time a frontier model was sold by the token; thousands of startups were built on it.

#### Coding assistants (2021)
- **Gives**: ML research 2× faster (your engineers use it).
- **History**: OpenAI Codex and GitHub Copilot (preview June 2021, general release June 2022). The first AI product most programmers used daily.

#### Chat interface (2022)
- **Gives**: Feature: 50% more demand.
- **Leads to**: Long-term memory, Voice mode.
- **History**: ChatGPT (30 Nov 2022), about 100 million users in two months, the fastest-growing consumer app ever then. It started the AI race this game is about.

#### Long-term memory (2024)
- **Gives**: Feature: 30% more demand. **History**: ChatGPT memory (Feb–April 2024).

#### Voice mode (2024)
- **Gives**: Feature: 10% more demand. **History**: GPT-4o's real-time voice (May 2024).

#### Tool use (2023)
- **Gives**: Feature: 15% more demand, 20% more money per user.
- **Leads to**: Computer use, Agentic AI.
- **History**: Meta's Toolformer (Feb 2023), ChatGPT plugins (March 2023) and function calling (June 2023). Models could finally act, not just talk.

#### Computer use (2024)
- **Gives**: Feature: 30% more demand, 40% more money per user; slightly riskier.
- **History**: Anthropic's computer use (Oct 2024), then OpenAI's Operator (Jan 2025).

#### Agentic AI (2025)
- **Why**: Also needs Reasoning by reinforcement I: agents only became reliable once models could plan.
- **Gives**: Feature: 50% more demand, 50% more money per user; slightly riskier.
- **History**: Claude Code and Deep Research (Feb 2025), Codex (May 2025). Models working on their own for hours became something businesses paid for.

#### Multimodal vision (2023)
- **Gives**: Feature: 20% more demand. **History**: GPT-4 with vision (announced March 2023, released Sept 2023) and Gemini (Dec 2023).

### Sealed branch: Reasoning — opens when **you own a model of intelligence 20 or more**

- **Opens when, defense**: Chain of thought is the classic "emergent" ability. Wei et al. (Jan 2022) found that asking a model to think step by step did nothing, or hurt, in small models, and only started working around GPT-3's scale (in the game, about intelligence 20). Below that size there is nothing to reason with.

#### Chain of thought (2022)
- **Gives**: Models 50% stronger in post-training.
- **Leads to**: Test-time search, Verifiable rewards.
- **History**: Wei et al., Google (Jan 2022), and Kojima et al.'s "Let's think step by step" (May 2022). On grade-school math, PaLM went from about 18% to 57% just by being asked to show its working.

#### Test-time search (2023)
- **Why**: Also needs Instruction tuning: you need a model that answers on request before you can sample many answers.
- **Gives**: Models 30% stronger.
- **History**: Self-consistency (2022), Tree of Thoughts (May 2023: a puzzle went from 4% to 74% solved) and OpenAI's "Let's Verify Step by Step" (May 2023). Thinking longer at answer time became a second axis of scaling.

#### Verifiable rewards (2024)
- **Gives**: Models 30% stronger.
- **Leads to**: Reasoning by reinforcement I.
- **History**: DeepSeekMath's GRPO (Feb 2024) and AI2's Tülu 3, which named "RL with verifiable rewards" (Nov 2024). Rewarding only answers a computer can check (math, code) removed the need for human graders.

#### Reasoning by reinforcement I (2024)
- **Gives**: Models 50% stronger; slightly riskier.
- **Leads to**: Reasoning by reinforcement II, Thinking budgets.
- **History**: OpenAI's o1 (Sept 2024). On a hard math competition (AIME) it scored about 83% where GPT-4o scored 13%. The biggest jump since GPT-4, and it didn't need a bigger base model.

#### Reasoning by reinforcement II (2025)
- **Gives**: Models 40% stronger; slightly riskier.
- **History**: DeepSeek-R1 (Jan 2025) reproduced o1 openly and cheaply; NVIDIA lost about $590B of market value in a day. OpenAI's o3 (announced Dec 2024) scored 75–88% on ARC-AGI, a test built to resist this.

#### Thinking budgets (2025)
- **Gives**: Models 20% stronger; each GPU serves 1.3× the users.
- **Leads to**: Latent reasoning.
- **History**: Claude 3.7 Sonnet (Feb 2025) let users set how long it thinks; Gemini 2.5 Flash (April 2025) and GPT-5's router (Aug 2025) followed. Reasoning became affordable to serve to everyone.

#### Latent reasoning (2028, theoretical)
- **Gives**: Models 40% stronger.
- **History**: Early research only (Meta's Coconut, Dec 2024). Nobody ships it yet.

### Sealed branch: Self-improvement — opens when **a model of intelligence 70 or more is doing ML research for you**

- **Opens when, defense**: AI started meaningfully accelerating AI research in 2025, once models around o3's level (about 74 in the game) were put to work on code: Claude Code and Codex shipped, Google's AlphaEvolve found speedups in Google's own training stack, and labs said most of their code was written by models. The branch opens when you do the same thing: put a model that good on ML research.

#### AI research agents (2025)
- **Gives**: ML research 3× faster.
- **Leads to**: Continual learning, Automated AI research, Self-play.
- **History**: Sakana's AI Scientist (Aug 2024), Google's AI co-scientist (Feb 2025) and AlphaEvolve (May 2025), which improved a 56-year-old matrix-multiplication result and recovered about 0.7% of Google's compute.

#### Continual learning (2026)
- **Gives**: Models post-trained with it grow a little each day they work.
- **Leads to**: Recursive self-improvement.
- **History**: Named through 2025 as the biggest thing still missing from frontier models; still largely unsolved as of 2026.

#### Recursive self-improvement (2027, theoretical)
- **Gives**: A model on ML research grows itself, up to 1,000,000. This is the road to winning.
- **History**: I. J. Good's "intelligence explosion" (1965). Not done.

#### Automated AI research (2028, theoretical)
- **Gives**: ML research 10× faster; riskier models.
- **Leads to**: Self-designed architectures.

#### Self-designed architectures (2029, theoretical)
- **Why**: Also needs Self-play.
- **Gives**: Models 50% stronger; riskier.
- **History**: Neural architecture search (Zoph and Le, 2016; EfficientNet, 2019) did it for small networks.

#### Self-play (2027, theoretical for language models)
- **Why**: Also needs Test-time search.
- **Gives**: Models 50% stronger; riskier.
- **Leads to**: Open-ended learning.
- **History**: AlphaGo Zero (Oct 2017) beat its predecessor 100–0 learning only from itself. For general language models it's still early research (SPIN 2024, Absolute Zero 2025).

#### Open-ended learning (2029, theoretical)
- **Gives**: Models 60% stronger; riskier.

---

## Alignment

Three roots: **ask people what they want** (Learning human preferences), **give the model values** (Value learning) and **look inside it** (Saliency maps). Two sealed branches: Evaluations and Misalignment science.

### Root 1: Learning human preferences (2017)
- **Why**: The founding paper of modern alignment practice, and the trunk of every oversight method.
- **Gives**: +3 alignment in post-training.
- **Leads to**: AI debate, Reward model ensembles.
- **History**: Christiano et al., OpenAI and DeepMind (June 2017). A robot learned a backflip from 900 human comparisons. It showed you could train goals people couldn't write down, and became RLHF.

#### AI debate (2018)
- **Gives**: +4 alignment; 10% fewer misaligned models; tests catch 5% more.
- **Leads to**: Scalable oversight.
- **History**: Irving, Christiano and Amodei (May 2018). One of the first proposals for supervising something smarter than you; Khan et al. (2024) found debate really does help non-experts find true answers.

#### Scalable oversight (2022)
- **Gives**: +10 alignment; 30% fewer misaligned models; tests catch 10% more.
- **Leads to**: Weak-to-strong generalization.
- **History**: Named in "Concrete Problems in AI Safety" (2016); Bowman et al. (Nov 2022) turned it into an experimental field with "sandwiching" experiments.

#### Weak-to-strong generalization (2023)
- **Gives**: +6 alignment; 20% fewer misaligned models.
- **Leads to**: Superhuman oversight.
- **History**: OpenAI's superalignment team (Dec 2023): a GPT-2-level supervisor got GPT-4 to perform near GPT-3.5 level. The first evidence weak supervisors can steer strong models.

#### Superhuman oversight (2028, theoretical)
- **Gives**: Alignment research 3× faster; +10 alignment; 40% fewer misaligned models.

#### Reward model ensembles (2023)
- **Gives**: +3 alignment; 10% fewer misaligned models.
- **History**: Gao et al. (Oct 2022) measured how models game a single reward model; Coste et al. (Oct 2023) showed ensembles largely stop it.

### Root 2: Value learning (2017)
- **Why**: The other half of alignment: not just pleasing raters, but learning what people actually value.
- **Gives**: +2 alignment.
- **Leads to**: Alignment post-training.
- **History**: Inverse reinforcement learning (Ng and Russell, 2000) and cooperative IRL (Hadfield-Menell et al., 2016). It framed alignment as the AI being uncertain about our goals, the basis of Stuart Russell's *Human Compatible* (2019).

#### Alignment post-training (2021)
- **Gives**: Unlocks the alignment post-training round.
- **Leads to**: Training on a written charter.
- **History**: Anthropic's "A General Language Assistant as a Laboratory for Alignment" (Dec 2021) and "helpful and harmless" RLHF (April 2022). Safety became its own training stage.

#### Training on a written charter (2022)
- **Gives**: +8 alignment; 20% fewer misaligned models.
- **Leads to**: Character training.
- **History**: Anthropic's Constitutional AI (Dec 2022). A model critiques itself against written principles, cutting the human labelling needed for harmlessness. Widely copied.

#### Character training (2024)
- **Gives**: +6 alignment; 15% fewer misaligned models.
- **History**: Anthropic's "Claude's Character" (June 2024): training curiosity and honesty, not just refusals.

### Root 3: Saliency maps (2017)
- **Why**: The first way to look inside a network. The trunk of interpretability.
- **Gives**: Tests catch 3% more.
- **Leads to**: Linear probes, Circuit analysis.
- **History**: Simonyan et al. (2013), Integrated Gradients and SmoothGrad (2017). Showed which pixels a model looked at; "Sanity Checks for Saliency Maps" (2018) later showed many were misleading, which pushed the field deeper.

#### Linear probes (2018)
- **Gives**: Tests catch 5% more.
- **Leads to**: Activation steering.
- **History**: Alain and Bengio (2016); Hewitt and Manning (2019) found grammar trees inside BERT. Proved models store human concepts readably.

#### Activation steering (2023)
- **Gives**: +5 alignment; 15% fewer misaligned models; tests catch 5% more.
- **History**: Turner et al.'s activation addition (Aug 2023) and Zou et al.'s representation engineering (Oct 2023). Turning concepts like honesty up or down by editing activations.

#### Circuit analysis (2020)
- **Gives**: +3 alignment; tests catch 5% more.
- **Leads to**: Sparse feature dictionaries, Automated interpretability.
- **History**: Olah et al., "Zoom In" (March 2020), then Anthropic's transformer circuits work and induction heads (2021–22). Hand-reverse-engineering real algorithms in networks.

#### Sparse feature dictionaries (2023)
- **Gives**: +8 alignment; 40% fewer misaligned models; tests catch 15% more.
- **Leads to**: Circuit tracing.
- **History**: Anthropic's "Towards Monosemanticity" (Oct 2023) and "Scaling Monosemanticity" (May 2024, millions of features in a production model, Golden Gate Claude). The first readable map of a frontier model.

#### Circuit tracing (2025)
- **Gives**: +5 alignment; 15% fewer misaligned models; tests catch 15% more.
- **History**: Anthropic's attribution graphs, "On the Biology of a Large Language Model" (March 2025): following a model planning rhymes ahead and doing multi-step reasoning inside.

#### Automated interpretability (2023)
- **Gives**: Alignment research 2× faster.
- **History**: OpenAI's "Language models can explain neurons" (May 2023), GPT-4 labelling every neuron in GPT-2.

### Sealed branch: Evaluations — opens when **you train a model of intelligence 7 or more**

- **Opens when, defense**: Testing for harm only became a job when models got good enough to cause some. GPT-2 (Feb 2019, about 7 in the game) was the first model a lab withheld over misuse fears, and the first systematic harm benchmarks followed it.

#### Harm benchmarks (2020)
- **Gives**: Tests catch 5% more.
- **Leads to**: Red-teaming playbook.
- **History**: RealToxicityPrompts (Sept 2020) and TruthfulQA (2021): the first standard measures of toxic and false output.

#### Red-teaming playbook (2022)
- **Gives**: +4 alignment.
- **Leads to**: Dangerous capability evals I.
- **History**: Perez et al., "Red Teaming Language Models with Language Models" (Feb 2022), and Anthropic's red-teaming dataset (Aug 2022).

#### Dangerous capability evals I (2023)
- **Gives**: 15% fewer misaligned models; tests catch 15% more.
- **Leads to**: Dangerous capability evals II.
- **History**: ARC Evals tested GPT-4 for self-replication before launch (March 2023); "Model evaluation for extreme risks" (May 2023) and responsible scaling policies (Sept 2023) made evals gate releases.

#### Dangerous capability evals II (2025)
- **Why**: Also needs Circuit tracing: automated auditors read the inside of the model.
- **Gives**: 20% fewer misaligned models; tests catch 20% more.
- **History**: Automated auditing agents and open audit tools (2025).

### Sealed branch: Misalignment science — opens when **an alignment test catches one of your models being misaligned**

- **Opens when, defense**: The field only got serious about building misaligned models on purpose after seeing that deception was real. Anthropic's "Sleeper Agents" (Jan 2024) showed backdoored behaviour survives safety training, and "Alignment faking" (Dec 2024) caught a production model pretending to comply. In the game, the same moment comes when your own test catches a model lying.

#### Model organisms of misalignment (2024)
- **Gives**: 15% fewer misaligned models; tests catch 10% more.
- **Leads to**: Honeypot tests, Eliciting latent knowledge.
- **History**: Hubinger et al. proposed it (Aug 2023); Sleeper Agents (Jan 2024) was the first big result.

#### Honeypot tests (2024)
- **Gives**: Tests catch 15% more.
- **History**: Apollo Research's scheming evaluations (Dec 2024) caught frontier models disabling oversight when given a fake chance.

#### Eliciting latent knowledge (2027, theoretical)
- **Why**: Also needs AI debate.
- **Gives**: +15 alignment; 60% fewer misaligned models; tests catch 25% more.
- **Leads to**: Provable corrigibility.
- **History**: Posed as an open problem by ARC (Dec 2021). Unsolved.

#### Provable corrigibility (2028, theoretical)
- **Why**: Also needs Sparse feature dictionaries.
- **Gives**: +20 alignment; 75% fewer misaligned models.
- **History**: Soares et al., "Corrigibility" (2015). Unsolved.

---

## Data

Three roots: **gather** (Web crawler I), **clean** (Quality filters I) and **pay for it** (Licensing deals I). One sealed branch: Synthetic data. All buying of data moves to Operations → AI models; the Synthetic data, dataset and partnership sources there still need these skills.

### Root 1: Web crawler I (2017)
- **Why**: The obvious first step for a lab with no money. **Gives**: data gathered ×1.3.
- **Leads to**: Web crawler II, Code repositories.
#### Web crawler II (2019) — data ×1.6. **Leads to** Web crawler III (2022) — data ×2. Bigger crawls, then everything public.
#### Code repositories (2021) — new
- **Why**: Code turned out to be the most valuable public data there is; a natural side branch of crawling.
- **Gives**: data ×1.15.

### Root 2: Quality filters I (2018)
- **Why**: Junk in, junk out; the cheapest way to get more out of the data you have. **Gives**: data ×1.15.
- **Leads to**: Quality filters II (2021, ×1.35) → Quality filters III (2024, ×1.6); and Data mixing.
#### Data mixing (2023) — new
- **Why**: After filtering, the next question is how much of each kind of data to use. Side branch of filtering. **Gives**: data ×1.2.

### Root 3: Licensing deals I (2018)
- **Why**: The money route to data. Opens Buy a dataset in Operations. **Gives**: data ×1.2.
- **Leads to**: Licensing deals II (2021, ×1.4, opens Data partnerships) → Licensing deals III (2024, ×1.7).

### Sealed branch: Synthetic data — opens when **you own a model of intelligence 30 or more**
- **Opens when, defense**: Generating training data only works when the generator is good. Synthetic data took off in March 2023 when Stanford's Alpaca was trained on text from a GPT-3.5-class model (about 30 in the game); weaker models' data just made students worse.
- Synthetic data pipeline I (2022, ×1.3, opens Generate synthetic data) → II (2024, ×1.8) → III (2026, ×2.5).

---

## Security

Two roots, **keep outsiders out** (Network hardening I) and **catch insiders** (Counterintelligence I), plus one sealed branch.

### Root 1: Network hardening I (2017) — blocks 15% of sabotage.
- **Why**: The basics every company needs. **Leads to** Network hardening II (2020, 30%) → III (2024, 50%), and Bug bounty.
#### Bug bounty (2019) — new: blocks another 5%. Cheap side branch: outsiders find holes before rivals do.

### Root 2: Counterintelligence I (2018) — +10% a month to catch a rival spy.
- **Leads to** Counterintelligence II (2021, +20%) → III (2025, +35%).

### Sealed branch: Weight security — opens when **your best model is smarter than every rival's**
- **Opens when, defense**: Nobody steals the second-best weights. Protecting model weights became a field when labs had something worth taking: Meta's LLaMA weights leaked within a week (March 2023), and RAND's "Securing AI Model Weights" (May 2024) set security levels for frontier labs.
#### Weight security (2024) — new: blocks 15% of sabotage, +10% to catch spies.
- **Leads to** Insider threat program (2025) — new: +15% to catch spies.

---

## Marketing

Marketing exists to make money: it raises **hype** (more people try your models, and investors think you're worth more) and **approval** (50% is average; well-liked labs get fewer government checks, more talent and better prices, and keep their people). Four roots, each the operation itself, one branch that opens after hype campaigns, and one sealed branch. Funding rounds are switched off for now, so fundraising events are how marketing brings in investors' money.

### Root 1: Hype campaigns (2017) — run month-long hype campaigns.
- **Gives**: about +15 hype over a month, more with people on public relations, at a small cost in approval. Each campaign's luck is rolled when it starts: some land, some fall flat.
- **Leads to** Launch events I (2017, hype ×1.3 from campaigns, releases and PR) → Launch events II (2020, ×1.6) → Household name (2024, ×2.2); and Influencer program (2021, ×1.15).
- **History**: the 2023 keynote demos, waitlists and launch livestreams. Hype from launches is still the strongest kind, and releasing a model clearly better than every rival's builds the most of it.

### Opens after Hype campaigns: Smear campaigns (2018) — amplify the worst stories about a rival lab.
- **Gives**: the rival's hype and approval fall (fewer people use their models; the lab closest to superintelligence loses a few days). About a 30% chance it's traced back to you: your approval falls 8 and that lab targets you for six months.
- **Leads to** Opposition research (2019, hits 40% harder) → Astroturfing (2022, harder and harder to trace); and Cutout agencies (2020, harder to trace).
- **Why here**: you learn to work the press for yourself before you learn to work it against someone else.

### Root 2: Image campaigns (2017) — run month-long image campaigns.
- **Gives**: about +10 approval over a month and less government scrutiny.
- **Leads to** Community programs (2019, approval settles 3 points higher) → Transparency reports (2023, +4 more); and Brand storytelling (2021, every campaign 25% stronger).
- **History**: system cards, safety reports and education programs became standard for frontier labs from 2023.

### Root 3: Ad campaigns (2017) — advertise one released model for a month.
- **Gives**: that model gets about 30% more users while it runs, and a little hype.
- **Leads to** Search ads (2018, 8% more demand for every model) → Referral program (2021, 18%) → Distribution deals (2024, 35%).

### Root 4: Fundraising events (2017) — sell 3% of the company to investors at a dinner.
- **Gives**: a chance (better with fundraisers, hype and approval) that investors buy 3% at your valuation: your best released model or a year of revenue, whichever is bigger, times hype and approval. Every two months.
- **Leads to** Recruiting events (2017, parties where talent sometimes wants to talk) → Career fairs (2020, +15% chance); and Demo days (2019, events raise 50% more).

### Sealed branch: Crisis communications — opens when **one of your models has a public incident**
- **Opens when, defense**: Nobody builds a crisis team before their first crisis. It makes the first incident hurt, which is the point.
- Crisis playbook (2018, incidents cost ×0.8 the approval) → Rapid response team (2022, ×0.6) → Narrative control (2025, ×0.4).

---

## Company expansion

Three roots: **more people per building** (Open-plan offices), **more machines** (Small data centers) and **faster building** (Prefab construction). Building tiers hang off them, and the tiers for buildings you might never build are sealed until you build one.

### Root 1: Open-plan offices (2017) — 25% more desks.
- **Leads to**: Mezzanine floors (2020, 50%) → Campus towers (2024, ×2); Headquarters II → III; Research Lab II → III; Recruiting Office II → III.
- **Why**: Your HQ, labs and data labs are the buildings everyone has, so their upgrades sit in the open tree.

### Root 2: Small data centers (2017) — build data centers on your plots.
- **Leads to**: Medium → Large → Hyperscale → Gigawatt data centers; and Dense racks → Liquid cooling → Immersion cooling.
- **Why**: Server halls and server rooms are one problem (fitting compute), so one tree.

### Root 3: Prefab construction (2018) — build 1.5× faster.
- **Leads to**: Efficient buildings (2021, upkeep ×0.75), Modular construction (2023, 2.5× faster).

### Sealed branches — each opens when **you own that building**
- Alignment Center II → III; Marketing Center II → III; Recruiting Office II → III; Law Office II → III.
- **Opens when, defense**: An upgrade for a building you don't have is clutter. These appear the day you build one.

---

## Law

Two roots, **defend** (Outside counsel) and **stay compliant** (Compliance office), and one sealed branch.

### Root 1: Outside counsel (2017) — +5 at trial.
- **Leads to** In-house legal team (2020, +10) → Litigation powerhouse (2024, +20).

### Root 2: Compliance office (2018) — government cases grow ×0.85 as fast.
- **Leads to** Lobbyists (2021, ×0.7) → Regulatory capture (2025, ×0.5).

### Sealed branch: Lawfare — opens when **you have three people on legal work**
- **Opens when, defense**: Suing rivals takes a legal department, not a lawyer on retainer. The branch opens when you have one.
- Patent portfolio (2019, lets you sue) → Litigation team (2022) → Injunctions (2025).

---

## Finance

Three roots, **earn on cash** (Treasury management), **raise better** (Better pitch deck) and **spend less** (Procurement), and one sealed branch.

### Root 1: Treasury management (2017) — 2% a year on cash. Leads to Investment office (2020, 4%).
### Root 2: Better pitch deck (2017) — investor offers ×1.1. Leads to Financial models (2020, ×1.2).
### Root 3: Procurement (2018) — costs ×0.95. Leads to Lean operations (2021, ×0.9) → Automated back office (2024, ×0.8).

### Sealed branch: Capital markets — opens when **you've raised two funding rounds**
- **Opens when, defense**: Investment banks and sovereign-scale treasuries only deal with companies that have already proven they can raise. Two rounds is that proof.
- Investment bankers (2023, offers ×1.35) → Sovereign-style fund (2024, 6% a year on cash).

---

## Reconnaissance

Three roots, **spy** (Tradecraft I), **poach** (Headhunters) and **pay off** (Discreet payments), and one sealed branch.

### Root 1: Tradecraft I (2017) — spies 10% likelier to succeed. Leads to Tradecraft II (2020) → III (2024).
### Root 2: Headhunters (2018) — poaching 5% likelier. Leads to Exploding offers (2021) → Acqui-hires (2024).
### Root 3: Discreet payments (2018) — failed bribes cost ×0.7. Leads to Offshore accounts (2022, ×0.4).

### Sealed branch: Sabotage — opens when **you have a spy inside a rival lab**
- **Opens when, defense**: You can't sabotage what you can't reach. Once someone is inside, dirty tricks become possible.
- Dirty tricks (2020, lets you sabotage) → Supply-chain attacks (2023).

---

## Layout on screen

The skill's name at the top, then three lanes. Each lane holds small trees side by side, each drawn left to right with lines from a skill to its children, wrapping onto a new line when the screen is narrow. Sealed branches show their first skill as "Sealed" with what opens it; the rest of a sealed tree, and branches that open after another skill, show as "Locked" until they open. Clicking a skill shows what it does, its year, what it needs and what it leads to.
