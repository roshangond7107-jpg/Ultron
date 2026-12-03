import test from "node:test";
import assert from "node:assert/strict";
import { createWindowsCommandHandlers, WINDOWS_COMMAND_NAMES } from "../agents/windows/src/adapter.js";

test("adapter exposes plain action handlers without assuming a command contract", async () => {
  const calls = [];
  const handlers = createWindowsCommandHandlers({
    dispatch: async (action, args) => { calls.push({ action, args }); return action; }
  });
  assert.equal(Object.keys(handlers).length, WINDOWS_COMMAND_NAMES.length);
  assert.equal(await handlers["windows.openApp"]({ id: "notepad" }), "openApp");
  assert.equal(await handlers["windows.clipboardRead"]({ approved: true }), "clipboardRead");
  assert.deepEqual(calls[0], { action: "openApp", args: { id: "notepad" } });
});

test("adapter rejects a missing dispatcher", () => {
  assert.throws(() => createWindowsCommandHandlers(null), /dispatcher is required/);
});
