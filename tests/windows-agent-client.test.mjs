import test from "node:test";
import assert from "node:assert/strict";
import { createWindowsAgentClient } from "../src/runtime/windows-agent-client.js";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

test("Windows helper client connects with a validated token and keeps it in memory", async () => {
  const calls = [];
  const client = createWindowsAgentClient({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith("/health")) return jsonResponse({ ok: true, code: "HEALTHY", data: { status: "ok" } });
      if (url.endsWith("/status")) return jsonResponse({ ok: true, code: "OK", data: { pending: 0 } });
      if (url.endsWith("/actions/openApp")) return jsonResponse({
        ok: true, code: "APPROVAL_REQUIRED",
        data: { approvalRequired: true, id: "pending-1", readBack: "Open Notepad" }
      }, 202);
      return jsonResponse({ ok: true, code: "OK", data: [] });
    }
  });

  assert.equal(client.status().connected, false);
  assert.equal((await client.connect("short")).code, "INVALID_TOKEN");
  const connected = await client.connect("a".repeat(64));
  assert.equal(connected.ok, true);
  assert.equal(client.status().connected, true);
  assert.equal(calls[1].options.headers.authorization, "Bearer " + "a".repeat(64));
  assert.equal(calls[1].options.credentials, "omit");
  assert.equal(calls[1].options.redirect, "error");

  const submitted = await client.submit("openApp", { id: "notepad" });
  assert.equal(submitted.code, "APPROVAL_REQUIRED");
  assert.equal(submitted.data.readBack, "Open Notepad");
  const windowQuery = await client.submit("listWindows", { query: "notes" });
  assert.equal(windowQuery.ok, true);
  assert.equal((await client.submit("runShell", { command: "anything" })).code, "ACTION_NOT_ALLOWED");

  client.disconnect();
  assert.equal(client.status().connected, false);
  assert.equal((await client.submit("openApp", { id: "notepad" })).code, "NOT_CONNECTED");
});

test("Windows helper client refuses non-loopback endpoints", () => {
  assert.throws(() => createWindowsAgentClient({ baseUrl: "http://example.com:4317" }), /fixed loopback address/);
});
