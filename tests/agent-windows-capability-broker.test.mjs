import test from "node:test";
import assert from "node:assert/strict";
import { createCapabilityBroker, CAPABILITY_SCOPES } from "../agents/windows/src/security/capability-broker.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createAgentServer } from "../agents/windows/src/server.js";

test("capability broker classifies scopes, risk classes, and blocks revoked scopes cleanly", async () => {
  const audits = [];
  const broker = createCapabilityBroker({ onAudit: event => audits.push(event) });
  const catalog = broker.listCapabilities();
  assert.deepEqual(catalog.scopes, CAPABILITY_SCOPES);
  assert.equal(catalog.capabilities.find(c => c.action === "closeWindow").riskClass, "sensitive");
  assert.equal(catalog.capabilities.find(c => c.action === "listWindows").readOnly, true);

  const dispatcher = createActionDispatcher({ approvedFolders: ["C:\\Safe"], capabilityBroker: broker });
  broker.revokeScope("clipboard");
  await assert.rejects(dispatcher.dispatch("clipboardRead", { approved: true }), { code: "BLOCKED" });
  assert.throws(() => broker.revokeScope("admin"), { code: "NOT_ALLOWED" });
  assert.ok(audits.some(e => e.scope === "clipboard" && e.outcome === "scope-revoked"));

  broker.restoreScope("clipboard");
  const dry = await dispatcher.dispatch("clipboardRead", { approved: true, dryRun: true });
  assert.equal(dry.dryRun, true);
});

test("agent server exposes authenticated GET /capabilities and POST /capabilities/revoke|restore", async () => {
  const token = "T".repeat(48);
  const broker = createCapabilityBroker();
  const server = createAgentServer({ token, capabilityBroker: broker });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  try {
    const unauth = await fetch(`http://127.0.0.1:${port}/capabilities`);
    assert.equal(unauth.status, 401);

    const listRes = await fetch(`http://127.0.0.1:${port}/capabilities`, {
      headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.deepEqual(listData.data.revokedScopes, []);

    const revokeRes = await fetch(`http://127.0.0.1:${port}/capabilities/revoke`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ scope: "screen" })
    });
    assert.equal(revokeRes.status, 200);
    assert.deepEqual((await revokeRes.json()).data.revokedScopes, ["screen"]);

    const restoreRes = await fetch(`http://127.0.0.1:${port}/capabilities/restore`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ scope: "screen" })
    });
    assert.equal(restoreRes.status, 200);
    assert.deepEqual((await restoreRes.json()).data.revokedScopes, []);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
