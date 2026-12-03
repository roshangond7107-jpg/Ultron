import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("voice UI exposes live status and an explicit cancel action", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(page, /id="cancelVoice"/);
  assert.match(page, /id="status" role="status" aria-live="polite"/);
  assert.match(app, /rec\.interimResults = true/);
  assert.match(app, /splitSpeechResults/);
  assert.match(app, /Voice input cancelled/);
  assert.match(worker, /src\/app\/speech-transcript\.js/);
});
