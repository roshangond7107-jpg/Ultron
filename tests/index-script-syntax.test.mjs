import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

test("application ES module is referenced and parses", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('<script type="module" src="src/app/main.js"></script>'));
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1].trim()).filter(Boolean);
  assert.ok(inlineScripts.length >= 1, "service-worker registration script should remain");
  for (const [index, source] of inlineScripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(source, { filename: "inline-" + index + ".js" }));
  }
  const modulePath = fileURLToPath(new URL("../src/app/main.js", import.meta.url));
  const check = spawnSync(process.execPath, ["--check", modulePath], { encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr || check.stdout);
});

test("AI fallback avoids resending the just-persisted user turn after command normalization", async () => {
  const source = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  assert.match(source, /if \(history\.length && history\[history\.length - 1\]\.role === "user"\) history\.pop\(\)/);
});


test("startup diagnostics expose module errors and detect a main module that never finishes", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const main = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  assert.match(html, /window\.addEventListener\("error"/);
  assert.match(html, /window\.addEventListener\("unhandledrejection"/);
  assert.match(html, /ultron:mount-error/);
  assert.match(html, /8000/);
  assert.match(main, /dataset\.oracleMainReady = "true"/);
  assert.match(main, /oracle:main-ready/);
});
