// Pixel-art icons: 16x16 palette grids (iconData.ts, drawn by tools/icons.py) turned into crisp SVG images.
import { ICON_DATA, PIXEL_PALETTE, type IconName } from "./iconData";

export type { IconName };

const cache = new Map<string, string>();

/** An SVG data URL for an icon, merged into horizontal runs so it stays small. */
export function iconUrl(name: IconName): string {
  const hit = cache.get(name);
  if (hit) return hit;
  const rows = ICON_DATA[name] as readonly string[];
  let rects = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === ch) w++;
      rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${PIXEL_PALETTE[ch]}"/>`;
      x += w;
    }
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  cache.set(name, url);
  return url;
}

export function PixelIcon({ name, size = 24, className = "", title }: { name: IconName; size?: number; className?: string; title?: string }) {
  return <img className={`px-icon ${className}`} src={iconUrl(name)} width={size} height={size} alt={title ?? ""} aria-hidden={title ? undefined : true} title={title} draggable={false} />;
}

export function isIcon(name: string): name is IconName {
  return name in ICON_DATA;
}
