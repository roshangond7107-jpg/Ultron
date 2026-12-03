import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

async function withTempDirectory(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "oracle-audit-api-"));
  try { await run(directory); }
  finally { await fs.rm(directory, { recursive: true, force: true }); }
}

test("GET /api/audit reads JSONL entries without changing the audit file", async () => {
  await withTempDirectory(async directory => {
    const auditLogPath = path.join(directory, "audit.jsonl");
    const contents = [
      JSON.stringify({ time: "2026-12-03T10:00:00.000Z", actor: "user", tool: "notes.read", argsSummary: "one note", result: "allowed" }),
      JSON.stringify({ time: "2026-12-03T10:01:00.000Z", actor: "user", tool: "browser.open", argsSummary: "example.test", result: "blocked" })
    ].join("\n") + "\n";
    await fs.writeFile(auditLogPath, contents, "utf8");

    await withServer({ auditLogPath }, async base => {
      const response = await fetch(base + "/api/audit", { headers: { "x-forwarded-for": "203.0.113.7" } });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        entries: [
          { time: "2026-12-03T10:00:00.000Z", actor: "user", tool: "notes.read", argsSummary: "one note", result: "allowed" },
          { time: "2026-12-03T10:01:00.000Z", actor: "user", tool: "browser.open", argsSummary: "example.test", result: "blocked" }
        ]
      });
      assert.equal(await fs.readFile(auditLogPath, "utf8"), contents);
    });
  });
});

test("GET /api/audit rejects a request whose peer address is not loopback", async () => {
  for (const address of ["203.0.113.7", "10.0.0.2", "::ffff:8.8.8.8"]) {
    await withServer({ getClientAddress: () => address }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 403);
      assert.deepEqual(await response.json(), { error: "Audit log is available only to local clients." });
    });
  }
});

test("GET /api/audit accepts IPv4 and IPv6 loopback peer addresses", async () => {
  for (const address of ["127.0.0.2", "::1", "::ffff:127.0.0.2", "::ffff:7f00:2"]) {
    await withServer({ getClientAddress: () => address }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { entries: [] });
    });
  }
});

test("GET /api/audit returns an empty list before the log file exists", async () => {
  await withTempDirectory(async directory => {
    await withServer({ auditLogPath: path.join(directory, "missing.jsonl") }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { entries: [] });
    });
  });
});

test("/api/audit does not expose a HEAD response", async () => {
  await withTempDirectory(async directory => {
    const auditLogPath = path.join(directory, "audit.jsonl");
    await withServer({ auditLogPath }, async base => {
      const response = await fetch(base + "/api/audit", { method: "HEAD" });
      assert.equal(response.status, 405);
      await assert.rejects(fs.stat(auditLogPath), { code: "ENOENT" });
    });
  });
});

test("GET /api/audit refuses an oversized log before returning data", async () => {
  await withTempDirectory(async directory => {
    const auditLogPath = path.join(directory, "audit.jsonl");
    await fs.writeFile(auditLogPath, Buffer.alloc(1024 * 1024 + 1, 0x20));

    await withServer({ auditLogPath }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 413);
      assert.deepEqual(await response.json(), { error: "Audit log is too large." });
    });
  });
});

test("GET /api/audit fails closed when a JSONL record is malformed", async () => {
  await withTempDirectory(async directory => {
    const auditLogPath = path.join(directory, "audit.jsonl");
    await fs.writeFile(auditLogPath, "{bad json}\n", "utf8");

    await withServer({ auditLogPath }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { error: "Audit log could not be read." });
    });
  });
});

test("GET /api/audit rejects invalid UTF-8 instead of returning replacement text", async () => {
  await withTempDirectory(async directory => {
    const auditLogPath = path.join(directory, "audit.jsonl");
    await fs.writeFile(auditLogPath, Buffer.from([0x7b, 0x22, 0x76, 0x61, 0x6c, 0x75, 0x65, 0x22, 0x3a, 0x22, 0xff, 0x22, 0x7d, 0x0a]));

    await withServer({ auditLogPath }, async base => {
      const response = await fetch(base + "/api/audit");
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { error: "Audit log could not be read." });
    });
  });
});
