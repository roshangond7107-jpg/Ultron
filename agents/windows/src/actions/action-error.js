const TAXONOMY = Object.freeze({
  BLOCKED: Object.freeze({ message: "A safety check stopped this action.", retryable: false }),
  CANCELLED: Object.freeze({ message: "This action was cancelled.", retryable: false }),
  CONFLICT: Object.freeze({ message: "The item changed. Refresh and try again.", retryable: false }),
  INVALID_INPUT: Object.freeze({ message: "Check the details and try again.", retryable: false }),
  NETWORK: Object.freeze({ message: "The connection was interrupted. Check your connection and try again.", retryable: true }),
  NOT_ALLOWED: Object.freeze({ message: "This action needs permission before it can run.", retryable: false }),
  NOT_FOUND: Object.freeze({ message: "The requested item could not be found.", retryable: false }),
  SENSITIVE_CONTENT: Object.freeze({ message: "This clipboard content looks sensitive and was not shared.", retryable: false }),
  SESSION_REVOKED: Object.freeze({ message: "This session ended. Reopen it to continue.", retryable: false }),
  TIMEOUT: Object.freeze({ message: "This action took too long. Try again.", retryable: true }),
  TOO_LARGE: Object.freeze({ message: "This content is too long to handle safely.", retryable: false }),
  UNAVAILABLE: Object.freeze({ message: "This action is unavailable on this device.", retryable: true }),
  UNKNOWN: Object.freeze({ message: "The action could not be completed. Try again.", retryable: false })
});

const CODE_ALIASES = Object.freeze({
  ABORT_ERR: "CANCELLED",
  EACCES: "NOT_ALLOWED",
  ENOENT: "NOT_FOUND",
  EPERM: "NOT_ALLOWED",
  ETIMEDOUT: "TIMEOUT"
});

function normalizeCode(code) {
  if (typeof code !== "string") return "UNKNOWN";
  const upper = code.toUpperCase();
  const normalized = CODE_ALIASES[upper] || upper;
  return Object.hasOwn(TAXONOMY, normalized) ? normalized : "UNKNOWN";
}

export function toUserFacingActionError(error) {
  const code = normalizeCode(error?.code);
  const definition = TAXONOMY[code];
  return Object.freeze({ code, message: definition.message, retryable: definition.retryable });
}

export class ActionError extends Error {
  constructor(code, _internalMessage = "") {
    const normalized = normalizeCode(code);
    super(TAXONOMY[normalized].message);
    this.name = "ActionError";
    this.code = normalized;
    this.userMessage = TAXONOMY[normalized].message;
    this.retryable = TAXONOMY[normalized].retryable;
  }

  toUserFacing() {
    return Object.freeze({ code: this.code, message: this.userMessage, retryable: this.retryable });
  }
}

export const ACTION_ERROR_CODES = Object.freeze(Object.keys(TAXONOMY));
