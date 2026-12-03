import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("mixed-script command aliases are available to the app and offline cache", async () => {
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const language = await readFile(new URL("../src/app/command-language.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(app, /normalizeCommandLanguage/);
  assert.match(language, /टास्क/);
  assert.match(language, /notes \\(?:dikhao/);
  assert.match(worker, /src\/app\/command-language\.js/);
  assert.match(worker, /oracle-v50/);
});
