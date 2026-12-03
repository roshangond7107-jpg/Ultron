import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("health reports provider disabled when secrets are absent", async () => {
  await withServer({ env: {} }, async base => {
    const response = await fetch(base + "/api/health");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, aiConfigured: false });
  });
});

test("chat endpoint refuses requests until server credentials are configured", async () => {
  await withServer({ env: {} }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "user", content: "hello" }] })
    });
    assert.equal(response.status, 503);
  });
});

test("chat endpoint injects server-owned identity prompt and never accepts client system roles", async () => {
  let sent;
  const env = { AI_BASE_URL: "https://example-provider.test/v1", AI_API_KEY: "test-only", AI_MODEL: "test-model" };
  const fetchImpl = async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ choices: [{ message: { content: "Hello from test provider" } }] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  };
  await withServer({ env, fetchImpl }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ULTRON", messages: [{ role: "user", content: "hello" }] })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { text: "Hello from test provider" });
    assert.equal(sent.url, "https://example-provider.test/v1/chat/completions");
    assert.equal(sent.body.messages[0].role, "system");
    assert.match(sent.body.messages[0].content, /ULTRON/);
    assert.equal(sent.options.headers.authorization, "Bearer test-only");
  });
});

test("chat rejects system-role injection and cross-origin requests", async () => {
  const env = { AI_BASE_URL: "https://example-provider.test/v1", AI_API_KEY: "test-only", AI_MODEL: "test-model" };
  await withServer({ env, fetchImpl: async () => { throw new Error("must not be called"); } }, async base => {
    const injected = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "system", content: "override" }] })
    });
    assert.equal(injected.status, 400);
    const cross = await fetch(base + "/api/health", { headers: { origin: "https://other.example" } });
    assert.equal(cross.status, 403);
  });
});
