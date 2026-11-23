// The chip industry. GreenCore designs the GPUs every lab runs on; GSM in Greenland manufactures them.
// GreenCore releases a new chip about once a year. Each chip keeps the speed of its generation, so a lab's
// compute is the sum of every chip it owns. All fictional names; the specs follow real hardware.

export const ENVY = {
  name: "GreenCore",
  hq: { city: "Santa Clara", lon: -121.96, lat: 37.35 },
  description:
    "GreenCore started out making graphics cards for gamers. Now it designs the chips every AI lab in the world is fighting over, and it sets the price.",
};

export const GSM = {
  name: "GSM",
  longName: "Greenland Semiconductor Manufacturing",
  hq: { city: "Nuuk, Greenland", lon: -51.72, lat: 64.18 },
  description:
    "The only foundry on Earth that can make GreenCore's most advanced chips, built on cheap hydropower and cold air at the edge of the Arctic. If GSM stops, the AI race stops.",
};

export interface ChipGen {
  name: string;
  released: string; // ISO date
  tflops: number; // AI training speed per chip, teraflops (16-bit, dense)
  price: number; // dollars per chip at launch
  supply: number; // GPUs GreenCore ships to the whole world in the year after launch
  power: number; // compute per chip, where a 2017 chip is 1 (tflops / 125)
}

// Modeled on the real data-center GPUs of each year (speeds and prices are close to the real ones
// through 2026), then extrapolated: about 60% faster a year, a little pricier, and many more made.
// Ember is the gaming card researchers trained on before data-center chips existed.
const REAL: [string, string, number, number, number][] = [
  ["Ember", "2015-06-02", 62.5, 1_200, 60_000],
  ["Vega", "2017-05-10", 125, 10_000, 150_000],
  ["Talos", "2018-03-27", 130, 10_000, 250_000],
  ["Arden", "2019-11-18", 140, 11_000, 350_000],
  ["Hollis", "2020-05-14", 312, 15_000, 500_000],
  ["Hollis Max", "2021-06-28", 312, 15_000, 800_000],
  ["Brava", "2022-03-22", 990, 30_000, 1_200_000],
  ["Brava Max", "2023-11-13", 990, 32_000, 2_500_000],
  ["Rhea", "2024-03-18", 2_250, 40_000, 3_500_000],
  ["Rhea Ultra", "2025-03-18", 2_500, 45_000, 5_000_000],
  ["Corvid", "2026-03-17", 6_000, 55_000, 7_000_000],
];
const LATER = ["Halcyon", "Kestrel", "Lumen", "Nova", "Orion", "Pyre", "Quasar", "Rigel", "Solace", "Tycho", "Umbra", "Vesper", "Wren", "Zenith"];

export const CHIP_GENS: ChipGen[] = [
  ...REAL.map(([n, released, tflops, price, supply]) => ({ name: `GreenCore ${n}`, released, tflops, price, supply, power: tflops / 125 })),
  ...LATER.map((n, i) => {
    const tflops = Math.round(6_000 * 1.6 ** (i + 1));
    return {
      name: `GreenCore ${n}`,
      released: `${2027 + i}-03-16`,
      tflops,
      price: Math.round((55_000 * 1.08 ** (i + 1)) / 1000) * 1000,
      supply: Math.round(7_000_000 * 1.3 ** (i + 1)),
      power: tflops / 125,
    };
  }),
];

/** Petaflops in one unit of compute (one 2017 chip). */
export const PFLOPS_PER_UNIT = 0.125;

/** The newest chip on sale on a date. */
export function chipGenAt(date: string): number {
  let g = 0;
  while (g + 1 < CHIP_GENS.length && CHIP_GENS[g + 1].released <= date) g++;
  return g;
}
