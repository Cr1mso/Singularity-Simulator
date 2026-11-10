// Governments. The US watches its own labs; China backs its own and has its eye on Greenland.
export interface Government {
  id: "us" | "china";
  name: string;
  seat: { name: string; lon: number; lat: number };
  description: string;
}

export const GOVERNMENTS: Government[] = [
  {
    id: "us",
    name: "US government",
    seat: { name: "The Pentagon", lon: -77.056, lat: 38.871 },
    description:
      "Washington watches AI labs. Enough scrutiny and a federal agent opens a case: harm your company does builds it, and if it reaches 100% the government seizes everything.",
  },
  {
    id: "china",
    name: "Chinese government",
    seat: { name: "Zhongnanhai, Beijing", lon: 116.38, lat: 39.91 },
    description: "Beijing quietly backs its own labs and watches the chip supply. For now it mostly waits.",
  },
];
