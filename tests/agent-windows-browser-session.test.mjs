import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import {
  createBrowserSessionActions,
  planBrowserWorkflow,
  validateBrowserUrl
} from "../agents/windows/src/actions/browser-session.js";

function makeFakeSpawner() {
  const calls = [];
  const spawner = (exe, args, options) => {
    calls.push({ exe, args, options });
    const child = new EventEmitter();
    child.pid = 4242;
    queueMicrotask(() => child.emit("spawn"));
    return child;
  };
  return { spawner, calls };
}

test("W-018 validateBrowserUrl allows http/https and blocks unsafe schemes or embedded credentials", () => {
  assert.equal(validateBrowserUrl("https://example.com/study"), "https://example.com/study");
  assert.equal(validateBrowserUrl("http://127.0.0.1:3000/"), "http://127.0.0.1:3000/");
  assert.throws(() => validateBrowserUrl("javascript:alert(1)"), { code: "BLOCKED" });
  assert.throws(() => validateBrowserUrl("file:///C:/Windows/System32"), { code: "BLOCKED" });
  assert.throws(() => validateBrowserUrl("https://user:pass@example.com/"), { code: "BLOCKED" });
  assert.throws(() => validateBrowserUrl("http://127.0.0.1:3000/", { allowLoopback: false }), { code: "BLOCKED" });
  assert.throws(() => validateBrowserUrl("not a url"), { code: "INVALID_INPUT" });
});

test("W-018 planBrowserWorkflow flags sensitive actions and hard-blocks bypass/credential actions", () => {
  const safe = planBrowserWorkflow({
    browser: "edge",
    steps: [
      { action: "openUrl", url: "https://example.com/docs" },
      { action: "readPageTitle", label: "Docs title" }
    ]
  });
  assert.equal(safe.usesExistingProfile, true);
  assert.equal(safe.bypassesControls, false);
  assert.equal(safe.requiresFreshConfirmation, false);

  const sensitive = planBrowserWorkflow({
    browser: "chrome",
    steps: [
      { action: "openUrl", url: "https://example.com/contact" },
      { action: "sendMessage", label: "Contact form" }
    ]
  });
  assert.equal(sensitive.requiresFreshConfirmation, true);

  for (const forbidden of ["bypassLogin", "extractCookies", "readPasswords", "solveCaptcha"]) {
    assert.throws(() => planBrowserWorkflow({ browser: "edge", steps: [{ action: forbidden }] }), { code: "BLOCKED" });
  }
});

test("W-018 openUrl previews dryRun, requires approval, avoids shell, and respects emergency stop", async () => {
  const { spawner, calls } = makeFakeSpawner();
  let stopped = false;
  const actions = createBrowserSessionActions({ spawner, isEmergencyStopped: async () => stopped });

  const preview = await actions.openUrl({ browser: "edge", url: "https://example.com", dryRun: true });
  assert.equal(preview.dryRun, true);
  assert.equal(calls.length, 0);
  assert.match(preview.readBack, /existing edge browser profile/i);

  await assert.rejects(() => actions.openUrl({ browser: "edge", url: "https://example.com", approved: false }), { code: "NOT_ALLOWED" });
  assert.equal(calls.length, 0);

  const launched = await actions.openUrl({ browser: "firefox", url: "https://example.com/a", approved: true });
  assert.equal(launched.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.shell, false);
  assert.deepEqual(calls[0].args, ["-new-tab", "https://example.com/a"]);

  stopped = true;
  await assert.rejects(() => actions.openUrl({ browser: "edge", url: "https://example.com", approved: true }), { code: "BLOCKED" });
});
