// What the director decides to show: full-screen cutscenes, small vision cards, achievement pop-ups,
// pixel-art news toasts and the Chronicle (eras and achievements so far, with replays).
import { useEffect, useRef, useState } from "react";
import type { GameState } from "../../engine/game";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";
import { paintScene, SCENE_H, SCENE_W, type SceneId } from "./scenes";
import { ACHIEVEMENTS, CUTSCENES, ERAS, OPENING_CUTSCENE, fillCaption, inCollapse, type Tone } from "./story";
import type { CinemaSave, Playing, Toast, Vision } from "./director";
import { longDate } from "../format";

/** An animated scene on a canvas; crop shows only its middle square. */
export function SceneCanvas({ scene, crop = false, className = "", startAt = 0 }: { scene: SceneId; crop?: boolean; className?: string; startAt?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let raf = 0;
    let last = -1;
    const t0 = performance.now() - startAt * 1000;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const frame = Math.floor((now - t0) / 66); // about 15 frames a second: pixel art should step, not glide
      if (frame === last) return;
      last = frame;
      ctx.clearRect(0, 0, c.width, c.height);
      paintScene(ctx, scene, (now - t0) / 1000, crop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scene, crop, startAt]);
  return <canvas ref={ref} className={`scene-canvas ${className}`} width={crop ? SCENE_H : SCENE_W} height={SCENE_H} aria-hidden="true" />;
}

/** Text that types itself out. */
function useTypewriter(text: string, cps = 38) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = window.setInterval(() => setN((k) => (k >= text.length ? k : k + 1)), 1000 / cps);
    return () => window.clearInterval(id);
  }, [text, cps]);
  return [text.slice(0, n), n >= text.length, () => setN(text.length)] as const;
}

/** A full-screen cutscene: a title card, then panels with captions. Click, Space or Enter moves on; Esc skips it all. */
export function CutscenePlayer({ playing, game, onDone }: { playing: Playing; game: GameState; onDone: () => void }) {
  const { cut, rival } = playing;
  const [step, setStep] = useState(-1); // -1 is the title card
  const panel = step >= 0 ? cut.panels[step] : null;
  const caption = panel ? fillCaption(panel.caption, game, rival) : "";
  const [typed, typedAll, finishTyping] = useTypewriter(caption);
  const next = () => {
    if (step >= 0 && !typedAll) return finishTyping();
    if (step + 1 >= cut.panels.length) onDone();
    else setStep((k) => k + 1);
  };
  const nextRef = useRef(next);
  nextRef.current = next;

  // the title card moves on by itself
  useEffect(() => {
    if (step !== -1) return;
    const id = window.setTimeout(() => setStep(0), 2200);
    return () => window.clearTimeout(id);
  }, [step]);
  // panels move on once read
  useEffect(() => {
    if (!panel || !typedAll) return;
    const id = window.setTimeout(() => nextRef.current(), Math.max((panel.seconds ?? 0) * 1000, 2600 + caption.length * 22));
    return () => window.clearTimeout(id);
  }, [panel, typedAll, caption.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      else if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") nextRef.current();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onDone]);

  return (
    <div className={`cutscene mood-${cut.mood}`} role="dialog" aria-modal="true" aria-label={cut.title} onClick={() => nextRef.current()}>
      <div className="cutscene-bar top" />
      {step === -1 ? (
        <div className="cutscene-title" key="title">
          <p className="cutscene-kicker">{cut.kicker}</p>
          <h2>{cut.title}</h2>
          <p className="cutscene-date">{longDate(game.date)}</p>
        </div>
      ) : (
        <div className="cutscene-stage" key={`p${step}`}>
          <SceneCanvas scene={panel!.scene} className="cutscene-canvas" />
          <p className="cutscene-caption" aria-live="polite">
            {typed}
            {!typedAll && <span className="caret">▌</span>}
          </p>
        </div>
      )}
      <div className="cutscene-bar bottom">
        <span className="cutscene-dots" aria-hidden="true">
          {cut.panels.map((_, i) => (
            <span key={i} className={i === step ? "on" : i < step ? "done" : ""} />
          ))}
        </span>
        <span className="cutscene-hint">Click or Space to go on</span>
        <button
          className="cutscene-skip"
          onClick={(e) => {
            e.stopPropagation();
            onDone();
          }}
        >
          Skip ▸▸
        </button>
      </div>
    </div>
  );
}

const TONE_LABEL: Record<Tone, string> = { good: "Milestone!", bad: "Dark milestone…", sly: "Sneaky milestone" };

/** Achievement pop-ups, top right, in the style of a block game's advancements. */
export function AchievementToasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="ach-stack" aria-live="polite">
      {toasts.map(({ a, key }) => (
        <div key={key} className={`ach-toast tone-${a.tone}`}>
          <span className="ach-icon"><PixelIcon name={a.icon} size={32} /></span>
          <span className="ach-text">
            <span className="ach-kind">{TONE_LABEL[a.tone]}</span>
            <span className="ach-title">{a.title}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Small picture cards for smaller events: an attack, an escape somewhere else, a leaked memo. */
export function VisionStack({ visions, onDismiss }: { visions: Vision[]; onDismiss: (key: number) => void }) {
  return (
    <div className="vision-stack">
      {visions.map((v) => (
        <button key={v.key} className={`vision-card tone-${v.tone}`} onClick={() => onDismiss(v.key)} title="Dismiss">
          <SceneCanvas scene={v.scene} crop className="vision-canvas" />
          <span className="vision-text">
            <strong>{v.title}</strong>
            <span>{v.text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Which icon and tone a news line gets. */
export function newsLook(text: string): { icon: IconName; tone: "good" | "bad" | "neutral" } {
  const rules: [RegExp, IconName, "good" | "bad" | "neutral"][] = [
    [/escaped|rogue|turned on/i, "rogue", "bad"],
    [/robot/i, "robot", "bad"],
    [/sabotage|broke into|wiped|hack|stole|attack/i, "lightning", "bad"],
    [/federal|government|agent|scrutiny|seiz|lawsuit|court|judge/i, "capitol", "bad"],
    [/bankrupt|below zero|out of money/i, "skull", "bad"],
    [/hired away|poach|left for|quit/i, "magnet", "bad"],
    [/incident|scandal|outrage|furious/i, "warning", "bad"],
    [/AGI|superintelligen|ascend/i, "eye", "bad"],
    [/raised|investor|funding|round|\$\d|revenue|check/i, "coin", "good"],
    [/released|launch/i, "rocket", "good"],
    [/trained|model|intelligence/i, "chip", "neutral"],
    [/data|TB/i, "database", "neutral"],
    [/discover|research|upgrade|skill/i, "bulb", "good"],
    [/hired|joined|recruit|talent/i, "hire", "good"],
    [/GPU|chip|GreenCore/i, "gpu", "neutral"],
    [/caught|stopped|aligned|shut down/i, "shield", "good"],
    [/built|building|campus|data center/i, "crane", "good"],
  ];
  for (const [re, icon, tone] of rules) if (re.test(text)) return { icon, tone };
  return { icon: "newspaper", tone: "neutral" };
}

export function NewsToast({ text }: { text: string }) {
  const look = newsLook(text);
  return (
    <div className={`toast news-toast tone-${look.tone}`} role="status">
      <span className="news-icon"><PixelIcon name={look.icon} size={28} /></span>
      <span>{text}</span>
    </div>
  );
}

/** The era you're in and the eras so far, every achievement, and cutscenes to watch again. */
export function Chronicle({ game, save, onReplay, onClose }: { game: GameState; save: CinemaSave; onReplay: (id: string) => void; onClose: () => void }) {
  const collapse = inCollapse(game);
  const current = collapse ? 6 : save.maxEra;
  const got = ACHIEVEMENTS.filter((a) => save.unlocked[a.id]).length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div className="modal-scrim ops-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal ops-window is-wide chronicle" role="dialog" aria-modal="true" aria-labelledby="chronicle-title">
        <header className="ops-window-head">
          <span className="ops-window-icon"><PixelIcon name="hourglass" size={40} /></span>
          <div>
            <p className="eyebrow">{game.companyName} · {longDate(game.date)}</p>
            <h2 id="chronicle-title">Chronicle</h2>
          </div>
          <button className="ops-close" onClick={onClose} aria-label="Close">
            <PixelIcon name="crossmark" size={18} />
          </button>
        </header>
        <div className="ops-window-body">
          {!game.arena && (
            <p className="chronicle-opening">
              <button id="chronicle-opening" className="link-btn small" onClick={() => onReplay(OPENING_CUTSCENE)}>
                ▶ Watch the opening: {CUTSCENES[OPENING_CUTSCENE].title}
              </button>
            </p>
          )}
          <h4 className="sub-head">Eras</h4>
          <ol className="era-track">
            {ERAS.map((e) => {
              const reached = e.n === 6 ? save.seen.includes("era-6") || collapse : e.n <= save.maxEra;
              return (
                <li key={e.n} className={`era-step${reached ? " is-reached" : ""}${e.n === current ? " is-current" : ""}${e.n === 6 ? " is-dark" : ""}`}>
                  <PixelIcon name={reached ? e.icon : "lock"} size={32} />
                  <span className="era-num">Era {e.numeral}</span>
                  <strong>{reached ? e.name : "???"}</strong>
                  <span className="muted small">{reached ? e.tagline : e.how}</span>
                  {reached && save.seen.includes(e.cutscene) && (
                    <button className="link-btn small" onClick={() => onReplay(e.cutscene)}>
                      ▶ Watch again
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          <h4 className="sub-head">
            Achievements · {got} of {ACHIEVEMENTS.length}
          </h4>
          <div className="ach-grid">
            {ACHIEVEMENTS.map((a) => {
              const when = save.unlocked[a.id];
              return (
                <div key={a.id} className={`ach-cell tone-${a.tone}${when ? " is-got" : ""}`} title={when ? `${a.text} (${longDate(when)})` : a.tone === "bad" ? "Something you'd rather not see." : a.text}>
                  <PixelIcon name={when ? a.icon : "lock"} size={28} />
                  <span className="ach-cell-title">{when ? a.title : "???"}</span>
                  {when && a.cutscene && save.seen.includes(a.cutscene) && CUTSCENES[a.cutscene] && (
                    <button className="link-btn small" onClick={() => onReplay(a.cutscene!)}>
                      ▶
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
