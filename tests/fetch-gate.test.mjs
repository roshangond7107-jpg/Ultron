import test from "node:test";
import assert from "node:assert/strict";
import { installOfflineFetchGate } from "../src/security/fetch-gate.js";

test("offline fetch gate blocks cross-origin requests and permits them only while online", async () => {
  let online = false;
  const calls = [];
  const target = {
    location: { href: "https://app.example/" },
    async fetch(input) { calls.push(String(input)); return "ok"; }
  };
  installOfflineFetchGate({ target, isOnline: () => online, allowedOrigins: ["http://127.0.0.1:4317"] });

  await assert.rejects(target.fetch("https://outside.example/data"), /Network access is offline/);
  assert.equal(await target.fetch("http://127.0.0.1:4317/health"), "ok", "the explicitly allow-listed local helper remains reachable offline");
  assert.equal(await target.fetch("/api/health"), "ok", "same-origin requests continue to the service worker gate");
  await assert.rejects(target.fetch("http://127.0.0.1:4318/health"), /Network access is offline/, "other loopback ports are not allow-listed");
  assert.deepEqual(calls, ["http://127.0.0.1:4317/health", "/api/health"]);

  online = true;
  assert.equal(await target.fetch("https://outside.example/data"), "ok");
  assert.deepEqual(calls, ["http://127.0.0.1:4317/health", "/api/health", "https://outside.example/data"]);
});
