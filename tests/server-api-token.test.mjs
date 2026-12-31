import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  extractRequestToken,
  generateInstallToken,
  loadOrCreateInstallToken,
  rotateInstallToken,
  verifyApiToken
} from "../server/api-token.js";
import { createAppServer } from "../server/index.js";

test("A-006 generates, persists, rotates, and verifies per-install tokens in constant time", async () => {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "oracle-token-"));
  const tokenPath = path.join(dir, "api-token");
  try {
    const first = await loadOrCreateInstallToken({ tokenPath });
    assert.equal(first.length, 64);
    const second = await loadOrCreateInstallToken({ tokenPath });
    assert.equal(second, first, "existing valid install token should be reused");

    assert.equal(verifyApiToken(first, first), true);
    assert.equal(verifyApiToken("short", first), false);
    assert.equal(verifyApiToken(generateInstallToken(), first), false);

    const rotated = await rotateInstallToken({ tokenPath });
    assert.notEqual(rotated, first);
    assert.equal(verifyApiToken(first, rotated), false);
    assert.equal(verifyApiToken(rotated, rotated), true);

    assert.equal(extractRequestToken({ authorization: "Bearer " + rotated }), rotated);
    assert.equal(extractRequestToken({ "x-oracle-token": rotated }), rotated);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
});

test("A-006 server enforces configured ORACLE_API_TOKEN on protected API routes while keeping /api/health readable", async () => {
  const token = generateInstallToken();
  const server = createAppServer({
    env: { ORACLE_API_TOKEN: token, AI_OLLAMA_MODEL: "llama3.2:3b" }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = await health.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.tokenRequired, true);
    assert.equal(JSON.stringify(healthJson).includes(token), false);

    const missing = await fetch(`${base}/api/providers`);
    assert.equal(missing.status, 401);

    const wrong = await fetch(`${base}/api/providers`, {
      headers: { authorization: "Bearer " + generateInstallToken() }
    });
    assert.equal(wrong.status, 401);

    const valid = await fetch(`${base}/api/providers`, {
      headers: { authorization: "Bearer " + token }
    });
    assert.equal(valid.status, 200);
    const providersJson = await valid.json();
    assert.equal(providersJson.providers[0].id, "ollama");

    const viaHeader = await fetch(`${base}/api/audit`, {
      headers: { "x-oracle-token": token }
    });
    assert.equal(viaHeader.status, 200);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
