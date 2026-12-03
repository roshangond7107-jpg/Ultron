import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("voice permission and capability errors route to explicit text fallbacks", async () => {
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(app, /voiceFallbackMessage\("unsupported"\)/);
  assert.match(app, /voiceFallbackMessage\(e\.error\)/);
  assert.match(app, /voiceFallbackMessage\("not-allowed"\)/);
  assert.match(page, /id="t"/);
  assert.match(worker, /src\/app\/voice-fallback\.js/);
});
