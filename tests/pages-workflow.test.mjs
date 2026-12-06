import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = (await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8")).replaceAll("\r\n", "\n");

test("GitHub Pages deployment workflow uploads and deploys the static app on main", () => {
  assert.match(workflow, /branches: \["main"\]/);
  assert.match(workflow, /actions\/upload-pages-artifact@[0-9a-f]{40} # v5\.0\.0/);
  assert.match(workflow, /actions\/deploy-pages@[0-9a-f]{40} # v5\.0\.1/);
  assert.match(workflow, /pages: write/);
});

test("deployed Pages site is audited by a follow-up Lighthouse job", () => {
  assert.match(workflow, /lighthouse:\n/);
  assert.match(workflow, /needs: deploy/);
  assert.match(workflow, /page_url:/);
  assert.match(workflow, /lighthouse@13\.5\.0/);
  assert.match(workflow, /performance,accessibility,best-practices,seo/);
  assert.match(workflow, /assert-lighthouse-report\.mjs/);
  assert.match(workflow, /actions\/upload-artifact@[0-9a-f]{40} # v7\.0\.2/);
});

test("Lighthouse audit does not request the removed legacy PWA category", () => {
  assert.doesNotMatch(workflow, /only-categories=[^\n]*pwa/i);
});
