import { CAPABILITIES } from "../../content/capabilities";
import { RIVALS } from "../../content/rivals";

// The intelligence scale behind the Public models table: 0 to 150 (AGI), then an arrow and an ellipsis for
// everything past it. Each marked point is a capability level; hover it to see what models at that level can
// do, and which models (the game's fictional versions of real ones) sit there.

const MAX = 150;
const MARKS = CAPABILITIES.filter((c) => c.iq <= MAX);

/** Up to three released models from real history at or above this mark and below the next one. */
function modelsAt(i: number): string[] {
  const lo = MARKS[i].iq;
  const hi = MARKS[i + 1]?.iq ?? Infinity;
  const found = RIVALS.flatMap((r) => r.releases.filter((m) => m.iq >= lo && m.iq < hi).map((m) => ({ ...m, lab: r.name })));
  return found
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-3)
    .map((m) => `${m.name} (${m.lab}, ${m.date.slice(0, 4)})`);
}

export function IntelligenceScale() {
  return (
    <div className="iq-scale" role="group" aria-label="Intelligence scale">
      <div className="iq-track">
        <div className="iq-line" />
        {[0, 50, 100, 150].map((t) => (
          <span key={t} className="iq-tick" style={{ left: `${(t / MAX) * 100}%` }}>{t}</span>
        ))}
        {MARKS.map((c, i) => {
          const agi = c.iq === MAX;
          const models = modelsAt(i);
          return (
            <span
              key={c.iq}
              className={`iq-mark${i % 2 ? " is-low" : ""}${agi ? " is-agi" : ""}`}
              style={{ left: `${(c.iq / MAX) * 100}%` }}
              tabIndex={0}
              aria-label={`${c.iq}: ${agi ? "AGI" : c.name}`}
            >
              <span className="iq-dot" />
              <span className={`iq-tip${c.iq > 110 ? " to-left" : c.iq < 30 ? " to-right" : ""}`} role="tooltip">
                <strong>{c.iq} · {agi ? "AGI" : c.name}</strong>
                <span>{agi ? "Smarter than the best human in every field, and able to improve its own design." : c.detail}</span>
                {c.iq === 100 && <span className="muted">The average person is 100.</span>}
                <span className="muted">{models.length ? `Models like ${models.join(", ")}.` : "No model has reached this yet."}</span>
              </span>
            </span>
          );
        })}
        <span className="iq-beyond" tabIndex={0} aria-label="Beyond 150: superintelligence">
          <span className="iq-arrow" aria-hidden>→</span>
          <span className="iq-ellipsis" aria-hidden>…</span>
          <span className="iq-tip to-left" role="tooltip">
            <strong>Superintelligence</strong>
            <span>Abilities limited merely by the physical constraints of reality.</span>
          </span>
        </span>
      </div>
      <p className="muted small">Hover a point to see what models at that level can do.</p>
    </div>
  );
}
