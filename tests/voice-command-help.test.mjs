import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("voice command guide is available with grouped examples and an accessible dialog", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
  assert.match(page, /id="voiceHelpButton"/);
  assert.match(page, /id="voiceHelpDialog"/);
  assert.match(page, /aria-labelledby="voiceHelpTitle"/);
  for (const phrase of ["note likho biology chapter", "tasks dikhao", "timer lagao 25 minutes", "switch to Ultron mode"]) assert.ok(page.includes(phrase), phrase);
  assert.match(app, /voiceHelpDialog/);
  assert.match(styles, /voice-help-dialog::backdrop/);
});
