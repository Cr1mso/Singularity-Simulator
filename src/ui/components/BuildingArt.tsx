import type { BuildingType } from "../../content/buildings";

export type ArtType = BuildingType | "office" | "server_farm";

export const ART_COLORS: Record<ArtType, string> = {
  apartment: "#a9715a",
  storage: "#c98a3a",
  hq: "#5fb8a9",
  power_plant: "#b0a48a",
  ml_lab: "#3f7cc4",
  alignment_center: "#4caf86",
  marketing_pod: "#e06a4f",
  recruiting_office: "#c8a45a",
  datacenter: "#5b6b7a",
  law_office: "#8a6fb0",
  server_farm: "#46525c",
  office: "#8d9a95",
  bio_lab: "#6fae4f",
  physics_lab: "#5a6fc4",
  robotics_lab: "#c47a3f",
  chip_foundry: "#3f9aa0",
};

export function Emblem({ type }: { type: ArtType }) {
  switch (type) {
    case "ml_lab":
      return (
        <g stroke="#fff" strokeWidth="1.6" fill="#fff">
          <line x1="52" y1="20" x2="60" y2="13" />
          <line x1="52" y1="20" x2="60" y2="27" />
          <line x1="60" y1="13" x2="68" y2="20" />
          <line x1="60" y1="27" x2="68" y2="20" />
          <circle cx="52" cy="20" r="2.6" />
          <circle cx="60" cy="13" r="2.6" />
          <circle cx="60" cy="27" r="2.6" />
          <circle cx="68" cy="20" r="2.6" />
        </g>
      );
    case "alignment_center":
      return <path d="M60 10 l9 3.5 v6 c0 6-4 9.5-9 11.5 c-5-2-9-5.5-9-11.5 v-6z M56 20 l3 3 l6-6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />;
    case "marketing_pod":
      return <path d="M51 17 h5 l11-6 v18 l-11-6 h-5z M55 23 l2 6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />;
    case "recruiting_office":
      return (
        <g fill="none" stroke="#fff" strokeWidth="1.8">
          <circle cx="60" cy="15" r="4" />
          <path d="M52 29 c0-5 4-8 8-8 s8 3 8 8" />
        </g>
      );
    case "datacenter":
      return (
        <g fill="#fff">
          {[12, 18, 24].map((y) => (
            <g key={y}>
              <rect x="50" y={y} width="20" height="3.4" rx="1" opacity="0.85" />
              <circle cx="66.5" cy={y + 1.7} r="1" fill="#5fe0a4" />
            </g>
          ))}
        </g>
      );
    case "power_plant":
      return <path d="M62 9 l-9 13 h6 l-3 10 l10 -14 h-6 z" fill="#ffd54a" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />;
    case "hq":
      return <path d="M60 10 l2.9 6.2 6.6 0.8 -4.9 4.6 1.3 6.6 -5.9 -3.3 -5.9 3.3 1.3 -6.6 -4.9 -4.6 6.6 -0.8z" fill="#fff" />;
    case "law_office":
      return (
        <g stroke="#fff" strokeWidth="1.6" fill="none">
          <line x1="60" y1="10" x2="60" y2="30" />
          <line x1="50" y1="14" x2="70" y2="14" />
          <path d="M50 14 l-4 9 h8 z M70 14 l-4 9 h8 z" fill="#fff" />
          <line x1="54" y1="30" x2="66" y2="30" />
        </g>
      );
    case "bio_lab":
      return <path d="M56 10 h8 M58 10 v8 l-6 11 h16 l-6 -11 v-8" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round" />;
    case "physics_lab":
      return (
        <g stroke="#fff" strokeWidth="1.4" fill="none">
          <ellipse cx="60" cy="20" rx="10" ry="4" />
          <ellipse cx="60" cy="20" rx="10" ry="4" transform="rotate(60 60 20)" />
          <ellipse cx="60" cy="20" rx="10" ry="4" transform="rotate(-60 60 20)" />
        </g>
      );
    case "robotics_lab":
      return (
        <g stroke="#fff" strokeWidth="1.6" fill="none">
          <rect x="53" y="13" width="14" height="12" rx="2" />
          <circle cx="57.5" cy="19" r="1.5" fill="#fff" />
          <circle cx="62.5" cy="19" r="1.5" fill="#fff" />
          <line x1="60" y1="13" x2="60" y2="9" />
        </g>
      );
    case "chip_foundry":
      return (
        <g stroke="#fff" strokeWidth="1.4" fill="none">
          <rect x="54" y="14" width="12" height="12" />
          <path d="M57 14 v-3 M60 14 v-3 M63 14 v-3 M57 26 v3 M60 26 v3 M63 26 v3 M54 17 h-3 M54 20 h-3 M54 23 h-3 M66 17 h3 M66 20 h3 M66 23 h3" />
        </g>
      );
    case "apartment":
    case "storage":
    case "office":
    case "server_farm":
      return null;
  }
}

/** A small front-on drawing of a building. `progress` < 1 draws it under construction. */
export function BuildingArt({ type, progress = 1 }: { type: ArtType; progress?: number }) {
  const color = ART_COLORS[type];
  const building = progress >= 1;
  const h = building ? 46 : Math.max(8, 46 * progress);
  return (
    <svg className="building-art" viewBox="0 0 120 72" aria-hidden="true">
      <ellipse cx="60" cy="66" rx="48" ry="5" fill="rgba(0,0,0,0.25)" />
      <g opacity={building ? 1 : 0.85}>
        <rect x="22" y={64 - h} width="76" height={h} rx="2" fill={color} />
        {building && (
          <>
            <rect x="18" y="14" width="84" height="6" rx="2" fill={color} style={{ filter: "brightness(0.8)" }} />
            <rect x="44" y="6" width="32" height="30" rx="3" fill="rgba(0,0,0,0.18)" />
            <Emblem type={type} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <rect key={i} x={28 + (i % 3) * 23 + (i % 3 === 1 ? 0 : 0)} y={i < 3 ? 40 : 50} width="14" height="6" rx="1" fill="rgba(255,255,255,0.55)" />
            ))}
            <rect x="54" y="52" width="12" height="12" rx="1" fill="rgba(0,0,0,0.3)" />
          </>
        )}
      </g>
      {!building && (
        <g stroke="#c8a45a" strokeWidth="1.6" fill="none">
          {/* scaffolding and a crane */}
          <rect x="20" y={62 - h} width="80" height={h} strokeDasharray="4 3" />
          <line x1="104" y1="64" x2="104" y2="6" />
          <line x1="70" y1="8" x2="112" y2="8" />
          <line x1="104" y1="8" x2="96" y2="16" />
          <line x1="78" y1="8" x2="78" y2={Math.max(14, 60 - h)} strokeWidth="1" />
          <rect x="74" y={Math.max(14, 60 - h)} width="8" height="6" fill="#c8a45a" />
        </g>
      )}
    </svg>
  );
}
