import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
const legacyStore = await readFile(new URL("../src/app/legacy-store.js", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/ui/premium-dashboard.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");

test("offline student commands and shared backup keys are present", () => {
  for (const command of ["save contact", "my contacts", "delete contact", "call ", "message", "whatsapp", "add to calendar", "create lesson", "add lesson part", "start lesson", "study start", "study stop", "study summary", "weak topics"]) {
    assert.ok(app.includes(command), "missing command: " + command);
  }
  for (const key of ["contacts", "lessons", "studySessions", "lessonResults"]) assert.ok(legacyStore.includes('"' + key + '"'));
  assert.match(app, /confirmThen\('Delete contact/);
  assert.match(app, /You will review and send it yourself/);
  assert.match(app, /_oracleBackupVersion:2/);
});

test("sample lesson and explicit device controls are available", () => {
  assert.match(app, /Sample: Cell Basics/);
  assert.match(app, /Notification\.requestPermission\(\)/);
  assert.match(app, /wakeLock/);
  assert.match(app, /calendar\.google\.com\/calendar\/render/);
});

test("premium dashboard has responsive red theme and reduced-motion support", () => {
  assert.match(styles, /@media\(max-width:480px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /#ef3945/);
  assert.match(styles, /#dashboardDrawer/);
  assert.match(dashboard, /Live Systems/);
  assert.match(dashboard, /Diagnostics/);
});

test("automatic reply language defaults to Auto and exposes all language choices", () => {
  assert.match(page, /option value="auto">Auto \(recommended\)/);
  assert.match(page, /option value="en">English/);
  assert.match(page, /option value="hi">Hindi/);
  assert.match(page, /option value="hinglish">Hinglish/);
  assert.match(app, /setActiveFromInput\(text, override\)/);
  assert.match(app, /language: responseLanguage\.current\(\)/);
});

test("service worker caches new dashboard assets", () => {
  assert.match(worker, /oracle-v[0-9]+/);
  assert.ok(worker.includes("src/app/permission-prompt.js"));
  assert.match(worker, /premium-dashboard\.css/);
  assert.match(worker, /premium-dashboard\.js/);
  assert.match(worker, /src\/app\/main\.js/);
  assert.match(worker, /src\/app\/legacy-store\.js/);
});

test("390px and laptop layouts have overflow-safe responsive rules", () => {
  assert.match(styles, /@media\(max-width:420px\)/);
  assert.match(styles, /overflow-x:clip/);
  assert.match(styles, /min-width:0/);
  assert.match(styles, /@media\(min-width:1024px\)/);
  assert.match(styles, /1120px/);
  assert.match(styles, /100dvh/);
});

test("index.html ends at its single document closing tag (no duplicated raw code)", () => {
  const normalized = page.toLowerCase();
  assert.equal(normalized.split("</html>").length - 1, 1, "index.html must contain exactly one closing html tag");
  assert.ok(page.trimEnd().toLowerCase().endsWith("</html>"), "no duplicated source or visible text may follow </html>");
  assert.equal(page.slice(normalized.lastIndexOf("</html>") + "</html>".length).trim(), "");
});
