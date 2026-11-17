import type React from "react";
import { PixelIcon, type IconName } from "../pixel/PixelIcon";
import { iconForAction } from "../pixel/actionIcons";

/** A button for an operation, with a line on what it does and, when it can't be done, why. Each gets a pixel icon. */
export function Action({ id, why, onClick, label, children, icon }: { id: string; why: string | null; onClick: () => void; label: string; children?: React.ReactNode; icon?: IconName }) {
  const ic = icon ?? iconForAction(id);
  return (
    <div className={`op-action${ic ? " has-icon" : ""}`}>
      <button id={id} className="hq-btn icon-btn" disabled={!!why} title={why ?? undefined} onClick={onClick}>
        {ic && <PixelIcon name={ic} size={20} />}
        <span>{label}</span>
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
