import test from "node:test";
import assert from "node:assert/strict";
import { evaluateLocalSemanticSearch } from "../scripts/benchmark-semantic-search.mjs";

test("B-064 semantic-search evaluation measures lexical and hybrid latency plus int8 storage savings", () => {
  const report = evaluateLocalSemanticSearch({
    chunkCounts: [50, 200],
    dimensions: 64,
    latencyBudgetMs: 500
  });

  assert.equal(report.rows.length, 2);
  assert.equal(report.rows[0].chunkCount, 50);
  assert.equal(report.rows[1].chunkCount, 200);
  for (const row of report.rows) {
    assert.ok(Number.isFinite(row.lexicalMs) && row.lexicalMs >= 0);
    assert.ok(Number.isFinite(row.hybridFloatMs) && row.hybridFloatMs >= 0);
    assert.ok(Number.isFinite(row.hybridInt8Ms) && row.hybridInt8Ms >= 0);
    assert.equal(row.int8SavingsPercent, 75);
    assert.ok(row.int8StorageKB < row.floatStorageKB);
    assert.equal(typeof row.withinLatencyBudget, "boolean");
  }
  assert.match(report.recommendation, /BM25 lexical/i);
  assert.match(report.recommendation, /int8/i);
});
