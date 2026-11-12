import { useEffect, useRef, useState } from "react";
import { TWID_AUTHOR_BY_ID } from "../../content/twids";
import { TEXTERS } from "../../content/texts";
import type { GameState, PhoneText, Twid } from "../../engine/game";
import { longDate } from "../format";

const SHOW_MS = 9000;

function count(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}K`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

/** One twid, drawn like a post on a social network. */
export function TwidCard({ twid }: { twid: Twid }) {
  const a = TWID_AUTHOR_BY_ID[twid.author];
  if (!a) return null;
  return (
    <article className="twid">
      <span className="twid-avatar" style={{ background: a.color }} aria-hidden="true">
        {initials(a.name)}
      </span>
      <div className="twid-body">
        <header className="twid-head">
          <strong className="twid-name">{a.name}</strong>
          {a.verified && (
            <span className="twid-check" aria-label="Verified" title="Verified">
              ✓
            </span>
          )}
          <span className="twid-handle">
            @{a.handle} · {longDate(twid.date)}
          </span>
        </header>
        <p className="twid-text">{twid.text}</p>
        <footer className="twid-foot">
          <span title="Retwids">⇄ {count(twid.retwids)}</span>
          <span title="Likes">♥ {count(twid.likes)}</span>
        </footer>
      </div>
    </article>
  );
}

/** A text message, drawn as a chat bubble. */
export function TextBubble({ text }: { text: PhoneText }) {
  const who = TEXTERS[text.from];
  return (
    <article className="ptext">
      <header className="ptext-head">
        <span className="twid-avatar ptext-avatar" style={{ background: who?.color ?? "#555" }} aria-hidden="true">
          {initials(who?.name ?? "?")}
        </span>
        <strong>{who?.name ?? text.from}</strong>
        <span className="twid-handle">{longDate(text.date)}</span>
      </header>
      <p className="ptext-bubble">{text.text}</p>
    </article>
  );
}

type Item = { kind: "twid"; item: Twid } | { kind: "text"; item: PhoneText };

// ---------- sounds, made on the spot with Web Audio ----------
let audio: AudioContext | null = null;
function ctx(): AudioContext | null {
  try {
    audio = audio ?? new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    return audio;
  } catch {
    return null;
  }
}
function tone(ac: AudioContext, at: number, from: number, to: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ac.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}
/** A little bird chirp, for a twid. */
function chirp() {
  const ac = ctx();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  tone(ac, t, 2400, 3900, 0.07, 0.12);
  tone(ac, t + 0.09, 2700, 4300, 0.07, 0.12);
  tone(ac, t + 0.2, 3000, 2200, 0.09, 0.08);
}
/** A bright two-note ding, for a text. */
function ding() {
  const ac = ctx();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  tone(ac, t, 1318, 1318, 0.35, 0.14);
  tone(ac, t + 0.13, 1760, 1760, 0.5, 0.12);
  tone(ac, t + 0.13, 2637, 2637, 0.3, 0.03);
}
const MUTE_KEY = "ss-phone-muted";
function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/** The phone in the bottom bar: its screen shows Twiddle (or a new text), it buzzes and chirps or dings when something
 * arrives, shows it above the phone, and opens Twiddle and Messages when clicked. */
export function TwiddlePhone({ game }: { game: GameState }) {
  const twids = game.twids ?? [];
  const texts = game.texts ?? [];
  const newest: Item | null =
    (texts[0]?.id ?? 0) > (twids[0]?.id ?? 0) ? { kind: "text", item: texts[0] } : twids[0] ? { kind: "twid", item: twids[0] } : null;
  const latest = newest?.item.id ?? 0;
  const [seenTwid, setSeenTwid] = useState(twids[0]?.id ?? 0); // anything from before this session isn't news
  const [seenText, setSeenText] = useState(texts[0]?.id ?? 0);
  const [shown, setShown] = useState<Item | null>(null);
  const [buzz, setBuzz] = useState(0);
  const [open, setOpen] = useState<null | "twiddle" | "messages">(null);
  const [muted, setMuted] = useState(loadMuted);
  const last = useRef(latest);
  const timer = useRef<number | undefined>(undefined);
  const lastSound = useRef(0);

  useEffect(() => {
    if (latest <= last.current) {
      last.current = latest;
      return;
    }
    last.current = latest;
    setShown(newest);
    setBuzz((b) => b + 1);
    const now = Date.now();
    if (!muted && now - lastSound.current > 700) {
      lastSound.current = now;
      if (newest?.kind === "text") ding();
      else chirp();
    }
    try {
      navigator.vibrate?.(newest?.kind === "text" ? [120, 80, 120] : 180);
    } catch {
      // not every browser can
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(null), SHOW_MS);
  }, [latest, newest, muted]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (open === "twiddle") setSeenTwid(twids[0]?.id ?? 0);
    if (open === "messages") setSeenText(texts[0]?.id ?? 0);
  }, [open, twids, texts]);
  const toggleMute = () =>
    setMuted((m) => {
      try {
        localStorage.setItem(MUTE_KEY, m ? "0" : "1");
      } catch {
        // only a convenience
      }
      return !m;
    });

  const newTwids = twids.filter((t) => t.id > seenTwid).length;
  const newTexts = texts.filter((t) => t.id > seenText).length;
  const unread = newTwids + newTexts;
  const screenText = newTexts > 0 && texts[0] ? { kind: "text" as const, item: texts[0] } : twids[0] ? { kind: "twid" as const, item: twids[0] } : null;
  return (
    <div className="phone-dock">
      {open ? (
        <section className="twiddle-feed" role="dialog" aria-label={open === "twiddle" ? "Twiddle" : "Messages"}>
          <header className="twiddle-feed-head">
            <span className="twiddle-tabs" role="tablist">
              <button id="phone-tab-twiddle" role="tab" aria-selected={open === "twiddle"} className={`twiddle-tab${open === "twiddle" ? " is-on" : ""}`} onClick={() => setOpen("twiddle")}>
                Twiddle{newTwids > 0 && open !== "twiddle" ? ` (${newTwids})` : ""}
              </button>
              <button id="phone-tab-messages" role="tab" aria-selected={open === "messages"} className={`twiddle-tab${open === "messages" ? " is-on" : ""}`} onClick={() => setOpen("messages")}>
                Messages{newTexts > 0 && open !== "messages" ? ` (${newTexts})` : ""}
              </button>
            </span>
            <span className="twiddle-head-btns">
              <button id="phone-mute" className="link-btn" aria-label={muted ? "Turn phone sounds on" : "Mute the phone"} title={muted ? "Sounds off" : "Sounds on"} onClick={toggleMute}>
                {muted ? "🔕" : "🔔"}
              </button>
              <button id="twiddle-close" className="link-btn" aria-label="Close the phone" onClick={() => setOpen(null)}>
                ×
              </button>
            </span>
          </header>
          <div className="twiddle-feed-list">
            {open === "twiddle" ? (
              twids.length ? twids.map((t) => <TwidCard key={t.id} twid={t} />) : <p className="muted small twiddle-empty">Nobody has twidded yet.</p>
            ) : texts.length ? (
              texts.map((t) => <TextBubble key={t.id} text={t} />)
            ) : (
              <p className="muted small twiddle-empty">No messages.</p>
            )}
          </div>
        </section>
      ) : (
        shown && (
          <button className="twiddle-pop" onClick={() => (setShown(null), setOpen(shown.kind === "text" ? "messages" : "twiddle"))} aria-label={shown.kind === "text" ? "Open Messages" : "Open Twiddle"}>
            {shown.kind === "twid" ? <TwidCard twid={shown.item} /> : <TextBubble text={shown.item} />}
          </button>
        )
      )}
      <button
        id="twiddle-phone"
        key={buzz}
        className={`phone${buzz ? " is-buzzing" : ""}`}
        aria-label={unread ? `Phone: ${unread} new` : "Phone: Twiddle and Messages"}
        title="Twiddle and Messages"
        onClick={() => (setShown(null), setOpen((o) => (o ? null : newTexts > 0 && newTwids === 0 ? "messages" : "twiddle")))}
      >
        <span className="phone-speaker" aria-hidden="true" />
        <span className={`phone-screen${screenText?.kind === "text" ? " is-messages" : ""}`}>
          <span className="phone-app">
            {screenText?.kind === "text" ? "Messages" : "Twiddle"}
            {unread > 0 && <span className="phone-badge">{unread > 9 ? "9+" : unread}</span>}
          </span>
          {screenText ? (
            <span className="phone-line">
              <span className="phone-dot" style={{ background: (screenText.kind === "text" ? TEXTERS[screenText.item.from]?.color : TWID_AUTHOR_BY_ID[screenText.item.author]?.color) ?? "#888" }} />
              <span className="phone-preview">
                <strong>{screenText.kind === "text" ? TEXTERS[screenText.item.from]?.name : TWID_AUTHOR_BY_ID[screenText.item.author]?.name}</strong> {screenText.item.text}
              </span>
            </span>
          ) : (
            <span className="phone-line phone-preview">No twids yet</span>
          )}
        </span>
        <span className="phone-home" aria-hidden="true" />
      </button>
    </div>
  );
}
