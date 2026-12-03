import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAuditLogger, redactString, redactValue } from "../agents/windows/src/security/audit-log.js";

async function withLogger(options, run) {
  const dir = await mkdtemp(join(tmpdir(), "agent-audit-"));
  const path = join(dir, "audit.jsonl");
  try { await run(createAuditLogger({ path, ...options }), path, dir); }
  finally { await rm(dir, { recursive: true, force: true }); }
}

test("redaction masks bearer tokens, user profile paths and secret-like digit strings", () => {
  const value = redactString("Bearer abcdef0123456789 C:\\Users\\Alice\\Documents code 123456 and 123456789012");
  assert.equal(value.includes("Alice"), false);
  assert.equal(value.includes("abcdef0123456789"), false);
  assert.equal(value.includes("123456"), false);
  assert.match(value, /REDACTED/);
  assert.equal(redactValue({ password: "example", note: "safe text" }).password, "[REDACTED]");
});

test("audit records use the documented schema and do not persist event payloads", async () => {
  await withLogger({}, async (logger, path) => {
    await logger.append({ action: "clipboardWrite", result: "success", approval: true, code: "OK", text: "OTP 123456" });
    const record = JSON.parse((await readFile(path, "utf8")).trim());
    assert.deepEqual(Object.keys(record).sort(), ["action", "approval", "code", "hash", "prevHash", "result", "time"].sort());
    assert.equal("text" in record, false);
    assert.equal(record.approval, true);
    assert.equal((await logger.verifyLog()).ok, true);
  });
});

test("size rotation keeps the retained hash chain verifiable", async () => {
  await withLogger({ maxBytes: 300, maxArchives: 2 }, async (logger) => {
    for (let index = 0; index < 8; index += 1) {
      await logger.append({ action: "fileInfo", result: "success", approval: false, code: "OK" });
    }
    const verified = await logger.verifyLog();
    assert.equal(verified.ok, true);
    assert.ok(verified.records > 1);
    assert.ok((await logger.readLast(3)).length <= 3);
  });
});

test("verifyLog detects edits to old lines", async () => {
  await withLogger({}, async (logger, path) => {
    await logger.append({ action: "openFolder", result: "success", approval: true, code: "OK" });
    const original = await readFile(path, "utf8");
    await writeFile(path, original.replace('"result":"success"', '"result":"changed"'));
    const verified = await logger.verifyLog();
    assert.equal(verified.ok, false);
  });
});

test("audit export refuses overwrite and contains verified records", async () => {
  await withLogger({}, async (logger, path, dir) => {
    await logger.append({ action: "openApp", result: "success", approval: true, code: "OK" });
    const destination = join(dir, "export.jsonl");
    const result = await logger.exportAudit(destination);
    assert.equal(result.exportedRecords, 1);
    assert.match(await readFile(destination, "utf8"), /openApp/);
    await assert.rejects(logger.exportAudit(destination), { code: "EEXIST" });
  });
});
