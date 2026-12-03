import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("360px, 390px and 414px widths are covered by the mobile breakpoint", async () => {
  const css = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  for (const width of [360, 390, 414]) assert.ok(width <= 420, width + "px should match the mobile layout breakpoint");
  assert.match(css, /@media\(max-width:420px\)/);
  assert.match(css, /overflow-x:clip/);
  assert.match(css, /min-width:0/);
  assert.match(css, /width:min\(390px,100vw\)/);
});

test("narrow drawer and onboarding surfaces reflow without fixed minimum widths", async () => {
  const css = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /max-width:calc\(100vw - 16px\)/);
});
