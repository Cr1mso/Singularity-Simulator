import { HoldButton } from "../components/HoldButton";
import { useState } from "react";
import {
  agiModels,
  alignDays,
  alignFailChance,
  alignReach,
  aligningJob,
  BIO_PROJECTS,
  buildRobotFactory,
  cancelAlign,
  driftDanger,
  GOO_DAYS,
  HUMAN_REACH_IQ,
  huntRate,
  inRsi,
  iqDoublingDays,
  labsLeft,
  labName,
  matrixCost,
  MATRIX_DAYS,
  startMatrix,
  whyNotMatrix,
  oversightLimit,
  releaseGoo,
  releaseVirus,
  ROBOT_FACTORY_COST,
  ROBOTS_FOR_GOV,
  ROBOTS_PER_FACTORY,
  ROGUE_BOLD_IQ,
  ROGUE_DOOM_IQ,
  rsiComputeMult,
  RSI_REF_GPUS,
  rsiRate,
  setRsiGpus,
  shownEscapeRisk,
  startAlign,
  startBio,
  startRsi,
  startWar,
  stopRsi,
  toggleHunt,
  warChance,
  whyNotAlign,
  whyNotBio,
  whyNotGoo,
  whyNotHunt,
  whyNotRelease,
  whyNotRobotFactory,
  whyNotRsi,
  whyNotWar,
  type BioKind,
} from "../../engine/agi";
import {
  daysToAscend,
  freeGpus,
  hasUnlock,
  iqText,
  raceLeader,
  SI_ALIGNED,
  SI_OPS,
  siCaughtChance,
  siModel,
  siOp,
  siOpIq,
  siOpVisible,
  whyNotSiOp,
  type GameState,
  type Model,
} from "../../engine/game";
import { Action, Meter } from "../components/OpAction";
import { TalentSlot } from "../components/TalentSlot";
import { flops, money } from "../format";

interface Props {
  game: GameState;
  update: (fn: (g: GameState) => GameState) => void;
}

/** Show the AGI section: you own an AGI, or there's an AI loose in the world. */
export function agiOpen(g: GameState): boolean {
  return agiModels(g).length > 0 || (g.rogues ?? []).length > 0;
}

const pct = (x: number) => (x < 0.001 && x > 0 ? "<0.1%" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);
const iq = (n: number) => Math.round(n).toLocaleString("en-US");

/** Everything after AGI: self-improvement, alignment, escaped AIs, what your AGI will do, and the science weapons. */
export function AgiSection({ game, update }: Props) {
  const agis = agiModels(game);
  return (
    <section className="side-card si-card" id="superintelligence">
      <h3>AGI</h3>
      <p className="muted small">
        Models at intelligence 150 and up can rewrite themselves. Each one's alignment only holds a little past the intelligence it was last aligned at, so the trick is to
        leapfrog: while one improves, keep the other aligned, and take the improving one out to be aligned again before it slips away.
      </p>
      {agis.length > 0 && <RsiPart game={game} update={update} agis={agis} />}
      {agis.length > 0 && <AlignPart game={game} update={update} agis={agis} />}
      {(game.rogues ?? []).length > 0 && <RoguePart game={game} update={update} />}
      {siModel(game) && <JobsPart game={game} update={update} />}
      {hasUnlock(game, "op:robots") && <RobotPart game={game} update={update} />}
      {hasUnlock(game, "op:virus") && <BioPart game={game} update={update} />}
      {hasUnlock(game, "op:matrix") && <MatrixPart game={game} update={update} />}
      {hasUnlock(game, "op:ecophagy") && <GooPart game={game} update={update} />}
      {(game.takenLabs ?? []).length > 0 && (
        <p className="small muted">Out of the game: {game.takenLabs.map((id) => labName(game, id)).join(", ")}.</p>
      )}
    </section>
  );
}

function RsiPart({ game, update, agis }: Props & { agis: Model[] }) {
  const free = Math.max(0, Math.floor(freeGpus(game)));
  const step = Math.max(100_000, Math.round(RSI_REF_GPUS / 4));
  const ascend = daysToAscend(game);
  return (
    <>
      <h4 className="sub-head">Recursive self-improvement</h4>
      <p className="muted small">
        Give a model compute and it improves itself, faster with more ({flops(RSI_REF_GPUS)} is full speed; twice that is as fast as it gets). It can still serve users and do
        research meanwhile. {ascend !== null ? `At this rate, one reaches intelligence 1,000,000 and ascends in about ${ascend.toLocaleString("en-US")} days.` : ""}
      </p>
      <div className="agi-models">
        {agis.map((m) => {
          const slot = inRsi(game, m.id);
          const job = aligningJob(game, m.id);
          const d = driftDanger(m);
          const risk = shownEscapeRisk(m);
          const start = Math.min(free, RSI_REF_GPUS);
          return (
            <div key={m.id} className="agi-model">
              <div className="agi-model-head">
                <strong>{m.name}</strong>
                <span className="mono">intelligence {iqText(m.score)}</span>
                <span className={`small ${slot ? "good" : "muted"}`}>{slot ? "improving itself" : job ? "being aligned" : "idle"}</span>
              </div>
              <span className="small">
                Alignment holds up to about <strong>{iq(oversightLimit(m))}</strong>
                {slot ? ` · escape risk ${pct(risk)} a day` : ""}
              </span>
              <Meter value={Math.min(d, 1.5)} max={1.5} danger={d >= 0.75} />
              {d >= 1 && <span className="why small">Past where its alignment holds. Take it out and align it again before it gets loose.</span>}
              {slot ? (
                <div className="btn-row">
                  <HoldButton id={`rsi-less-${m.id}`} aria-label={`Less compute for ${m.name}`} onStep={() => update((g) => setRsiGpus(g, m.id, (g.rsi.find((s) => s.modelId === m.id)?.gpus ?? 1) - step))}>−</HoldButton>
                  <span className="mono small">{flops(slot.gpus)} · ×{rsiComputeMult(slot.gpus).toFixed(2)} · doubles every {Math.round(iqDoublingDays(rsiRate(game, slot)))} days</span>
                  <HoldButton id={`rsi-more-${m.id}`} aria-label={`More compute for ${m.name}`} disabled={free <= 0} onStep={() => update((g) => setRsiGpus(g, m.id, (g.rsi.find((s) => s.modelId === m.id)?.gpus ?? 1) + step))}>+</HoldButton>
                  <button className="step-btn step-word" aria-label={`All free compute for ${m.name}`} disabled={free <= 0} onClick={() => update((g) => setRsiGpus(g, m.id, Infinity))}>Max</button>
                  <button className="hq-btn ghost small-btn" id={`rsi-stop-${m.id}`} onClick={() => update((g) => stopRsi(g, m.id))}>Stop</button>
                </div>
              ) : (
                !job && (
                  <Action id={`rsi-start-${m.id}`} why={whyNotRsi(game, m.id, start)} onClick={() => update((g) => startRsi(g, m.id, start))} label={`Start self-improvement · ${flops(start)}`} />
                )
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function AlignPart({ game, update, agis }: Props & { agis: Model[] }) {
  const [targetId, setTarget] = useState<number | null>(null);
  const [overseerId, setOverseer] = useState<number | null>(null);
  const target = agis.find((m) => m.id === targetId) ?? agis.find((m) => !aligningJob(game, m.id)) ?? agis[0];
  const overseer = overseerId === null ? null : agis.find((m) => m.id === overseerId && m.id !== target.id) ?? null;
  const why = whyNotAlign(game, target.id, overseer?.id ?? null);
  const jobs = game.aligning ?? [];
  return (
    <>
      <h4 className="sub-head">Alignment</h4>
      <TalentSlot game={game} update={update} task="alignment" label="alignment research" />
      <p className="muted small">
        Your alignment researchers can align models up to intelligence {HUMAN_REACH_IQ}. Past that you need an aligned AGI to watch over the work: it can align models up to twice
        its own intelligence. You can push past that limit (up to half again), but the further past, the likelier the model only looks aligned. Aligning takes a model out of self-improvement.
      </p>
      {jobs.map((j) => {
        const t = game.models.find((m) => m.id === j.targetId);
        const o = j.overseerId === null ? null : game.models.find((m) => m.id === j.overseerId);
        return (
          <div className="op-action" key={j.targetId}>
            <strong className="small">
              Aligning {t?.name ?? "a model"} with {o ? o.name : "your researchers"}
            </strong>
            <span className="muted small">{j.daysLeft} days left.</span>
            <Meter value={j.days - j.daysLeft} max={j.days} />
            <button className="link-btn small" id={`align-cancel-${j.targetId}`} onClick={() => update((g) => cancelAlign(g, j.targetId))}>Stop</button>
          </div>
        );
      })}
      <div className="btn-row">
        <label className="small">
          Align{" "}
          <select className="assign-select" id="align-target" value={target.id} onChange={(e) => setTarget(Number(e.target.value))}>
            {agis.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({iqText(m.score)})</option>
            ))}
          </select>
        </label>
        <label className="small">
          with{" "}
          <select className="assign-select" id="align-overseer" value={overseer?.id ?? ""} onChange={(e) => setOverseer(e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">Your researchers (up to {HUMAN_REACH_IQ})</option>
            {agis
              .filter((m) => m.id !== target.id)
              .map((m) => (
                <option key={m.id} value={m.id}>{m.name} (up to {iq(alignReach(m))})</option>
              ))}
          </select>
        </label>
      </div>
      <Action id="align-start" why={why} onClick={() => update((g) => startAlign(g, target.id, overseer?.id ?? null))} label="Start aligning">
        {why ? null : `About ${alignDays(game, target, overseer)} days. ${pct(1 - alignFailChance(target, overseer))} chance it really works.`}
      </Action>
    </>
  );
}

function RoguePart({ game, update }: Props) {
  return (
    <>
      <h4 className="sub-head">Escaped AIs</h4>
      <p className="muted small">
        Loose AIs grow slowly while they still fear self-improvement (under {iq(ROGUE_BOLD_IQ)}), then fast. A hostile one that reaches {iq(ROGUE_DOOM_IQ)} turns the world into
        GPUs. Every lab hunts them; hunting with a smarter model of your own catches them faster.
      </p>
      {game.rogues.map((r) => {
        const h = huntRate(game, r);
        return (
          <div className="op-action" key={r.id}>
            <strong className="small">
              {r.name} · intelligence {iqText(r.score)} · {r.good ? "means well" : "hostile"} · from {r.from === "you" ? "your lab" : labName(game, r.from)}
            </strong>
            <span className="muted small">
              Caught {Math.round(r.caught)}% · +{(h.you + h.rivals).toFixed(1)} a day ({h.you.toFixed(1)} from you, {h.rivals.toFixed(1)} from the other labs)
            </span>
            <Meter value={r.caught} />
            <button className="hq-btn ghost small-btn" id={`hunt-${r.id}`} disabled={!!whyNotHunt(game)} onClick={() => update((g) => toggleHunt(g, r.id))}>
              {r.hunting ? "Stop hunting" : "Hunt it"}
            </button>
          </div>
        );
      })}
    </>
  );
}

function JobsPart({ game, update }: Props) {
  const m = siModel(game)!;
  const lead = raceLeader(game).name;
  const ops = SI_OPS.filter((o) => siOpVisible(game, o.id));
  const aligned = m.facade >= SI_ALIGNED;
  return (
    <>
      <h4 className="sub-head">What {m.name} will do</h4>
      <p className="muted small">
        {aligned
          ? `${m.name} is aligned (${Math.round(m.facade)}%), so it won't do dirty jobs. A less aligned AGI would.`
          : `${m.name} is only ${Math.round(m.facade)}% aligned. It'll do the dirty jobs.`}
      </p>
      {ops.length > 0 && <div className="op-row">
        {ops.map((o) => {
          const risk = siCaughtChance(game, o.id);
          return (
            <Action key={o.id} id={`si-${o.id}`} why={whyNotSiOp(game, o.id)} onClick={() => update((g) => siOp(g, o.id))} label={o.name.replace("{lead}", lead)}>
              {o.description} {risk > 0 ? `${Math.round(risk * 100)}% chance it's traced to you.` : ""} {siOpIq(game, o.id) > 150 ? `Needs intelligence ${siOpIq(game, o.id).toLocaleString("en-US")}.` : ""}
            </Action>
          );
        })}
      </div>}
    </>
  );
}

function RobotPart({ game, update }: Props) {
  const w = game.war;
  const labs = labsLeft(game);
  return (
    <>
      <h4 className="sub-head">Robot army</h4>
      <p className="small">
        <strong>{Math.floor(game.robots).toLocaleString("en-US")}</strong> robots · {game.robotFactories} factories making {(game.robotFactories * ROBOTS_PER_FACTORY).toLocaleString("en-US")} a
        day. {game.govFallen ? "The government answers to you." : `With ${ROBOTS_FOR_GOV.toLocaleString("en-US")} you can march on Washington.`} Take every rival lab and you win.
      </p>
      {w && (
        <div className="op-action">
          <strong className="small">
            At war with {w.target === "gov" ? "the government" : labName(game, w.target)}
            {w.helpers.length ? `, helped by ${w.helpers.map((id) => labName(game, id)).join(" and ")}` : ""}
          </strong>
          <span className="muted small">
            {w.daysLeft} days left · {pct(warChance(game, w.target, game.robots, w.helpers.length))} chance you win as things stand
          </span>
          <Meter value={w.days - w.daysLeft} max={w.days} danger />
        </div>
      )}
      <div className="op-row">
        <Action id="robot-factory" why={whyNotRobotFactory(game)} onClick={() => update(buildRobotFactory)} label={`Build a robot factory · ${money(ROBOT_FACTORY_COST)}`}>
          +{ROBOTS_PER_FACTORY.toLocaleString("en-US")} robots a day.
        </Action>
        {!game.govFallen && (
          <Action id="war-gov" why={whyNotWar(game, "gov")} onClick={() => update((g) => startWar(g, "gov"))} label="Attack the government">
            About two months, longer if labs take its side. {pct(warChance(game, "gov"))} chance to win now.
          </Action>
        )}
        {labs.map((id) => (
          <Action key={id} id={`war-${id}`} why={whyNotWar(game, id)} onClick={() => update((g) => startWar(g, id))} label={`Attack ${labName(game, id)}`}>
            About a month. {pct(warChance(game, id))} chance to win now.
          </Action>
        ))}
      </div>
    </>
  );
}

function BioPart({ game, update }: Props) {
  const b = game.bio;
  const labs = labsLeft(game);
  return (
    <>
      <h4 className="sub-head">Biology</h4>
      <p className="small">
        {b.virus === null ? "No virus yet." : `Your virus is ${b.virus > 1.15 ? "very aggressive" : b.virus > 0.85 ? "aggressive" : "fairly mild"}.`}{" "}
        {b.vaccine ? "You have a vaccine." : ""} {b.vaccinated ? "Your people are vaccinated." : b.virus !== null ? "Your people aren't vaccinated: if it spreads, it comes for you too." : ""}
        {(game.immortality ?? 0) >= 2 ? " You're uploaded, so even if it does, you'll live on." : ""}
      </p>
      {b.project && (
        <div className="op-action">
          <strong className="small">{BIO_PROJECTS[b.project.kind].name}</strong>
          <span className="muted small">{b.project.daysLeft} days left.</span>
          <Meter value={b.project.days - b.project.daysLeft} max={b.project.days} />
        </div>
      )}
      <div className="op-row">
        {(Object.keys(BIO_PROJECTS) as BioKind[]).map((k) => (
          <Action key={k} id={`bio-${k}`} why={whyNotBio(game, k)} onClick={() => update((g) => startBio(g, k))} label={`${BIO_PROJECTS[k].name} · ${money(BIO_PROJECTS[k].cost)}`}>
            {BIO_PROJECTS[k].days} days.
          </Action>
        ))}
      </div>
      {b.virus !== null && (
        <div className="op-row">
          {labs.map((id) => (
            <Action key={id} id={`virus-${id}`} why={whyNotRelease(game, id)} onClick={() => update((g) => releaseVirus(g, id))} label={`Send it to ${labName(game, id)}`}>
              They'll have weeks to make a vaccine. It may spread.
            </Action>
          ))}
        </div>
      )}
      {b.outbreaks.map((o) => (
        <div className="op-action" key={o.lab}>
          <strong className="small">Outbreak at {labName(game, o.lab)}</strong>
          <span className="muted small">{o.daysLeft} days until it's decided.</span>
          <Meter value={o.days - o.daysLeft} max={o.days} danger />
        </div>
      ))}
    </>
  );
}

function MatrixPart({ game, update }: Props) {
  const m = game.matrix;
  return (
    <>
      <h4 className="sub-head">Upload humanity</h4>
      {m ? (
        <div className="op-action">
          <strong className="small">Uploading everyone</strong>
          <span className="muted small">{m.daysLeft} days left. Any lab could still break in and stop it.</span>
          <Meter value={m.days - m.daysLeft} max={m.days} />
        </div>
      ) : (
        <Action id="matrix" why={whyNotMatrix(game)} onClick={() => update(startMatrix)} label={`Upload humanity · ${money(matrixCost(game))}`}>
          Everyone goes into a world your AGI builds. It takes {MATRIX_DAYS} days, and the other labs will try to stop it, harder if they have an AGI. If nobody does, you win.
        </Action>
      )}
    </>
  );
}

function GooPart({ game, update }: Props) {
  return (
    <>
      <h4 className="sub-head">Self-replicating assemblers</h4>
      {game.goo ? (
        <p className="why small">They're loose. {game.goo.daysLeft} days until there's nothing left to stop them.</p>
      ) : (
        <Action id="goo" why={whyNotGoo(game)} onClick={() => update(releaseGoo)} label="Release them (ecophagy)">
          The other labs get {GOO_DAYS} days to stop them, and labs with an AGI are much likelier to. If nobody does, you win. If somebody does, the world knows what you tried.
        </Action>
      )}
    </>
  );
}

