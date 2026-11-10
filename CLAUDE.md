# Singularity Simulator

A real-time-with-pause strategy game (like Hearts of Iron 4): you run an AI lab from 2017 and try to build an aligned superintelligence. The full design is in `docs/game-design-and-dev-plan.md`, so read it only when a task needs it.

## GitHub

Don't check GitHub for updates before working. When the work is done:

1. `npx tsc --noEmit` and `npm run build` must pass.
2. Commit with a clear message and `git push origin main`.

## Commands

- `npm install`, then `npm run dev` to play locally.
- `npm run build:artifact` builds one self-contained HTML file (`dist-artifact/artifact.html`). Republish it to the existing preview at https://claude.ai/artifact/ALqiB26TGT7u8eS6aU3tuQ rather than making a new link.

## Layout

- `src/engine/`: game rules and state. Pure TypeScript, no UI code. Every action returns a new state.
- `src/content/`: game data (starts, buildings, elite staff, rivals, quotes). Most content changes only touch these files.
- `src/ui/`: React screens and components. `styles.css` holds all styling.
- Staff: employees have one role per job and work in campus buildings. Talent (called elites in code; never say "executives" in the UI) is rare: objectives, poaching and very lucky recruiting; each has five 0–10 stats and takes stock from the pool (`GameState.owners` is the cap table; IPO in Investors). Talent gets pricier as AI use grows (`staffCostMult`, `starCostMult` in the engine; use `roleHireCost`, `roleSalary`, `signingBonus`, `eliteSalary` for any displayed price). Ivan works only at Bastion (founded 2024) and can only be poached, rarely (`ivanChance`).
- Screens: World map, Campus, Skills (`ResearchView.tsx`: nine fields in `algorithms.ts`, earning points from the kinds of work in `FIELD_SOURCES` and from your own AI, which can work on any field at its `AI_APTITUDE`) and Operations. Operations holds AI models, Get data (buying data, from `src/content/datasources.ts`; the Data skill opens sources), Investors (`FundingView.tsx`: a compact section whose Find investment button opens a window), public relations, events and spies, plus sections that come and go with events (`SECTIONS` in `OperationsView.tsx`): the campus card, the university investigation, a federal case, and what your superintelligence can do (`SI_OPS`: sabotage, infiltration, manipulation, science, math, its own chips, and finally consciousness and brain uploading). The bottom bar shows only cash, revenue and the share of people using AI.
- "$10,000 and a Dream" (`bootstrap` in `starts.ts`) starts in December 2017 from nothing: an apartment, no company, no GPUs, no data. Until New Year (`campusCardUntil`) you can steal a GPU rack and datasets from the university (`stealGpus`, `takeUniData`), which starts an investigation a week later (`investigationDay`). Talent can watch it or lay false trails (`caseOp`); at 100% it goes to trial, where lawyers and Law upgrades fight the evidence, and a guilty verdict ends the game. Buying instead goes broke, by design. The company is named when investors make an offer (`incorporate`), and the seed round needs a model smarter than the best public one. Letters can be `printed` (letterhead) or `handwritten` (parchment).
- History: `src/content/history.ts` holds real AI news up to `REAL_END` (2026), with fictional names, plus real AI usage. `src/content/rivals.ts` holds each lab's real model releases; after `REAL_END` the engine extrapolates so one of OpenIntelligence, Moodol or Humane reaches superintelligence in 2027 (the date depends on difficulty). You win by ascending first; you lose if that lab's AI ascends.
- Campus (`HqView.tsx`): your first campus is a 4x3 grid you buy plot by plot; once it's full you buy more campuses (`CAMPUS_SIZES`, `buyCampus`) and switch between them with tabs. There is only one HQ. Buildings in `TIERED` upgrade to tiers II and III once the matching Buildings skill is learned (`unlock` on an algorithm, `hasUnlock`, `upgradeBuilding`). Data centers stand on plots: Small data centers is a skill, and each bigger size is an upgrade with its own skill (`buyFarm`, `upgradeFarm`). Anything but HQ can be moved (`moveBuilding`, 10% of its cost) or torn down (`demolish`; `demolishPreview` lists who gets fired). Law Offices hold lawyers (the `law` task), who help at trial, soften harm and win lawsuits.
- Rivals (Operations → Spies → Operations window): targeted recon (`RECON_TARGETS`: plans, research lab, data centers, talent) stored in `rivalIntel`; offers to their talent (`poachTalent`); tipping off the government with evidence of a 200+ internal model (`tipGovernment`); sabotage (`SABOTAGE_OPS`, needs Dirty tricks) against `rivalSecurity`. Rivals sabotage you monthly once you've released a model (`rivalSabotageMonth`, stopped by `securityDefense`).
- Skills you see: Machine learning, Data and Company expansion (the `buildings` field; names in `FIELD_NAMES`) from the start. The rest open for good when you hire or build what they need (`FIELD_UNLOCK`, `fieldOpen`, `GameState.fieldsOpen`): an alignment researcher, a security specialist, a Marketing Center (also public relations), a lawyer, a financial manager (also investor dinners), a secret operator (the `recon` task, in the Recruiting Office; also spies). Recruiting events need a Recruiting Office or recruiter (`recruitingOpen`). Upgrades whose prerequisites you lack show only "Locked".
- Training protocols (`PROTOCOLS`, `startProtocol`, shown in the post-training window), each unlocked by a skill: more rounds of post-training with shrinking gains (`ROUND_GAINS`, `Model.rounds`), alignment post-training, distillation into a smaller new model, and quantization (`Model.quantized`, 2× users per GPU). Models post-trained with Continual learning grow a little each day they serve or research; Recursive self-improvement (`rsi`, `canSelfImprove`) is what lets a model on ML research grow itself to 1,000,000.
- Talent abilities: each talent can only work at the tasks in `ABILITIES` (`abilitiesOf`, in `elites.ts`); covert jobs need the `recon` ability. Windows that need people (training, post-training, investors, campaigns, events, rival operations, alignment tests) have a `TalentSlot` to put talent on that task.
- The university investigation is switched off (`INVESTIGATION_ON` in the engine); its code is kept for later.
- Bankruptcy: below zero, a 30-day clock (`bankruptDays`, `BANKRUPT_DAYS`) runs; above zero it stops where it is, and resumes if you fall below again.
- Campus zooms and pans like the map (d3-zoom in `Campus.tsx`). The overview cards beside it fold and drag into any order (`SideCards`, layout kept in local storage); each Output line has an info button listing what adds up to it (`outputBreakdown`). Leads from recruiting sit under the campus picture (`Leads` in `Executives.tsx`); there are no leadership titles in the UI for now.
- `src/ui/components/OfficeScene.tsx`: the animated office on the home screen (canvas).
- Skill trees (design and real history in `docs/skill-trees.md`): each field is a page of small trees (`BRANCHES` of three to five skills, drawn left to right in three lanes via `row`). Each upgrade names its `parent`; roots have none, and `requires` adds a skill from another tree. Sealed branches have a `gate` (`gateMet`, `gateText`, `branchOpen`); once met it's kept in `GameState.branchesOpen`, and it only opens the branch's root.

## Rules

- Keep rules in the engine and display in the UI.
- All company and people names are fictional (for example Moodol, not Google).
- The home screen is light; everything in-game is dark.
- Games autosave to local storage (`src/ui/save.ts`). If you change the shape of `GameState`, bump `SAVE_VERSION` in `src/engine/game.ts`. Old saves are upgraded by `upgradeSave` (missing fields come from a fresh game), so a run in progress survives updates; if a change needs more than that, add it to `upgradeSave` rather than dropping saves.
- Reputation: hype, controversy (0–100, bad; it replaced public trust and cuts what investors pay) and government scrutiny. Scrutiny brings a federal agent (`govCase`): harm adds to the case, it drops 2 a day otherwise, the agent leaves after 14 days under 25, and at 100 the government seizes the lab. You can look into the agent and bribe them.
