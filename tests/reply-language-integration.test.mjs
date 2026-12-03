import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("composer offers a one-message language override and resets it after submission", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(page, /id="messageLanguageOverride"/);
  assert.match(page, /value="hinglish">Hinglish/);
  assert.match(app, /setActiveFromInput\(text, override\)/);
  assert.match(app, /messageLanguageOverride.*value = "auto"/s);
  assert.match(worker, /src\/app\/reply-language\.js/);
});
