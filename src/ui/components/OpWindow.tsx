// An operation's window: a pop-up from the Operations tab, or, opened from a building on the map (`side`), a panel
// that takes the building's place in the campus side panel (with a back link there to the building).
import type { ReactNode } from "react";

interface Props {
  side?: boolean;
  eyebrow: string;
  title: string;
  titleId: string;
  closeId: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function OpWindow({ side, eyebrow, title, titleId, closeId, wide, onClose, children }: Props) {
  if (side)
    return (
      <section className="op-side" aria-labelledby={titleId}>
        <p className="eyebrow">{eyebrow}</p>
        <h3 id={titleId} className="op-side-title">{title}</h3>
        {children}
      </section>
    );
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className={`modal${wide ? " wide-modal" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button id={closeId} className="link-btn" onClick={onClose}>Close</button>
        </header>
        {children}
      </section>
    </div>
  );
}
