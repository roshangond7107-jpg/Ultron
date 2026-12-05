import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const decoder = new TextDecoder("utf-8", { fatal: true });

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".md"))
    .map(entry => join(directory, entry.name));
}

const files = [...markdownFiles("."), ...markdownFiles("docs")];

test("tracked Markdown documentation is valid UTF-8", () => {
  for (const file of files) {
    assert.doesNotThrow(
      () => decoder.decode(readFileSync(file)),
      `${file} must be valid UTF-8 so the GitHub Pages Jekyll build does not fail`
    );
  }
});
