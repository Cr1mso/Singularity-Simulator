import { useState } from "react";
import { TALENT_ON } from "../../content/elites";
import { Action } from "../components/OpAction";
import { DOCTRINE_DEFS } from "../../content/doctrines";
import { LAW_IDS, LAWS, BILL_RESISTANCE, LICENCE_STANDING, PROPOSE_STANDING, type LawId } from "../../content/laws";
import { modelSegments, revenuePerUser, type GameState } from "../../engine/game";
import {
  acquireCost,
  acquireLab,
  billCost,
  briefCost,
  briefGovernment,
  buyStake,
  CONTACT_OP_IDS,
  CONTACT_OPS,
  contactChance,
  contactCost,
  contactOp,
  dealCost,
  distributionDeal,
  evidenceOn,
  kompromatHeld,
  knownCharter,
  labTargets,
  lobbyBill,
  lobbyCost,
  openUsers,
  paperCost,
  proposeBill,
  publishResearch,
  releaseDataset,
  restingStanding,
  rivalRestStanding,
  SEGMENT_NAMES,
  SEGMENT_TEXT,
  SEGMENTS,
  segmentNeed,
  segmentShares,
  segPrice,
  stakeCost,
  startPriceWar,
  tipLab,
  tipPower,
  traceChance,
  victoryProgress,
  whyNotAcquire,
  whyNotBrief,
  whyNotBuyStake,
  whyNotContact,
  whyNotDeal,
  whyNotLobby,
  whyNotPriceWar,
  whyNotPropose,
  whyNotPublish,
  whyNotReleaseDataset,
  whyNotTip,
  bestOpenIq,
  datasetShare,
} from "../../engine/strategy";
import { money } from "../format";

type Props = { game: GameState; update: (fn: (g: GameState) => GameState) => void };

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Standing, laws, bills, and how close each strategy's victory is. */
export function GovernmentSection({ game, update }: Props) {
  const s = game.strat;
  const [law, setLaw] = useState<LawId>(LAW_IDS.find((l) => !s.laws.includes(l)) ?? "mandatory_evals");
  const window = s.windowUntil && s.windowUntil > game.date;
  const exposure = s.exposure.reduce((n, e) => n + e.weight, 0);
  return (
    <section className="side-card" id="government">
      <h3>Government</h3>
      <div className="strat-row">
        <strong>Standing {Math.round(s.standing)}</strong>
        <div className="strat-bar" aria-hidden="true"><div style={{ width: `${s.standing}%` }} /></div>
        <span className="muted small">settles at {Math.round(restingStanding(game))}</span>
      </div>
      <p className="muted small">
        How much the government trusts you. Policy advisers, a responsible scaling policy, certified models, alignment research and briefings raise it; harm and dirty
        tricks that are traced to you lower it. You need {PROPOSE_STANDING} to propose a bill and {LICENCE_STANDING} for a licence once Model licensing is law.
      </p>
      <Action id="brief" why={whyNotBrief(game)} onClick={() => update(briefGovernment)} label={`Brief the government · ${money(briefCost(game))}`}>
        Show officials a tested model and its alignment report. Standing rises with how aligned it looked.
      </Action>

      <h4>Laws {window && <span className="warn small">· a policy window is open until {s.windowUntil}: bills gain support twice as fast</span>}</h4>
      {s.laws.length ? (
        <ul className="small">
          {s.laws.map((l) => (
            <li key={l}><strong>{LAWS[l].name}</strong> (since {s.lawDates[l]}): {LAWS[l].text}</li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No AI laws yet.</p>
      )}

      <h4>Bills in Congress</h4>
      {s.bills.length ? (
        <table className="strat-table">
          <thead>
            <tr><th>Bill</th><th>Proposed by</th><th className="num">For</th><th className="num">Against</th><th>Vote</th><th /></tr>
          </thead>
          <tbody>
            {s.bills.map((b) => {
              const forWhy = whyNotLobby(game, b.law, false);
              const againstWhy = whyNotLobby(game, b.law, true);
              return (
                <tr key={b.law}>
                  <td title={LAWS[b.law].text}>{LAWS[b.law].name}</td>
                  <td>{b.byName}</td>
                  <td className="num">{Math.round(b.support)}</td>
                  <td className="num">{Math.round(b.opposition)}</td>
                  <td>{b.ends}</td>
                  <td className="lab-ops">
                    <button className="hq-btn" disabled={!!forWhy} title={forWhy ?? `Lobby for it · ${money(lobbyCost(game))}`} onClick={() => update((g) => lobbyBill(g, b.law, false))}>For</button>
                    <button className="hq-btn" disabled={!!againstWhy} title={againstWhy ?? `Lobby against it · ${money(lobbyCost(game))}`} onClick={() => update((g) => lobbyBill(g, b.law, true))}>Against</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="muted small">Nothing in Congress.</p>
      )}
      <p className="muted small">A bill passes if its support beats its opposition by {BILL_RESISTANCE} on the day of the vote. Lobbying costs {money(lobbyCost(game))} a round.</p>
      <div className="op-action">
        <select aria-label="Bill to propose" value={law} onChange={(e) => setLaw(e.target.value as LawId)}>
          {LAW_IDS.filter((l) => !s.laws.includes(l)).map((l) => (
            <option key={l} value={l}>{LAWS[l].name}</option>
          ))}
        </select>
        <button id="propose-bill" className="hq-btn" disabled={!!whyNotPropose(game, law)} onClick={() => update((g) => proposeBill(g, law))}>
          Propose · {money(billCost(game))}
        </button>
        <span className="muted small">{LAWS[law]?.text}</span>
        {whyNotPropose(game, law) && <span className="why small">{whyNotPropose(game, law)}</span>}
      </div>
      {exposure > 0 && <p className="warn small">Other labs hold evidence on you worth {Math.round(exposure)}. They may pass it to the government.</p>}

      <h4>Victories</h4>
      <ul className="small strat-victories">
        {victoryProgress(game).map((v) => (
          <li key={v.id}>
            <div className="strat-row">
              <strong style={{ color: DOCTRINE_DEFS[v.doctrine].color }}>{v.name}</strong>
              <span className="muted">({DOCTRINE_DEFS[v.doctrine].strategy})</span>
              <div className="strat-bar" aria-hidden="true"><div style={{ width: `${v.progress * 100}%`, background: DOCTRINE_DEFS[v.doctrine].color }} /></div>
            </div>
            <span className="muted">{v.text}</span>
          </li>
        ))}
        <li className="muted">Race wins with grey goo (Frontier in your charter) or robots taking every lab, after AGI. The upload costs half for a Commons lab.</li>
      </ul>
    </section>
  );
}

/** Every other lab: what you know about it, and what you can do to it. */
export function LabsSection({ game, update }: Props) {
  const s = game.strat;
  const targets = labTargets(game);
  const ops = CONTACT_OP_IDS.filter((op) => !CONTACT_OPS[op].skill || game.algorithms.includes(CONTACT_OPS[op].skill!));
  return (
    <section className="side-card" id="labs">
      <h3>Other labs</h3>
      <p className="muted small">
        Covert operations need a secret operator{TALENT_ON ? ", and talent who can do covert work for anything past scouting" : ""}. Caught, and the lab holds evidence on you; even a success
        can be traced. Evidence you hold lasts a year: pass it to the government (×{tipPower(game).toFixed(1)} with your standing and skills), or with Kompromat, make them pay.
      </p>
      {targets.map((t) => {
        const c = knownCharter(game, t.id);
        const ev = evidenceOn(game, t.id);
        const stake = s.stakes[t.id] ?? 0;
        const standing = game.arena ? game.arena.peers.find((p) => p.id === t.id)?.standing : s.rivalStanding[t.id] ?? rivalRestStanding(t.id, game.date);
        const tipWhy = whyNotTip(game, t.id);
        const stakeWhy = whyNotBuyStake(game, t.id);
        const acqWhy = whyNotAcquire(game, t.id);
        return (
          <div key={t.id} className="lab-card">
            <h4>
              <span className="swatch" style={{ background: t.color }} />
              {t.name}
              <span className="muted small">
                {c ? `${DOCTRINE_DEFS[c.main].strategy} (${DOCTRINE_DEFS[c.main].name}${c.ally ? ` + ${DOCTRINE_DEFS[c.ally].name}` : ""})` : "Strategy unknown"}
                {standing !== undefined && ` · standing ${Math.round(standing)}`}
                {stake > 0 && ` · you own ${pct(stake)}`}
                {ev > 0 && ` · evidence ${Math.round(ev)}`}
                {kompromatHeld(game, t.id) && " · kompromat"}
                {s.insiders[t.id] && " · insider"}
              </span>
            </h4>
            <div className="lab-ops">
              {ops.map((op) => {
                const why = whyNotContact(game, t.id, op);
                return (
                  <button
                    key={op}
                    className="hq-btn"
                    disabled={!!why}
                    title={why ?? `${CONTACT_OPS[op].description} ${money(contactCost(game, op))}, ${pct(contactChance(game, t.id, op))} to work${traceChance(game, op) > 0 ? `, ${pct(traceChance(game, op))} traced if it does` : ""}.`}
                    onClick={() => update((g) => contactOp(g, t.id, op))}
                  >
                    {CONTACT_OPS[op].name} · {money(contactCost(game, op))}
                  </button>
                );
              })}
              <button className="hq-btn" disabled={!!tipWhy} title={tipWhy ?? "Pass everything you have on them to the government."} onClick={() => update((g) => tipLab(g, t.id))}>Pass evidence on</button>
              {game.algorithms.includes("mk_takeover") && (
                <button className="hq-btn" disabled={!!stakeWhy} title={stakeWhy ?? `Buy 5% of its stock · ${money(stakeCost(game, t.id))}`} onClick={() => update((g) => buyStake(g, t.id))}>Buy 5%</button>
              )}
              {game.algorithms.includes("mk_acquire") && (
                <button className="hq-btn" disabled={!!acqWhy} title={acqWhy ?? `Buy the whole lab · ${money(acquireCost(game, t.id))}`} onClick={() => update((g) => acquireLab(g, t.id))}>Acquire</button>
              )}
            </div>
          </div>
        );
      })}
      {s.evidence.length > 0 && (
        <details className="small">
          <summary>Your evidence ({s.evidence.length})</summary>
          <ul>
            {s.evidence.map((e, i) => (
              <li key={i}>{e.date}: {e.text} (worth {e.weight})</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** Where your users come from, market by market, and Product and Commons moves. */
export function MarketsSection({ game, update }: Props) {
  const shares = segmentShares(game);
  const live = game.models.filter((m) => m.released);
  const users = game.aiUsers * 1e6;
  const mine = Object.fromEntries(SEGMENTS.map((sg) => [sg, 0])) as Record<(typeof SEGMENTS)[number], number>;
  for (const m of live) {
    const by = modelSegments(game, m);
    for (const sg of SEGMENTS) mine[sg] += by[sg];
  }
  const floor = bestOpenIq(game);
  const top = live.filter((m) => !m.open).sort((a, b) => b.score - a.score)[0];
  const war = game.strat.priceWarUntil && game.strat.priceWarUntil > game.date;
  const deal = game.strat.dealUntil && game.strat.dealUntil > game.date;
  return (
    <section className="side-card" id="markets">
      <h3>Markets</h3>
      <p className="muted small">
        People using AI split into five markets that want different things. Your share of each is your models' pull there over everyone's.
        {floor > 0 && ` Open weights at intelligence ${Math.round(floor)} set a price floor: closed models no smarter than that earn only the low price from consumers and developers.`}
      </p>
      <table className="strat-table">
        <thead>
          <tr><th>Market</th><th className="num">Size</th><th className="num">Your share</th><th className="num">Needs</th><th className="num">{top ? `${top.name} earns` : "Price"}</th></tr>
        </thead>
        <tbody>
          {SEGMENTS.map((sg) => (
            <tr key={sg} title={SEGMENT_TEXT[sg]}>
              <td>{SEGMENT_NAMES[sg]}</td>
              <td className="num">{pct(shares[sg])}</td>
              <td className="num">{shares[sg] > 0 ? pct(mine[sg] / shares[sg]) : "—"}</td>
              <td className="num">{Number.isFinite(segmentNeed(game.date, sg)) ? Math.round(segmentNeed(game.date, sg)) : "the best"}</td>
              <td className="num">{top ? `${(segPrice(game, top, sg) * 100).toFixed(1)}¢` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Needs: intelligence past this counts only a little in that market. {top && `${top.name} averages ${(revenuePerUser(game, top) * 100).toFixed(2)}¢ a user a day.`}{" "}
        {openUsers(game) > 0 && `${Math.round(openUsers(game) / 1e6).toLocaleString("en-US")}M people (${pct(openUsers(game) / Math.max(1, users))} of AI users) use your open models.`}
      </p>
      {game.algorithms.includes("mk_pricewar") && (
        <Action id="price-war" why={whyNotPriceWar(game)} onClick={() => update(startPriceWar)} label={war ? `Price war until ${game.strat.priceWarUntil}` : "Start a price war"}>
          Half price for 60 days: your pull jumps with consumers and developers. Labs with less cash feel it first.
        </Action>
      )}
      {game.algorithms.includes("reach3") && (
        <Action id="deal" why={whyNotDeal(game)} onClick={() => update(distributionDeal)} label={deal ? `Default assistant until ${game.strat.dealUntil}` : `Distribution deal · ${money(dealCost(game))}`}>
          A platform makes your model its default for 180 days: +60% pull with consumers.
        </Action>
      )}
      {game.algorithms.includes("cm_datasets") && (
        <Action id="dataset" why={whyNotReleaseDataset(game)} onClick={() => update(releaseDataset)} label={`Release ${datasetShare(game).toLocaleString("en-US")} TB of data`}>
          Approval +3, standing +2 and Commons points; other labs may take it.
        </Action>
      )}
      {game.algorithms.includes("cm_openresearch") && (
        <Action id="paper" why={whyNotPublish(game)} onClick={() => update(publishResearch)} label={`Publish research · ${paperCost(game).toLocaleString("en-US")} ML points`}>
          Approval +2, standing +2, and Commons points.
        </Action>
      )}
    </section>
  );
}
