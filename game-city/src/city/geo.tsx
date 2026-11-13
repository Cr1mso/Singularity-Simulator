export const TW = 32; // half a cell's width on screen
export const TH = 16; // half a cell's height

export function p(x: number, y: number, z = 0): [number, number] {
  return [(x - y) * TW, (x + y) * TH - z];
}
export const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
export const quad = (x0: number, y0: number, x1: number, y1: number, z = 0) => pts([p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z)]);

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

/** An isometric box on cells [x0,x1]×[y0,y1], from height z0 up `h` pixels. */
export function Box({ x0, y0, x1, y1, h, color, z0 = 0, windows = 0, glass, dash = "5 4", rim, winClass }: { x0: number; y0: number; x1: number; y1: number; h: number; color: string; z0?: number; windows?: number; glass?: string; dash?: string; rim?: string; winClass?: string }) {
  const W = p(x0, y1, z0), S = p(x1, y1, z0), E = p(x1, y0, z0), N = p(x0, y0, z0);
  const up = (q: [number, number], z: number): [number, number] => [q[0], q[1] - z];
  const floors = Math.max(0, Math.floor(windows));
  const win = glass ?? "rgba(214,236,250,0.75)";
  return (
    <g>
      <polygon points={pts([W, S, up(S, h), up(W, h)])} fill={color} />
      <polygon points={pts([S, E, up(E, h), up(S, h)])} fill={shade(color, 0.74)} />
      <polygon points={pts([up(N, h), up(E, h), up(S, h), up(W, h)])} fill={shade(color, 1.18)} />
      {floors > 0 && (
        <g stroke={win} strokeWidth={Math.min(5, (h / floors) * 0.45)} strokeDasharray={dash} className={winClass}>
          {Array.from({ length: floors }, (_, i) => {
            const z = (h * (i + 0.55)) / (floors + 0.3);
            return (
              <g key={i}>
                <line x1={W[0] + 4} y1={W[1] - z + 2} x2={S[0] - 3} y2={S[1] - z - 1.5} />
                <line x1={S[0] + 3} y1={S[1] - z - 1.5} x2={E[0] - 4} y2={E[1] - z + 2} strokeOpacity="0.65" />
              </g>
            );
          })}
        </g>
      )}
      {rim && <polyline points={pts([up(W, h), up(N, h), up(E, h)])} fill="none" stroke={rim} strokeWidth="1.2" opacity="0.8" />}
      {rim && <polyline points={pts([up(W, h), up(S, h), up(E, h)])} fill="none" stroke={rim} strokeWidth="1.6" />}
      {rim && <line x1={S[0]} y1={S[1]} x2={S[0]} y2={S[1] - h} stroke={rim} strokeWidth="1" opacity="0.6" />}
    </g>
  );
}

