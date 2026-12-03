import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("wake phrase is optional, visible and only gates user-started voice sessions", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(page, /id="wakePhraseEnabled"/);
  assert.match(page, /id="wakePhraseText"/);
  assert.match(page, /microphone starts only after you tap the core/i);
  assert.match(app, /extractWakePhraseCommand/);
  assert.match(app, /Wake phrase not detected/);
  assert.match(worker, /src\/app\/wake-phrase\.js/);
});
