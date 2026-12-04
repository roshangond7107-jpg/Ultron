import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export const DEFAULT_LIGHTHOUSE_THRESHOLDS = Object.freeze({
  performance: 0.45,
  accessibility: 0.8,
  "best-practices": 0.8,
  seo: 0.7
});

export function evaluateLighthouseReport(report, thresholds = DEFAULT_LIGHTHOUSE_THRESHOLDS) {
  const results = Object.entries(thresholds).map(([id, minimum]) => {
    const score = report?.categories?.[id]?.score;
    const valid = typeof score === "number" && Number.isFinite(score);
    return { id, score: valid ? score : null, minimum, ok: valid && score >= minimum };
  });
  return { ok: results.every(item => item.ok), results };
}

if (process.argv[1] && resolve(process.argv[1]).endsWith("assert-lighthouse-report.mjs")) {
  const path = process.argv[2];
  if (!path) {
    process.stderr.write("Usage: node scripts/assert-lighthouse-report.mjs <lighthouse-report.json>\n");
    process.exitCode = 2;
  } else {
    try {
      const report = JSON.parse(await readFile(path, "utf8"));
      const result = evaluateLighthouseReport(report);
      for (const item of result.results) {
        const score = item.score === null ? "missing" : item.score.toFixed(2);
        process.stdout.write(`${item.ok ? "PASS" : "FAIL"} ${item.id}: ${score} (minimum ${item.minimum.toFixed(2)})\n`);
      }
      if (!result.ok) process.exitCode = 1;
    } catch (error) {
      process.stderr.write(`Could not validate Lighthouse report: ${error.message}\n`);
      process.exitCode = 1;
    }
  }
}
