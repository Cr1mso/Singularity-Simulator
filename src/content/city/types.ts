// The shape of a city section description. A city file describes the city; src/ui/city/cityGen.ts turns it
// into buildings. See docs/MAP_GUIDE.md.
export type Facing = "s" | "n" | "e" | "w";

export interface PoolEntry { kind: string; weight?: number; facings?: Facing[] }

export interface ZoneStyle {
  district: string;
  pool?: PoolEntry[];
  ground?: string;
  depthShare?: number;
  gap?: number;
  parking?: boolean;
  streetTrees?: number;
  yardTrees?: number;
  park?: boolean;
  parkName?: string;
  trees?: number;
  plaza?: boolean;
  order?: Facing[];
  offices?: boolean;
  campus?: boolean;
  access?: string;
}

export interface Landmark {
  block: [number, number];
  x: number;
  y: number;
  kind: string;
  id: string;
  name: string;
  type: string;
  description: string;
  important?: boolean;
  facing?: Facing;
  access?: string;
  district?: string;
}

export interface Described { name: string; kind: string; description: string }

export interface CitySpec {
  id: string;
  name: string;
  subtitle: string;
  seed: number;
  pitch: number;
  road?: number;
  zones: string[];
  zoneStyles: Record<string, ZoneStyle>;
  landmarks: Landmark[];
  describe: (kind: string, ctx: { street: string; zone: ZoneStyle; id: string; rand: () => number }) => Described;
  districts: { id: string; name: string; caption: string; color: string }[];
  streets: { h: string[]; v: string[] };
  vehicles: number;
  vehicleKinds: string[];
  pedestrianRoutes: number;
  crossing?: string;
  waterfront?: { side: "east"; piers: [number, number][] };
  monuments?: { id: string; u: number; v: number; height: number }[];
  eventSites?: { id: string; buildingId: string }[];
  /** Authoring notes only; never shown. This is a client-side game, so it is not a secret store. */
  hiddenRoles?: Record<string, string>;
  backdrop?: string;
}

export const B = (kind: string, weight = 1, facings?: Facing[]): PoolEntry => ({ kind, weight, facings });
export const L = (block: [number, number], x: number, y: number, kind: string, id: string, name: string, type: string, description: string, extra: Partial<Landmark> = {}): Landmark => ({ block, x, y, kind, id, name, type, description, ...extra });
