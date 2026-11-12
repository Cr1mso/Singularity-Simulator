import type React from "react";

/** A button for an operation, with a line on what it does and, when it can't be done, why. */
export function Action({ id, why, onClick, label, children }: { id: string; why: string | null; onClick: () => void; label: string; children?: React.ReactNode }) {
  return (
    <div className="op-action">
      <button id={id} className="hq-btn" disabled={!!why} title={why ?? undefined} onClick={onClick}>
        {label}
      </button>
      {children && <span className="muted small">{children}</span>}
      {why && <span className="why small">{why}</span>}
    </div>
  );
}

export function Meter({ value, max = 100, danger }: { value: number; max?: number; danger?: boolean }) {
  return (
    <div className={`progress${danger ? " danger" : ""}`}>
      <div style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}
