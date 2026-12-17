import test from "node:test";
import assert from "node:assert/strict";
import { classifyRequestRoute, createResourceScheduler } from "../src/ai/local-router.js";
import { buildOfflineCapabilityMatrix, formatCapabilityMatrixText } from "../src/runtime/capability-matrix.js";

test("classifyRequestRoute handles deterministic local, local reasoning, browser research, and optional provider without requiring external APIs", () => {
  const det = classifyRequestRoute("search files for biology notes", { isOnline: false, windowsConnected: true });
  assert.equal(det.route, "deterministic-local");
  assert.equal(det.requiresExternalProvider, false);
  assert.equal(det.available, true);

  const localReason = classifyRequestRoute("summarize my biology notes chapter 3", { isOnline: false, providerConfigured: false });
  assert.equal(localReason.route, "local-reasoning");
  assert.equal(localReason.requiresExternalProvider, false);
  assert.equal(localReason.available, true);

  const webOffline = classifyRequestRoute("latest AI research news today", { isOnline: false });
  assert.equal(webOffline.route, "offline-blocked");
  assert.equal(webOffline.requiresNetwork, true);
  assert.equal(webOffline.available, false);

  const webOnline = classifyRequestRoute("latest AI research news today", { isOnline: true });
  assert.equal(webOnline.route, "browser-research");
  assert.equal(webOnline.requiresExternalProvider, false);
  assert.equal(webOnline.available, true);

  const optional = classifyRequestRoute("draft an outline for a science talk", { isOnline: false, providerConfigured: false });
  assert.equal(optional.requiresExternalProvider, false);
  assert.equal(optional.providerOptional, true);
});

test("createResourceScheduler enforces interactive priority and pauses background work when low-power or hidden", async () => {
  let hidden = true;
  const order = [];
  const scheduler = createResourceScheduler({
    maxConcurrent: 2,
    lowPower: true,
    isHidden: () => hidden
  });

  const bgPromise = scheduler.schedule(() => { order.push("background"); return "bg"; }, { priority: "background" });
  const interactiveResult = await scheduler.schedule(() => { order.push("interactive"); return "ok"; }, { priority: "interactive" });
  assert.equal(interactiveResult, "ok");
  assert.deepEqual(order, ["interactive"]);
  assert.equal(scheduler.status().queued, 1);

  hidden = false;
  scheduler.setLowPower(false);
  assert.equal(await bgPromise, "bg");
  assert.deepEqual(order, ["interactive", "background"]);
});

test("buildOfflineCapabilityMatrix accurately reflects real diagnostics, Windows helper, online mode, and optional provider state", () => {
  const offlineMatrix = buildOfflineCapabilityMatrix({
    diagnostics: { speechRecognition: false, documentReady: true, storage: true },
    isOnline: false,
    providerConfigured: false,
    windowsConnected: false
  });
  assert.equal(offlineMatrix.providerOptional, true);
  const byId = Object.fromEntries(offlineMatrix.items.map(i => [i.id, i]));
  assert.equal(byId["wake-fallback"].available, true);
  assert.equal(byId["study-hub-readers"].available, true);
  assert.equal(byId["personal-memory"].available, true);
  assert.equal(byId["windows-control"].available, false);
  assert.equal(byId["web-research"].available, false);
  assert.equal(byId["optional-cloud-ai"].available, false);
  assert.equal(byId["wake-fallback"].externalProviderRequired, false);

  const onlineConnected = buildOfflineCapabilityMatrix({
    diagnostics: { speechRecognition: true, documentReady: true, storage: true },
    isOnline: true,
    providerConfigured: true,
    windowsConnected: true
  });
  const text = formatCapabilityMatrixText(onlineConnected);
  assert.match(text, /\[READY · local-helper\]/);
  assert.match(text, /\[READY · requires-online\]/);
  assert.match(text, /\[READY · optional-provider\]/);
});
