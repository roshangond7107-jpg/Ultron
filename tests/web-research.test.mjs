import test from "node:test";
import assert from "node:assert/strict";
import {
  validateResearchUrl,
  assessFreshness,
  extractPageContent,
  buildResearchPlan,
  compareResearchSources,
  buildStructuredResearchReport,
  createWebResearchEngine
} from "../src/research/web-research.js";

test("validateResearchUrl allows public HTTPS/HTTP and blocks loopback/private schemes", () => {
  assert.equal(validateResearchUrl("https://example.org/article"), "https://example.org/article");
  assert.throws(() => validateResearchUrl("http://127.0.0.1:4317/health"), /blocked/i);
  assert.throws(() => validateResearchUrl("http://localhost:3000/"), /blocked/i);
  assert.throws(() => validateResearchUrl("http://192.168.1.10/"), /blocked/i);
  assert.throws(() => validateResearchUrl("file:///C:/secret.txt"), /HTTP and HTTPS/i);
});

test("extractPageContent, assessFreshness, and offline gate enforce safety and provenance", async () => {
  const nowMs = Date.parse("2026-12-27T00:00:00Z");
  assert.equal(assessFreshness("2026-12-25T00:00:00Z", nowMs).status, "fresh");
  assert.equal(assessFreshness("2026-11-01T00:00:00Z", nowMs).status, "recent");
  assert.equal(assessFreshness("2025-01-01T00:00:00Z", nowMs).status, "stale");
  assert.equal(assessFreshness(null, nowMs).status, "unknown");

  let online = false;
  let fetched = 0;
  const engine = createWebResearchEngine({
    isOnline: () => online,
    now: () => nowMs,
    fetchImpl: async () => {
      fetched += 1;
      return {
        ok: true,
        text: async () => `
          <html>
            <head>
              <title>Solar Cell Efficiency 2026</title>
              <meta name="description" content="Perovskite tandem solar cells reach new milestones.">
              <meta property="article:published_time" content="2026-12-22T00:00:00Z">
              <script>alert("xss")</script>
            </head>
            <body>
              <p>Perovskite tandem solar cells achieved higher stability in outdoor tests.</p>
              <p>Manufacturers are scaling tandem module production lines.</p>
            </body>
          </html>
        `
      };
    }
  });

  await assert.rejects(() => engine.readPage("https://example.org/solar"), /OFFLINE_RESEARCH_BLOCKED/);
  assert.equal(fetched, 0);

  online = true;
  const page = await engine.readPage("https://example.org/solar");
  assert.equal(fetched, 1);
  assert.equal(page.title, "Solar Cell Efficiency 2026");
  assert.equal(page.freshness.status, "fresh");
  assert.doesNotMatch(page.text, /alert\(/);
  assert.ok(page.keyPoints.length >= 2);
});

test("buildResearchPlan, compareResearchSources, and buildStructuredResearchReport produce cited reports and gaps", () => {
  const nowMs = Date.parse("2026-12-27T00:00:00Z");
  const plan = buildResearchPlan("Perovskite solar cells", { depth: "deep" });
  assert.equal(plan.steps.length, 4);

  const src1 = extractPageContent(
    `<title>Lab Report</title><meta property="article:published_time" content="2026-12-20T00:00:00Z"><p>Perovskite tandem efficiency improved thermal stability in lab trials.</p>`,
    { url: "https://example.org/lab", fetchedAt: nowMs }
  );
  const src2 = extractPageContent(
    `<title>Industry Review</title><p>Perovskite solar manufacturing faces encapsulation and thermal stability challenges.</p>`,
    { url: "https://example.org/industry", fetchedAt: nowMs }
  );

  const compared = compareResearchSources([src1, src2], "perovskite thermal stability");
  assert.equal(compared.sourceCount, 2);
  assert.ok(compared.sharedConcepts.includes("perovskite"));
  assert.ok(compared.sharedConcepts.includes("thermal"));

  const report = buildStructuredResearchReport({
    topic: "Perovskite thermal stability",
    sources: [src1, src2],
    nowMs
  });
  assert.equal(report.citations.length, 2);
  assert.match(report.executiveSummary, /\[1\]/);
  assert.ok(report.gaps.some(g => /missing publication dates/i.test(g)));
});
