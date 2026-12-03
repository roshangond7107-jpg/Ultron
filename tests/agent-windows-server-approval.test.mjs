import test from "node:test";
import assert from "node:assert/strict";
import { createAgentServer } from "../agents/windows/src/server.js";
import { createApprovalManager } from "../agents/windows/src/security/approval-manager.js";

const token = "c".repeat(64);

async function withServer(options, run) {
  const server = createAgentServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise(resolve => server.close(resolve)); }
}

function authHeaders(extra = {}) {
  return { authorization: "Bearer " + token, ...extra };
}

test("POST action creates a pending approval and POST approve executes it", async () => {
  const executed = [];
  const manager = createApprovalManager({
    levels: { openApp: "ask" },
    cancelWindowMs: 0,
    dispatch: async (action, args) => { executed.push({ action, args }); return { opened: true }; }
  });
  await withServer({ token, approvalManager: manager }, async base => {
    const submit = await fetch(base + "/actions/openApp", {
      method: "POST", headers: authHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ id: "notepad" })
    });
    assert.equal(submit.status, 202);
    const pending = await submit.json();
    assert.equal(pending.code, "APPROVAL_REQUIRED");
    const id = pending.data.id;
    const listed = await fetch(base + "/approvals", { headers: authHeaders() });
    assert.equal((await listed.json()).data.length, 1);
    const approve = await fetch(base + "/approve/" + id, { method: "POST", headers: authHeaders() });
    assert.equal(approve.status, 200);
    assert.equal(executed.length, 1);
  });
});

test("POST deny closes pending approval and blocked actions cannot be queued", async () => {
  const executed = [];
  const manager = createApprovalManager({
    levels: { openApp: "ask", clipboardRead: "blocked" },
    dispatch: async action => { executed.push(action); }
  });
  await withServer({ token, approvalManager: manager }, async base => {
    const submit = await fetch(base + "/actions/openApp", {
      method: "POST", headers: authHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ id: "notepad" })
    });
    const id = (await submit.json()).data.id;
    const denied = await fetch(base + "/deny/" + id, { method: "POST", headers: authHeaders() });
    assert.equal(denied.status, 200);
    const blocked = await fetch(base + "/actions/clipboardRead", {
      method: "POST", headers: authHeaders({ "content-type": "application/json" }), body: "{}"
    });
    assert.equal(blocked.status, 403);
    assert.equal(executed.length, 0);
  });
});

test("approval routes require authentication and reject malformed action JSON", async () => {
  const manager = createApprovalManager({ levels: { openApp: "ask" }, dispatch: async () => "ok" });
  await withServer({ token, approvalManager: manager }, async base => {
    assert.equal((await fetch(base + "/approvals")).status, 401);
    const bad = await fetch(base + "/actions/openApp", {
      method: "POST", headers: authHeaders({ "content-type": "application/json" }), body: "{"
    });
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).code, "BAD_JSON");
  });
});

test("server returns unavailable when action approval manager is not configured", async () => {
  await withServer({ token }, async base => {
    const response = await fetch(base + "/actions/openApp", {
      method: "POST", headers: authHeaders({ "content-type": "application/json" }), body: "{}"
    });
    assert.equal(response.status, 503);
  });
});
