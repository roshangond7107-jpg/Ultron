import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { filterAuditEntries, toAuditCsv } from "../src/ui/activity-history.js";

const entries = [
  { time: "2026-12-03T10:00:00Z", actor: "user", tool: "notes.read", argsSummary: "one note", result: "allowed" },
  { time: "2026-12-03T10:01:00Z", actor: "user", tool: "browser.open", argsSummary: "example.test", result: "blocked" },
  { time: "2026-12-03T10:02:00Z", actor: "runtime", tool: "study.export", argsSummary: "file.csv", result: "error" }
];

test("activity filters match case-insensitive search fields and exact outcomes", () => {
  assert.equal(filterAuditEntries(entries, { query: "BROWSER" }).length, 1);
  assert.equal(filterAuditEntries(entries, { result: "blocked" }).length, 1);
  assert.equal(filterAuditEntries(entries, { query: "user", result: "allowed" }).length, 1);
  assert.equal(filterAuditEntries(entries, { query: "missing" }).length, 0);
});

test("activity filter ignores malformed rows without throwing", () => {
  assert.deepEqual(filterAuditEntries([null, [], "bad", entries[0]]), [entries[0]]);
});

test("CSV export escapes quotes and keeps a stable header and row shape", () => {
  const csv = toAuditCsv([{ time: "now", actor: "user", tool: 'notes."read"', argsSummary: "line 1\nline 2", result: "allowed" }]);
  assert.ok(csv.startsWith('"time","actor","tool","argsSummary","result"\r\n'));
  assert.ok(csv.includes('"notes.""read"""'));
  assert.ok(csv.includes('"line 1 line 2"'));
  assert.ok(csv.endsWith("\r\n"));
});

test("activity panel loads only on request, filters locally and exports CSV", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /fetch\("\/api\/audit"/);
  assert.match(dashboard, /EXPORT FILTERED CSV/);
  assert.match(dashboard, /filterAuditEntries/);
  assert.match(worker, /src\/ui\/activity-history\.js/);
});
