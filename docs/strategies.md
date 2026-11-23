# Strategies

Five strategies compete like an extended rock, paper, scissors: each beats two and loses to two. Each strategy has a doctrine (a skill field with its own trees), its own moves and its own way to win. The rules live in `src/engine/strategy.ts`; the settings that answer the design's open questions are in `src/content/doctrines.ts`, and the laws in `src/content/laws.ts`.

| Strategy | Doctrine | Beats | Loses to | Wins by |
|---|---|---|---|---|
| Race | Frontier | Product, Open | Safety, Shadow | Grey goo (Frontier in your charter), or robots taking every lab |
| Safety | Trust and Policy | Race, Shadow | Product, Open | The Treaty, or an aligned AGI ascending under the treaty (story mode) |
| Product | Market | Safety, Open | Race, Shadow | The Buyout: own half of every other lab |
| Shadow | Covert | Race, Product | Safety, Open | Puppet master: kompromat on every other lab for 90 days |
| Open | Commons | Safety, Shadow | Race, Product | The Commons: your open models serve 60% of AI users for 180 days |

## Skills and the charter

Skills are a shared core (Machine learning, Data, Alignment, Security, Business, Company expansion, Science) plus the five doctrines. The old Law, Finance and Reconnaissance fields are gone: their skills moved into Trust and Policy, Market, Covert and Business, and their points with them (`upgradeSave`, version 51).

- Every doctrine skill has a tier (1 to 4). With no charter, tiers 1 and 2 of every doctrine are open at the normal price.
- A charter (`setCharter`, on any doctrine's Skills page) names a main doctrine and an ally (`ALLY_ON`). Both open all four tiers. The other three cost `OFF_CHARTER_COST` (2.5×) and stop at `OFF_CHARTER_TIER` (2).
- Some pairs can't share a charter (`FORBIDDEN_PAIRS`): Safety with Shadow, Safety with Race, Open with Shadow.
- The first charter is free. Changing it takes `CHARTER_CHANGE_DAYS` (90) and costs `CHARTER_CHANGE_APPROVAL` (10) approval; skills you have stay.
- In story mode, the scripted labs have charters too (`RIVAL_CHARTERS`): OpenIntelligence Race then Product from 2023, Humane Safety, Moodol Product, Farseek, Helix and Zephyr Open, Bastion Shadow, Vantage Race, Meridian Product. They shape what each lab sells to and what bills it backs or fights.
- Two new jobs: product managers (Sales and Marketing; Market points) and policy advisers (Law Offices; Trust and Policy points and standing).

Points per field come from (`FIELD_SOURCES`): Business from PR 1, fundraising 0.6, law 0.4, product 0.2; Frontier from ML 0.4 and training 0.6; Trust and Policy from policy 1, law 0.6, alignment 0.5; Market from product 1, fundraising 0.5, PR 0.3; Covert from covert work 1, security 0.2, recruiting 0.2; Commons from ML 0.2, alignment 0.2, plus people using your open models (`communityPoints`). Your own AI can work on any of them at its `AI_APTITUDE`.

## Five markets

People using AI split into five markets (`segmentShares`); each model's share is its pull in each market over everyone's there, weighted by the market's size. Its price per user is the same blend of each market's price.

| Market | Share of AI users | Pull | Price a user a day |
|---|---|---|---|
| Consumers | 60% in 2019 to 35% in 2027 | capped intelligence^2 × features × approval taste × price^-1.5 | the tier price, at most 1.5¢ |
| Developers | 15% | intelligence^2 × (API or open: 1, else 0.3) × (open: 2) × √taste × price^-1.5 | tier × 0.6 |
| Enterprise | 20% to 30% | capped intelligence^2 × features × trust × (certified 1, Enterprise sales 0.4, else 0.15) × price^-0.7 | max(2¢, tier × 2) |
| Government | 0 until a law passes, then up to 10% | certified, Government contracts and standing 40+: capped intelligence × (standing/50)² | max(3¢, tier × 2.5) |
| Frontier | 5% to 20% | intelligence^2.5 × features × taste × price^-0.5 (the old formula) | tier × 1.3 |

- Capped intelligence: up to a need that rises each year (from 2018: consumers 25 + 10 a year, enterprise 30 + 12 a year, government 30 + 10 a year), past it only to the 0.25 power. So a cheaper model that clears the need competes.
- Enterprise trust is (0.3 + tested alignment/100)² (40 before any test) × 0.85 per incident (up to 5).
- Pricing (Market) sets a model's price from ×0.5 to ×2. A price war halves it for 60 days and doubles consumer and developer pull; Freemium gives +40% pull there and 15% less per user; a distribution deal gives +60% consumer pull for 180 days.
- Open weights (Commons) earn nothing (Hosting: half the low price), pull developers ×2 and consumers ×1.3, and set a price floor: a closed model no smarter than the best open one earns only the low price from consumers and developers. An open AGI with The commons puts every closed model at the low price everywhere.

## Government

- Standing (0 to 100, starts at 30) drifts 2% a day to `restingStanding`: 25, + 1.5 per point of policy work (up to 25), + 10 for a kept responsible scaling policy, + 5 per certified released model (up to 15), + 2 per alignment level above 1 (up to 10), − 5 with Crunch culture. Harm takes half its size off standing; traced operations take more. Briefings (`briefGovernment`, Policy office) add 3 + tested alignment/15.
- Certifying a model (`certifyModel`, Third-party audits) needs a test showing 60%+ and opens enterprise and government buyers.
- Bills (`proposeBill`, Lobbying for bills; standing 40) run 90 days and pass if support beats opposition by `BILL_RESISTANCE` (25). The proposer adds standing/100 × (1 + 5% per policy point) a day, doubled in a policy window (after a harm of 8+ or a world event in `WINDOW_EVENTS`). Lobbying (`lobbyBill`) adds 8 × (1 + standing/100) for or against; Regulatory capture doubles it against. Labs a law hurts push back on their own. In story mode, a Safety lab proposes the laws in `STORY_LAW_ORDER` from mid-2023. In Vanilla, every lab sees one Congress (`congress` in `arena.ts`).
- Laws: compute reporting, mandatory evaluations (a 50+ model needs a 60%+ test before release), liability for harm ($50,000 a point of harm, more for bigger companies), model licensing (training once your best is 50+ without standing 40 is harm 12), data privacy (getting data ×1.5, scraping and researchers on data ×0.7), the open weights ban (60+ models; Market or Trust can propose it), and the international treaty (after licensing; unlicensed labs at 100+ gain 0.5 scrutiny a day).
- A federal case that runs out now leaves scrutiny at half (`caseEnded`) instead of 0. A bribe still wipes it, but only a lab with Covert in its charter will try.

## Evidence and operations between labs

Evidence lasts a year (`EVIDENCE_DAYS`). It comes from digging up dirt, whistleblowers at reckless labs, catching an insider, and operations that are caught or traced. Passing it to the government (`tipLab`) raises the target's scrutiny (a scripted lab loses time and standing), times `tipPower`: standing/50 (0.5 to 2), ×2 with Revolving door, ×2.5 with Leak to the government. Scripted labs use the evidence they hold on you, 30% a month.

Operations against another lab (`CONTACT_OPS`, Operations → Other labs) work on scripted labs and on Vanilla labs, where they arrive as messages the world delivers at the end of the day (`LabMsg`, `receiveMsg`): scout, dig up dirt, plant an insider (+45% on later operations), steal research (45% of their ML points), steal data (60% of theirs), weight theft (95 to 100% of their best model; Honeypot weights gives a half-strength decoy and leaves evidence), poison a training run (45% weaker, sometimes misaligned; a scripted lab loses 90 days), hack their servers (50% of their users; a scripted leader loses 25 days), and kompromat (20 evidence: they pay you 6% of their value). Odds: `covertChance` (+15 points, `COVERT_CHANCE_BONUS`, up to 97%) + insider − their security/4 (and their security/2 again for weights). Covert operations cost half (`COVERT_OP_COST_MULT`) and have half the cooldown (`COVERT_COOLDOWN_MULT`), and with no covert talent your secret operators go instead, as a skill-6 talent (`canCovert`, `OPERATOR_COVERT_SKILL`). Caught: approval and standing fall, harm, and they hold evidence. Traced after a success: `traceChance` (half the listed trace, then Cutout agencies −30 points, Deep cover a 27th). Covert skills cost a quarter of the usual points and do three times as much (`COVERT_COST_MULT`, `COVERT_POWER` in `algorithms.ts`: added bonuses triple, cuts like `bribeShield` are cubed), and anyone can learn them at any tier with no off-charter extra cost.

Product moves on other labs: buy 5% of a lab at 1.2× its value (Hostile takeover), or buy a lab worth under a fifth of you at 1.5× (Acquisitions): it's out of the race.

## Victories

Checked every day (`victoryDay`):

- The Treaty: you proposed the treaty, it has been law for 180 days, and your standing is at least 60 and the highest of any lab.
- The Buyout: you own half or more of every other lab still in the race.
- Puppet master: kompromat (and 20 evidence) on every other lab at once, for 90 days in a row.
- The Commons: Commons is your main doctrine and your open models serve 60% of all AI users, for 180 days in a row.
- Grey goo needs Frontier in your charter; the virus needs Covert (`VIRUS_ON`); the upload costs half for a Commons lab; AGI manipulation, infiltration and sabotage also show for a Covert lab with an aligned AGI.
- In story mode, ascending wins only under the treaty with Provable corrigibility (`ASCENSION_NEEDS_TREATY`); otherwise an aligned model stops at 1,000,000 and you win another way.

## AI labs

In Vanilla each AI lab plays one of five strategy styles (`src/content/botStyles.ts`), dealt out so five labs get one each: Race (Frontier + Market), Product (Market + Trust), Safety (Trust + Commons), Shadow (Covert + Frontier) and Open (Commons + Market). Each adopts its charter on day one, researches its doctrine first, and makes its doctrine's moves in `strategyMoves` (`bot.ts`): certify, brief, propose and lobby (Safety); set prices, price wars, deals, stakes, acquisitions and the open weights ban (Product); scouting, theft, poisoning and kompromat on the leader (Shadow); open releases, datasets and papers (Open). Every bot passes on evidence of 15+, lobbies against bills that hurt it, and briefs for a licence when licensing is law.
