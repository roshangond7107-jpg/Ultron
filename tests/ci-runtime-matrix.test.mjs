import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/test.yml", import.meta.url), "utf8");

test("required unit workflow tests both supported Node.js major versions", () => {
  assert.match(workflow, /node-version: \[20, 22\]/);
  assert.match(workflow, /matrix\.node-version/);
});

test("required unit workflow runs service-worker and PWA readiness checks before tests", () => {
  assert.match(workflow, /npm run sw:cache:check/);
  assert.match(workflow, /npm run pwa:check/);
  assert.match(workflow, /npm test/);
});
