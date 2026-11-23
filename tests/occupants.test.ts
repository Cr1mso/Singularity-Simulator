// Regression: city lab labels and Bay Area markers used to update only when the game month changed, so a rival
// founded mid-month (or taken over) showed wrongly for weeks. They now follow occupancyKey.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../src/engine/game";
import { STARTS } from "../src/content/starts";
import { bayMarks, cityOccupants, occupancyKey } from "../src/ui/city/occupants";

const start = STARTS.find((s) => s.id === "garage")!;
const fresh = () => createGame(start, "Tester", "Test Labs", "easy", 42);

test("a rival founded mid-month appears on its founding day, not at the next month", () => {
  // Humane appears on 2021-05-28 (rivals.ts) and takes the map's Northstar Lab site in San Francisco.
  const before = { ...fresh(), date: "2021-05-27" };
  const on = { ...fresh(), date: "2021-05-28" };
  assert.equal(before.date.slice(0, 7), on.date.slice(0, 7), "same month: the old month key could not tell them apart");
  assert.notEqual(occupancyKey(before), occupancyKey(on));
  assert.equal(cityOccupants(before, "sf").get("northstar-lab"), undefined);
  assert.equal(cityOccupants(on, "sf").get("northstar-lab")?.name, "Humane");
  assert(bayMarks(on).some((m) => m.label === "Humane"));
  assert(!bayMarks(before).some((m) => m.label === "Humane"));
});

test("a rival taken over disappears from its building at once", () => {
  const g = { ...fresh(), date: "2019-03-01" };
  assert.equal(cityOccupants(g, "sf").get("openmind-lab")?.rivalId, "openintel");
  const taken = { ...g, takenLabs: ["openintel"] };
  assert.notEqual(occupancyKey(g), occupancyKey(taken));
  assert.equal(cityOccupants(taken, "sf").get("openmind-lab"), undefined);
  assert(!bayMarks(taken).some((m) => m.label.includes("OpenIntelligence")));
});

test("renaming your company changes your building's label", () => {
  const g = fresh();
  const renamed = { ...g, companyName: "New Name" };
  assert.notEqual(occupancyKey(g), occupancyKey(renamed));
  assert.equal(cityOccupants(renamed, "sf").get("foundry-lab")?.name, "New Name");
});

test("the key does not change from one ordinary day to the next", () => {
  const a = { ...fresh(), date: "2018-02-10" }, b = { ...fresh(), date: "2018-02-11" };
  assert.equal(occupancyKey(a), occupancyKey(b));
});
