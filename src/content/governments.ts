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
      "Washington sends agents to look around AI labs now and then, and every visit raises scrutiny. If it learns a lab has a model with intelligence 200 or more, it seizes everything.",
  },
  {
    id: "china",
    name: "Chinese government",
    seat: { name: "Zhongnanhai, Beijing", lon: 116.38, lat: 39.91 },
    description: "Beijing quietly backs its own labs and watches the chip supply. For now it mostly waits.",
  },
];

/** Intelligence at which the US government seizes a lab if it finds out. */
export const SEIZE_IQ = 200;
