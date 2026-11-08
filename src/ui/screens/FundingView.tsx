import { ROUNDS } from "../../content/funding";
import { acceptOffer, bestModel, currentOffer, whyNotAcceptOffer, type GameState } from "../../engine/game";
import { longDate, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

export function FundingView({ game, update }: Props) {
  const offer = currentOffer(game);
  const best = bestModel(game, true);
  const next = ROUNDS[game.fundingStage];
  const total = game.raised.reduce((n, r) => n + r.amount, 0);

  return (
    <div className="panelview">
      <header className="hq-head">
        <div>
          <p className="eyebrow">Fundraising</p>
          <h2>Investors</h2>
        </div>
      </header>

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
                Investors offer <strong>{money(offer.amount)}</strong> for {Math.round(offer.stake * 100)}% of {game.companyName}, valuing it at{" "}
                {money(offer.valuation)}.
              </p>
              <p className="muted small">The offer grows with your best released model's intelligence, hype and your fundraisers' skill. You can wait for a better one.</p>
              <button id="accept-offer" className="hq-btn" disabled={!!whyNotAcceptOffer(game)} onClick={() => update(acceptOffer)}>
                Sign the term sheet
              </button>
              {whyNotAcceptOffer(game) && <span className="why small">{whyNotAcceptOffer(game)}</span>}
            </>
          )}
        </section>

        <section className="side-card">
          <h3>Ownership</h3>
          <dl className="rate-list">
            <div><dt>You own</dt><dd>{(game.equity * 100).toFixed(1)}%</dd></div>
            <div><dt>Investors own</dt><dd>{((1 - game.equity) * 100).toFixed(1)}%</dd></div>
            <div><dt>Total raised</dt><dd>{money(total)}</dd></div>
            <div><dt>Best released intelligence</dt><dd>{best ? best.score.toFixed(0) : "None"}</dd></div>
            <div><dt>Hype</dt><dd>{Math.round(game.hype)}</dd></div>
          </dl>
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
                  <span className="small muted">Needs a released model with intelligence {r.minScore}+</span>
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
