// A backlit, spy-film silhouette of a quote's speaker, drawn from simple shapes.
import { useId, type ReactNode } from "react";
import type { SpeakerLook } from "../../content/quotes";

const PLAIN: SpeakerLook = { hair: "short", build: "medium", wear: "suit" };
const HALF_WIDTH = { slim: 54, medium: 62, heavy: 70 };

/** Circles in an arc around the crown, for curly hair. */
function curls(r: number, size: number, from: number, to: number, n: number, cy = 74): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * i) / (n - 1)) * Math.PI) / 180;
    const s = size * (0.85 + 0.3 * ((i * 7) % 5) / 4);
    out.push(<circle key={`c${r}-${i}`} cx={80 + r * Math.cos(a)} cy={cy - r * Math.sin(a)} r={s} />);
  }
  return out;
}

function figure(look: SpeakerLook): ReactNode[] {
  const w = HALF_WIDTH[look.build];
  const L = 80 - w;
  const R = 80 + w;
  const parts: ReactNode[] = [];
  // Shoulders and neck in one shape.
  parts.push(
    <path
      key="body"
      d={`M${L},184 C${L},146 ${L + 6},130 ${L + 22},125 C68,121 70,112 71,100 L89,100 C90,112 92,121 ${R - 22},125 C${R - 6},130 ${R},146 ${R},184 Z`}
    />,
  );
  if (look.wear === "hoodie") parts.push(<path key="hood" d="M50,130 C46,114 58,104 70,110 L90,110 C102,104 114,114 110,130 C100,124 60,124 50,130 Z" />);
  if (look.wear === "zip") parts.push(<path key="collar" d="M66,124 L68,104 C74,108 86,108 92,104 L94,124 Z" />);

  const headRx = look.build === "heavy" ? 22.5 : 20.5;
  const headRy = look.hair === "dome" ? 28 : 25.5;
  const headCy = look.hair === "dome" ? 76 : 78;
  if (look.hair !== "long") {
    parts.push(<ellipse key="earL" cx={80 - headRx} cy={82} rx={4.2} ry={7} />);
    parts.push(<ellipse key="earR" cx={80 + headRx} cy={82} rx={4.2} ry={7} />);
  }
  parts.push(<ellipse key="head" cx={80} cy={headCy} rx={headRx} ry={headRy} />);
  if (look.beard) parts.push(<ellipse key="beard" cx={80} cy={97} rx={17} ry={11} />);

  switch (look.hair) {
    case "short":
      parts.push(<ellipse key="hair" cx={80} cy={70} rx={21.5} ry={20} />);
      parts.push(<path key="tuft" d="M62,62 C66,48 84,44 98,54 C92,50 80,52 72,58 Z" />);
      break;
    case "receding":
      parts.push(<path key="sideL" d="M57,84 C56,70 60,66 64,68 L62,84 Z" />);
      parts.push(<path key="sideR" d="M103,84 C104,70 100,66 96,68 L98,84 Z" />);
      break;
    case "dome":
      parts.push(<path key="sideL" d="M56,90 C53,80 54,72 58,70 Q57,76 61,78 Q58,82 62,88 Z" />);
      parts.push(<path key="sideR" d="M104,90 C107,80 106,72 102,70 Q103,76 99,78 Q102,82 98,88 Z" />);
      break;
    case "fedora":
      parts.push(<path key="crown" d="M58,62 C58,42 66,34 80,37 C94,34 102,42 102,62 Z" />);
      parts.push(<ellipse key="brim" cx={80} cy={62} rx={37} ry={6.5} />);
      break;
    case "curly":
      parts.push(...curls(22, 7.5, 165, 15, 9));
      parts.push(...curls(14, 7, 140, 40, 4, 70));
      break;
    case "wild":
      parts.push(<ellipse key="mass" cx={80} cy={64} rx={29} ry={26} />);
      parts.push(...curls(30, 9.5, 190, -10, 11, 66));
      parts.push(...curls(20, 9, 150, 30, 5, 58));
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

/** Shirt and tie showing through a suit, drawn over the dark figure. */
function suitFront(): ReactNode {
  return (
    <g>
      <path d="M70,118 L80,150 L90,118 L86,116 L80,124 L74,116 Z" fill="#4a463e" />
      <path d="M78,124 L82,124 L84,146 L80,152 L76,146 Z" fill="#0c0b0b" />
    </g>
  );
}

export function Silhouette({ look, name }: { look?: SpeakerLook; name: string }) {
  const id = useId().replace(/:/g, "");
  const shape = figure(look ?? PLAIN);
  const glasses = look?.glasses;
  return (
    <svg className="silhouette" viewBox="0 0 160 184" role="img" aria-label={`Silhouette of ${name}`}>
      <defs>
        <radialGradient id={`${id}-light`} cx="50%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#d9d2bf" />
          <stop offset="38%" stopColor="#7d766a" />
          <stop offset="100%" stopColor="#1b1a18" />
        </radialGradient>
        <pattern id={`${id}-scan`} width="4" height="3" patternUnits="userSpaceOnUse">
          <rect width="4" height="1" fill="rgba(0,0,0,0.18)" />
        </pattern>
        <clipPath id={`${id}-frame`}>
          <rect x="0" y="0" width="160" height="184" rx="6" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-frame)`}>
        <rect width="160" height="184" fill={`url(#${id}-light)`} />
        {/* Rim light: a pale stroke under the figure, so only its outer edge shows. */}
        <g transform="translate(80 184) scale(1.14) translate(-80 -184)">
          <g fill="#efe6d0" stroke="#efe6d0" strokeWidth="3" opacity="0.45">{shape}</g>
          <g fill="#0c0b0b">{shape}</g>
          {(look ?? PLAIN).wear === "suit" && suitFront()}
          {glasses && <path d="M87,79 l7,-1.5" stroke="rgba(255,250,235,0.55)" strokeWidth="1.6" strokeLinecap="round" />}
        </g>
        <rect width="160" height="184" fill={`url(#${id}-scan)`} />
      </g>
      <g className="silhouette-marks" fill="none" strokeWidth="1.5">
        <path d="M6,20 V6 H20 M140,6 H154 V20 M154,164 V178 H140 M20,178 H6 V164" />
      </g>
    </svg>
  );
}
