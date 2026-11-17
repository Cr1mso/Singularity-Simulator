// The only ways to get training data: operations in Operations → Data → Get data. Each costs money and can
// be done again after a while. Amounts are for 2018; the web grows and prices climb every year after.

export interface DataSource {
  id: string;
  name: string;
  description: string;
  needs?: string; // an upgrade from the Data skill
  alwaysShown?: boolean; // listed (locked) before its skill is learned; the others appear only once it is
  needsModel?: boolean; // needs a released model of your own
  cost: number; // dollars, in 2018
  tb: number; // terabytes, in 2018
  cooldownDays: number;
}

export const DATA_SOURCES: DataSource[] = [
  {
    id: "crawl",
    name: "Crawl the web",
    description: "Rent some servers for a month and point a crawler at the public internet.",
    cost: 4_000,
    tb: 1,
    cooldownDays: 30,
  },
  {
    id: "synthetic",
    name: "Generate synthetic data",
    description: "One of your own models writes practice problems and worked answers for the next one.",
    needs: "synthgen1",
    needsModel: true,
    cost: 600_000,
    tb: 120,
    cooldownDays: 60,
  },
];

export const DATA_SOURCE_BY_ID: Record<string, DataSource> = Object.fromEntries(DATA_SOURCES.map((d) => [d.id, d]));
