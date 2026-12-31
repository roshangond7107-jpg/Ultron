import test from "node:test";
import assert from "node:assert/strict";
import {
  computeFileSha256,
  createRollbackSnapshot,
  isProtectedUserPath,
  planUpdate,
  verifyReleaseManifest,
  verifyRollbackSnapshot
} from "../agents/windows/src/installer-rollback.js";
import { createActionDispatcher } from "../agents/windows/src/actions/dispatcher.js";
import { createWindowsCommandHandlers } from "../agents/windows/src/adapter.js";

const sha = text => computeFileSha256(text);

test("W-039 verifyReleaseManifest rejects unsafe paths, bad semver, old Node targets, and bad checksums", () => {
  const valid = verifyReleaseManifest({
    version: "0.9.0",
    minNodeMajor: 22,
    files: [{ path: "src/app/main.js", sha256: sha("ok") }]
  });
  assert.equal(valid.ok, true);

  assert.equal(verifyReleaseManifest({ version: "bad", minNodeMajor: 20, files: [{ path: "../evil.js", sha256: "xyz" }] }).ok, false);
  assert.equal(verifyReleaseManifest({ version: "0.9.0", minNodeMajor: 22, files: [{ path: "C:/Windows/cmd.exe", sha256: sha("x") }] }).ok, false);
});

test("W-039 planUpdate skips protected user data paths and requires backup when overwriting/removing", () => {
  const plan = planUpdate({
    currentManifest: {
      version: "0.8.0",
      minNodeMajor: 22,
      files: [
        { path: "src/app/main.js", sha256: sha("v1") },
        { path: "src/old.js", sha256: sha("old") },
        { path: "agents/windows/config.json", sha256: sha("user-cfg") },
        { path: "agents/windows/pairing-token", sha256: sha("secret-tok") }
      ]
    },
    targetManifest: {
      version: "0.9.0",
      minNodeMajor: 22,
      files: [
        { path: "src/app/main.js", sha256: sha("v2") },
        { path: "src/new.js", sha256: sha("new") },
        { path: "agents/windows/config.json", sha256: sha("overwrite-attempt") },
        { path: ".oracle-local/audit.jsonl", sha256: sha("wipe-attempt") }
      ]
    }
  });

  assert.equal(plan.ok, true);
  assert.equal(plan.backupRequired, true);
  assert.deepEqual(plan.changes.toAdd, ["src/new.js"]);
  assert.deepEqual(plan.changes.toUpdate, ["src/app/main.js"]);
  assert.deepEqual(plan.changes.toRemove, ["src/old.js"]);
  assert.ok(plan.protectedSkipped.includes("agents/windows/config.json"));
  assert.ok(plan.protectedSkipped.includes("agents/windows/pairing-token"));
  assert.ok(plan.protectedSkipped.includes(".oracle-local/audit.jsonl"));
  assert.equal(isProtectedUserPath("oracle_study/backup.json"), true);
});

test("W-039 rollback snapshot verifies intact backup and flags tampering", async () => {
  const disk = new Map([["src/app/main.js", "original-main"]]);
  const backups = new Map();

  const snapshot = await createRollbackSnapshot({
    version: "0.8.0",
    files: ["src/app/main.js"],
    readFile: async p => disk.get(p),
    writeFile: async (p, content) => backups.set(p, content),
    createdAt: () => "2026-12-31T00:00:00.000Z"
  });
  assert.equal(snapshot.files.length, 1);

  const ok = await verifyRollbackSnapshot({ snapshot, readBackupFile: async p => backups.get(p) });
  assert.equal(ok.ok, true);

  backups.set("src/app/main.js", "corrupted");
  const bad = await verifyRollbackSnapshot({ snapshot, readBackupFile: async p => backups.get(p) });
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.mismatches, ["src/app/main.js"]);
});

test("W-039 planReleaseUpdate is wired through dispatcher, adapter, and capability broker system scope", async () => {
  const dispatcher = createActionDispatcher({ apps: [], approvedFolders: [] });
  const handlers = createWindowsCommandHandlers(dispatcher);
  const res = await handlers["windows.planReleaseUpdate"]({
    currentManifest: { version: "0.8.0", minNodeMajor: 22, files: [{ path: "src/app/main.js", sha256: sha("v1") }] },
    targetManifest: { version: "0.9.0", minNodeMajor: 22, files: [{ path: "src/app/main.js", sha256: sha("v2") }, { path: ".env", sha256: sha("secret") }] }
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.changes.toUpdate, ["src/app/main.js"]);
  assert.ok(res.protectedSkipped.includes(".env"));

  dispatcher.broker.revokeScope("system");
  await assert.rejects(() => dispatcher.dispatch("planReleaseUpdate", { manifest: { version: "0.9.0", minNodeMajor: 22, files: [] } }), err => err.code === "BLOCKED");
});
