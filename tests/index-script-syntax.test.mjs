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
