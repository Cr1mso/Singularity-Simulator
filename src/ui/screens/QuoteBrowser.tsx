// Debug: page through every loading-screen quote with the arrow keys.
import { useEffect, useState } from "react";
import { QUOTES } from "../../content/quotes";
import { QuoteFigure } from "../components/QuoteSilhouette";

export function QuoteBrowser({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const n = QUOTES.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <main className="loading">
      <div className="loading-inner">
        <QuoteFigure key={i} quote={QUOTES[i]} />
      </div>
      <nav className="quote-browse" aria-label="Browse quotes">
        <button id="quote-prev" onClick={() => go(-1)} aria-label="Previous quote">←</button>
        <span className="mono">{i + 1} / {n}</span>
        <button id="quote-next" onClick={() => go(1)} aria-label="Next quote">→</button>
        <button id="quote-close" onClick={onClose}>Back (Esc)</button>
      </nav>
    </main>
  );
}
