import { useState } from "react";
import { TALENT_ON } from "../../content/elites";
import { TalentSlot } from "../components/TalentSlot";
import { ROUNDS } from "../../content/funding";
import { IPO_DAYS, IPO_STAKE } from "../../content/funding";
import { iqText,
  acceptOffer,
  bestModel,
  currentOffer,
  founderStake,
  growPool,
  ipoChecks,
  ipoOffer,
  pctText,
  startIpo,
  whyNotAcceptOffer,
  whyNotGrowPool,
  whyNotIpo,
  roundNeed,
  incorporate,
  companyValuation,
  FUNDING_ROUNDS_ON,
  IPO_ON,
  totalRaised,
  whyNotIncorporate,
  type GameState,
  type Owner,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

const KIND: Record<Owner["kind"], string> = { founder: "founder", pool: "unissued", elite: "talent", investor: "investors", public: "stock market" };

/** The Investors section of Operations: where you stand, and a button that opens the rest. */
export function InvestorsSection({ game, update }: Props) {
  const [open, setOpen] = useState(false);
  const offer = currentOffer(game);
  const next = ROUNDS[game.fundingStage];
  const status = !FUNDING_ROUNDS_ON
    ? game.ipo
      ? `Going public in ${Math.ceil(game.ipo.daysLeft)} days.`
      : !("blocked" in offer)
        ? `An angel investor offers ${money(offer.amount)}.`
        : game.isPublic
          ? "You're a public company."
          : `Investors value you at ${money(companyValuation(game))}. Raise money at fundraising events (Marketing).`
    : game.raising
    ? `${ROUNDS[game.raising.round].name} closing: ${money(game.raising.amount)} arrives in ${Math.ceil(game.raising.daysLeft)} days.`
    : game.ipo
      ? `Going public in ${Math.ceil(game.ipo.daysLeft)} days.`
      : !next
        ? "You've raised every round."
        : "blocked" in offer
          ? `${next.name}: ${roundNeed(game, game.fundingStage).replace(/^Needs/, "investors want")}.`
          : `${next.name}: investors are offering ${money(offer.amount)}.`;
  return (
    <section className="side-card" id="investors">
      <h3>Investors</h3>
      <div className="op-row">
        <div className="op-action">
          <button id="open-investors" className="hq-btn" onClick={() => setOpen(true)}>
            Find investment
          </button>
          <span className="muted small">
            {status} You own {pctText(founderStake(game))}{game.raised.length ? `, and have raised ${money(game.raised.reduce((n, r) => n + r.amount, 0))}` : ""}.
          </span>
          {!("blocked" in offer) && !game.raising && <span className="good small">An offer is waiting.</span>}
          {!game.incorporated && "blocked" in offer && <span className="muted small">You haven't founded a company yet.</span>}
        </div>
      </div>
      {open && <InvestorsWindow game={game} update={update} onClose={() => setOpen(false)} />}
    </section>
  );
}

/** Close to going public: after a Series B (or with rounds off, a couple of million raised or earned), or once you've started. */
function nearIpo(game: GameState): boolean {
  if (game.isPublic || game.ipo) return true;
  return FUNDING_ROUNDS_ON ? game.fundingStage >= 2 : totalRaised(game) >= 2_000_000 || game.revenueToday * 30 >= 250_000;
}

/** Everything about investment: the next round, who owns what and, later, going public. */
export function InvestorsWindow({ game, update, onClose }: Props & { onClose: () => void }) {
  const [name, setName] = useState("");
  const offer = currentOffer(game);
  const best = bestModel(game, true);
  const next = ROUNDS[game.fundingStage];
  const total = game.raised.reduce((n, r) => n + r.amount, 0);

  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal wide-modal" role="dialog" aria-modal="true" aria-labelledby="inv-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">Operations</p>
            <h2 id="inv-title">Investors</h2>
          </div>
          <button id="investors-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
      <div className="pv-grid">
        <section className="side-card">
          <h3>{!FUNDING_ROUNDS_ON ? ("blocked" in offer ? "Investment" : "Angel investor") : game.raising ? `${ROUNDS[game.raising.round].name} closing` : next ? next.name : "All rounds raised"}</h3>
          <TalentSlot game={game} update={update} task="fundraising" auto />
          {game.raising ? (
            <>
              <p>
                Investors are putting in <strong>{money(game.raising.amount)}</strong> at a {money(game.raising.valuation)} valuation.
              </p>
              <div className="progress">
                <div style={{ width: `${(1 - game.raising.daysLeft / ROUNDS[game.raising.round].closeDays) * 100}%` }} />
              </div>
              <p className="muted small">Due diligence: {Math.ceil(game.raising.daysLeft)} days until the money arrives.</p>
            </>
          ) : "blocked" in offer ? (
            <>
              <p className="muted">{offer.blocked}</p>
              {!FUNDING_ROUNDS_ON && (
                <p className="small">
                  Investors value {game.incorporated ? game.companyName : "what you're building"} at <strong>{money(companyValuation(game))}</strong>: your best released model or a
                  year of revenue, whichever says more, times approval.
                </p>
              )}
              {!game.incorporated && <FoundCompany game={game} update={update} name={name} setName={setName} />}
            </>
          ) : (
            <>
              <p>
                Investors offer <strong>{money(offer.amount)}</strong> for {Math.round(offer.stake * 100)}% of {game.incorporated ? game.companyName : "your company"}, valuing it at{" "}
                {money(offer.valuation)}.
              </p>
              {!game.incorporated && <FoundCompany game={game} update={update} name={name} setName={setName} />}
              {offer.round >= 0 && <p className="muted small">The offer grows with your best released model's intelligence, approval and your fundraisers' skill. You can wait for a better one.</p>}
              <button id="accept-offer" className="hq-btn" disabled={!!whyNotAcceptOffer(game)} onClick={() => update(acceptOffer)}>
                {offer.round >= 0 ? "Sign the term sheet" : "Take the check"}
              </button>
              {whyNotAcceptOffer(game) && <span className="why small">{whyNotAcceptOffer(game)}</span>}
            </>
          )}
        </section>

        <section className="side-card" id="ownership">
          <h3>Who owns {game.incorporated ? game.companyName : "what you're building"}</h3>
          <p className="you-own">
            You own <strong className="mono">{pctText(founderStake(game))}</strong>
            {founderStake(game) < 0.5 && <span className="why small"> · less than half</span>}
          </p>
          <ul className="cap-table">
            {[...game.owners]
              .sort((x, y) => y.share - x.share)
              .map((o) => (
                <li key={o.id} className={`cap-${o.kind}`}>
                  <span className="cap-name">
                    {o.id === "founder" ? `${game.founderName} (you)` : o.name}
                    <span className="muted small"> · {KIND[o.kind]}</span>
                  </span>
                  <span className="cap-bar"><span style={{ width: `${o.share * 100}%` }} /></span>
                  <strong className="mono">{pctText(o.share)}</strong>
                </li>
              ))}
          </ul>
          <p className="muted small">
            {TALENT_ON ? "Talent takes stock from the pool when they join. " : ""}Investors get new shares, so everyone's slice shrinks. Total raised:{" "}
            {money(total)}. Best released intelligence: {best ? iqText(best.score) : "none"}.
          </p>
          <button id="grow-pool" className="hq-btn ghost" disabled={!!whyNotGrowPool(game)} onClick={() => update(growPool)}>
            Grow the stock pool by 5%
          </button>
          {whyNotGrowPool(game) && <span className="why small">{whyNotGrowPool(game)}</span>}
        </section>

        {IPO_ON && nearIpo(game) && (
        <section className="side-card" id="ipo">
          <h3>{game.isPublic ? "Public company" : game.ipo ? "IPO roadshow" : "Go public"}</h3>
          {game.isPublic ? (
            <p>{game.companyName} trades on the stock market.</p>
          ) : game.ipo ? (
            <>
              <p>
                Selling {pctText(IPO_STAKE)} of the company for about <strong>{money(game.ipo.amount)}</strong> at a {money(game.ipo.valuation)} valuation.
              </p>
              <div className="progress"><div style={{ width: `${(1 - game.ipo.daysLeft / IPO_DAYS) * 100}%` }} /></div>
              <p className="muted small">{Math.ceil(game.ipo.daysLeft)} days until you list.</p>
            </>
          ) : (
            <>
              <p className="muted small">Sell {pctText(IPO_STAKE)} of the company to the public. You can only list once these are all done:</p>
              <ul className="ipo-checks">
                {ipoChecks(game).map((c) => (
                  <li key={c.text} className={c.done ? "is-done" : ""}>
                    <span className="obj-check" aria-hidden="true">{c.done ? "✓" : ""}</span> {c.text}
                  </li>
                ))}
              </ul>
              {ipoOffer(game).amount > 0 && (
                <p className="small">
                  At today's price you'd raise about <strong>{money(ipoOffer(game).amount)}</strong>.
                </p>
              )}
              <button id="start-ipo" className="hq-btn" disabled={!!whyNotIpo(game)} onClick={() => update(startIpo)}>
                File to go public
              </button>
            </>
          )}
        </section>
        )}

        {FUNDING_ROUNDS_ON && (
        <section className="side-card pv-wide">
          <h3>Rounds</h3>
          <ol className="rounds">
            {ROUNDS.map((r, i) => {
              if (i > game.fundingStage) return null; // later rounds show up when you get there
              const done = game.raised.find((x) => x.round === i);
              const state = done ? "is-done" : i === game.fundingStage ? "is-next" : "";
              return (
                <li key={r.name} className={state}>
                  <span className="board-name">{r.name}</span>
                  <span className="small muted">{roundNeed(game, i)}</span>
                  <span className="small">
                    {done ? `Raised ${money(done.amount)} on ${longDate(done.date)}` : i === game.fundingStage ? "Next" : `~${Math.round(r.stake * 100)}% stake`}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        )}
      </div>
      </section>
    </div>
  );
}

/** With Investors switched off, a start from nothing names its company here, in Operations. */
export function FoundCompanySection({ game, update }: Props) {
  const [name, setName] = useState("");
  return (
    <section className="side-card" id="company">
      <h3>Found a company</h3>
      <FoundCompany game={game} update={update} name={name} setName={setName} />
    </section>
  );
}

/** Name your company: investors need something to put their money into. */
function FoundCompany({ game, update, name, setName }: Props & { name: string; setName: (n: string) => void }) {
  return (
    <div className="found-co">
      <label htmlFor="new-company-name" className="small">
        Nobody signs a deal with two people in a storage unit. Fundraising events, contracts and press need a real company. What is it called?
      </label>
      <div className="btn-row">
        <input id="new-company-name" value={name} maxLength={40} autoComplete="off" placeholder="e.g. Dropout Labs" onChange={(e) => setName(e.target.value)} />
        <button id="found-company" className="hq-btn" disabled={!!whyNotIncorporate(game, name)} onClick={() => update((g) => incorporate(g, name))}>
          Found the company
        </button>
      </div>
    </div>
  );
}
