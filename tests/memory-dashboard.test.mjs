import test from "node:test";
import assert from "node:assert/strict";
import { readLegacyMemory, searchMemoryRecords } from "../src/ui/memory-dashboard.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null };
}

test("dashboard reads existing local notes and tasks without changing them", () => {
  const storage = memoryStorage({
    oracle_notes: JSON.stringify(["Revise cells"]),
    oracle_tasks: JSON.stringify(["Finish biology"]),
    oracle_name: JSON.stringify(["private name"])
  });
  const records = readLegacyMemory(storage);
  assert.deepEqual(records.map(x => [x.category, x.content]), [
    ["Notes", "Revise cells"], ["Tasks", "Finish biology"]
  ]);
});

test("dashboard safely ignores malformed and empty entries", () => {
  const records = readLegacyMemory(memoryStorage({
    oracle_notes: "not-json",
    oracle_timetable: JSON.stringify([{ day: "monday", what: "Physics class" }, {}])
  }));
  assert.equal(records.length, 1);
  assert.equal(records[0].detail, "monday");
});

test("memory search matches category, content and detail case-insensitively", () => {
  const records = readLegacyMemory(memoryStorage({
    oracle_timetable: JSON.stringify([{ day: "Monday", what: "Physics class" }])
  }));
  assert.equal(searchMemoryRecords(records, "physics").length, 1);
  assert.equal(searchMemoryRecords(records, "MONDAY").length, 1);
  assert.equal(searchMemoryRecords(records, "chemistry").length, 0);
});
