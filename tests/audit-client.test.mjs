import test from "node:test";
import assert from "node:assert/strict";
import { createAuditClient } from "../src/security/audit-client.js";

test("audit client sends only the allowlisted fields to the same-origin writer", async () => {
  let request;
  const client = createAuditClient({
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true };
    }
  });

  await client.append({
    actor: "assistant",
    tool: "notes.read",
    argsSummary: "input=object; fieldCount=1",
    result: "execution-started",
    args: "raw private input"
  });

  assert.equal(request.url, "/api/audit/events");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.credentials, "same-origin");
  assert.deepEqual(JSON.parse(request.options.body), {
    actor: "assistant",
    tool: "notes.read",
    argsSummary: "input=object; fieldCount=1",
    result: "execution-started"
  });
  assert.doesNotMatch(request.options.body, /raw private input/);
});

test("audit client blocks when the local writer is unavailable", async () => {
  const client = createAuditClient({ fetchImpl: async () => ({ ok: false }) });
  await assert.rejects(
    client.append({ actor: "assistant", tool: "notes.read", argsSummary: "", result: "execution-started" }),
    /execution was stopped/
  );
});
