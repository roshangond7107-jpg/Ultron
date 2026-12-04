import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAppServer } from "../server/index.js";
import { createAuditClient } from "../src/security/audit-client.js";
import { createAgentOrchestrator } from "../src/agents/agent-orchestrator.js";
import { createToolRegistry } from "../src/tools/tool-registry.js";

async function withAuditServer(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "oracle-audit-wiring-"));
  const server = createAppServer({ auditLogPath: path.join(directory, "audit.jsonl") });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try { await run(base); }
  finally {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test("tool execution, approval, and denial are written to the server JSONL audit log", async () => {
  await withAuditServer(async base => {
    let calls = 0;
    const auditLog = createAuditClient({
      fetchImpl: (url, options) => fetch(new URL(url, base), options)
    });
    const registry = createToolRegistry({ auditLog });
    registry.register("notes.read", input => {
      calls += 1;
      assert.equal(input.token, "private-token-value");
      return "private tool result";
    }, "Read one note.");
    const agents = createAgentOrchestrator({ registry, auditLog });
    const plan = agents.createPlan([{ tool: "notes.read", input: { token: "private-token-value" } }]);

    assert.equal((await agents.execute(plan)).status, "approval-required");
    assert.equal((await agents.execute(plan, { denied: true })).status, "denied");
    assert.equal(calls, 0);
    assert.equal((await agents.execute(plan, { approved: true })).status, "completed");
    assert.equal(calls, 1);

    const response = await fetch(base + "/api/audit");
    assert.equal(response.status, 200);
    const entries = (await response.json()).entries;
    assert.deepEqual(entries.map(entry => entry.result), [
      "approval-required",
      "approval-denied",
      "approval-granted",
      "execution-started",
      "execution-succeeded"
    ]);
    assert.deepEqual(entries.map(entry => entry.actor), [
      "assistant", "user", "user", "assistant", "assistant"
    ]);
    assert.match(entries[3].argsSummary, /input=object; fieldCount=1/);
    assert.doesNotMatch(JSON.stringify(entries), /private-token-value|private tool result/);
  });
});
