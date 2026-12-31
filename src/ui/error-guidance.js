/**
 * B-009 — Safe, actionable error guidance component mapped to the A-027 error taxonomy.
 * Never exposes raw stack traces, tokens, or internal file paths.
 */

const GUIDANCE_BY_CODE = Object.freeze({
  BLOCKED: Object.freeze({
    title: "Action blocked by safety policy",
    message: "A safety check stopped this action.",
    suggestion: "Review command permissions in Privacy & Permissions or Live Systems before trying again.",
    retryable: false,
    actionLabel: "Open Privacy",
    actionTab: "privacy"
  }),
  CANCELLED: Object.freeze({
    title: "Action cancelled",
    message: "This action was cancelled.",
    suggestion: "No changes were committed. You can re-run the command whenever you are ready.",
    retryable: true,
    actionLabel: "",
    actionTab: ""
  }),
  CONFLICT: Object.freeze({
    title: "State changed",
    message: "The item changed while this action was pending.",
    suggestion: "Refresh the panel to load the latest state and try again.",
    retryable: true,
    actionLabel: "",
    actionTab: ""
  }),
  INVALID_INPUT: Object.freeze({
    title: "Invalid input",
    message: "Check the details and try again.",
    suggestion: "Verify paths, numbers, or URLs use supported formats without unsafe characters.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  NETWORK: Object.freeze({
    title: "Connection interrupted",
    message: "The connection was interrupted.",
    suggestion: "Check that the local server or network gate is online, then retry.",
    retryable: true,
    actionLabel: "Go online",
    actionCommand: "go online"
  }),
  OFFLINE: Object.freeze({
    title: "Offline privacy gate active",
    message: "Network requests are blocked while ORACLE is in offline mode.",
    suggestion: "Enable temporary online access for 15 minutes or keep working locally.",
    retryable: true,
    actionLabel: "Go online",
    actionCommand: "go online"
  }),
  NOT_ALLOWED: Object.freeze({
    title: "Permission required",
    message: "This action needs permission before it can run.",
    suggestion: "Approve the requested capability or add the folder to your approved list first.",
    retryable: false,
    actionLabel: "Open Systems",
    actionTab: "systems"
  }),
  NOT_FOUND: Object.freeze({
    title: "Item not found",
    message: "The requested item could not be found.",
    suggestion: "Check the name or folder path and confirm the file or app exists on this device.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  SENSITIVE_CONTENT: Object.freeze({
    title: "Sensitive content protected",
    message: "This clipboard content looks sensitive and was not shared.",
    suggestion: "Copy non-sensitive text or handle credentials manually outside the assistant.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  SESSION_REVOKED: Object.freeze({
    title: "Session ended",
    message: "This session ended and its token was revoked.",
    suggestion: "Reconnect the local helper or reload ORACLE to start a fresh session.",
    retryable: false,
    actionLabel: "Open Systems",
    actionTab: "systems"
  }),
  EMERGENCY_LOCKED: Object.freeze({
    title: "Emergency lock active",
    message: "All tools, sessions, and Windows actions are locked.",
    suggestion: "Reload the page when you are ready to reset the emergency lock.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  TIMEOUT: Object.freeze({
    title: "Action timed out",
    message: "This action took too long to finish.",
    suggestion: "Wait a moment and retry, or check if the target app is waiting for input.",
    retryable: true,
    actionLabel: "",
    actionTab: ""
  }),
  TOO_LARGE: Object.freeze({
    title: "Input too large",
    message: "This content exceeds the safe size limit.",
    suggestion: "Split the file or shorten the selection and try again.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  UNAVAILABLE: Object.freeze({
    title: "Unavailable on this device",
    message: "This action is unavailable right now.",
    suggestion: "Start the local Windows helper or use the typed fallback in the command bar.",
    retryable: true,
    actionLabel: "Open Systems",
    actionTab: "systems"
  }),
  PROVIDER_NOT_CONFIGURED: Object.freeze({
    title: "AI provider not enabled",
    message: "No external AI provider is active for this request.",
    suggestion: "Use local offline commands or explicitly opt in to a configured provider in Live Systems.",
    retryable: false,
    actionLabel: "Open Systems",
    actionTab: "systems"
  }),
  MICROPHONE_DENIED: Object.freeze({
    title: "Microphone access blocked",
    message: "Voice input cannot start because microphone permission is blocked.",
    suggestion: "Allow microphone access in browser site settings, or type your command directly.",
    retryable: false,
    actionLabel: "",
    actionTab: ""
  }),
  UNKNOWN: Object.freeze({
    title: "Action could not be completed",
    message: "Something interrupted this action.",
    suggestion: "Try again, or open Diagnostics to inspect device and runtime status.",
    retryable: true,
    actionLabel: "Open Diagnostics",
    actionTab: "diagnostics"
  })
});

const CODE_ALIASES = Object.freeze({
  ABORT_ERR: "CANCELLED",
  EACCES: "NOT_ALLOWED",
  ENOENT: "NOT_FOUND",
  EPERM: "NOT_ALLOWED",
  ETIMEDOUT: "TIMEOUT",
  "PROVIDER-NOT-CONFIGURED": "PROVIDER_NOT_CONFIGURED",
  "NOT-ALLOWED": "MICROPHONE_DENIED"
});

export function resolveErrorGuidance(errorOrCode) {
  const rawCode = typeof errorOrCode === "string"
    ? errorOrCode
    : typeof errorOrCode?.code === "string"
      ? errorOrCode.code
      : "";
  const upper = rawCode.trim().toUpperCase();
  const normalized = CODE_ALIASES[upper] || upper;
  const key = Object.hasOwn(GUIDANCE_BY_CODE, normalized) ? normalized : "UNKNOWN";
  return Object.freeze({ code: key, ...GUIDANCE_BY_CODE[key] });
}

export function renderErrorGuidanceCard(errorOrCode, {
  documentRef = globalThis.document,
  onRetry = null,
  onAction = null,
  onDismiss = null
} = {}) {
  if (!documentRef) return null;
  const info = resolveErrorGuidance(errorOrCode);
  const card = documentRef.createElement("div");
  card.className = "oracle-error-card";
  card.dataset.errorCode = info.code;
  card.setAttribute("role", "alert");

  const title = documentRef.createElement("strong");
  title.className = "oracle-error-title";
  title.textContent = info.title;

  const msg = documentRef.createElement("p");
  msg.className = "oracle-error-message";
  msg.textContent = info.message;

  const hint = documentRef.createElement("p");
  hint.className = "oracle-error-suggestion";
  hint.textContent = "Suggested fix: " + info.suggestion;

  const actions = documentRef.createElement("div");
  actions.className = "oracle-error-actions";

  if (info.retryable && typeof onRetry === "function") {
    const retryBtn = documentRef.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "drawer-action";
    retryBtn.textContent = "Try again";
    retryBtn.addEventListener("click", () => onRetry(info));
    actions.append(retryBtn);
  }
  if (info.actionLabel && typeof onAction === "function") {
    const fixBtn = documentRef.createElement("button");
    fixBtn.type = "button";
    fixBtn.className = "drawer-action drawer-action-primary";
    fixBtn.textContent = info.actionLabel;
    fixBtn.addEventListener("click", () => onAction(info));
    actions.append(fixBtn);
  }
  const dismissBtn = documentRef.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "drawer-action";
  dismissBtn.textContent = "Dismiss";
  dismissBtn.addEventListener("click", () => {
    card.remove?.();
    onDismiss?.(info);
  });
  actions.append(dismissBtn);

  card.append(title, msg, hint, actions);
  return card;
}
