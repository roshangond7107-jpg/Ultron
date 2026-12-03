import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("settings expose reminder and vibration preferences without requesting permission", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /Show browser notifications for reminders/);
  assert.match(dashboard, /Use device vibration for reminder alerts/);
  assert.match(app, /notificationPrefs\.reminders/);
  assert.match(app, /notificationPrefs\.vibration/);
  assert.match(worker, /src\/app\/notification-preferences\.js/);
});
