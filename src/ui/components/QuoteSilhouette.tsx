// A large, faint pencil-shaded silhouette of a quote's speaker, drawn behind the quote.
import { useId, type ReactNode } from "react";
import { SPEAKERS, type Quote, type SpeakerLook } from "../../content/quotes";

const PLAIN: SpeakerLook = { hair: "short", build: "medium" };

// Head and hair are drawn in a small grid (head centred at 80,78) and scaled up onto the
// 420x420 drawing (head centred at 210,135).
const HEAD = "translate(210 135) scale(2.75) translate(-80 -78)";

/** Circles in an arc around the crown, for curly hair (head grid). */
function curls(r: number, size: number, from: number, to: number, n: number, cy = 74): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    const s = size * (0.85 + (0.3 * ((i * 7) % 5)) / 4);
    out.push(<circle key={`c${r}-${cy}-${i}`} cx={80 + r * Math.cos(a)} cy={cy - r * Math.sin(a)} r={s} />);
  }
  return out;
}

function head(look: SpeakerLook): ReactNode[] {
  const rx = look.build === "heavy" ? 22 : 20.5;
  const ry = 25.5;
  const cy = 78;
  const parts: ReactNode[] = [];
  if (look.hair !== "long") {
    parts.push(<ellipse key="earL" cx={80 - rx} cy={82} rx={3.6} ry={6.5} />);
    parts.push(<ellipse key="earR" cx={80 + rx} cy={82} rx={3.6} ry={6.5} />);
  }
  parts.push(<ellipse key="head" cx={80} cy={cy} rx={rx} ry={ry} />);
  if (look.stubble) parts.push(<path key="stubble" d="M60.5,86 C61,98 68,106 80,107 C92,106 99,98 99.5,86 Z" />);
  if (look.beard) parts.push(<path key="beard" d="M60,82 C60,98 66,110 74,114 L77,111 L80,116 L83,111 L86,114 C94,110 100,98 100,82 Z" />);
  switch (look.hair) {
    case "short":
      parts.push(<path key="hair" d="M58,82 C55,62 62,51 72,50 C76,46 84,45 90,48 C100,52 104,66 102,82 C99,72 97,66 92,64 C84,67 72,66 66,62 C62,66 60,72 58,82 Z" />);
      parts.push(<circle key="t1" cx={70} cy={50} r={5} />, <circle key="t2" cx={79} cy={46.5} r={5.5} />, <circle key="t3" cx={88} cy={47} r={5} />, <circle key="t4" cx={95} cy={52} r={4.5} />);
      parts.push(<path key="t5" d="M82,44 Q88,36 96,40 Q90,41 88,46 Z" />);
      break;
    case "receding":
      parts.push(<path key="sideL" d="M58,86 C56,72 59,64 65,62 C63,70 63,78 62,86 Z" />);
      parts.push(<path key="sideR" d="M102,86 C104,72 101,64 95,62 C97,70 97,78 98,86 Z" />);
      break;
    case "cropped":
      // Close-cropped hair hugging the sides and back, thin on top.
      parts.push(<path key="crop" d="M57.5,86 C55,70 58,58 66,53 C72,49.5 88,49.5 94,53 C102,58 105,70 102.5,86 C100.5,76 99,68 95,62 C90,57.5 70,57.5 65,62 C61,68 59.5,76 57.5,86 Z" />);
      parts.push(<path key="back" d="M58,90 C56,92 57,98 60,100 L61,90 Z M102,90 C104,92 103,98 100,100 L99,90 Z" />);
      break;
    case "curly":
      parts.push(...curls(22, 6.5, 170, 10, 11));
      parts.push(...curls(15, 6.5, 150, 30, 5, 70));
      break;
    case "wild":
      parts.push(<ellipse key="mass" cx={80} cy={66} rx={29} ry={25} />);
      parts.push(...curls(30, 8.5, 195, -15, 13, 68));
      parts.push(...curls(21, 8, 160, 20, 6, 60));
      break;
    case "long":
      parts.push(
        <path
          key="hair"
          d="M78,48 C97,46 108,57 107,74 C109,82 106,86 109,93 C112,100 106,104 110,112 C113,119 111,124 116,129 C108,131 101,128 97,123 L90,101 L70,101 L63,121 C59,128 52,131 45,128 C50,123 48,118 51,111 C54,103 49,99 52,91 C55,84 51,80 53,73 C53,58 62,48 78,48 Z"
        />,
      );
      parts.push(<path key="wave" d="M60,62 Q66,48 84,49 Q72,52 66,66 Z" />);
      break;
  }
  return parts;
}

function figure(look: SpeakerLook): ReactNode {
  const w = { slim: 150, medium: 168, heavy: 188 }[look.build];
  const L = 210 - w;
  const R = 210 + w;
  return (
    <>
      <path
        d={`M${L},440 C${L + 4},330 ${L + 40},272 ${L + 100},258 C150,248 172,236 178,214 L180,190 L240,190 L242,214 C248,236 270,248 ${R - 100},258 C${R - 40},272 ${R - 4},330 ${R},440 Z`}
      />
      <g transform={HEAD}>{head(look)}</g>
    </>
  );
}

export function QuoteSilhouette({ look }: { look?: SpeakerLook }) {
  const id = useId().replace(/:/g, "");
  const shape = figure(look ?? PLAIN);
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
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <g filter={`url(#${id}-soft)`}>
        <g fill="currentColor" opacity={0.1}>{shape}</g>
        <rect x="-50" y="-50" width="520" height="520" fill={`url(#${id}-hatch)`} opacity={0.14} mask={`url(#${id}-in)`} />
        <g fill="none" stroke="currentColor" strokeWidth={4} opacity={0.24} mask={`url(#${id}-out)`}>{shape}</g>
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
