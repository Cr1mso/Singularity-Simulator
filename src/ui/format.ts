import { getSettings } from "./settings";

export function money(n: number): string {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M`;
  if (a >= 1e5) return `${sign}$${Math.round(a / 1e3)}K`;
  if (a >= 100 || Number.isInteger(a)) return `${sign}$${Math.round(a).toLocaleString("en-US")}`;
  return `${sign}$${a.toFixed(2)}`; // small change counts when you're broke
}

/** Compute as flops (one unit is a 2017 GPU, 0.125 petaflops); the engine uses the same wording in its messages. */
export { flopsText as flops } from "../engine/game";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats a game date using the player's date-format setting. */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const fmt = getSettings().visual.dateFormat;
  if (fmt === "iso") return iso;
  if (fmt === "mdy") return `${MONTHS[m - 1]} ${d}, ${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Replaces {founder}, {company} etc. in content text. */
export function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}
