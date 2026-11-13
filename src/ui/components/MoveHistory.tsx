import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { GameState } from "../../engine/game";
import type { BotStyle } from "../../content/botStyles";
import { longDate } from "../format";

/** An info button that opens a lab's move history: every action it took and what it did. */
export function MoveHistoryButton({ game, name, id, style }: { game: GameState; name: string; id: string; style?: BotStyle }) {
  const [open, setOpen] = useState(false);
  const show = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
  };
  return (
    <>
      <span
        id={id}
        role="button"
        tabIndex={0}
        className="info-btn"
        aria-label={`${name}'s moves`}
        title={`Every move ${name} has made`}
        onClick={show}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && show(e)}
      >
        i
      </span>
      {open && createPortal(<MoveHistory game={game} name={name} style={style} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

/** Everything a lab did, newest first, with what each move did. */
function MoveHistory({ game, name, style, onClose }: { game: GameState; name: string; style?: BotStyle; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const moves = game.moves ?? [];
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal public-record" role="dialog" aria-modal="true" aria-labelledby="move-history-title" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="eyebrow">Move history · last {moves.length.toLocaleString("en-US")} moves</p>
            <h2 id="move-history-title">{name}</h2>
          </div>
          <button id="move-history-close" className="link-btn" onClick={onClose}>Close</button>
        </header>
        {style && (
          <p className="small">
            <strong>Plays as {style.name}.</strong> {style.description}
          </p>
        )}
        {moves.length === 0 ? (
          <p className="muted small">No moves yet. Everything this lab does, like training models, hiring, building and raising money, shows up here with what it did.</p>
        ) : (
          <ul className="record-list move-list">
            {moves.map((m, i) => (
              <li key={`${m.date}-${i}`}>
                <span className="record-date muted small">{longDate(m.date)}</span>
                <span className="record-text">{m.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
