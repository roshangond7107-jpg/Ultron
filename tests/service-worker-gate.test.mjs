import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("service worker blocks cross-origin traffic while offline and allows it only during the online window", async () => {
  const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const listeners = new Map();
  const settingsData = new Map();
  const settings = {
    async match(key) { return settingsData.get(key) ?? null; },
    async put(key, value) { settingsData.set(key, value); },
    async delete(key) { return settingsData.delete(key); }
  };
  let fetchCalls = 0;
  const sandbox = {
    URL,
    Response,
    Date,
    location: { origin: "https://app.example" },
    self: {
      clients: { claim: async () => {} },
      registration: { scope: "https://app.example/" },
      location: { hostname: "app.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    },
    caches: {
      open: async () => settings,
      match: async () => null
    },
    fetch: async request => {
      fetchCalls += 1;
      return new Response("allowed", { status: 200, headers: { "Access-Control-Allow-Origin": "*" } });
    }
  };
  vm.runInNewContext(source, sandbox);

  async function request(url, method = "GET") {
    let responsePromise;
    listeners.get("fetch")({
      request: { url, method },
      respondWith(promise) { responsePromise = promise; }
    });
    return responsePromise;
  }

  const crossOrigin = "http://127.0.0.1:43210/should-be-blocked";
  const offlineResponse = await request(crossOrigin);
  assert.equal(offlineResponse.status, 503);
  assert.equal(fetchCalls, 0, "offline cross-origin requests must never reach the network");

  const helperResponse = await request("http://127.0.0.1:4317/status", "POST");
  assert.equal(helperResponse.status, 200, "the exact loopback Windows helper remains available offline");
  assert.equal(fetchCalls, 1);
  const otherPort = await request("http://127.0.0.1:4318/status", "POST");
  assert.equal(otherPort.status, 503, "other loopback ports remain blocked offline");
  assert.equal(fetchCalls, 1);
  const remoteApi = await request("https://app.example/api/chat", "POST");
  assert.equal(remoteApi.status, 503, "non-loopback /api/chat remains blocked offline");
  assert.equal(fetchCalls, 1);

  settingsData.set("https://app.example/__oracle_network_mode__", new Response(String(Date.now() + 60_000)));
  const onlineResponse = await request(crossOrigin);
  assert.equal(onlineResponse.status, 200);
  assert.equal(await onlineResponse.text(), "allowed");
  assert.equal(fetchCalls, 2);
});

test("service worker claims existing clients when activated", async () => {
  const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const listeners = new Map();
  let claimed = false;
  const deleted = [];
  const currentCache = source.split("const C = '")[1]?.split("'")[0];
  assert.ok(currentCache, "service worker must declare its current cache");
  const sandbox = {
    URL,
    Response,
    Date,
    location: { origin: "https://app.example" },
    self: {
      clients: { claim: async () => { claimed = true; } },
      registration: { scope: "https://app.example/" },
      location: { hostname: "app.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    },
    caches: { open: async () => ({}), keys: async () => ["oracle-old", "oracle-settings", currentCache], delete: async name => { deleted.push(name); return true; } },
    fetch: async () => new Response("ok")
  };
  vm.runInNewContext(source, sandbox);
  let activation;
  listeners.get("activate")({ waitUntil(promise) { activation = promise; } });
  await activation;
  assert.equal(claimed, true);
  assert.deepEqual(deleted, ["oracle-old"], "activation removes obsolete app caches but preserves settings and the current cache");
});
