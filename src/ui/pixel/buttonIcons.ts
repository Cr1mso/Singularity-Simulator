// Buttons all over the game get a pixel icon by their id, through one injected stylesheet: a ::before image
// in front of the label. Buttons that draw their own icon (icon-btn, station and tile buttons) are left alone.
import { iconUrl, type IconName } from "./PixelIcon";

const RULES: [string, IconName][] = [
  ["#upgrade-place", "crane"],
  ["#demolish-place", "bomb"],
  ["#buy-land", "flag"],
  ["#move-hq", "campus"],
  ['[id^="hirefire-"]', "hire"],
  ["#buy-rack", "server"],
  ['[id^="buy-gpus"]', "gpu"],
  ['[id^="rsi-stop-"]', "crossmark"],
  ['[id^="hunt-"]', "magnifier"],
  ["#start-training", "train"],
  ["#start-post", "train"],
  ["#use-research", "bulb"],
  ["#swap-gpus", "gpu"],
  ['[id^="sell-gpus-"]', "coin"],
  ['[id^="sell-all-gpus-"]', "coin"],
  ['[id^="open-farm-"]', "server"],
  ['[id^="release-"]', "rocket"],
  ["#open-investors", "moneybag"],
  ["#accept-offer", "handshake"],
  ["#grow-pool", "people"],
  ["#start-ipo", "chart"],
  ["#found-company", "document"],
  ["#envy-chips", "gpu"],
  ["#unlock", "bulb"],
  ["#bribe", "briefcase"],
  ['[id^="offer-"]', "magnet"],
  ["#poach", "magnet"],
  ['[id^="hire-lead-"]', "hire"],
  ["#start-scraping", "pickaxe"],
  ["#stop-scraping", "crossmark"],
  ["#start-campaign-image", "sparkle"],
  ["#start-campaign-smear", "skull"],
  ['[id^="stop-campaign-"]', "crossmark"],
  ["#briefing-begin", "flag"],
  ["#menu-resume", "check"],
  ["#menu-settings-ingame", "gear"],
  ["#menu-restart", "loop"],
  ["#menu-debug", "magnifier"],
  ["#menu-quit", "crossmark"],
  ["#over-restart", "loop"],
  ["#over-quit", "crossmark"],
];

export function installButtonIcons() {
  if (typeof document === "undefined" || document.getElementById("px-button-icons")) return;
  const css: string[] = [];
  const selectors: string[] = [];
  for (const [sel, icon] of RULES) {
    let url: string;
    try {
      url = iconUrl(icon);
    } catch {
      continue; // an icon that doesn't exist: no picture
    }
    const s = `button${sel}:not(.icon-btn):not(.station-btn)`;
    selectors.push(`${s}::before`);
    css.push(`${s}::before{background-image:url("${url}")}`);
  }
  css.unshift(
    `${selectors.join(",")}{content:"";display:inline-block;width:18px;height:18px;margin:-3px 7px -3px 0;vertical-align:-4px;background-size:contain;background-repeat:no-repeat;image-rendering:pixelated;filter:drop-shadow(1px 1px 0 rgba(0,0,0,.35))}`,
    `button:disabled::before{filter:grayscale(1) opacity(.6)}`,
  );
  const el = document.createElement("style");
  el.id = "px-button-icons";
  el.textContent = css.join("\n");
  document.head.appendChild(el);
}
