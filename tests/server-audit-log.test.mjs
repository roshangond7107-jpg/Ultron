import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAuditLog } from "../server/audit-log.js";

async function withAuditFile(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "oracle-server-audit-"));
  const filePath = path.join(directory, "audit.jsonl");
  try {
    await run(filePath);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

test("audit logger appends the JSONL schema and redacts summaries and results", async () => {
  await withAuditFile(async filePath => {
    const seed = {
      time: "2026-12-04T00:00:00.000Z",
      actor: "system",
      tool: "seed",
      argsSummary: "",
      result: "existing"
    };
    await fs.writeFile(filePath, JSON.stringify(seed) + "\n", "utf8");
    const logger = createAuditLog({ path: filePath, now: () => new Date("2026-12-04T01:02:03.000Z") });

    await Promise.all([
      logger.append({
        actor: "user\noperator",
        tool: "files.read",
        argsSummary: "path=/Users/Alice/notes.txt token=example-token otp=123456 count=1234567",
        result: "allowed password=example-value",
        args: "raw private input"
      }),
      logger.append({
        actor: "assistant",
        tool: "notes.search",
        argsSummary: "query=roadmap",
        result: "completed"
      })
    ]);

    const serialized = await fs.readFile(filePath, "utf8");
    const records = serialized.trim().split("\n").map(line => JSON.parse(line));
    assert.equal(records.length, 3);
    assert.deepEqual(Object.keys(records[1]).sort(), ["actor", "argsSummary", "result", "time", "tool"]);
    assert.equal(records[1].time, "2026-12-04T01:02:03.000Z");
    assert.equal(records[1].actor, "user operator");
    assert.equal(records[1].tool, "files.read");
    assert.match(records[1].argsSummary, /token=\[REDACTED\]/);
    assert.match(records[1].argsSummary, /\[REDACTED_NUMBER\]/);
    assert.doesNotMatch(serialized, /Alice|example-token|example-value|raw private input/);
    assert.match(records[1].result, /password=\[REDACTED\]/);
  });
});

test("audit logger rejects incomplete event identities without creating a log", async () => {
  await withAuditFile(async filePath => {
    const logger = createAuditLog({ path: filePath });
    await assert.rejects(
      logger.append({ tool: "notes.read", argsSummary: "", result: "allowed" }),
      /actor must be a non-empty string/
    );
    await assert.rejects(fs.stat(filePath), { code: "ENOENT" });
  });
});
