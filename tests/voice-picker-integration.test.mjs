import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("voice picker stores a selected browser voice per assistant mode", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const profiles = await readFile(new URL("../src/app/voice-profile.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(page, /id="voicePicker"/);
  assert.match(app, /voiceschanged/);
  assert.match(app, /u\.voice = speechSynthesis\.getVoices/);
  assert.match(profiles, /voiceURI/);
  assert.match(worker, /src\/app\/voice-profile\.js/);
});
