import { useEffect, useRef, useState } from "react";
import { TWID_AUTHOR_BY_ID } from "../../content/twids";
import { TEXTERS } from "../../content/texts";
import type { GameState, PhoneText, Twid } from "../../engine/game";
import { longDate } from "../format";
import { Portrait, accountLook } from "../people/Portrait";
import { TWID_PORTRAIT } from "../../content/cast";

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
      {TWID_PORTRAIT[twid.author] ? (
        <Portrait look={accountLook(twid.author)} size={36} className="twid-avatar twid-portrait" />
      ) : (
        <span className="twid-avatar" style={{ background: a.color }} aria-hidden="true">
          {initials(a.name)}
        </span>
      )}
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
        {TWID_PORTRAIT[text.from] ? (
          <Portrait look={accountLook(text.from)} size={28} className="twid-avatar ptext-avatar twid-portrait" />
        ) : (
          <span className="twid-avatar ptext-avatar" style={{ background: who?.color ?? "#555" }} aria-hidden="true">
            {initials(who?.name ?? "?")}
          </span>
        )}
        <strong>{who?.name ?? text.from}</strong>
        <span className="twid-handle">{longDate(text.date)}</span>
      </header>
      <p className="ptext-bubble">{text.text}</p>
    </article>
  );
}

type Item = { kind: "twid"; item: Twid } | { kind: "text"; item: PhoneText };

type App = "twiddle" | "messages";
type Muted = Record<App, boolean>;
const MUTE_KEY = "ss-phone-muted"; // "1" was the old mute-everything
function loadMuted(): Muted {
  try {
    const v = localStorage.getItem(MUTE_KEY);
    if (v === "1") return { twiddle: true, messages: true };
    const m = v ? JSON.parse(v) : null;
    return { twiddle: !!m?.twiddle, messages: !!m?.messages };
  } catch {
    return { twiddle: false, messages: false };
  }
}
const appOf = (i: Item): App => (i.kind === "text" ? "messages" : "twiddle");

/** The phone in the bottom bar: its screen shows Twiddle (or a new text), it buzzes when something
 * arrives, shows it above the phone, and opens Twiddle and Messages when clicked. */
export function TwiddlePhone({ game }: { game: GameState }) {
  const twids = game.twids ?? [];
  const texts = game.texts ?? [];
  const latest = Math.max(texts[0]?.id ?? 0, twids[0]?.id ?? 0);
  const [seenTwid, setSeenTwid] = useState(twids[0]?.id ?? 0); // anything from before this session isn't news
  const [seenText, setSeenText] = useState(texts[0]?.id ?? 0);
  const [shown, setShown] = useState<Item | null>(null);
  const [buzz, setBuzz] = useState(0);
  const [open, setOpen] = useState<null | App>(null);
  const [muted, setMuted] = useState(loadMuted);
  const last = useRef(latest);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const before = last.current;
    last.current = latest;
    if (latest <= before) return;
    // the newest arrival from an app that isn't muted; a muted app gets no pop-up or shake, only the badge
    const t = muted.messages ? undefined : texts.find((x) => x.id > before);
    const w = muted.twiddle ? undefined : twids.find((x) => x.id > before);
    const newest: Item | null = t && (!w || t.id > w.id) ? { kind: "text", item: t } : w ? { kind: "twid", item: w } : null;
    if (!newest) return;
    setShown(newest);
    setBuzz((b) => b + 1);
    try {
      navigator.vibrate?.(newest?.kind === "text" ? [120, 80, 120] : 180);
    } catch {
      // not every browser can
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(null), SHOW_MS);
  }, [latest, twids, texts, muted]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (open === "twiddle") setSeenTwid(twids[0]?.id ?? 0);
    if (open === "messages") setSeenText(texts[0]?.id ?? 0);
  }, [open, twids, texts]);
  const toggleMute = (app: App) =>
    setMuted((m) => {
      const next = { ...m, [app]: !m[app] };
      try {
        localStorage.setItem(MUTE_KEY, JSON.stringify(next));
      } catch {
        // only a convenience
      }
      if (next[app]) setShown((s) => (s && appOf(s) === app ? null : s));
      return next;
    });

  const newTwids = twids.filter((t) => t.id > seenTwid).length;
  const newTexts = texts.filter((t) => t.id > seenText).length;
  const unread = newTwids + newTexts;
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
              <button
                id="phone-mute"
                className="link-btn"
                aria-label={`${muted[open] ? "Turn on" : "Turn off"} ${open === "twiddle" ? "Twiddle" : "Messages"} notifications`}
                title={`${open === "twiddle" ? "Twiddle" : "Messages"} notifications ${muted[open] ? "off" : "on"}`}
                onClick={() => toggleMute(open)}
              >
                {muted[open] ? "🔕" : "🔔"}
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
        className={`twiddle-phone${buzz ? " is-buzzing" : ""}`}
        aria-label={unread ? `Phone: ${unread} new` : "Phone: Twiddle and Messages"}
        title="Twiddle and Messages"
        onClick={() => (setShown(null), setOpen((o) => (o ? null : newTexts > 0 && newTwids === 0 ? "messages" : "twiddle")))}
      >
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
          <rect x="6" y="2" width="12" height="20" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <line x1="10" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12" cy="18.5" r="1" fill="currentColor" />
        </svg>
        {unread > 0 && <span className="twiddle-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
    </div>
  );
}
