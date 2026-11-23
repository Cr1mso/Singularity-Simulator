// A pixel-art profile picture: a cast member, an account or talent id (drawn from the id), or a given look.
import { CAST_BY_ID, ELITE_PORTRAIT, TWID_PORTRAIT, type PixelLook } from "../../content/cast";
import { lookFromSeed, portraitUrl } from "./pixelPeople";

export function castLook(id: string): PixelLook | null { return CAST_BY_ID[id]?.look ?? null; }
/** The look for a Twiddle account or texter: its cast member, else one made from the id. */
export function accountLook(author: string): PixelLook { return castLook(TWID_PORTRAIT[author] ?? "") ?? lookFromSeed("acct:" + author); }
/** The look for a talent (elite) id. */
export function eliteLook(id: string): PixelLook { return castLook(ELITE_PORTRAIT[id] ?? "") ?? lookFromSeed("elite:" + id); }

export function Portrait({ look, size = 40, className = "", title }: { look: PixelLook; size?: number; className?: string; title?: string }) {
  return <img className={`pixel-portrait ${className}`} src={portraitUrl(look)} width={size} height={size} alt={title ?? ""} aria-hidden={title ? undefined : true} title={title} draggable={false} />;
}
