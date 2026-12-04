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
  assert.equal(fetchCalls, 0, "offline cross-origin request must never reach the network");

  settingsData.set("https://app.example/__oracle_network_mode__", new Response(String(Date.now() + 60_000)));
  const onlineResponse = await request(crossOrigin);
  assert.equal(onlineResponse.status, 200);
  assert.equal(await onlineResponse.text(), "allowed");
  assert.equal(fetchCalls, 1);
});

test("service worker claims existing clients when activated", async () => {
  const source = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const listeners = new Map();
  let claimed = false;
  const sandbox = {
    URL,
    Response,
    Date,
    location: { origin: "https://app.example" },
    self: {
      clients: { claim: async () => { claimed = true; } },
      registration: { scope: "https://app.example/" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    },
    caches: { open: async () => ({}) },
    fetch: async () => new Response("ok")
  };
  vm.runInNewContext(source, sandbox);
  let activation;
  listeners.get("activate")({ waitUntil(promise) { activation = promise; } });
  await activation;
  assert.equal(claimed, true);
});
