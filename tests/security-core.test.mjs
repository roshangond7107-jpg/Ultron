import test from "node:test";
import assert from "node:assert/strict";
import { createPermissionManager, PERMISSION_LEVELS } from "../src/security/permissions.js";
import { createAuditLog } from "../src/security/audit-log.js";
import { createOfflineGate } from "../src/security/offline-gate.js";
import { createCommandContract } from "../src/core/command-contract.js";
import { createToolRegistry } from "../src/tools/tool-registry.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

test("permission manager defaults unknown actions to ask-first and blocks sensitive categories", () => {
  const manager = createPermissionManager({ storage: memoryStorage() });
  assert.equal(manager.getPermission("new.action"), PERMISSION_LEVELS.ASK_FIRST);
  for (const action of ["bank transfer", "read OTP code", "save password", "one-time PIN", "export credentials"]) {
    assert.equal(manager.getPermission(action), PERMISSION_LEVELS.BLOCKED, action);
    assert.equal(manager.setPermission(action, PERMISSION_LEVELS.ALLOWED), PERMISSION_LEVELS.BLOCKED);
  }
  for (const action of ["one-time-password", "one-time-code", "one-time-pin", "one_time_password", "o.t.p.", "o-t-p", "pass-code"]) {
    assert.equal(manager.getPermission(action), PERMISSION_LEVELS.BLOCKED, action);
    assert.equal(manager.setPermission(action, PERMISSION_LEVELS.ALLOWED), PERMISSION_LEVELS.BLOCKED, action);
    assert.equal(manager.registerAction(action, PERMISSION_LEVELS.ALLOWED), PERMISSION_LEVELS.BLOCKED, action);
  }
  manager.setPermission("notes.search", PERMISSION_LEVELS.ALLOWED);
  assert.equal(manager.getPermission("notes.search"), PERMISSION_LEVELS.ALLOWED);
});

test("permission manager restores saved decisions and tolerates blocked storage", () => {
  const storage = memoryStorage();
  const first = createPermissionManager({ storage });
  first.setPermission("notes.search", PERMISSION_LEVELS.ALLOWED);
  assert.equal(createPermissionManager({ storage }).getPermission("notes.search"), PERMISSION_LEVELS.ALLOWED);
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(createPermissionManager({ storage: blocked }).getPermission("unknown"), PERMISSION_LEVELS.ASK_FIRST);
});

test("audit log is local, capped, bounded, and omits command input data", () => {
  const storage = memoryStorage();
  let now = 100;
  const log = createAuditLog({ storage, maxEntries: 2, now: () => now++ });
  log.append({ command: "safe\ncommand", permissionLevel: "ask-first", outcome: "completed", input: "secret value" });
  log.append({ command: "two", permissionLevel: "allowed", outcome: "completed" });
  log.append({ command: "three".repeat(100), permissionLevel: "allowed", outcome: "completed" });
  assert.equal(log.list().length, 2);
  assert.equal(log.list()[0].command, "two");
  assert.ok(log.list()[1].command.length <= 100);
  assert.equal(JSON.stringify(log.list()).includes("secret value"), false);
  assert.equal(log.clear(), true);
  assert.deepEqual(log.list(), []);
  storage.setItem("oracle:security-audit", "x".repeat(1_000_001));
  assert.deepEqual(log.list(), []);
});

test("command contract requires levels, asks before execution, blocks sensitive actions, and audits outcomes", async () => {
  const storage = memoryStorage();
  const permissions = createPermissionManager({ storage });
  const audit = createAuditLog({ storage });
  const contract = createCommandContract({ permissions, auditLog: audit });
  let calls = 0;
  assert.throws(() => contract.register({ name: "ask.command", handler: () => ++calls }), /permission level/);
  contract.register({ name: "ask.command", permissionLevel: PERMISSION_LEVELS.ASK_FIRST, handler: () => ++calls });
  assert.equal((await contract.execute("ask.command")).status, "approval-required");
  assert.equal(calls, 0);
  assert.equal((await contract.execute("ask.command", null, { approved: true })).result, 1);
  contract.register({ name: "bank.transfer", permissionLevel: PERMISSION_LEVELS.ALLOWED, handler: () => ++calls });
  assert.equal((await contract.execute("bank.transfer")).status, "blocked");
  assert.equal(calls, 1);
  assert.deepEqual(audit.list().map(x => x.outcome), ["approval-required", "completed", "blocked"]);
});

test("tool registry uses the shared contract and makes explicit approval effective", async () => {
  const registry = createToolRegistry({ permissions: createPermissionManager({ storage: memoryStorage() }), auditLog: createAuditLog({ storage: memoryStorage() }) });
  registry.register("sample.run", x => x, "sample", PERMISSION_LEVELS.ASK_FIRST);
  assert.equal((await registry.invoke("sample.run", "x")).status, "approval-required");
  assert.equal(await registry.invoke("sample.run", "x", { approved: true }), "x");
  assert.equal(registry.list()[0].permissionLevel, PERMISSION_LEVELS.ASK_FIRST);
});

test("offline gate starts closed, needs the exact phrase, and expires automatically", () => {
  const storage = memoryStorage();
  let now = 10_000;
  const changes = [];
  const gate = createOfflineGate({ storage, now: () => now, durationMs: 60_000, onChange: value => changes.push(value) });
  assert.equal(gate.isOnline(), false);
  assert.equal(gate.goOnline("online"), false);
  assert.equal(gate.isOnline(), false);
  assert.equal(gate.goOnline("go online"), true);
  assert.equal(gate.isOnline(), true);
  assert.ok(gate.remainingMs() > 0);
  now += 60_001;
  assert.equal(gate.isOnline(), false);
  assert.deepEqual(changes, [true, false]);
  assert.equal(storage.getItem("oracle:online-until"), null);
});

test("permission manager records scoped decisions with timestamps and requires confirmation to clear all", () => {
  const storage = memoryStorage();
  let tick = 1_700_000_000_000;
  const manager = createPermissionManager({ storage, now: () => ++tick });
  manager.setPermission("notes.search", PERMISSION_LEVELS.ALLOWED, { scope: "study-hub" });
  manager.setPermission("bank.transfer", PERMISSION_LEVELS.ALLOWED, { scope: "payments" });

  const reloaded = createPermissionManager({ storage });
  const decisions = reloaded.getDecisions();
  assert.equal(decisions.length, 2);
  assert.deepEqual(decisions[0], {
    action: "notes-search",
    scope: "study-hub",
    decision: PERMISSION_LEVELS.ALLOWED,
    timestamp: 1_700_000_000_001
  });
  assert.equal(decisions[1].action, "bank-transfer");
  assert.equal(decisions[1].scope, "payments");
  assert.equal(decisions[1].decision, PERMISSION_LEVELS.BLOCKED);

  assert.equal(reloaded.clearAll(), false, "clearAll must fail closed without confirmation");
  assert.equal(reloaded.getPermission("notes.search"), PERMISSION_LEVELS.ALLOWED);
  assert.equal(reloaded.getDecisions().length, 2);

  assert.equal(reloaded.clearAll({ confirmed: true }), true);
  assert.equal(reloaded.getPermission("notes.search"), PERMISSION_LEVELS.ASK_FIRST);
  assert.equal(reloaded.getDecisions().length, 0);
  assert.equal(createPermissionManager({ storage }).getDecisions().length, 0);
});
