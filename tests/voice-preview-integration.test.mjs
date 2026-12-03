import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("recognized voice text is previewed before explicit command submission", async () => {
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(app, /voicePreviewText/);
  assert.match(app, /Use transcript or Discard/);
  assert.match(app, /sendVoicePreview.*handle\(transcript\)/s);
  assert.match(page, /id="voicePreview"/);
  assert.match(page, /id="discardVoicePreview"/);
  assert.match(worker, /src\/app\/voice-preview\.js/);
});
