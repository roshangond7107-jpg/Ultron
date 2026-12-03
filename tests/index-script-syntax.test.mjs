import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("all inline scripts in the app page parse as JavaScript", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1].trim())
    .filter(Boolean);
  assert.ok(scripts.length >= 2, "expected the app and service-worker scripts");
  for (const [index, source] of scripts.entries()) {
    try {
      new vm.Script(source, { filename: "index-inline-" + index + ".js" });
    } catch (error) {
      assert.fail("Inline script " + index + " failed to parse: " + error.stack);
    }
  }
});


test("AI fallback avoids resending the just-persisted user turn after command normalization", async () => {
  const source = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(source, /remove that\s+current turn regardless of harmless command normalization/);
  assert.match(source, /if \(history\.length && history\[history\.length - 1\]\.role === "user"\) history\.pop\(\)/);
});
