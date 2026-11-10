// A spy-film poster for a loading-screen quote: a backlit silhouette of the speaker on a bold
// background, an emblem by their head, their name in big block letters and the quote itself.
import { useId, type ReactNode } from "react";
import type { Quote, SpeakerLook } from "../../content/quotes";

const PLAIN: SpeakerLook = { hair: "short", build: "medium", emblem: "star", bg: "#2a2f36", figure: "#0a0b0d", rim: "#dfe6ee" };

// The head and hair are drawn in a small 160-wide grid (head centred at 80,78) and scaled up
// onto the 400x400 poster (head centred at 210,135).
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
  const ry = look.hair === "dome" ? 27 : 25.5;
  const cy = look.hair === "dome" ? 76.5 : 78;
  const parts: ReactNode[] = [];
  if (look.hair !== "long") {
    parts.push(<ellipse key="earL" cx={80 - rx} cy={82} rx={3.6} ry={6.5} />);
    parts.push(<ellipse key="earR" cx={80 + rx} cy={82} rx={3.6} ry={6.5} />);
  }
  parts.push(<ellipse key="head" cx={80} cy={cy} rx={rx} ry={ry} />);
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
    case "dome":
      parts.push(<path key="sideL" d="M57,90 C54,80 55,72 59,70 Q58,76 62,78 Q59,82 62,88 Z" />);
      parts.push(<path key="sideR" d="M103,90 C106,80 105,72 101,70 Q102,76 98,78 Q101,82 98,88 Z" />);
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

function body(look: SpeakerLook): ReactNode[] {
  // Half-width of the shoulders at the bottom edge.
  const w = { slim: 150, medium: 168, heavy: 188 }[look.build];
  const L = 210 - w;
  const R = 210 + w;
  const parts: ReactNode[] = [
    <path
      key="body"
      d={`M${L},420 C${L + 4},330 ${L + 40},272 ${L + 100},258 C150,248 172,236 178,214 L180,190 L240,190 L242,214 C248,236 270,248 ${R - 100},258 C${R - 40},272 ${R - 4},330 ${R},420 Z`}
    />,
  ];
  if (look.pose === "chin")
    parts.push(<path key="arm" d="M272,420 C270,350 262,296 250,248 C246,230 238,218 226,217 C212,217 208,230 214,242 C226,266 232,320 226,420 Z" />);
  if (look.pose === "chalk") {
    parts.push(<path key="arm" d="M30,420 C30,350 42,290 52,252 L96,252 C100,300 96,360 96,420 Z" />);
    parts.push(<ellipse key="hand" cx={74} cy={236} rx={22} ry={26} />);
  }
  return parts;
}

/** Light lines drawn over the figure: collars, folds, glasses, props. */
function details(look: SpeakerLook, ink: string): ReactNode {
  const line = { fill: "none", stroke: ink, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <g opacity={0.85}>
      {look.suit ? (
        <>
          <path d="M184,222 L210,300 L236,222 L226,216 L210,240 L194,216 Z" fill={ink} opacity={0.55} />
          <path d="M205,242 L215,242 L220,296 L210,312 L200,296 Z" fill={look.figure} />
          <path d="M178,226 L150,300 L200,330 M242,226 L270,300 L220,330" {...line} opacity={0.6} />
        </>
      ) : (
        <path d="M180,218 L210,256 L240,218" {...line} opacity={0.55} />
      )}
      {look.pose === "arms" && (
        <>
          <path d="M70,340 C130,312 230,312 340,330" {...line} />
          <path d="M80,388 C160,360 260,362 352,376" {...line} opacity={0.6} />
          <path d="M300,330 C318,340 324,356 320,372" {...line} opacity={0.6} />
        </>
      )}
      {look.pose === "chin" && (
        <>
          <path d="M226,420 C232,320 226,266 214,242" {...line} />
          <path d="M218,232 l14,-3 M222,244 l13,-2" {...line} strokeWidth={2} opacity={0.6} />
        </>
      )}
      {look.pose === "chalk" && (
        <>
          <path d="M52,252 C42,290 30,350 30,420" {...line} />
          <rect x={76} y={180} width={8} height={40} rx={2} fill={ink} transform="rotate(14 80 200)" />
        </>
      )}
      {look.pose === "book" && (
        <>
          <path d="M228,300 L334,284 L356,420 L250,420 Z" fill={look.figure} stroke={ink} strokeWidth={3} strokeLinejoin="round" />
          <path d="M236,306 L248,420" {...line} opacity={0.6} />
          <path d="M282,350 c8,-10 18,-10 18,0 c0,10 -10,10 -18,0 c-8,-10 -18,-10 -18,0 c0,10 10,10 18,0 Z" {...line} strokeWidth={2.5} />
        </>
      )}
      {look.hair === "long" && (
        <g transform={HEAD} fill="none" stroke={ink} strokeWidth={1.1} strokeLinecap="round">
          <path d="M64,64 C60,76 60,90 66,99 M96,64 C100,76 100,90 94,99" />
          <path d="M66,61 C72,54 84,52 94,60" opacity={0.7} />
          <path d="M58,92 C56,104 58,114 54,122 M102,92 C104,104 102,114 106,122 M61,80 C58,92 62,104 60,114" opacity={0.6} />
          <path d="M72,104 L75,118 L80,121 L85,118 L88,104 M80,121 V140" opacity={0.8} />
        </g>
      )}
      {look.pose === "chin" && <path d="M214,242 C204,228 212,212 228,212 C242,212 250,226 251,242" {...line} />}
      {look.glasses && (
        <g transform={HEAD} fill="none" stroke={ink} strokeWidth={1} strokeLinejoin="round">
          <rect x={64} y={75} width={13} height={8} rx={2.5} />
          <rect x={83} y={75} width={13} height={8} rx={2.5} />
          <path d="M77,78 Q80,76.5 83,78 M64,77 L59,76 M96,77 L101,76" />
        </g>
      )}
    </g>
  );
}

function emblem(kind: SpeakerLook["emblem"], ink: string): ReactNode {
  const line = { fill: "none", stroke: ink, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (kind) {
    case "rings":
      return (
        <g transform="translate(78 120)">
          <circle r={50} {...line} strokeWidth={1.5} opacity={0.6} />
          <path d="M0,-74 V-30 M0,30 V74 M-74,0 H-30 M30,0 H74" {...line} strokeWidth={1.5} opacity={0.6} />
          {[0, 120, 240].map((a) => (
            <ellipse key={a} cx={0} cy={-11} rx={13} ry={24} transform={`rotate(${a})`} {...line} strokeWidth={4} />
          ))}
        </g>
      );
    case "spark":
      return (
        <g transform="translate(70 110)">
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d="M0,-14 L-3,-46 L0,-52 L3,-46 Z" fill={ink} transform={`rotate(${i * (360 / 14) + (i % 2) * 6})`} />
          ))}
          <circle r={6} fill={ink} />
        </g>
      );
    case "math":
      return (
        <g fill={ink} {...{ stroke: "none" }}>
          <text x={18} y={70} fontFamily="Georgia, serif" fontStyle="italic" fontSize={30}>∫ f(x) dx</text>
          <g {...line} strokeWidth={2} transform="translate(26 92)">
            <path d="M0,16 H40 V56 H0 Z M14,0 H54 V40 H40 M0,16 L14,0 M40,16 L54,0" />
            <path d="M14,0 V40 H0" strokeDasharray="4 4" opacity={0.6} />
          </g>
          <g {...line} strokeWidth={2} transform="translate(22 172)">
            <path d="M0,0 V44 H64" />
            <path d="M4,36 C16,4 26,8 34,24 C42,40 50,12 62,10" />
          </g>
        </g>
      );
    case "snap":
      return (
        <g transform="translate(22 52)" {...line} strokeWidth={3.5}>
          <path d="M28,8 C28,-2 40,-2 40,8 L42,52 C48,44 64,42 74,50 C84,58 80,70 72,74 C82,78 82,94 72,98 L70,116 C62,128 36,128 28,114 C18,98 20,78 28,62 Z" />
          <path d="M42,74 C52,64 66,64 72,74" opacity={0.75} />
          <path d="M40,94 C50,88 62,88 70,94" opacity={0.6} />
          <path d="M84,44 L98,32 M90,58 L106,56 M78,32 L82,16" />
        </g>
      );
    case "eye":
      return (
        <g transform="translate(78 118)">
          <path d="M0,-58 C-4,-80 6,-96 2,-120" fill="none" stroke="#3fb3a8" strokeWidth={3} strokeLinecap="round" />
          <circle r={56} fill="#1747c9" />
          <circle r={56} fill="none" stroke="#6f9bff" strokeWidth={3} opacity={0.6} />
          <circle cx={0} cy={-46} r={5} fill="#0b0b0d" opacity={0.6} />
          <path d="M0,-38 C22,-30 34,-8 34,8 C34,28 18,38 0,38 C-18,38 -34,28 -34,8 C-34,-8 -22,-30 0,-38 Z" fill="#f4f4f0" />
          <circle cx={0} cy={8} r={20} fill="#7cc6f0" />
          <circle cx={0} cy={8} r={10} fill="#0a0a12" />
          <ellipse cx={-18} cy={-24} rx={9} ry={5} fill="#ffffff" opacity={0.35} transform="rotate(-35 -18 -24)" />
        </g>
      );
    case "star":
      return (
        <g transform="translate(72 112)">
          <ellipse rx={56} ry={20} {...line} strokeWidth={1.5} opacity={0.6} transform="rotate(-20)" />
          <path d="M0,-40 C4,-8 8,-4 40,0 C8,4 4,8 0,40 C-4,8 -8,4 -40,0 C-8,-4 -4,-8 0,-40 Z" fill={ink} />
        </g>
      );
    case "orb":
      return (
        <g transform="translate(74 118)">
          <circle r={40} {...line} />
          <ellipse cx={-14} cy={-14} rx={10} ry={6} fill={ink} opacity={0.5} transform="rotate(-40 -14 -14)" />
          <path d="M-16,8 C-6,-2 6,-2 16,8 C6,18 -6,18 -16,8 Z" {...line} strokeWidth={2} />
          <circle cx={0} cy={8} r={4} fill={ink} />
          <path d="M-26,40 L-34,62 H34 L26,40" {...line} />
        </g>
      );
  }
}

export function QuotePoster({ quote, look }: { quote: Quote; look?: SpeakerLook }) {
  const id = useId().replace(/:/g, "");
  const l = look ?? PLAIN;
  const ink = l.rim === "none" ? "#d9d4c8" : l.rim;
  const figure = (
    <>
      {body(l)}
      <g transform={HEAD}>{head(l)}</g>
    </>
  );
  const words = quote.author.split(" ");
  return (
    <figure className="poster" style={{ ["--poster-bg" as string]: l.bg }}>
      <svg className="poster-art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" role="img" aria-label={`Silhouette of ${quote.author}`}>
        <defs>
          <radialGradient id={`${id}-halo`} cx="52%" cy="34%" r="45%">
            <stop offset="0%" stopColor="#fff" stopOpacity={0.22} />
            <stop offset="100%" stopColor="#fff" stopOpacity={0} />
          </radialGradient>
        </defs>
        <rect width="400" height="400" fill={`url(#${id}-halo)`} />
        {emblem(l.emblem, ink)}
        {l.rim !== "none" && (
          <g fill={l.rim} transform="translate(-5 -3)">
            {figure}
          </g>
        )}
        <g fill={l.figure}>{figure}</g>
        {details(l, l.rim === "none" ? l.bg : l.rim)}
      </svg>
      <div className="poster-text">
        <p className="poster-name">
          {words.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </p>
        <blockquote>{quote.text}</blockquote>
        {quote.source && <figcaption>{quote.source}</figcaption>}
      </div>
    </figure>
  );
}
