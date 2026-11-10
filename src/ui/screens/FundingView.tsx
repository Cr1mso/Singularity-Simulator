import { useState } from "react";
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
  whyNotIncorporate,
  type GameState,
  type Owner,
} from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

const KIND: Record<Owner["kind"], string> = { founder: "founder", pool: "unissued", elite: "executive staff", investor: "investors", public: "stock market" };

/** Investors: the next round, who owns what, and going public. A section of Operations. */
export function InvestorsSection({ game, update }: Props) {
  const [name, setName] = useState("");
  const offer = currentOffer(game);
  const best = bestModel(game, true);
  const next = ROUNDS[game.fundingStage];
  const total = game.raised.reduce((n, r) => n + r.amount, 0);

  return (
    <div className="ops-group" id="investors">
      <h3 className="group-head">Investors</h3>
      <div className="pv-grid">
        <section className="side-card">
          <h3>{game.raising ? `${ROUNDS[game.raising.round].name} closing` : next ? next.name : "All rounds raised"}</h3>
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
            <p className="muted">{offer.blocked}</p>
          ) : (
            <>
              <p>
                Investors offer <strong>{money(offer.amount)}</strong> for {Math.round(offer.stake * 100)}% of {game.incorporated ? game.companyName : "your company"}, valuing it at{" "}
                {money(offer.valuation)}.
              </p>
              {!game.incorporated && (
                <div className="found-co">
                  <label htmlFor="new-company-name" className="small">
                    Investors can't wire money to two people in a storage unit. It's time to found a company. What is it called?
                  </label>
                  <div className="btn-row">
                    <input id="new-company-name" value={name} maxLength={40} autoComplete="off" placeholder="e.g. Dropout Labs" onChange={(e) => setName(e.target.value)} />
                    <button id="found-company" className="hq-btn" disabled={!!whyNotIncorporate(game, name)} onClick={() => update((g) => incorporate(g, name))}>
                      Found the company
                    </button>
                  </div>
                </div>
              )}
              <p className="muted small">The offer grows with your best released model's intelligence, hype and your fundraisers' skill. You can wait for a better one.</p>
              <button id="accept-offer" className="hq-btn" disabled={!!whyNotAcceptOffer(game)} onClick={() => update(acceptOffer)}>
                Sign the term sheet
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
            Executives take stock from the pool when they join. Funding rounds and the IPO issue new shares, so everyone's slice shrinks. Total raised:{" "}
            {money(total)}. Best released intelligence: {best ? iqText(best.score) : "none"}.
          </p>
          <button id="grow-pool" className="hq-btn ghost" disabled={!!whyNotGrowPool(game)} onClick={() => update(growPool)}>
            Grow the stock pool by 5%
          </button>
          {whyNotGrowPool(game) && <span className="why small">{whyNotGrowPool(game)}</span>}
        </section>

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

        <section className="side-card pv-wide">
          <h3>Rounds</h3>
          <ol className="rounds">
            {ROUNDS.map((r, i) => {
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
      </div>
    </div>
  );
}
