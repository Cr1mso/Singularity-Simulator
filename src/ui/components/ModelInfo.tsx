import { CAPABILITIES, capabilityLevel } from "../../content/capabilities";
import { toIq } from "../../content/difficulty";
import { iqText } from "../../engine/game";

/** What a model can do, and what the next levels of intelligence would add. */
export function ModelInfo({ name, owner, score, onClose }: { name: string; owner: string; score: number; onClose: () => void }) {
  const iq = toIq(score);
  const level = capabilityLevel(iq);
  const shown = CAPABILITIES.slice(0, Math.min(CAPABILITIES.length, level + 3));
  return (
    <div className="modal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal model-info" role="dialog" aria-modal="true" aria-labelledby="model-info-title">
        <p className="eyebrow">{owner}</p>
        <h2 id="model-info-title">{name}</h2>
        <p className="muted">
          Intelligence <strong className="mono">{iqText(score)}</strong>. An average person is 100 and superintelligence is 150.
        </p>
        <h4 className="sub-head">What it can do</h4>
        <ul className="cap-list">
          {shown.map((c, i) => (
            <li key={c.name} className={i <= level ? "cap-have" : "cap-next"}>
              <span className="cap-mark" aria-hidden="true">{i <= level ? "✓" : "○"}</span>
              <span>
                <strong>{c.name}</strong> <span className="muted small mono">{c.iq.toLocaleString("en-US")}</span>
                <br />
                <span className="small">{i <= level ? c.detail : `Needs intelligence ${c.iq.toLocaleString("en-US")}. ${c.detail}`}</span>
              </span>
            </li>
          ))}
          {level < 0 && <li className="muted small">Nothing useful yet. It mostly strings words together.</li>}
        </ul>
        <button id="model-info-close" className="primary-btn" autoFocus onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}
