import test from "node:test";
import assert from "node:assert/strict";
import {
  buildUiWorkflowPlan,
  runUiWorkflowPlan,
  createCommunicationWorkflowManager
} from "../src/agents/app-workflows.js";

test("buildUiWorkflowPlan and runUiWorkflowPlan execute local UIA steps and block sensitive targets", async () => {
  assert.throws(() => buildUiWorkflowPlan({
    name: "Blocked Banking",
    steps: [{ action: "focusWindow", args: { query: "Online Banking" } }]
  }), /Blocked sensitive UI target/);

  const plan = buildUiWorkflowPlan({
    name: "Open Notepad and Inspect",
    steps: [
      { action: "openApp", args: { id: "notepad" } },
      { action: "inspectUi", args: { query: "Untitled" } },
      { action: "sendKeys", args: { keys: "Hello" } }
    ]
  });

  const calls = [];
  const res = await runUiWorkflowPlan(plan, {
    submitAction: async (action, args) => {
      calls.push({ action, args });
      if (action === "sendKeys") {
        return { ok: false, code: "APPROVAL_REQUIRED", message: "Approval required before typing." };
      }
      return { ok: true };
    }
  });

  assert.equal(calls.length, 3);
  assert.equal(res.ok, false);
  assert.equal(res.stoppedAt, 3);
  assert.equal(res.code, "APPROVAL_REQUIRED");
});

test("createCommunicationWorkflowManager locates attachments, previews exact recipient/content, and requires fresh confirmation", async () => {
  const sent = [];
  const manager = createCommunicationWorkflowManager({
    searchFiles: async ({ query }) => ({
      items: [{ path: `C:\\Users\\Owner\\Documents\\${query}.pdf` }]
    }),
    submitSend: async preview => {
      sent.push(preview);
      return { ok: true, code: "DISPATCHED" };
    }
  });

  await assert.rejects(() => manager.prepareDraft({
    recipient: "mentor@example.org",
    body: "Here is my key sk-1234567890abcdef123456"
  }), /Blocked secret-like token/);

  const prepared = await manager.prepareDraft({
    channel: "email",
    recipient: "mentor@example.org",
    subject: "Lab Notes",
    body: "Attached the updated biology lab notes.",
    attachmentQuery: "biology-lab"
  });

  assert.equal(prepared.ok, true);
  assert.equal(prepared.preview.recipient, "mentor@example.org");
  assert.equal(prepared.preview.attachmentPath, "C:\\Users\\Owner\\Documents\\biology-lab.pdf");
  assert.equal(prepared.preview.requiresFreshConfirmation, true);

  const unconfirmed = await manager.confirmAndSend({
    draftId: prepared.draftId,
    confirmationToken: prepared.confirmationToken,
    confirmed: false
  });
  assert.equal(unconfirmed.ok, false);
  assert.equal(unconfirmed.code, "CONFIRMATION_REQUIRED");
  assert.equal(sent.length, 0);

  const badToken = await manager.confirmAndSend({
    draftId: prepared.draftId,
    confirmationToken: "wrong-token",
    confirmed: true
  });
  assert.equal(badToken.ok, false);
  assert.equal(badToken.code, "INVALID_CONFIRMATION_TOKEN");

  const confirmed = await manager.confirmAndSend({
    draftId: prepared.draftId,
    confirmationToken: prepared.confirmationToken,
    confirmed: true
  });
  assert.equal(confirmed.ok, true);
  assert.equal(sent.length, 1);

  const replay = await manager.confirmAndSend({
    draftId: prepared.draftId,
    confirmationToken: prepared.confirmationToken,
    confirmed: true
  });
  assert.equal(replay.ok, false);
  assert.equal(replay.code, "ALREADY_SENT");
});
