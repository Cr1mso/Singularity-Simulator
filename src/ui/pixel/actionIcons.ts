// Which pixel icon goes on which operation button, worked out from the button's id.
import type { IconName } from "./PixelIcon";

const RULES: [RegExp, IconName][] = [
  [/^steal-gpus/, "gpu"],
  [/^take-uni-data/, "disk"],
  [/^case-watch/, "magnifier"],
  [/^case-trail/, "spider"],
  [/^case-witnesses/, "magnifier"],
  [/^lawyer-/, "gavel"],
  [/^agent-recon/, "magnifier"],
  [/^bribe/, "briefcase"],
  [/^recon-.*-plans$/, "scroll"],
  [/^recon-.*-lab$/, "flask"],
  [/^recon-.*-datacenter$/, "server"],
  [/^recon-.*-talent$/, "talent"],
  [/^tip-/, "envelope"],
  [/^sab-.*-hack$/, "bomb"],
  [/^sab-.*-supply$/, "gpu"],
  [/^sab-.*-weights$/, "disk"],
  [/^sab-/, "bomb"],
  [/^sue-/, "gavel"],
  [/^agent-/, "spy"],
  [/^offer-/, "magnet"],
  [/^event-fund/, "party"],
  [/^event-recruit/, "handshake"],
  [/^data-crawl/, "spider"],
  [/^data-buy/, "cart"],
  [/^data-synthetic/, "flask"],
  [/^data-partner/, "handshake"],
  [/^align-/, "shield"],
  [/^rsi-/, "loop"],
  [/^si-science/, "atom"],
  [/^si-math/, "bulb"],
  [/^si-brief/, "scroll"],
  [/^si-manipulate/, "megaphone"],
  [/^si-infiltrate/, "spy"],
  [/^si-sabotage/, "bomb"],
  [/^robot-factory/, "factory"],
  [/^war-/, "swords"],
  [/^bio-/, "dna"],
  [/^virus-/, "biohazard"],
  [/^goo/, "goo"],
  [/^matrix/, "cube"],
  [/^open-train/, "train"],
  [/^open-deploy/, "rocket"],
  [/^open-get-data/, "database"],
  [/^models-info/, "book"],
];

export function iconForAction(id: string): IconName | null {
  for (const [re, icon] of RULES) if (re.test(id)) return icon;
  return null;
}
