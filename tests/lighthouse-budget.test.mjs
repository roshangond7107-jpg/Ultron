import test from "node:test";
import assert from "node:assert/strict";
import { evaluateLighthouseReport } from "../scripts/assert-lighthouse-report.mjs";

test("Lighthouse report passes when all required categories meet the budget", () => {
  const report = { categories: {
    performance: { score: 0.7 },
    accessibility: { score: 0.95 },
    "best-practices": { score: 0.9 },
    seo: { score: 0.8 }
  } };
  const result = evaluateLighthouseReport(report);
  assert.equal(result.ok, true);
  assert.equal(result.results.length, 4);
});

test("Lighthouse report fails when a category is below its minimum", () => {
  const report = { categories: {
    performance: { score: 0.44 },
    accessibility: { score: 1 },
    "best-practices": { score: 1 },
    seo: { score: 1 }
  } };
  const result = evaluateLighthouseReport(report);
  assert.equal(result.ok, false);
  assert.equal(result.results.find(item => item.id === "performance").ok, false);
});

test("Lighthouse report fails closed when a required category is missing", () => {
  const result = evaluateLighthouseReport({ categories: { performance: { score: 1 } } });
  assert.equal(result.ok, false);
  assert.equal(result.results.filter(item => !item.ok).length, 3);
});
