import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const configUrl = new URL("../.github/dependabot.yml", import.meta.url);

test("dependabot config automates both github-actions SHA pin and npm lockfile updates", async () => {
  const text = (await readFile(configUrl, "utf8")).replaceAll("\r\n", "\n");
  assert.match(text, /^version:\s*2\s*$/m);
  assert.match(text, /package-ecosystem:\s*"github-actions"/);
  assert.match(text, /package-ecosystem:\s*"npm"/);
  assert.match(text, /interval:\s*"weekly"/);

  const limits = [...text.matchAll(/open-pull-requests-limit:\s*(\d+)/g)].map((m) => Number(m[1]));
  assert.equal(limits.length, 2, "expected open-pull-requests-limit for both ecosystems");
  for (const limit of limits) {
    assert.ok(limit >= 1 && limit <= 5, `expected PR limit between 1 and 5, got ${limit}`);
  }
});
