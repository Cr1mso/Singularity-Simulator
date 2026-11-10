// A large, faint pencil-shaded silhouette of a quote's speaker, drawn behind the quote.
import { useId, type ReactNode } from "react";
import { SPEAKERS, type Quote, type SpeakerLook } from "../../content/quotes";

const PLAIN: SpeakerLook = { hair: "tousled", build: "medium", wear: "collar" };

// Head and hair are drawn in a small grid (head centred on x=80, eyes near y=79) and scaled up
// onto the 420x420 drawing (that point lands at 210,135).
const headTransform = (scale = 1) => `translate(210 135) scale(${2.75 * scale}) translate(-80 -78)`;

interface Face {
  top: number;
  height: number;
  temple: number;
  cheek: number;
  jaw: number;
}

function faceOf(look: SpeakerLook): Face {
  return { top: 52.5, height: 51, temple: 20.5, cheek: 19.5, jaw: 12, ...look.face };
}

/** Circles in an arc, for curly hair (head grid). */
function curls(cx: number, cy: number, r: number, size: number, from: number, to: number, n: number): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    const s = size * (0.85 + (0.3 * ((i * 7) % 5)) / 4);
    out.push(<circle key={`c${r}-${cy}-${i}`} cx={cx + r * Math.cos(a)} cy={cy - r * Math.sin(a)} r={s} />);
  }
  return out;
}

/** A full beard from the cheeks down over the top of the chest (head grid). */
function beardPath(f: Face): string {
  const y = f.top + 0.68 * f.height;
  const b = f.top + f.height;
  const c = f.cheek;
  return (
    `M${80 - c - 0.5},${y} C${80 - c - 1.5},${b} ${80 - c + 1},${b + 16} 67,${b + 25} ` +
    `L70,${b + 28} L73,${b + 26} L76,${b + 30} L80,${b + 27} L84,${b + 30} L87,${b + 26} L90,${b + 28} L93,${b + 25} ` +
    `C${80 + c - 1},${b + 16} ${80 + c + 1.5},${b} ${80 + c + 0.5},${y} Z`
  );
}

/** Solid head shapes: face, ears, hair, hat, beard. */
function head(look: SpeakerLook, f: Face): ReactNode[] {
  const parts: ReactNode[] = [];
  const earY = f.top + 0.6 * f.height;
  {
    parts.push(<ellipse key="earL" cx={80 - f.temple - 0.6} cy={earY} rx={3.6} ry={6.2} />);
    parts.push(<ellipse key="earR" cx={80 + f.temple + 0.6} cy={earY} rx={3.6} ry={6.2} />);
  }
  parts.push(
    <path key="face" d={`M80,${f.top} C${80 + 0.75 * f.temple},${f.top} ${80 + f.temple},${f.top + 0.18 * f.height} ${80 + f.temple},${f.top + 0.38 * f.height} C${80 + f.temple},${f.top + 0.55 * f.height} ${80 + f.cheek},${f.top + 0.62 * f.height} ${80 + f.cheek},${f.top + 0.7 * f.height} C${80 + f.cheek},${f.top + 0.86 * f.height} ${80 + f.jaw},${f.top + f.height} 80,${f.top + f.height} C${80 - f.jaw},${f.top + f.height} ${80 - f.cheek},${f.top + 0.86 * f.height} ${80 - f.cheek},${f.top + 0.7 * f.height} C${80 - f.cheek},${f.top + 0.62 * f.height} ${80 - f.temple},${f.top + 0.55 * f.height} ${80 - f.temple},${f.top + 0.38 * f.height} C${80 - f.temple},${f.top + 0.18 * f.height} ${80 - 0.75 * f.temple},${f.top} 80,${f.top} Z`} />,
  );
  if (look.glasses) {
    // Temple arms poke out past the face on the way to the ears.
    const y = f.top + 0.5 * f.height;
    parts.push(<rect key="armL" x={80 - f.temple - 2.2} y={y - 0.6} width={3} height={1.3} />);
    parts.push(<rect key="armR" x={80 + f.temple - 0.8} y={y - 0.6} width={3} height={1.3} />);
  }
  if (look.beard === "full") parts.push(<path key="beard" d={beardPath(f)} />);
  const T = f.temple;
  switch (look.hair) {
    case "tousled":
      // Short at the sides, a little height on top, pushed forward over the forehead.
      parts.push(<path key="hair" d="M59,80 C57,66 60,55 68,51 C73,48.5 86,48 93,50.5 C100,53 103,62 101.5,80 C100,72 98,66 94,63 C88,61 70,61 66,63 C62,67 60.5,72 59,80 Z" />);
      parts.push(<ellipse key="t1" cx={68} cy={50.5} rx={3.4} ry={2.2} />, <ellipse key="t2" cx={75.5} cy={48.6} rx={3.6} ry={2.3} />, <ellipse key="t3" cx={83.5} cy={48} rx={3.6} ry={2.3} />, <ellipse key="t4" cx={91} cy={49.3} rx={3.2} ry={2.1} />);
      parts.push(<path key="fringe" d="M63,60 C68,54 82,53 92,56 C86,57 80,60 76,64 C72,61 67,60 63,60 Z" />);
      break;
    case "receding":
      // Combed back: a little volume over the crown and fuller at the back of the sides.
      parts.push(<path key="hair" d={`M${80 - T - 0.8},${f.top + 24} C${80 - T - 1.5},${f.top + 6} 70,${f.top - 3} 80,${f.top - 3} C90,${f.top - 3} ${80 + T + 1.5},${f.top + 6} ${80 + T + 0.8},${f.top + 24} Z`} />);
      break;
    case "cropped":
      // Close-cropped all round, so the head reads just a touch fuller than the skull.
      parts.push(<path key="hair" d={`M${80 - T - 1},${f.top + 30} C${80 - T - 2},${f.top + 8} 68,${f.top - 1.8} 80,${f.top - 1.8} C92,${f.top - 1.8} ${80 + T + 2},${f.top + 8} ${80 + T + 1},${f.top + 30} Z`} />);
      break;
    case "curly": {
      // Tight curls across the top and down to the temples; forehead stays high.
      const cy = f.top + 19;
      parts.push(...curls(80, cy, 21, 3.6, 175, 5, 21));
      parts.push(...curls(80, cy, 16, 3.6, 160, 20, 12));
      parts.push(...curls(80, cy, 10, 3.6, 150, 30, 6));
      for (const s of [-1, 1])
        for (const [dx, dy, r] of [[1.2, 14, 3.2], [0.6, 19, 3], [0, 23.5, 2.7], [-0.6, 27.5, 2.3]])
          parts.push(<circle key={`side${s}${dy}`} cx={80 + s * (T + dx)} cy={f.top + dy} r={r} />);
      break;
    }
    case "wild":
      parts.push(<ellipse key="mass" cx={80} cy={66} rx={29} ry={25} />);
      parts.push(...curls(80, 68, 30, 8.5, 195, -15, 13));
      parts.push(...curls(80, 60, 21, 8, 160, 20, 6));
      break;
    case "wavy":
      // Thick wavy hair with volume at the sides, ending around the jaw with the neck showing.
      // Messy and uneven: tucked behind the left ear, a wavy lock down to the jaw on the right.
      parts.push(
        <path
          key="hair"
          d="M59.5,80 C57,66 60,52 70,47 C76,43 88,42 95,46 C104,51 108,60 107,72 C109,78 106,82 108,88 C110,93 106,97 103.5,99.5 C101,96 100,92 99.5,86 L99,76 C97,66 92,61 84,60 C76,60 68,62 64,68 C62,72 61,76 59.5,80 Z"
        />,
      );
      parts.push(<ellipse key="w1" cx={68} cy={48.5} rx={6} ry={3.6} transform="rotate(-25 68 48.5)" />, <ellipse key="w2" cx={81} cy={44.6} rx={7} ry={3.4} />, <ellipse key="w3" cx={94} cy={47.5} rx={6} ry={3.4} transform="rotate(25 94 47.5)" />, <path key="w4" d="M104,58 Q110,64 107,72 L104,66 Z" />);
      parts.push(<path key="lock" d="M62,56 Q72,45 92,50 Q76,53 69,64 Z" />);
      break;
  }
  if (look.hat === "trilby") {
    parts.push(<path key="crown" d="M58,60 C57,45 61,37 68,33 C73,30 77,32 80,34 C83,32 87,30 92,33 C99,37 103,45 102,60 Z" />);
    parts.push(<path key="brim" d="M47,62 C52,55 108,54 113,61 C110,66 100,64 80,64 C60,64 51,67 47,62 Z" />);
  }
  return parts;
}

/** Shoulders and neck. */
function body(look: SpeakerLook): { shape: ReactNode; shY: number; nw: number } {
  const w = { slim: 150, medium: 168, heavy: 188, big: 206 }[look.build];
  const [shY, nw] = look.neck === "short" ? [236, 35] : [256, 29];
  const L = 210 - w;
  const R = 210 + w;
  const d =
    `M${L},440 C${L + 4},${shY + 72} ${L + 40},${shY + 14} ${L + 100},${shY} ` +
    `C150,${shY - 10} ${210 - nw - 6},${shY - 22} ${210 - nw - 1},${shY - 46} L${210 - nw},175 L${210 + nw},175 ` +
    `L${210 + nw + 1},${shY - 46} C${210 + nw + 6},${shY - 22} 270,${shY - 10} ${R - 100},${shY} ` +
    `C${R - 40},${shY + 14} ${R - 4},${shY + 72} ${R},440 Z`;
  return { shape: <path d={d} />, shY, nw };
}

/** Darker pencil lines over the figure: collars, tie, glasses, hat band, hairline. */
function details(look: SpeakerLook, f: Face, shY: number, nw: number): ReactNode {
  const out: ReactNode[] = [];
  const L = 210 - nw;
  const R = 210 + nw;
  switch (look.wear) {
    case "suit":
      out.push(<path key="lapels" d={`M${L - 4},${shY - 30} L150,${shY + 70} L198,${shY + 120} M${R + 4},${shY - 30} L270,${shY + 70} L222,${shY + 120}`} />);
      out.push(<path key="shirt" d={`M${L + 2},${shY - 40} L210,${shY - 2} L${R - 2},${shY - 40}`} />);
      out.push(<path key="tie" d={`M203,${shY - 4} L217,${shY - 4} L223,${shY + 80} L210,${shY + 98} L197,${shY + 80} Z`} />);
      break;
    case "collar":
      if (look.beard) {
        out.push(<path key="placket" d="M210,300 V440" />);
        break;
      }
      out.push(<path key="collar" d={`M${L - 2},${shY - 48} L${L - 16},${shY - 6} L207,${shY + 6} M${R + 2},${shY - 48} L${R + 16},${shY - 6} L213,${shY + 6}`} />);
      out.push(<path key="placket" d={`M210,${shY + 6} V440`} />);
      break;
    case "tee":
      out.push(<path key="crew" d={`M${L - 4},${shY - 36} Q210,${shY + 2} ${R + 4},${shY - 36}`} />);
      break;
    case "jacket":
      out.push(<path key="stand" d={`M${L - 6},${shY - 66} L${L - 9},${shY - 24} Q210,${shY - 4} ${R + 9},${shY - 24} L${R + 6},${shY - 66}`} />);
      out.push(<path key="zip" d={`M210,${shY - 12} V440`} />);
      break;
  }
  const h: ReactNode[] = [];
  const eyeY = f.top + 0.5 * f.height;
  if (look.glasses === "rimless")
    h.push(
      <path key="glasses" strokeWidth={0.6} d={`M63,${eyeY - 3.5} h13.5 v7.5 h-13.5 Z M83.5,${eyeY - 3.5} h13.5 v7.5 h-13.5 Z M76.5,${eyeY - 2.5} Q80,${eyeY - 4} 83.5,${eyeY - 2.5} M63,${eyeY - 2} L${80 - f.temple},${eyeY - 1} M97,${eyeY - 2} L${80 + f.temple},${eyeY - 1}`} />,
    );
  if (look.glasses === "round")
    h.push(
      <g key="glasses" strokeWidth={1.4}>
        <rect x={63.5} y={eyeY - 5} width={13} height={10.5} rx={4.6} />
        <rect x={83.5} y={eyeY - 5} width={13} height={10.5} rx={4.6} />
        <path d={`M76.5,${eyeY - 2} Q80,${eyeY - 3.5} 83.5,${eyeY - 2} M63.5,${eyeY - 2.5} L${80 - f.temple},${eyeY - 1.5} M96.5,${eyeY - 2.5} L${80 + f.temple},${eyeY - 1.5}`} />
      </g>,
    );
  if (look.glasses === "panto") {
    // Flat across the top, rounding off towards the bottom.
    const lens = (x: number) => {
      const t = eyeY - 4.5;
      const w = 13.5;
      const hh = 10;
      return `M${x + 2},${t} H${x + w - 2} Q${x + w},${t} ${x + w},${t + 2} V${t + 4} C${x + w},${t + hh - 0.5} ${x + w - 3},${t + hh} ${x + w / 2},${t + hh} C${x + 3},${t + hh} ${x},${t + hh - 0.5} ${x},${t + 4} V${t + 2} Q${x},${t} ${x + 2},${t} Z`;
    };
    h.push(
      <g key="glasses" strokeWidth={1.5}>
        <path d={`${lens(63)} ${lens(83.5)}`} />
        <path d={`M76.5,${eyeY - 3} Q80,${eyeY - 4.5} 83.5,${eyeY - 3} M63,${eyeY - 3} L${80 - f.temple},${eyeY - 2} M97,${eyeY - 3} L${80 + f.temple},${eyeY - 2}`} />
      </g>,
    );
  }
  if (look.hair === "curly")
    h.push(
      <path
        key="curlmarks"
        strokeWidth={0.6}
        d={[[66, f.top + 3], [74, f.top - 1], [82, f.top - 2], [90, f.top], [96, f.top + 5], [70, f.top + 7], [86, f.top + 5], [62, f.top + 11], [99, f.top + 12], [78, f.top + 4]]
          .map(([x, y]) => `M${x},${y} a1.6,1.6 0 1,1 1.6,1.6 a0.9,0.9 0 1,1 -0.6,-1`)
          .join(" ")}
      />,
    );
  if (look.hair === "tousled") h.push(<path key="fringe" strokeWidth={0.6} d="M69,57 l-1.5,4 M75,55.5 l-1,5 M81,55 l0,5 M87,55.8 l1,4.5" />);
  if (look.hat === "trilby") h.push(<path key="band" strokeWidth={1.6} d="M58.5,55 C66,52.5 94,52.5 101.5,55" />);
  if (look.hair === "receding") h.push(<path key="hairline" strokeWidth={0.7} d={`M61,${f.top + 16} C63,${f.top + 6} 70,${f.top + 7} 74,${f.top + 4} C77,${f.top + 8} 83,${f.top + 8} 86,${f.top + 4} C90,${f.top + 7} 97,${f.top + 6} 99,${f.top + 16}`} />);
  if (look.hair === "cropped") h.push(<path key="hairline" strokeWidth={0.6} strokeDasharray="1.2 1.2" d={`M61,${f.top + 14} C64,${f.top + 6} 71,${f.top + 6} 75,${f.top + 3} M85,${f.top + 3} C89,${f.top + 6} 96,${f.top + 6} 99,${f.top + 14}`} />);
  if (look.beard === "full") h.push(<path key="beardline" strokeWidth={0.8} d={beardPath(f).replace(/ Z$/, "")} />);
  return (
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" opacity={0.3}>
      <g strokeWidth={3}>{out}</g>
      <g transform={headTransform(look.scale)} strokeWidth={0.9}>{h}</g>
    </g>
  );
}

export function QuoteSilhouette({ look = PLAIN }: { look?: SpeakerLook }) {
  const id = useId().replace(/:/g, "");
  const f = faceOf(look);
  const b = body(look);
  const shape = (
    <>
      {b.shape}
      <g transform={headTransform(look.scale)}>{head(look, f)}</g>
    </>
  );
  return (
    <svg className="quote-figure" viewBox="0 0 420 420" aria-hidden="true">
      <defs>
        {/* Pencil shading: fine diagonal strokes. */}
        <pattern id={`${id}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" strokeWidth="1.6" />
        </pattern>
        {/* Only the outer edge gets a pencil line: strokes are masked off inside the figure. */}
        <mask id={`${id}-out`} maskUnits="userSpaceOnUse" x="-50" y="-50" width="520" height="520">
          <rect x="-50" y="-50" width="520" height="520" fill="#fff" />
          <g fill="#000">{shape}</g>
        </mask>
        <mask id={`${id}-in`} maskUnits="userSpaceOnUse" x="-50" y="-50" width="520" height="520">
          <g fill="#fff">{shape}</g>
        </mask>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
      </defs>
      <g filter={`url(#${id}-soft)`}>
        <g fill="currentColor" opacity={0.1}>{shape}</g>
        <rect x="-50" y="-50" width="520" height="520" fill={`url(#${id}-hatch)`} opacity={0.14} mask={`url(#${id}-in)`} />
        <g fill="none" stroke="currentColor" strokeWidth={4} opacity={0.24} mask={`url(#${id}-out)`}>{shape}</g>
        {details(look, f, b.shY, b.nw)}
      </g>
    </svg>
  );
}

/** A quote with its speaker's silhouette behind it (loading screen and the debug quote browser). */
export function QuoteFigure({ quote }: { quote: Quote }) {
  return (
    <figure className="quote">
      <QuoteSilhouette look={SPEAKERS[quote.author]} />
      <blockquote>{quote.text}</blockquote>
      <figcaption>
        <span className="quote-author">— {quote.author}</span>
        {quote.source && <span className="quote-source">{quote.source}</span>}
      </figcaption>
    </figure>
  );
}
