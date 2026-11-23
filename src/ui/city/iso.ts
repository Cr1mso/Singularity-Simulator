// Shared isometric geometry for the city sections: the pack's 64x32 diamond tile.
// u goes east (right-down on screen), v goes south (left-down).
export interface UV { u: number; v: number }
export interface XY { x: number; y: number }
export interface Rect { x: number; y: number; width: number; height: number }

export const project = (u: number, v: number): XY => ({ x: (u - v) * 32, y: (u + v) * 16 });

export type Heading = "e" | "w" | "s" | "n";
export function sampleRoute(distance: number, points: UV[]): UV & { heading: Heading; total: number } {
  const segments = points.map((a, i) => { const b = points[(i + 1) % points.length]; return { a, b, length: Math.hypot(b.u - a.u, b.v - a.v) }; });
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  let remaining = ((distance % total) + total) % total;
  for (const s of segments) {
    if (remaining < s.length) {
      const t = remaining / s.length, du = s.b.u - s.a.u, dv = s.b.v - s.a.v;
      return { u: s.a.u + du * t, v: s.a.v + dv * t, heading: du > 0 ? "e" : du < 0 ? "w" : dv > 0 ? "s" : "n", total };
    }
    remaining -= s.length;
  }
  return { ...points[0], heading: "e", total };
}

export const intersect = (a: Rect, b: Rect) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

export class Camera {
  x = 0; y = 0; zoom = 1; minZoom = 0.12; maxZoom = 4; width = 1; height = 1;
  resize(width: number, height: number) { this.width = width; this.height = height; }
  toWorld(p: XY): XY { return { x: this.x + (p.x - this.width / 2) / this.zoom, y: this.y + (p.y - this.height / 2) / this.zoom }; }
  toScreen(p: XY): XY { return { x: (p.x - this.x) * this.zoom + this.width / 2, y: (p.y - this.y) * this.zoom + this.height / 2 }; }
  zoomAt(p: XY, next: number) {
    const anchor = this.toWorld(p);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, next));
    this.x = anchor.x - (p.x - this.width / 2) / this.zoom;
    this.y = anchor.y - (p.y - this.height / 2) / this.zoom;
  }
  pan(dx: number, dy: number) { this.x -= dx / this.zoom; this.y -= dy / this.zoom; }
  fit(bounds: Rect, insets: { top: number; right: number; bottom: number; left: number }) {
    const width = Math.max(80, this.width - insets.left - insets.right), height = Math.max(80, this.height - insets.top - insets.bottom);
    this.zoom = Math.max(this.minZoom, Math.min(2, width / bounds.width, height / bounds.height));
    this.x = bounds.x + bounds.width / 2 - (insets.left + width / 2 - this.width / 2) / this.zoom;
    this.y = bounds.y + bounds.height / 2 - (insets.top + height / 2 - this.height / 2) / this.zoom;
  }
}
