import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request as httpRequest } from "node:http";
import { createAgentServer } from "../agents/windows/src/server.js";
import { createAuthManager, constantTimeTokenEqual, isLoopbackHostHeader } from "../agents/windows/src/security/auth.js";
import { loadOrCreateToken, rotateStoredToken } from "../agents/windows/src/security/token-store.js";

const tokenA = "a".repeat(64);
const tokenB = "b".repeat(64);

async function withServer(options, run) {
  const server = createAgentServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise(resolve => server.close(resolve)); }
}

test("pairing token is generated once and stored without printing it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agent-token-"));
  const path = join(dir, "pairing-token");
  try {
    const first = await loadOrCreateToken({ path });
    const second = await loadOrCreateToken({ path });
    assert.match(first, /^[a-f0-9]{64}$/);
    assert.equal(second, first);
    assert.equal(await readFile(path, "utf8"), first);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("token rotation replaces the stored token", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agent-rotate-"));
  const path = join(dir, "pairing-token");
  try {
    await loadOrCreateToken({ path });
    const next = await rotateStoredToken({ path });
    assert.match(next, /^[a-f0-9]{64}$/);
    assert.equal(await readFile(path, "utf8"), next);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("token comparison is fixed-length and rejects wrong or missing values", () => {
  assert.equal(constantTimeTokenEqual(tokenA, tokenA), true);
  assert.equal(constantTimeTokenEqual(tokenB, tokenA), false);
  assert.equal(constantTimeTokenEqual(undefined, tokenA), false);
});

test("Host header accepts loopback and rejects external hosts", () => {
  assert.equal(isLoopbackHostHeader("127.0.0.1:4317"), true);
  assert.equal(isLoopbackHostHeader("localhost:4317"), true);
  assert.equal(isLoopbackHostHeader("example.com"), false);
  assert.equal(isLoopbackHostHeader("127.0.0.1.evil.test"), false);
});

test("auth manager locks out repeated failures and resets after valid authentication", () => {
  let now = 1000;
  const auth = createAuthManager({ token: tokenA, maxFailures: 2, lockoutMs: 500, now: () => now });
  assert.equal(auth.check("127.0.0.1", "wrong").code, "UNAUTHORIZED");
  assert.equal(auth.check("127.0.0.1", "wrong").code, "LOCKED");
  assert.equal(auth.check("127.0.0.1", tokenA).code, "LOCKED");
  now += 501;
  assert.equal(auth.check("127.0.0.1", tokenA).ok, true);
});

test("protected routes reject missing and incorrect tokens", async () => {
  await withServer({ token: tokenA }, async base => {
    assert.equal((await fetch(base + "/private")).status, 401);
    assert.equal((await fetch(base + "/private", { headers: { authorization: "Bearer " + tokenB } })).status, 401);
  });
});

test("rotation invalidates old token and accepts the new one", async () => {
  const auth = createAuthManager({ token: tokenA });
  await withServer({ token: tokenA, authManager: auth, rotateToken: async () => tokenB }, async base => {
    const rotated = await fetch(base + "/auth/rotate", { method: "POST", headers: { authorization: "Bearer " + tokenA } });
    assert.equal(rotated.status, 200);
    assert.deepEqual((await rotated.json()).data, { token: tokenB });
    assert.equal((await fetch(base + "/private", { headers: { authorization: "Bearer " + tokenA } })).status, 401);
    assert.equal((await fetch(base + "/private", { headers: { authorization: "Bearer " + tokenB } })).status, 404);
  });
});

test("locked-out requests receive HTTP 429", async () => {
  const auth = createAuthManager({ token: tokenA, maxFailures: 1, lockoutMs: 60_000 });
  await withServer({ token: tokenA, authManager: auth }, async base => {
    assert.equal((await fetch(base + "/private", { headers: { authorization: "Bearer wrong" } })).status, 429);
  });
});

test("oversized request bodies and non-loopback Host headers are rejected", async () => {
  await withServer({ token: tokenA, maxRequestBytes: 16 }, async base => {
    const large = await fetch(base + "/private", { method: "POST", headers: { authorization: "Bearer " + tokenA }, body: "x".repeat(32) });
    assert.equal(large.status, 413);
    const unauthenticatedLarge = await fetch(base + "/private", { method: "POST", body: "x".repeat(32) });
    assert.equal(unauthenticatedLarge.status, 413);
    const target = new URL(base);
    const hostStatus = await new Promise((resolve, reject) => {
      const request = httpRequest({ hostname: target.hostname, port: Number(target.port), path: "/health", method: "GET", headers: { host: "example.com" } }, response => {
        response.resume();
        response.once("end", () => resolve(response.statusCode));
      });
      request.once("error", reject);
      request.end();
    });
    assert.equal(hostStatus, 403);
  });
});

test("server emits no CORS headers", async () => {
  await withServer({ token: tokenA }, async base => {
    const response = await fetch(base + "/health", { headers: { origin: "https://example.com" } });
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});
