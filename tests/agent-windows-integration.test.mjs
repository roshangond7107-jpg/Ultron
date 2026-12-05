import test from "node:test";
import assert from "node:assert/strict";
import { createAgentServer } from "../agents/windows/src/server.js";
import { createApprovalManager } from "../agents/windows/src/security/approval-manager.js";

const firstToken = "f".repeat(64);
const nextToken = "9".repeat(64);

test("browser CORS is restricted to the configured local ORACLE origin", async () => {
  const server = createAgentServer({ token: firstToken, appOrigin: "http://127.0.0.1:3000" });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const preflight = await fetch(base + "/status", {
      method: "OPTIONS",
      headers: {
        origin: "http://127.0.0.1:3000",
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization"
      }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "http://127.0.0.1:3000");
    assert.match(preflight.headers.get("access-control-allow-headers"), /Authorization/i);

    const health = await fetch(base + "/health", { headers: { origin: "http://127.0.0.1:3000" } });
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("access-control-allow-origin"), "http://127.0.0.1:3000");

    const hostile = await fetch(base + "/health", { headers: { origin: "https://evil.example" } });
    assert.equal(hostile.status, 403);
    assert.equal((await hostile.json()).code, "ORIGIN_NOT_ALLOWED");

    const badPreflight = await fetch(base + "/status", {
      method: "OPTIONS",
      headers: {
        origin: "http://127.0.0.1:3000",
        "access-control-request-method": "DELETE",
        "access-control-request-headers": "authorization"
      }
    });
    assert.equal(badPreflight.status, 403);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("integration: random-port server exercises every route and authentication transition", async () => {
  const calls = [];
  const manager = createApprovalManager({
    levels: { openApp: "ask", clipboardRead: "ask", clipboardClear: "blocked" },
    cancelWindowMs: 0,
    dispatch: async (action, args) => {
      calls.push({ action, args });
      return action === "clipboardRead" ? { text: "safe class notes" } : { completed: true };
    }
  });
  const server = createAgentServer({
    token: firstToken,
    rotateToken: async () => nextToken,
    approvalManager: manager,
    statusProvider: () => manager.counts(),
    maxRequestBytes: 128
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = value => ({ authorization: "Bearer " + value });

  try {
    const health = await fetch(base + "/health");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).data.status, "ok");

    const rotated = await fetch(base + "/auth/rotate", { method: "POST", headers: headers(firstToken) });
    assert.equal(rotated.status, 200);
    assert.deepEqual((await rotated.json()).data, { token: nextToken });
    assert.equal((await fetch(base + "/status", { headers: headers(firstToken) })).status, 401);

    const status = await fetch(base + "/status", { headers: headers(nextToken) });
    assert.equal(status.status, 200);
    assert.equal((await status.json()).data.pending, 0);

    const submitted = await fetch(base + "/actions/openApp", {
      method: "POST",
      headers: { ...headers(nextToken), "content-type": "application/json" },
      body: JSON.stringify({ id: "notepad" })
    });
    assert.equal(submitted.status, 202);
    const requestId = (await submitted.json()).data.id;

    const approvals = await fetch(base + "/approvals", { headers: headers(nextToken) });
    assert.equal((await approvals.json()).data[0].id, requestId);

    const approved = await fetch(base + "/approve/" + requestId, { method: "POST", headers: headers(nextToken) });
    assert.equal(approved.status, 200);
    assert.equal(calls.length, 1);

    const second = await fetch(base + "/actions/openApp", {
      method: "POST",
      headers: { ...headers(nextToken), "content-type": "application/json" },
      body: JSON.stringify({ id: "notepad" })
    });
    const secondId = (await second.json()).data.id;
    const denied = await fetch(base + "/deny/" + secondId, { method: "POST", headers: headers(nextToken) });
    assert.equal(denied.status, 200);

    const readRequest = await fetch(base + "/actions/clipboardRead", {
      method: "POST", headers: { ...headers(nextToken), "content-type": "application/json" }, body: "{}"
    });
    assert.equal(readRequest.status, 202);
    const readId = (await readRequest.json()).data.id;
    const readApproved = await fetch(base + "/approve/" + readId, { method: "POST", headers: headers(nextToken) });
    assert.equal(readApproved.status, 200);
    assert.equal((await readApproved.json()).data.result.text, "safe class notes");
    assert.deepEqual(calls.at(-1), { action: "clipboardRead", args: { approved: true } });

    const blocked = await fetch(base + "/actions/clipboardClear", {
      method: "POST", headers: { ...headers(nextToken), "content-type": "application/json" }, body: "{}"
    });
    assert.equal(blocked.status, 403);

    const badJson = await fetch(base + "/actions/openApp", {
      method: "POST", headers: { ...headers(nextToken), "content-type": "application/json" }, body: "{"
    });
    assert.equal(badJson.status, 400);

    const tooLarge = await fetch(base + "/actions/openApp", {
      method: "POST", headers: { ...headers(nextToken), "content-type": "application/json" }, body: "x".repeat(256)
    });
    assert.equal(tooLarge.status, 413);

    const missing = await fetch(base + "/unknown", { headers: headers(nextToken) });
    assert.equal(missing.status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
