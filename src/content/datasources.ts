// Paid data operations (crawling, datasets, synthetic data, partnerships) are gone: researchers on data collection
// bring data in (Get data). The shape is kept so the engine's data-operation code still compiles.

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

export const DATA_SOURCES: DataSource[] = []; // data can't be bought or crawled for money any more: researchers collect it (`gatherTbPerDay`)

export const DATA_SOURCE_BY_ID: Record<string, DataSource> = Object.fromEntries(DATA_SOURCES.map((d) => [d.id, d]));
