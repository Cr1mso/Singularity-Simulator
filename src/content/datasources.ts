// The only ways to get training data: operations in Operations → Data → Get data. Each costs money and can
// be done again after a while. Amounts are for 2018; the web grows and prices climb every year after.

export interface DataSource {
  id: string;
  name: string;
  description: string;
  needs?: string; // an upgrade from the Data skill
  alwaysShown?: boolean; // listed (locked) before its skill is learned; the others appear only once it is
  needsModel?: boolean; // needs a released model of your own
  needsTalent?: boolean; // needs talent on data engineering, and brings in more the better they are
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
    id: "scrape",
    name: "Scrape data",
    description: "Your data talent writes scrapers for forums, archives and sites the big crawls miss. The better they are, the more they find.",
    needsTalent: true,
    cost: 1_000,
    tb: 3,
    cooldownDays: 21,
  },
  {
    id: "buy",
    name: "Buy a dataset",
    description: "Books, forums and code archives, licensed from whoever owns them.",
    needs: "license1",
    alwaysShown: true,
    cost: 150_000,
    tb: 15,
    cooldownDays: 60,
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
  {
    id: "partner",
    name: "Data partnership",
    description: "A whole industry's private records, in exchange for access to your models.",
    needs: "license2",
    cost: 4_000_000,
    tb: 400,
    cooldownDays: 120,
  },
];

export const DATA_SOURCE_BY_ID: Record<string, DataSource> = Object.fromEntries(DATA_SOURCES.map((d) => [d.id, d]));
