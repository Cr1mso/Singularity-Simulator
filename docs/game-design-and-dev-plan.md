# Superintelligence Simulator: Game Design & Development Plan

*Working title. Draft v0.1, November 2026.*

---

## 1. The pitch

It's 2017. Infini, the search engine giant, has just published the transformer architecture. You run a tiny AI research lab and you see what it means before almost anyone else does. Over the next decade or so (in game time) you raise money, hire researchers, buy GPUs, ship models, fight off rivals and regulators, and race toward superintelligence.

**You win by building an aligned ASI.** You lose if someone else gets there first, if your own ASI is misaligned, if the government seizes you, or if you go broke.

The central tension is **speed vs. safety vs. survival**. Going fast keeps you ahead of competitors and keeps the money flowing, but it draws government attention and risks a misaligned model. Going slow keeps you safe but risks being beaten or running out of cash.

---

## 2. Core game structure

### 2.1 Time: real-time with pause (Hearts of Iron 4 style)
- **The clock runs continuously, one day at a time**, starting mid-2017. The player can **pause at any moment** and pick from **5 speeds** (from about 1 game day per second up to several weeks per second). A full game runs roughly 2017–2030, ending sooner if someone reaches ASI.
- **You can act at any time, paused or not.** Hiring, buying GPUs, launching campaigns, starting training runs and so on are all available whenever you like. Pausing is how you think; it's never forced.
- **Things take time.** Like HOI4's production and research queues, most actions run over days or months with a progress bar:
  - Training runs take weeks to months. Progress and loss curves update live, and you can cancel or extend them.
  - Hiring takes weeks (recruiting pipelines), and GPU orders have delivery times.
  - Research projects fill **research slots** (more slots from more researchers and compute).
  - Lobbying, PR campaigns, lawsuits and espionage ops are ongoing missions with a duration and a chance of success.
- **Company Focus tree** (like HOI4's National Focus tree): a big strategic tree of company-defining choices, one focus active at a time, each taking ~1–3 months. Examples: "Go Nonprofit", "Partner with a Cloud Giant", "Open-Source Everything", "Safety-First Charter", "Government Contractor", "Move Fast". Branches lock each other out, so each playthrough's company has its own identity. This is a great place for replayability.
- **Economic ticks:** money, compute and stats update daily, but bigger systems tick on a calendar: payroll and loan payments monthly, **earnings reports and stock re-pricing quarterly**, government reviews periodically.
- **Auto-pause options** (like HOI4): pause on training run finished, major event, cash running low, rival model release, government action. The player chooses which.
- **Event pop-ups:** events appear as decision windows (HOI4 / Pandemic-style news cards), auto-pausing the game until you choose.
- **Mobile note:** real-time with pause works fine on phones (Plague Inc-style games prove it), but the UI needs big pause/speed buttons and good auto-pause defaults, since phone sessions get interrupted.

### 2.2 The "AI clock"
The world has a global **AI Progress Era** that advances as the industry's best model improves. Each era unlocks new research, products, events and government behaviour:

| Era | Rough years | Flavor |
|---|---|---|
| 1. Attention | 2017–2018 | Transformers are a research curiosity. Cheap talent, no scrutiny. |
| 2. Scaling | 2019–2021 | Bigger models work better. GPU demand spikes. |
| 3. Chat | 2022–2024 | Public chatbots go mainstream. Revenue and hype explode. Hearings begin. |
| 4. Agents | 2025–2027 | Models do real work. AI economy booms. Regulation and export controls. |
| 5. Automated Research | 2027+ | Models speed up AI research itself. Progress compounds. Government treats labs as national security. |
| 6. Threshold | endgame | Someone is close to ASI. Every decision is high stakes. |

### 2.3 Win condition
- Reach the **ASI capability threshold** with an internal model, then choose to **deploy** it.
- On deployment, the game rolls against your model's **true alignment** (see 3.4). High true alignment = win. Low = misaligned ASI = loss.
- You never see true alignment directly. You see an *estimate* whose accuracy depends on your alignment research. That's the key drama of the ending: "Are we sure enough to press the button?"

### 2.4 Loss conditions
| Loss | Trigger |
|---|---|
| **Beaten to ASI** | A competitor deploys an *aligned* ASI first. |
| **Misaligned ASI (yours)** | You deploy ASI and the alignment roll fails. |
| **Misaligned ASI (anyone's)** | A competitor deploys a misaligned ASI. Everyone loses. Gives players a reason to sabotage reckless rivals or push for regulation. |
| **Seized** | Government Scrutiny hits the maximum and the seizure check fails. |
| **Bankrupt** | You can't make loan payments or payroll for 2 consecutive quarters. |

Suggested extra losses (pick any you like):
- **Ousted by the board.** If you raised too much outside money and your stock tanks, investors replace you. A nice consequence for over-dilution.
- **Catastrophic incident.** A public model causes a major disaster (bio, cyber, financial). Instant shutdown or a huge Scrutiny spike.
- **Talent collapse.** Your researchers quit en masse (e.g. after a safety scandal) and the lab can't function.

---

## 3. Resources and stats

### 3.1 Money
- **Sources:** product revenue (the main one), fundraising events run by marketing, funding rounds (switched off for now, see 3.5), loans, IPO and secondary share sales, government contracts, licensing deals.
- **Spending:** salaries, GPUs/cloud compute, data, marketing, lobbying, bribes, legal fees, security, loan interest.
- **Debt:** loan size is capped by your valuation. Interest rises with risk. Missed payments lead to bankruptcy.

### 3.2 Compute
- **Owned GPUs** (big upfront cost, cheap to run, depreciate as new chips come out) vs. **rented cloud** (no upfront cost, expensive per quarter, can be cut off).
- Compute is allocated (and can be re-allocated at any time) between:
  - **Training** (builds new models)
  - **Inference / public serving** (earns revenue; more users need more compute)
  - **Research experiments** (speeds up the research tree)
  - **Alignment work** (evals, interpretability; boosts alignment and the accuracy of your alignment estimate)
- GPU supply comes from a fictional chipmaker (e.g. **Greenleaf Silicon**). Prices and shortages move with demand, events and export controls.

### 3.3 Staff
Each hire costs a signing bonus plus quarterly salary. Salaries inflate as the industry heats up. Staff have a skill level and **loyalty** (low loyalty = poachable or a spy risk).

| Role | Effect |
|---|---|
| ML Researcher | Increases capability gained per unit of training compute; speeds research tree. |
| Alignment Researcher | Raises true alignment and the accuracy of your alignment estimate. |
| Engineer | Lowers compute costs, improves product quality and uptime. |
| Product/Sales | Increases revenue and market share. |
| PR Agent | Raises public trust; softens bad news. |
| Lobbyist | Lowers Scrutiny; shapes regulation. |
| Lawyer | Defends lawsuits; lowers legal risk. |
| Security Officer | Defends against espionage and sabotage. |
| Spy | Gathers intel on rivals; can steal research or weights; can sabotage. Getting caught is very bad. |

### 3.4 Models
Every model you train has:
- **Capability** (0–100+). What it can do. Drives revenue and stock price. Reaching the ASI threshold ends the race.
- **True Alignment** (hidden). How safe it actually is.
- **Measured Alignment** (visible, with an error bar). Your best guess. Alignment researchers and alignment compute shrink the error bar.
- **Status:** Internal only, Public (deployed as a product), or Open-weights (released freely: big reputation boost and ecosystem growth, but competitors can use it).

Training a new model: choose size (compute budget), duration (weeks or months), and a safety budget percentage. Higher safety budget = slower capability but better alignment.

### 3.5 Reputation stats and marketing
- **Approval rating:** how much the public likes you. 50% is average, about 70% is well liked, about 30% disliked, and it drifts back toward 50% (higher with Image skills). Higher approval means fewer government checks, more talent finding you, easier poaching from rivals, and better prices from investors. Lower approval makes it easier for rival labs to lure your talent away (loyal talent stays more often; a poach is only ever a chance). Incidents, scandals and getting caught lower it; image campaigns, helpful models and some objectives raise it.
- **Hype:** brings new users to your models and raises your valuation. It comes naturally from releasing a model clearly better than everyone else's, and artificially from hype campaigns. It fades, about half in three months.
- **Government Scrutiny:** 0–100. See section 5. Low approval keeps it rising.
- **Marketing operations** (the Marketing Center; each opens with a Marketing skill): hype campaigns (more hype, a little less approval), image campaigns (more approval, less scrutiny), advertising campaigns (more users for one model), smear campaigns (a rival's hype and approval fall; if they trace it back to you, your approval falls and they target you for six months), fundraising events (sell 3% of the company at its valuation) and recruiting events (a chance at talent). Campaigns run a month and are attempts: how well each lands is rolled when it starts.
- **Funding rounds** (seed, Series A and on) are switched off for now (`FUNDING_ROUNDS_ON`), because they made early money too easy. The code stays so they can come back, perhaps as a Marketing skill. A start from nothing still gets one angel check, when it releases a model smarter than anything out there.

### 3.6 Stock price and valuation
- Pre-IPO: a **valuation** from your best released model or a year of revenue, whichever is bigger, times hype and approval.
- Post-IPO: a **stock price** that updates daily, with big moves at quarterly earnings.
- Driven by: revenue and growth, your best public model vs. competitors' best public models, the size of the AI economy, hype, and scandals.
- Valuation sets your **loan limit** and how much cash you get from selling shares.
- **Dilution:** each funding round or share sale reduces your ownership. Below 50%, the board can oust you (optional loss condition).
- **IPO** is a one-time event once you meet revenue/valuation criteria. Big cash injection, but quarterly earnings pressure: missing expectations crashes the stock.

### 3.7 The AI economy
- A global number that grows over the game: a baseline curve plus boosts every time any lab releases a better public model.
- Your revenue = AI economy × your market share. Market share comes from relative model quality, price, marketing and trust.
- Gives a "rising tide" feel: everyone gets richer, but the leader gets the most.

---

## 4. Threats

### 4.1 Competitors (all fictional)
AI-controlled labs, each with a personality that drives their behaviour. They have the same stats as you (capability, alignment, cash, Scrutiny), mostly hidden behind fog of war unless you gather intel.

| Lab | Personality |
|---|---|
| **Infini** | The search giant that invented the transformer. Huge cash and compute, slow and bureaucratic at first, then wakes up. |
| **Helix Social** | Social media giant. Releases open-weights models to commoditize the field. Aggressive talent poaching. |
| **Vantage Labs** | Fast-moving startup backed by a cloud giant. Hype-driven, ships quickly, cuts safety corners. |
| **Meridian AI** | Safety-focused lab. Slow but careful. A potential ally or partner. |
| **Qilin Intelligence** | Foreign, state-backed lab. Immune to your government, uses espionage, gets subsidized compute. |
| **Zephyr Collective** | Open-source community. Can't be sabotaged directly, unpredictable breakthroughs. |

(Names are placeholders. We should run a quick search before launch to make sure none of them is an existing trademark in the tech space.)

### 4.2 Sabotage and espionage
What rivals (and you) can do:
- **Poach** key researchers (counter: salary, loyalty, equity).
- **Steal** research or model weights via spies (counter: security officers).
- **Smear campaigns** to lower Public Trust (counter: PR).
- **Report you to the government** to raise your Scrutiny (counter: lobbying, compliance).
- **Cyberattack / data center sabotage** to destroy compute or delay a training run.
- **Lawsuits** (see 4.4).

Every hostile action has a **detection chance**. Getting caught causes a scandal, Scrutiny and possibly criminal charges.

### 4.3 Bankruptcy
Covered in 3.1 and 2.4. Burn rate and runway are always visible so the player sees it coming.

### 4.4 Legal issues (recommended: yes, but as events, not a full system)
You were unsure whether to include this. My suggestion is to include it lightly, as part of the event system rather than a whole separate mechanic. It adds flavor and a real cost for cutting corners without much extra complexity.
- **Copyright suits** over training data (more likely if you scraped aggressively for cheaper data).
- **Privacy / data protection** fines.
- **Antitrust** if your market share gets very high.
- **Liability** suits after a public model causes harm.
- **Criminal charges** if bribery or espionage is discovered.

Each case: settle (cash), fight (lawyers + time + a win chance), or ignore (risky). Outcomes: fines, injunctions (e.g. must pull a model), or Scrutiny.

### 4.5 Random events
A deck of events, many tied to eras. Examples: chip shortage, breakthrough paper, whistleblower leak, data center fire, model jailbreak goes viral, global recession, export controls, celebrity endorsement, a rival's catastrophic incident (raises Scrutiny for everyone). Events are stored as data files so adding new ones is cheap (see section 9).

---

## 5. Government

### 5.1 Scrutiny
Each lab has a Scrutiny meter (0–100). It rises from: capability (especially near the frontier), incidents, public fear, scandals, rival reports, foreign tensions, and caught bribes. It falls from: lobbying, compliance, safety audits, transparency, public trust, and government contracts.

### 5.2 Regulation stages
The government moves through stages as the industry advances. Each stage adds rules that apply to everyone:

1. **Hands-off.** No rules.
2. **Hearings.** CEOs testify (a mini-event with dialogue choices).
3. **Reporting.** Must report big training runs. Hiding them is possible but risky.
4. **Licensing.** Frontier runs need a licence. Mandatory evals.
5. **Compute caps.** Limits on training size.
6. **Nationalization.** Labs above a threshold may be seized. In this stage high Scrutiny becomes deadly.

Lobbying can slow or speed up these stages, so players can deliberately push regulation to hurt reckless rivals.

### 5.3 Government interactions
- **Lobbying** (legal, slow, reliable).
- **Bribery** (illegal, fast, risky; if caught, huge Scrutiny and criminal charges).
- **Government contracts** (money + lower Scrutiny, but strings attached: the government may demand model access or influence).
- **Voluntary safety commitments** (lower Scrutiny, but they constrain you; breaking them is a scandal).
- **Relocate HQ** to a friendlier jurisdiction (expensive, resets some relationships).

### 5.4 Seizure
When Scrutiny is at the max, the government periodically runs a seizure check, modified by lobbying, public trust and regulation stage. If it fails, the government takes your assets: game over. Optionally, a "near miss" first: an investigation that freezes some assets and gives you a few months of game time to fix things.

---

## 6. Research tree
Two parallel trees, unlocked partly by era:
- **Capabilities:** scaling laws, better data, instruction tuning, human-feedback tuning, reasoning, tool use, agents, long-term memory, automated AI research, recursive self-improvement.
- **Alignment:** evals, red-teaming, interpretability, rule-based training, scalable oversight, AI control, formal verification, "alignment proofs" (late game, needed for a confident win).

Some techs are dual-use. Some unlock new products (chatbot, coding assistant, enterprise agents) which open new revenue streams.

**Automated research** is the key late-game mechanic: once unlocked, your models speed up your own research, so progress compounds. This creates the "takeoff" feeling and makes the end of the race tense.

---

## 7. Game modes

### 7.1 Singleplayer
- **Campaign / Standard game:** you vs. 4–5 AI labs, 2017 start.
- **Difficulty levels:** change rival aggression, government strictness, how hidden alignment is.
- **Scenarios** (later): start in 2022 as a big lab, play as Meridian (safety lab), play as a state-backed lab, "Fast takeoff" mode, etc.
- **Daily/weekly seeded challenge:** everyone plays the same world, leaderboard by score. Cheap to build once the engine is deterministic.

### 7.2 Multiplayer
- **2–6 players** in a shared world, empty slots filled by AI labs.
- **Shared real-time clock** (like HOI4 multiplayer): the host sets the speed; any player can request a pause (with a limited number of pauses per player, or a vote) so nobody can stall the game forever. Event pop-ups don't pause multiplayer; they get a countdown and a default choice instead.
- **Session length:** live games run 1–3 hours at faster speeds. Optional **save and resume** so a group can play over several evenings, like HOI4 campaigns.
- **Async mode (optional, later):** a separate, slower mode for mobile where the clock advances in fixed chunks (e.g. one game month per real day) and players queue orders in between. Only worth building if mobile multiplayer turns out to be popular.
- **Player interaction:** alliances, research sharing, merger offers, joint lobbying, sabotage, espionage, reporting each other to the government.
- **Shared doom:** if anyone deploys a misaligned ASI, *everyone* loses. Creates real cooperation pressure on top of the race.
- **Score** for non-winners (survival, revenue, alignment contributions) so a lost race still feels like a result.

---

## 8. Open questions and suggestions

### 8.1 Legal and platform
- **Fictional companies only.** Keep rivals clearly original. "Infini" is fine as a parody-ish name, but avoid logos, colors or slogans that copy real companies. No real people (CEOs, politicians) by name or likeness.
- **Real countries?** Using real governments (especially "a foreign state-backed lab" from a real country) may cause store-review or regional-sales issues. Suggest fictional nations/blocs, or keep it vague ("a rival superpower").
- **Bribery and espionage content.** Fine for app stores, but probably puts us at a 12+/Teen age rating. Fill out the rating questionnaires (IARC covers Google Play; Apple and Steam have their own) honestly.
- **Trademark search** on the game's name before spending money on branding.
- **Accounts and multiplayer data:** we'll need a privacy policy, GDPR/CCPA basics (data deletion), and Apple's requirement that apps with accounts allow account deletion in-app. Avoid collecting anything from under-13s.
- **Store costs:** Apple Developer $99/year, Google Play $25 once, Steam $100 per game. Stores take 15–30% of sales.
- **Building for iOS needs a Mac** (or a paid cloud build service). Worth knowing early.
- **Business entity:** consider forming an LLC before selling, for liability and taxes. Worth a short chat with an accountant or lawyer.

### 8.2 Design questions to decide later
1. **Monetization:** premium price (simplest, recommended for Steam) vs. free with a one-time "full game" unlock on mobile. I'd avoid loot boxes and energy timers, they bring store-review and reputation headaches.
2. **Alternate win conditions?** e.g. brokering a global pause treaty, or helping a rival align their ASI (a shared win in multiplayer).
3. **How hidden should true alignment be?** Fully hidden is dramatic but can feel random. A visible error bar (recommended) gives players a sense of control.
4. **Tone:** satirical (lighter, funnier event text) vs. serious (tense, thought-provoking). Satire is easier to market and safer legally.
5. **Art style:** a clean "dashboard + news feed" UI with simple illustrations is cheap to build and fits the theme. Character portraits or office visuals would need an artist or AI art.
6. **Game length:** a full 2017–2030 singleplayer run at normal speed should take roughly 4–8 hours (HOI4-like), or should it be shorter for mobile?
7. **Do rival AIs ever cooperate with you** in singleplayer (alliances with Meridian, etc.)?

### 8.3 Agreed for later (not built yet)
- **Coup:** if you own less than 50% of the company, elite staff have a chance to stage a coup and oust you (a way to lose). Ownership is already tracked in `GameState.owners`.
- **Post-training and quantization** for finished models.

---

## 9. Technical plan

### 9.1 Recommended tech stack
One TypeScript codebase that runs everywhere:

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** | One language for game logic, UI, server. AI models are very strong at it. |
| Game engine (logic) | **Plain TypeScript package**, no UI, no framework | Can run in the browser, on a server (multiplayer), and in a command line for automated testing and balancing. |
| UI | **React + Vite**, with a component library (e.g. shadcn/ui or Mantine) and a chart library | This is a management/strategy game: mostly menus, panels, charts and a news feed. Web UI tech is ideal; a game engine like Unity would be overkill. |
| Web hosting | Any static host (Vercel, Netlify, Cloudflare Pages, or itch.io for playtests) | Free or near-free. |
| Steam (Windows/Mac/Linux) | **Electron** + `steamworks.js` | Wraps the web build into a desktop app with achievements, cloud saves and overlay. Most proven path for web games on Steam. |
| iOS + Android | **Capacitor** | Wraps the same web build into native apps for the App Store and Google Play. |
| Multiplayer server | **Node.js + Colyseus** (game rooms) or **Supabase** (accounts, database, saved games) | The server runs the *same* engine package, so there's one source of truth for rules. |
| Saves | Local storage (singleplayer), Steam Cloud, server DB (multiplayer) | |
| Tests | **Vitest** + headless simulations | AI agents can verify their own work without screenshots. |

### 9.2 Architecture rules (important for both porting and token cost)
- **Engine and UI are fully separate, and time advances in fixed ticks.** The engine takes a game state + the player actions issued that tick and returns the state one game day later. The UI just decides how many ticks per second to run (pause = 0). Real-time with pause is still a tick-based simulation under the hood, so it stays easy to test, replay and sync in multiplayer (the server runs the ticks; clients send actions tagged with the tick they happen on). No UI code in the engine, no rules in the UI.
- **Deterministic with a seeded random number generator.** Same seed + same actions = same game. This makes multiplayer, replays, daily challenges and bug reproduction easy.
- **Game state is plain data** (JSON-serializable). Saving, loading and sending over the network are trivial.
- **Content is data, not code.** Events, techs, staff roles, competitor personalities and balance numbers live in JSON/YAML files. Adding content becomes cheap edits instead of programming.
- **Small files, one responsibility each.** AI models work best (and cheapest) when a task touches 1–3 small files.

### 9.3 Development path

**Phase 0: Design (now).** This doc. Next: a short balance sheet of starting numbers (costs, salaries, growth rates). *Output: approved design.*

**Phase 1: Headless engine prototype.** Build the tick-based simulation and the game rules as a TypeScript library with a simple command-line runner. Add basic AI competitors. Run thousands of simulated games automatically to check balance ("does the reckless AI win 90% of the time? Is bankruptcy too easy?"). No graphics. *Output: a game you can "play" in text, plus balance reports.* This is the cheapest place to find out whether the game is fun and balanced.

**Phase 2: Web MVP (singleplayer).** React UI on top of the engine: dashboard, hiring, compute allocation, training runs, research tree, news feed, quarterly report, end screens. Save/load. Deploy to a web link you can play on any device. *Output: playable web game.*

**Phase 3: Content and playtesting.** Fill out events, techs, eras, government stages, rival personalities. Tutorial. Share the web link with friends (or itch.io) and collect feedback. Tune balance. *Output: a fun, complete singleplayer game.*

**Phase 4: Steam release.** Electron wrapper, Steamworks (achievements, cloud saves), settings, store page, trailer and screenshots. Consider **Steam Early Access** at this point to get feedback and wishlists early. *Output: game on Steam.*

**Phase 5: Mobile release.** Capacitor wrapper, touch-friendly layout pass, App Store and Google Play listings, store reviews. *Output: game on iOS and Android.*

**Phase 6: Multiplayer.** Accounts, server running the shared engine, lobbies, live games with save and resume, optional async mode, cross-platform play. *Output: multiplayer on all platforms.*

Why multiplayer last: it's the most expensive and riskiest part, and it only matters if the core game is fun. But because the engine is deterministic and data-driven from Phase 1, adding it later doesn't require a rewrite. If you'd rather lead with multiplayer, it can move ahead of Phase 5.

---

## 10. Keeping AI token usage economical

Since AI models will write all the code, the biggest cost is how much text the models read and write. These habits cut that a lot.

### 10.1 Set up the project so the AI needs less context
- **Keep this doc in the repo** and add a short `CLAUDE.md` (or `AGENTS.md`) of under ~100 lines: what the game is, the folder layout, the architecture rules from 9.2, and how to run tests. Every session reads it automatically, so you never re-explain the project.
- **Keep a `DECISIONS.md` log** of choices made ("we use Colyseus", "real-time with pause, 1 tick = 1 game day"). Stops the AI from re-debating settled questions.
- **Small, focused files and the engine/UI split** (9.2). A task that touches 2 small files costs a fraction of one that needs the whole codebase read.
- **Content in data files.** New events, techs or balance tweaks are tiny edits. You can even make many of them yourself in a text editor, or use the cheapest model.

### 10.2 Work in small, well-defined tasks
- **One feature per session, then start a fresh session.** Long conversations get more expensive with every message because the whole history is re-read. A new session with a clear task is cheaper than a long one.
- **Be specific.** "Add a Lawyer staff role that reduces lawsuit loss chance by 5% per lawyer, data in `content/staff.json`" is far cheaper than "add lawyers" followed by three rounds of corrections.
- **Use plan mode for big features.** Have the AI write a short plan first, approve it, then build. A wrong plan is cheap to fix. Wrong code is not.
- **Batch your feedback.** After playtesting, send one list of 10 issues instead of 10 separate messages.
- **Point to files.** "The bug is in the hiring panel" beats "something's wrong somewhere", which makes the AI search the whole repo.

### 10.3 Pick the right model and effort for the job
- **Strongest model** (e.g. Opus) for architecture, tricky bugs and the core engine.
- **Mid-tier model** (e.g. Sonnet) for most everyday feature work.
- **Cheapest model** (e.g. Haiku) for content writing, renames, small UI tweaks, data entry.
- **Lower reasoning effort** for simple tasks when your tool allows it.

### 10.4 Let the AI check its own work cheaply
- **Automated tests and headless simulations** let the AI confirm a change works by running a command, instead of you describing what you see or the AI taking and reading screenshots (screenshots are expensive).
- **A balance script** that prints a short summary ("Vantage wins 41%, bankruptcy 12%...") lets the AI tune numbers in a loop without you in the middle.

### 10.5 Don't build what you can borrow
- Use existing libraries for UI components, charts, multiplayer rooms, Steam integration and mobile wrapping. Writing these from scratch costs huge numbers of tokens.
- Use asset packs, icon libraries (e.g. Lucide) or image tools for art, rather than having the AI hand-draw SVG art in code.

### 10.6 Avoid expensive habits
- Don't ask the AI to "review the whole codebase" or "rewrite everything" unless truly needed.
- Don't paste huge logs. Paste the relevant error lines.
- Commit working states often (via git) so a bad change can be rolled back instead of debugged for an hour.
- When a session goes off the rails, start a new one with a short summary instead of arguing with it.

---

## 11. Immediate next steps
1. Review this doc and answer the open questions in section 8.2 that you have opinions on (monetization, tone, art style, alternate wins).
2. Create a GitHub repo for the game and connect it here.
3. Phase 1 kickoff: set up the repo with `CLAUDE.md`, the engine package, the content data files and a headless simulation runner.
