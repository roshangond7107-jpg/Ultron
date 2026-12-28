/**
 * App-agnostic UI Automation workflows (W-023) and local communication-app
 * attachment/draft/preview-before-confirmed-send workflows (W-024).
 * Service APIs are optional; local UIA + explicit confirmation gates are enforced.
 */

const ALLOWED_STEP_ACTIONS = new Set([
  "openApp",
  "focusWindow",
  "inspectUi",
  "uiClickControl",
  "sendKeys"
]);
const BLOCKED_TARGET_PATTERN = /\b(bank|banking|password\s*manager|authenticator|otp|keychain|wallet|credential)\b/i;
const SECRET_LIKE_PATTERN = /\b(?:sk-[a-z0-9]{16,}|ghp_[a-z0-9]{20,}|AIza[a-z0-9_-]{20,}|bearer\s+[a-z0-9._-]{12,})\b/i;
const MAX_STEPS = 10;

function cleanText(value, maxLen = 4000) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

export function buildUiWorkflowPlan({ name = "UI Workflow", steps = [] } = {}) {
  const cleanName = cleanText(name, 120) || "UI Workflow";
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_STEPS) {
    throw new RangeError(`UI workflow must include between 1 and ${MAX_STEPS} steps.`);
  }

  const normalized = steps.map((step, index) => {
    if (!step || typeof step !== "object" || !ALLOWED_STEP_ACTIONS.has(step.action)) {
      throw new TypeError(`Unsupported UI workflow step action at index ${index}.`);
    }
    const serialized = JSON.stringify(step.args || {});
    if (BLOCKED_TARGET_PATTERN.test(serialized)) {
      throw new Error(`Blocked sensitive UI target in workflow step ${index + 1}.`);
    }
    return Object.freeze({
      index: index + 1,
      action: step.action,
      args: Object.freeze({ ...(step.args || {}) })
    });
  });

  return Object.freeze({
    name: cleanName,
    steps: Object.freeze(normalized)
  });
}

export async function runUiWorkflowPlan(plan, { submitAction } = {}) {
  if (typeof submitAction !== "function") {
    throw new TypeError("A submitAction dispatcher is required to run UI workflows.");
  }
  const executed = [];
  for (const step of plan.steps) {
    const result = await submitAction(step.action, step.args);
    executed.push(Object.freeze({ index: step.index, action: step.action, ok: Boolean(result?.ok), code: result?.code || null }));
    if (!result?.ok) {
      return Object.freeze({
        ok: false,
        stoppedAt: step.index,
        code: result?.code || "STEP_FAILED",
        message: result?.message || `Workflow paused or failed at step ${step.index} (${step.action}).`,
        executed: Object.freeze(executed)
      });
    }
  }
  return Object.freeze({
    ok: true,
    completedSteps: executed.length,
    executed: Object.freeze(executed)
  });
}

export function createCommunicationWorkflowManager({
  searchFiles = null,
  submitSend = null,
  now = () => Date.now()
} = {}) {
  const drafts = new Map();

  async function prepareDraft({
    channel = "email",
    recipient,
    subject = "",
    body,
    attachmentQuery = "",
    attachmentPath = ""
  } = {}) {
    const cleanChannel = cleanText(channel, 32).toLowerCase() || "email";
    const cleanRecipient = cleanText(recipient, 180);
    const cleanSubject = cleanText(subject, 240);
    const cleanBody = cleanText(body, 6000);
    if (!cleanRecipient) {
      throw new TypeError("A recipient is required before preparing a message draft.");
    }
    if (!cleanBody) {
      throw new TypeError("Message content is required before preparing a draft.");
    }
    if (SECRET_LIKE_PATTERN.test(cleanBody) || SECRET_LIKE_PATTERN.test(cleanSubject)) {
      throw new Error("Blocked secret-like token in outgoing message draft.");
    }

    let resolvedAttachment = cleanText(attachmentPath, 400);
    let attachmentCandidates = [];
    if (!resolvedAttachment && attachmentQuery && typeof searchFiles === "function") {
      const found = await searchFiles({ query: cleanText(attachmentQuery, 120), limit: 5 });
      const items = Array.isArray(found?.items) ? found.items : Array.isArray(found) ? found : [];
      attachmentCandidates = items.map(item => cleanText(item?.path || item?.name || "", 400)).filter(Boolean);
      if (attachmentCandidates.length === 1) {
        resolvedAttachment = attachmentCandidates[0];
      }
    }

    const createdAt = now();
    const draftId = `draft-${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const confirmationToken = `send-${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

    const preview = Object.freeze({
      draftId,
      channel: cleanChannel,
      recipient: cleanRecipient,
      subject: cleanSubject,
      body: cleanBody,
      attachmentPath: resolvedAttachment || null,
      attachmentCandidates: Object.freeze(attachmentCandidates),
      requiresFreshConfirmation: true,
      summary: `Send via ${cleanChannel} to ${cleanRecipient}${cleanSubject ? ` (${cleanSubject})` : ""}${resolvedAttachment ? ` with attachment ${resolvedAttachment}` : ""}`
    });

    drafts.set(draftId, {
      preview,
      confirmationToken,
      sent: false,
      createdAt
    });

    return Object.freeze({
      ok: true,
      draftId,
      confirmationToken,
      preview
    });
  }

  async function confirmAndSend({ draftId, confirmationToken, confirmed = false } = {}) {
    if (confirmed !== true) {
      return Object.freeze({
        ok: false,
        code: "CONFIRMATION_REQUIRED",
        message: "Explicit user confirmation after reviewing the exact recipient and content preview is required before sending."
      });
    }
    const entry = drafts.get(draftId);
    if (!entry) {
      return Object.freeze({ ok: false, code: "DRAFT_NOT_FOUND", message: "Communication draft was not found." });
    }
    if (entry.sent) {
      return Object.freeze({ ok: false, code: "ALREADY_SENT", message: "This draft has already been sent." });
    }
    if (!confirmationToken || confirmationToken !== entry.confirmationToken) {
      return Object.freeze({ ok: false, code: "INVALID_CONFIRMATION_TOKEN", message: "Fresh single-use confirmation token is invalid." });
    }

    entry.sent = true;
    if (typeof submitSend === "function") {
      const sendResult = await submitSend(entry.preview);
      return Object.freeze({
        ok: Boolean(sendResult?.ok ?? true),
        code: sendResult?.code || "SENT",
        preview: entry.preview,
        result: sendResult || null
      });
    }
    return Object.freeze({
      ok: true,
      code: "CONFIRMED_FOR_DISPATCH",
      preview: entry.preview
    });
  }

  return Object.freeze({
    prepareDraft,
    confirmAndSend,
    getDraft: id => drafts.get(id)?.preview || null
  });
}
