import { useEffect, useMemo, useState } from "react";
import { QUOTES, SPEAKERS } from "../../content/quotes";
import { Backdrop } from "../components/Backdrop";
import { QuoteSilhouette } from "../components/QuoteSilhouette";
import { loadCountries } from "../mapData";

const STEPS = [
  "Initializing weights",
  "Tokenizing the world",
  "Calibrating government suspicion",
  "Pricing GPUs",
  "Briefing rival labs",
  "Ready",
];

const MIN_MS = 3200;

export function LoadingScreen({ onDone, quoteIndex }: { onDone: () => void; quoteIndex?: number }) {
  const quote = useMemo(() => QUOTES[quoteIndex ?? Math.floor(Math.random() * QUOTES.length)], [quoteIndex]);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const ready = loaded && progress >= 1;

  useEffect(() => {
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([loadCountries(), fonts]).finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / MIN_MS);
      setProgress(p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Go straight on once loading reaches 100%, after a short beat so the full bar is seen.
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(onDone, 400);
    return () => window.clearTimeout(id);
  }, [ready, onDone]);

  const shown = loaded ? progress : Math.min(progress, 0.9);
  const label = STEPS[Math.min(STEPS.length - 1, Math.floor(shown * (STEPS.length - 1)))];

  return (
    <main className="loading">
      <Backdrop />
      <div className="loading-inner">
        <figure className="quote">
          <QuoteSilhouette look={SPEAKERS[quote.author]} />
          <blockquote>{quote.text}</blockquote>
          <figcaption>
            <span className="quote-author">— {quote.author}</span>
            {quote.source && <span className="quote-source">{quote.source}</span>}
          </figcaption>
        </figure>
        <div className="loadbar-wrap">
          <div className="loadbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown * 100)}>
            <div className="loadbar-fill" style={{ transform: `scaleX(${shown})` }} />
          </div>
          <div className="loadbar-label">
            <span>{label}{ready ? "" : "…"}</span>
            <span className="mono">{Math.round(shown * 100)}%</span>
          </div>
        </div>
      </div>
    </main>
  );
}
