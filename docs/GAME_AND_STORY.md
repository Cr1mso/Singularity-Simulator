# Singulator — game, story, and open decisions

Status: working team reference, 23 November 2026. Copied into the merged game (Singulator2) from the map project (`Singulator/map-prototype/docs`) and updated for the merge: see **The merged game (Singulator2)** and **Naming conflicts** below. This is a record of the supplied conversations, not a complete game design. It distinguishes the user's direction from assistant proposals and from what the code actually implements.

## Read this first

Singulator is a playful alternate-Earth game about a small circle of tech founders competing to build advanced AI. The player is an original founder who already knows the others and has recently sold an earlier company. Several rival labs begin around early 2017 with approximately comparable resources: a modest lab or garage, a small team, and a few million dollars.

The creator wants the game to be enjoyable and sometimes unserious while encouraging people to learn properly about AGI, alignment, and the singularity. Building powerful AI and achieving a good outcome for humanity should matter to the premise. The precise way those goals become mechanics, victory conditions, and educational content has **not been explained or finalized**.

Since 23 November 2026 the map lives inside the existing game, Singularity Simulator (this repository, formerly `singulator113`), which already has a full AI-lab strategy loop. The game's own design is in [game-design-and-dev-plan.md](game-design-and-dev-plan.md) and CLAUDE.md. Where the game and the earlier chat disagree, both are listed below; nothing was silently picked.

## Sources and how to interpret them

| Source | What it establishes |
| --- | --- |
| Current map conversation | Visual direction, all buildings clickable, districts, covert institutions, future map events, browser controls, approved asset-pack approach, and the earlier target of 60 buildings. |
| Later map direction (Codex, then Claude Code) | A bigger, more crowded map (the user picked about 300 buildings); more variation in repeated buildings through colour and small changes; a Bay Area overview like the older game's world map, with **areas instead of campuses**; clicking San Francisco or Santa Clara opens a small section of that city for companies and labs. The user also asked whether we can build our own renderer to make new buildings. |
| Current conversation's story paragraph | Insider player, alternate Earth, early 2017, small competing labs with similar resources, playful tone with serious themes. |
| Supplied PDF, User 3, pp. 11–12 | Art/personality focus, illustrated opening, competition toward superintelligence, later history affected by player actions, older game's existence. |
| PDF, User 4, pp. 18–21 | Revisited eight-scene opening, explicit insider-player correction, roughly equal lab starts, GreenCore as supplier rather than competitor, undecided Melon timing, Donal Tump and Eepy Jole. |
| PDF, Assistant 4, pp. 22–25 | Proposed January 2017 date, ninth reunion scene, sample factions, $3M/three-employee example, and political roles. These are proposals rather than automatically settled rules. |
| PDF, User 5 / Assistant 5, pp. 26–27 | Short premise subsequently used in this map conversation. |
| Current source code | The implemented map only. Temporary names and descriptions in code do not settle game canon. |

Original PDF: Singulator_Full_Chat_Transcript.pdf in Mo's Downloads folder (not in the repository). A page-marked text extraction is in [sources/earlier-chat-extracted.txt](sources/earlier-chat-extracted.txt). The PDF says it contains 11 messages and does not embed the original image panels or interface citations. Its historical assistant answers have not been independently fact-checked for this handoff; use them as creative background, not a verified history source.

The earlier game mentioned in the PDF is the ancestor of this repository (Singularity Simulator). Its mechanics are documented in CLAUDE.md and docs/; the map and story work does not change them.

## Confirmed creative direction

- Alternate Earth inspired by the real technology and AI world, with fictional names and references rather than a literal historical replay.
- An original player character inside the founder friend group, not a real famous person and not a stranger arriving late.
- Several small rival labs with roughly similar starting resources. Exact equality, numbers, and balance formulas are unspecified.
- Early 2017 is the current broad setting. An exact day or month is not locked.
- Other prominent people can be suppliers, investors, scientists, political figures, news personalities, or atmospheric characters instead of competitors.
- Humor, eccentric personalities, and relationships should coexist with AGI, alignment, politics, secrecy, competition, and government attention.
- The opening should communicate who knows whom and how the world reached this point through memorable images and short text.
- Events after the opening should be affected by player decisions rather than simply replaying known history.
- The creator focuses especially on visual identity, atmosphere, and personality. Other collaborators also work on gameplay and features. Responsibilities beyond that are not formally assigned.

## What playing the game is currently understood to mean

At the concept level, the player starts an AI lab, competes with other labs, and pursues increasingly capable AI or superintelligence. The game should expose meaningful questions about alignment and outcomes for humanity. The city is intended to be an interactive setting where institutions, businesses, laboratories, and later events have physical places.

**Update, 23 November 2026.** This section was written for the map prototype, before the merge. The game in this repository (Singularity Simulator) already has a full real-time-with-pause loop: research and skill trees, training and releasing models, money and investors, staff, GPUs from GreenCore, rival labs with their real release histories, approval and government scrutiny, Twiddle, endings, saves (see CLAUDE.md and docs/). The table below is now only a record of what the *earlier chat* left open; where the game already answers a row, its answer is the game's current behaviour, not a decision taken in the chat. Where the game and the chat disagree, see **Conflicts between the story and the mechanics** below.

What the earlier chat left open:

| Subject | What is known | What is missing |
| --- | --- | --- |
| Research | AI labs pursue advanced intelligence. | Research actions, projects, prerequisite tree, progress model, cost, failure, and completion rules. |
| Alignment | A core motivation and serious theme. | How alignment is represented, tested, improved, misunderstood, or connected to outcomes. No agreed alignment score or probability model. |
| Money | A few million dollars at the start; similar lab resources. | Exact cash, revenue, expenses, investment terms, insolvency, and financial pacing. |
| Staff | A small initial team. | Exact count, roles, hiring, personality stats, morale, salaries, or departures. |
| Compute | GreenCore is intended to sell GPUs or serve a compute-supplier function. | Hardware inventory, purchase flow, performance, availability, maintenance, energy, or cloud rules. |
| Rival labs | A limited competitive set with comparable starting strength. | Final roster, rival behavior, cooperation rules, catch-up balance, and whether any are playable alternatives. |
| Relationships | Existing friendships, prior deals, rivalry, and alliances matter narratively. | Relationship variables, dialogue system, recruitment, diplomacy, deals, or betrayal triggers. |
| Politics | Civic institutions and political figures belong in the world. | Elections, regulation, procurement, hearings, public opinion, and their effects. |
| Intelligence services | Ordinary-looking offices can later reveal their roles. | Discovery conditions, legal authority in the fiction, intervention triggers, consequences, and player responses. |
| Map | All buildings can be clicked; key places need recognition; events can happen on the map. | What most buildings allow beyond inspection, ownership rules, expansion, interior views, or travel costs. |
| Winning | Competition toward superintelligence; creator wants aligned AGI and good outcomes. | Exact win/loss states, whether coming first is necessary, endings, scoring, and post-AGI play. |
| Time | Opening around early 2017. | Calendar progression, session length, pause policy, campaign duration. |
| Education | Encourage proper learning about the topic through a fun game. | Reviewed learning goals, reading links, scientific review process, and how fiction is separated from evidence. |
| Save/network | Browser play is required for this map. | Campaign saves, persistence, multiplayer, backend, accounts, sharing, and deployment. (The game autosaves locally; the desktop app keeps saves in %APPDATA%\Singulator; Settings can export and import a save file.) |

The PDF assistant suggested decisions such as prioritizing capabilities versus safety, taking investment with conditions, cooperating with rivals, and facing backlash. These are **design suggestions**, not implemented or approved rule systems.

## Story before gameplay

The PDF explored an eight-image opening, which the user repeated and wanted summarized. Its exact script, duration, captions, and final selection remain unfinished.

| Proposed scene | Story purpose | Status |
| --- | --- | --- |
| Rival internet businesses, around 1999–2000 | Establish Melon, Peter, and Max as people with shared history and competing visions. | Opening concept discussed. Fictional companies and exact sequence still needed. |
| Company sale, around 2002 | Explain wealth, credibility, and the network of former colleagues. | Opening concept discussed. Do not assume the player literally worked at real PayPal. |
| Diverging empires, 2003–2010 | Show people branching into rockets, networks, data, and computing. | Opening concept discussed; scope may need compression. |
| Deep-learning breakthrough, around 2012 | Make the AI opportunity visible through a memorable research moment. | Opening concept discussed; historical depiction needs source review before final art. |
| Major companies awaken, 2013–2014 | Show institutions recruiting researchers and acquiring labs. | Opening concept discussed. |
| AI alliance, around 2015 | Establish a group with a shared mission before later tensions. | Opening concept discussed; final fictional membership and organization name not locked. |
| Go match, 2016 | Convey a public moment of surprise at AI capability. | Opening concept discussed. |
| Delivery of a powerful AI computer, 2016 | Show compute becoming tangible; the user specifically liked the DGX-1-inspired moment. | Strong visual interest expressed. Final image and wording still needed. |
| Reunion / next frontier, late 2016 | Place the player visibly among old friends before new labs begin. | Additional ninth scene suggested by the assistant, not explicitly finalized. |

A later assistant suggested placing the player in a historical group photograph. This is a proposal. The user established that the player belongs to the friend group and sold a previous company, but did not establish exactly which company, its sale price, or the player's role in every historical scene.

The explanation for why powerful founders now start modest AI labs remains incomplete. An assistant proposed that the labs' starting budgets are comparable even if personal fortunes differ. That is a possible explanation, not a locked funding rule.

## Characters and organizations

### Names explicitly supplied by the user

| Inspiration | Fictional name | What is settled / unresolved |
| --- | --- | --- |
| Sam Altman | Ram Shiftman | Name confirmed. Final lab, personality, stats, and start-state relationships not finalized. |
| Elon Musk | Melon Eusk | Name confirmed. Whether he starts as an independent faction or joins later was explicitly left open. |
| Dario Amodei | Mario Amudhini | Name confirmed. Whether he is initially a team member or independent lab leader is not resolved in the newer brief. |
| Donald Trump | Donal Tump | Requested political character in PDF User 4. Exact timeline and gameplay powers not settled. |
| Joe Biden | Eepy Jole | Requested political character in PDF User 4. Exact timeline and gameplay powers not settled. |

### Working names and roles proposed in the PDF

These were introduced in assistant drafts. Repetition in a quoted draft is not blanket approval of every detail.

| Inspiration | Proposed fictional name | Proposed role |
| --- | --- | --- |
| Demis Hassabis | Demos Hassabis | Scientist-founder / potential rival |
| Mark Zuckerberg | Mark Zuckenberg | Platform founder / potential rival |
| Peter Thiel | Peter Veil | Investor and political/business connector |
| Jensen Huang | Jinsen Hwang | Hardware supplier |
| Geoffrey Hinton | Professor Geoffrey Hint | Scientist, mentor, commentator |
| Ilya Sutskever | Ilya Sutsikov | Research leader |
| Max Levchin | Max Levin | Earlier payment-company history |
| Reid Hoffman | Reed Hoffmann | Founder-network and investment connections |
| David Sacks | David Stacks | Business and political connections |
| Larry Page | Larry Pages | Search-company background |
| Sergey Brin | Sergei Brinn | Search-company background |
| Greg Brockman | Greg Rockman | Engineering leader |
| Yann LeCun | Yann LeKun | Research leader |
| Alex Krizhevsky | Alex Krizov | Deep-learning opening scene |
| Paul Graham | Paul Gram | Startup-network background |
| Original character | Director Voss | Assistant-proposed fictional government official |

The PDF first listed a broader real-world cast, including Satya Nadella, Daniela Amodei, and others, then narrowed it. No final supporting cast, fictional names for every person, portraits, dialogue, character arcs, or stats have been supplied. Personality descriptions in assistant drafts are fictionalization proposals, not claims about real individuals.

Organization working names in the PDF include OpenMind, DeepThought, FaceWorld AI, GreenCore, and Veil Capital. **GreenCore as an NVIDIA-inspired supplier rather than a competing faction was explicitly stated by the user.** The final faction count and the other organization names still need a team decision.

The San Francisco section contains Foundry Lab, OpenMind Lab, and Northstar Lab as three modest research locations, and Santa Clara has an empty "Valley Research Park" lab site. These are implementation placeholders for layout. Northstar has not been assigned to Mario or another confirmed founder. Having these lab sites does not establish how many factions the finished game has.

GreenCore Campus is placed in Santa Clara (where the real company that inspired it is). That is a map placement, not a new rule; GreenCore's role as a supplier is the part the user confirmed. Mayfield University and the Addison Avenue Garage in Santa Clara are scenery placeholders with no confirmed story role.

## Map and visual direction

Confirmed map requirements:

- Browser-based, mouse pan and zoom, readable isometric buildings.
- Every building selectable; important known locations identifiable without excessive colors.
- Natural daylight and restrained material colors.
- San Francisco influence: a compact city, varied homes, greenery, civic institutions, commerce, labs, and waterfront.
- Civic places including court, town hall, monuments/statues, possible state assembly representation, and a military presence.
- Covert federal/intelligence offices should look ordinary until revealed.
- Space and data structure for vehicles, pedestrians, and later events such as government arrival at or seizure of a lab.
- Earlier requested size: 60 buildings. Latest direction: a bigger, more crowded map (about 300 buildings) and more variety between repeated buildings.
- A Bay Area overview map in the style of the older game's world map, with areas (counties) instead of lab campuses. San Francisco and Santa Clara open into city sections where companies and labs will be. Which other areas open later, and what areas mean in play, is not decided.

The approved production approach is to assemble finished licensed American Blocks assets. The user rejected further generated-townhouse work, approved a sampler block, asked for greater density, then purchased and extracted version 1.2.

Earlier individual-building approval and six-representative-building approval workflows are superseded. The user approved assembling the full city after the playable block passed. Do not resume the discarded generative-art workflow without a new user request.

Variation comes from recolouring the purchased sprites (allowed by the license). Our own building renderer **exists** (`tools/renderer`, see [MAP_GUIDE.md](MAP_GUIDE.md)) and drew the nine custom landmarks in the city sections.

## What exists now and what does not

Updated 23 November 2026, for the merged game. "Completed" means it is in the game and tested; "prototype" means it works but is a draft or placeholder; "undecided" means a design decision is missing.

| Area | Status | Notes |
| --- | --- | --- |
| The strategy game itself (research, models, money, staff, GPUs, rivals, approval, scrutiny, endings) | Completed (existing game) | CLAUDE.md and docs/ describe it. Not changed by the map and story work. |
| Saves | Completed | Autosave in local storage; desktop app: %APPDATA%\Singulator; export and import in Settings. |
| Windows desktop app | Completed | `Builds\Singulator\Singulator.exe` (Electron); README in that folder; docs/DESKTOP.md. |
| Bay Area map (10 areas, 2 open) and the San Francisco and Santa Clara sections | Completed | 297 and 241 clickable buildings, districts, cars, people, colour variants; docs/MAP_GUIDE.md. |
| Labs in city buildings | Prototype | Which building is whose is provisional (`labSites.ts`). |
| Our own building renderer and nine custom landmarks | Completed (tool); landmarks are drafts | `tools/renderer`. |
| Cast portraits and cutscene figures | Completed (style); individual looks are drafts | `src/content/cast.ts`, `/dev/people.html`. |
| The opening, "Before the Race" (9 scenes) | Prototype (draft) | Edited in `Game development/Singulator sourcesnew`; gallery in its `previews/`. Two story variants kept for review only. |
| Era and event cutscenes | Completed (existing game) | The garage and agent scenes now use the cast figures. |
| Map events (a government visit or seizure on the city map), secret offices revealing themselves, interiors | Undecided | The city has event attachment points (`eventSites`) but no event system. |
| Areas beyond San Francisco and Santa Clara, and what areas mean in play | Undecided | |

Temporary adaptations that remain: each city section is a fictional street grid inspired by the real place; roads and terrain are flat; the civic monument is simple geometry; pack buildings stand in for institutions that have no custom art yet.

### Conflicts between the story and the mechanics

Recorded, not resolved; the game's behaviour was left as it is.

- **Starting resources.** The user's premise (earlier chat, User 4): several labs start from roughly the same line, "a small building or a garage and couple million dollars". The game's story starts give rival labs their real history and size (Moodol and OpenIntelligence are large incumbents in 2017); only Vanilla mode starts everyone equal.
- **Who the player is.** The user's premise: one of the friend group who "just sold your last company". The game's starts each have their own backstory (for example "$10,000 and a Dream": a PhD dropout with no company). The opening therefore never says which company the player sold.
- **Start date.** The user had not decided between 2016 and 2017; the game's starts begin on different dates in 2017.
- **When Melon (Melon Eusk) has his own lab.** Undecided in the chat; in the game his lab (Vantage Labs) appears in 2023, as in real history.
- **GreenCore.** The user said GreenCore is a supplier, not a faction: true in the game (it sells GPUs and is a landmark, not a rival).

## Decisions that changed or conflict

| Earlier idea | Newer direction / remaining question |
| --- | --- |
| Player arrives as a newcomer competing against giant incumbents. | Superseded: the player is an insider; competitive labs start approximately comparable. |
| September 2016 start. | Current broad setting is early 2017. January 2017 was an assistant recommendation, not a fully specified calendar. |
| Seven eras playable from the 1990s to 2026. | Earlier historical framing; later request uses illustrated prehistory and starts lab gameplay around 2017. |
| Every famous organization is a faction. | Superseded: a limited competitive set; others supply functions or atmosphere. |
| $3M and exactly three starting employees. | Example numbers from an assistant. User confirmed only a few million and a small team. |
| Ram and Melon must start together; Mario must be an employee. | Earlier assistant guidance. Melon's entry timing is explicitly undecided; the final roster remains open. |
| Generated pixel buildings reviewed one by one. | Superseded by purchased American Blocks and assembled-map review. |
| 40–60 buildings. | Then 60; then a bigger, more crowded map (about 300 chosen). Now 297 in San Francisco plus 238 in Santa Clara. |
| One flat city map. | Superseded: a Bay Area overview with areas; San Francisco and Santa Clara open into city sections. |
| Brief says labs may share fairly similar starts; some old faction drafts gave corporate rivals abundant resources. | Use similar competitive starting resources as current direction; final balance explanation still missing. |

## Questions the team still needs to answer

These are missing decisions, not proposed answers.

1. What does the player do in the first five minutes, and what decision repeats during a normal session?
2. What precisely counts as winning, losing, achieving AGI, or achieving aligned superintelligence?
3. How will research capability and safety be represented without presenting a fictional score as established science?
4. Which founders lead the starting factions, and when do Melon and Mario enter the competitive roster?
5. What are the initial budget, team, hardware, and premises, and how does progress change them?
6. What actions exist at each map location? Which ordinary buildings remain atmosphere, and which gain mechanics?
7. What triggers government attention, covert-office reveals, lab seizures, political events, and public reaction?
8. Which opening scenes are final, how many are needed, and how is the player's earlier history shown?
9. Which elements of the earlier Singularity-Game should be retained? That requires a separate code/design review with the feature team.
10. What is the smallest complete playable slice after the map, and who owns its design, code, art, and review?
11. What should be saved, shared, or networked, and where will the game run beyond this local browser?
12. What naming, factual-review, educational-content, and contributor-review process will the team use?
13. What do Bay Area areas mean in play — just places to visit, places to open offices or labs, regions with their own politics? Which areas open after San Francisco and Santa Clara, and in what order?
14. Do we want custom landmark art (our own renderer, kit-bashing, or a commissioned artist), and for which buildings first?

When a collaborator resolves a question, record the decision and its source here. Do not convert an assistant suggestion or a convenient implementation placeholder into canon without that decision.



## The merged game (Singulator2)

What the merge added. All of it is display and navigation; no new rules.

- **Bay Area tab** (`src/ui/city/BayView.tsx`): the paper map of the ten counties. San Francisco and Santa Clara open into the pixel-art city sections (`CityScene.tsx`). Every building can be clicked and has a details card. Labs sit in buildings (below), and their cards link to your campus or to the rival's page. See [MAP_GUIDE.md](MAP_GUIDE.md).
- **Our own building renderer** (`tools/renderer`, also in `Singulator/renderer`): nine custom landmarks in the pack's style (your starter lab, five rival-lab buildings, GreenCore HQ, City Hall, Mayfield University's main hall).
- **Characters** (`src/content/cast.ts`, `src/ui/people/`): one pixel style and palette. 32x32 portraits on the phone (Twiddle, Messages), talent cards and your profile, and full figures for cutscenes. Gallery: `/dev/people.html` on the dev server.
- **The illustrated opening**, "Before the Race" (`src/ui/cinema/opening/`, generated from `Game development/Singulator sourcesnew`; `story.ts`): nine scenes. It plays once when a new story game starts (after the briefing, before Era I; never in Vanilla) and stays in the Chronicle.

### Placeholders and provisional choices made in the merge

These are implementation choices made to keep the work moving, not canon. Each is one place in the code to change.

| Choice | Where | Why it is provisional |
| --- | --- | --- |
| The Bay Area is its own tab next to the World map, not a zoom level of the globe. | `GameScreen.tsx` | Cleaner than nesting a second map inside GlobeMap; it can become a zoom level later. |
| Your lab is Foundry Lab in San Francisco for every story start. "$10,000 and a Dream" gets the Addison Avenue garage in Santa Clara. | `src/content/city/labSites.ts` | Which city and building the player starts in is not decided. |
| OpenIntelligence takes the map's "OpenMind Lab" site, Humane "Northstar Lab", Moodol a new Shoreline Campus, Vantage Valley Research Park, and Bastion a new Page Mill Annex. A rival's name shows only once that lab exists on the game date. | `labSites.ts`, `occupants.ts` | The map placeholders and the game's labs were never reconciled. Helix, Meridian, Zephyr and Farseek have no Bay Area building (their HQs are elsewhere). |
| Since 23 November 2026 the whole game shows the user-confirmed names: Ram Shiftman (was Stan Alan), Melon Eusk (was Leon Rusk), Mario Amudhini (was Dorian Amsel), Donal Tump (was President Duck), Eepy Jole (was President Coffee), and GreenCore (was Envy Solutions). Internal ids (`stan`, `leon`, `dorian`, `duck`, `coffee`, `ENVY`, `envy`) are unchanged, so saves load; text already stored in an old save (old twids, news) keeps the old names. | `src/content/*`, `src/engine/game.ts` strings | Confirmed names, applied consistently. |
| Where the chat only had an assistant's proposal, the game keeps its own name: Ivan Sevinchi (proposed: Ilya Sutsikov), OpenIntelligence (proposed: OpenMind), Moodol (proposed: DeepThought), Helix (proposed: FaceWorld). | `storyName`, `ORGS` in `cast.ts` | Open: the team may still pick the proposals. |
| The opening's 2002 photo includes you. Scene 9 (the reunion) is shown, and its caption says "proposed scene". No caption says which company you sold. | `story.ts` | The PDF left open the player's earlier company and role in each scene. |
| "Alex Carp", a parody name for a reference photo that had no parody name yet, marked `new` in the cast. | `cast.ts` | Needs approval, a new name, or removal. |
| The purchased American Blocks PNGs are not in git; `npm run setup:assets` copies them in. | `scripts/setup-assets.mjs`, `.gitignore` | Keeps the pack out of the repository, even if the repository is ever made public. |

### Naming: confirmed names applied, proposals still open

PDF names marked "user" were confirmed by the user; since 23 November 2026 the game shows them (the "Game" column is the old game name they replaced). Every other PDF name is an assistant proposal, and for those the game keeps its existing name until the team decides.

| Inspired by | Earlier chat (PDF) | Game (singulator113) | Notes |
| --- | --- | --- | --- |
| Sam Altman | Ram Shiftman (user) | Stan Alan | Twiddle, texts, OpenIntelligence's founder |
| Elon Musk | Melon Eusk (user) | Leon Rusk | Twiddle; founder of Vantage Labs in the game |
| Dario Amodei | Mario Amudhini (user) | Dorian Amsel | Humane's founder in the game |
| Donald Trump | Donal Tump (user) | President Duck | |
| Joe Biden | Eepy Jole (user) | President Coffee | |
| Ilya Sutskever | Ilya Sutsikov | Ivan Sevinchi | Bastion's founder and rare talent in the game |
| OpenAI | OpenMind | OpenIntelligence | Map placeholder: "OpenMind Lab" |
| NVIDIA | GreenCore (role confirmed by the user) | Envy Solutions | The city shows "GreenCore Campus"; the world map, chips and news say Envy |
| Google and DeepMind | a search company plus DeepThought | Moodol (one company) | |
| Meta | FaceWorld AI | Helix Social AI | |
| Anthropic | (Mario's lab, undecided) | Humane | |
| xAI | (Melon's later lab, undecided) | Vantage Labs | |
| SSI, Mistral, others | — | Bastion, Meridian, Zephyr, Farseek | Game only |
| The player | An insider founder who has just sold a company (user) | Depends on the start (for example a PhD dropout with $10,000) | |

Game-only voices with no PDF counterpart: Eleazar Yudin, Garth Marken, rooz, Jonas Lyke, Daniel Kovac, Leo Aschen, Miles Brannock, Rosa Lindqvist, Carolyne, Grampa, and the talent list (`elites.ts`).

### New open questions from the merge

15. ~~Which naming set wins?~~ Resolved for the user-confirmed names (Ram Shiftman, Melon Eusk, Mario Amudhini, Donal Tump, Eepy Jole, GreenCore). Still open for the assistant's proposals (Ilya Sutsikov, OpenMind, DeepThought, FaceWorld): the game keeps Ivan Sevinchi, OpenIntelligence, Moodol and Helix.
16. The player's backstory: the PDF's insider founder, or each start's own story in `starts.ts`? Should the opening play for every story start, or only some?
17. Do rival labs start in 2017 as small, comparable labs (the PDF premise), or as the historical incumbents with real release dates (the game now)? This is the biggest design gap between the two.
18. Which building belongs to which lab (lab sites above)? Should a rival's building show its name before that lab is founded?
19. The opening: the final scene list and captions; whether you appear in the 2002 photo; whether scene 9 stays; whether it plays before or after the start briefing; and its length (about a minute; Skip and Esc work).
20. When Melon joins (unchanged from the earlier list), and whether he has his own lab from the start.
21. Keep, rename or drop "Alex Carp"?
22. Which custom buildings next (renderer), and do we want night versions?
23. Talent is switched off in the game (`TALENT_ON`), so talent cards with portraits are rarely seen. Should named cast members become talent when it comes back?
