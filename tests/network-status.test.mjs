import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getNetworkStatus } from "../src/ui/network-status.js";

test("offline browser state takes priority over assistant network mode", () => {
  assert.deepEqual(getNetworkStatus({ isOnline: false, networkMode: "auto" }), {
    state: "offline", label: "OFFLINE", message: "Browser reports no connection. Local features remain available."
  });
});

test("stay-offline mode is distinguished from physical connectivity", () => {
  const status = getNetworkStatus({ isOnline: true, networkMode: "offline" });
  assert.equal(status.state, "restricted");
  assert.equal(status.label, "STAY OFFLINE");
  assert.match(status.message, /avoiding network requests/);
});

test("online state is described as browser-reported rather than guaranteed internet access", () => {
  const status = getNetworkStatus({ isOnline: true, networkMode: "auto" });
  assert.equal(status.state, "online");
  assert.match(status.message, /Browser reports a connection/);
});

test("unknown network mode falls back to the normal online indicator", () => {
  assert.equal(getNetworkStatus({ isOnline: true, networkMode: "unknown" }).state, "online");
});

test("network banner listens for browser connectivity and assistant readiness", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(dashboard, /addEventListener\("online"/);
  assert.match(dashboard, /addEventListener\("offline"/);
  assert.match(dashboard, /addEventListener\("ultron:ready"/);
  assert.match(worker, /src\/ui\/network-status\.js/);
});
