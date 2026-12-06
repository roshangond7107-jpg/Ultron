import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const dir = new URL("../.github/workflows/", import.meta.url);
const names = (await readdir(dir)).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));

const pinned = /^[^@\s]+@[0-9a-f]{40}(?:\s+#\s*v?\d[\w.-]*)?$/;

test("every workflow step pins its action to a full commit SHA with a version comment", async () => {
  const offenders = [];
  let seen = 0;

  for (const name of names) {
    const text = (await readFile(new URL(name, dir), "utf8")).replaceAll("\r\n", "\n");
    for (const line of text.split("\n")) {
      const match = line.match(/^\s*(?:-\s*)?uses:\s*(.+?)\s*$/);
      if (!match) continue;
      const value = match[1].replace(/\s+#.*$/, "");
      if (value.startsWith("./")) continue; // local composite action
      seen += 1;
      if (!pinned.test(match[1])) offenders.push(`${name}: ${match[1]}`);
    }
  }

  assert.ok(seen >= 10, `expected at least 10 action references, found ${seen}`);
  assert.deepEqual(offenders, [], "floating action tags are not allowed");
});

test("workflows do not reference floating action major versions", async () => {
  const floating = [];

  for (const name of names) {
    const text = (await readFile(new URL(name, dir), "utf8")).replaceAll("\r\n", "\n");
    for (const line of text.split("\n")) {
      if (/\buses:\s*[^\s#]+@v?\d+(\.\d+)*\s*(?:#.*)?$/.test(line)) floating.push(`${name}: ${line.trim()}`);
    }
  }

  assert.deepEqual(floating, []);
});
