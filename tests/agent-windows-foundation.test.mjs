import test from "node:test";
import assert from "node:assert/strict";
import { createAgentServer } from "../agents/windows/src/server.js";
import { DEFAULT_CONFIG, loadConfig, validateConfig } from "../agents/windows/src/config.js";

test("config uses safe loopback defaults when the local file is absent", async () => {
  const config = await loadConfig({
    path: "not-used",
    readFileImpl: async () => { const error = new Error("missing"); error.code = "ENOENT"; throw error; }
  });
  assert.deepEqual(config, DEFAULT_CONFIG);
});

test("config rejects non-loopback hosts with a clear message", () => {
  assert.throws(() => validateConfig({ host: "0.0.0.0" }), /exactly "127\.0\.0\.1"/);
});

test("config rejects invalid ports and unknown keys", () => {
  assert.throws(() => validateConfig({ port: 70000 }), /integer from 1 to 65535/);
  assert.throws(() => validateConfig({ extra: true }), /Unknown configuration option/);
});

test("server refuses to bind to any non-loopback host", () => {
  assert.throws(() => createAgentServer({ host: "0.0.0.0" }), /only to "127\.0\.0\.1"/);
  assert.throws(() => createAgentServer({ host: "::" }), /only to "127\.0\.0\.1"/);
});

test("health route returns status and version only", async () => {
  const server = createAgentServer({ version: "test-version", token: "a".repeat(64) });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/health`);
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.deepEqual(payload, {
      ok: true,
      code: "HEALTHY",
      message: "Windows helper is running.",
      data: { status: "ok", version: "test-version" }
    });
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test("config accepts only an HTTP loopback ORACLE origin", () => {
  assert.equal(validateConfig({ appOrigin: "http://localhost:3000" }).appOrigin, "http://localhost:3000");
  assert.throws(() => validateConfig({ appOrigin: "https://127.0.0.1:3000" }), /HTTP loopback origin/);
  assert.throws(() => validateConfig({ appOrigin: "http://example.com" }), /HTTP loopback origin/);
});

test("server construction rejects non-loopback app origins", () => {
  assert.throws(() => createAgentServer({ token: "a".repeat(64), appOrigin: "http://example.com" }), /HTTP loopback origin/);
});

test("server construction fails closed when no pairing token is supplied", () => {
  assert.throws(() => createAgentServer(), /valid pairing token is required/);
});
