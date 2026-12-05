import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditPwaReadiness } from "../scripts/check-pwa-readiness.mjs";

test("current app passes the PWA manifest and offline-shell readiness checks", async () => {
  const report = await auditPwaReadiness();
  assert.equal(report.ok, true, report.checks.filter(item => !item.ok).map(item => item.id).join(", "));
  assert.equal(report.passed, report.total);
  assert.ok(report.total >= 15);
});

test("PWA audit rejects a manifest path that escapes the project root", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-pwa-"));
  try {
    await writeFile(join(root, "index.html"), '<meta name="viewport" content="width=device-width"><meta name="theme-color" content="#000"><link rel="manifest" href="../manifest.json">');
    const report = await auditPwaReadiness({ root });
    assert.equal(report.ok, false);
    assert.equal(report.checks.find(item => item.id === "manifest-json").ok, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("PWA audit reports missing worker and manifest requirements instead of passing silently", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-pwa-"));
  try {
    await writeFile(join(root, "index.html"), '<meta name="viewport" content="width=device-width"><meta name="theme-color" content="#000"><link rel="manifest" href="manifest.json">');
    await writeFile(join(root, "manifest.json"), JSON.stringify({ name: "Test", short_name: "Test", start_url: "./", scope: "./", display: "browser", icons: [] }));
    const report = await auditPwaReadiness({ root });
    assert.equal(report.ok, false);
    for (const id of ["manifest-display", "icon-192x192", "icon-512x512", "service-worker-registration"]) {
      assert.equal(report.checks.find(item => item.id === id).ok, false, id);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("offline precache includes every new runtime dependency", async () => {
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  for (const asset of [
    "src/ai/provider-router.js",
    "src/ai/provider-consent.js",
    "src/runtime/device-profile.js",
    "src/ui/approval-center.js"
  ]) assert.ok(worker.includes("'" + asset + "'"), asset + " must be available after an offline reload");
});

test("PDF.js is pinned and installed into a separate offline cache", async () => {
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const panel = await readFile(new URL("../src/ui/study-hub-panel.js", import.meta.url), "utf8");
  assert.ok(worker.includes("const PDFJS_CACHE = 'oracle-pdfjs-4.10.38';"));
  for (const asset of [
    "vendor/pdfjs/4.10.38/pdf.min.mjs",
    "vendor/pdfjs/4.10.38/pdf.worker.min.mjs",
    "vendor/pdfjs/4.10.38/LICENSE"
  ]) assert.ok(worker.includes("'" + asset + "'"), asset + " must be precached for offline PDF use");
  assert.ok(worker.includes("caches.open(PDFJS_CACHE).then(c => c.addAll("));
  assert.ok(worker.includes(".catch(() => caches.delete(PDFJS_CACHE))"), "missing local PDF assets must not block the app shell");
  assert.ok(worker.includes("await pdfjsCache.match(e.request)"));
  assert.ok(panel.includes('import("../../vendor/pdfjs/4.10.38/pdf.min.mjs")'));
  assert.ok(worker.includes("'src/study/pdf-extraction.js'"), "batched extraction must be available offline");
  assert.ok(worker.includes("'src/study/document-store.js'"), "local document persistence must be available offline");
  assert.ok(worker.includes("'src/study/pdf-chunker.js'"), "page-linked PDF chunks must be available offline");
  assert.ok(worker.includes("'src/study/document-citations.js'"), "document citations must be available offline");
  assert.ok(worker.includes("'src/study/text-reader.js'"), "TXT and Markdown reading must be available offline");
  assert.ok(!panel.includes("cdnjs.cloudflare.com/ajax/libs/pdf.js/"));
});
