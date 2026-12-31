import { randomUUID as nodeRandomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { win32 } from "node:path";
import { looksLikeSecret, MAX_CLIPBOARD_TEXT_LENGTH } from "../actions/clipboard.js";

const LEVELS = new Set(["allow", "ask", "blocked"]);
const APPROVAL_REQUIRED_ACTIONS = new Set([
  "takeScreenshot", "screenContext", "clipboardRead", "clipboardWrite", "clipboardClear",
  "closeWindow", "uiClickControl", "sendKeys", "mouseAction",
  "sendNotification", "audioControl",
  "copyFile", "moveFile", "renameFile", "undoLastFileOp",
  "openBrowserUrl", "localVoiceControl"
]);
const DEFAULT_LEVELS_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../../approval-levels.json");

export class ApprovalError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ApprovalError";
    this.code = code;
  }
}

export async function loadActionLevels({ path = DEFAULT_LEVELS_PATH, readFileImpl = readFile } = {}) {
  let text;
  try { text = await readFileImpl(path, "utf8"); }
  catch (error) { if (error?.code === "ENOENT") return Object.freeze({}); throw new Error("Could not read action approval levels."); }
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("Action approval levels must be valid JSON."); }
  return validateActionLevels(parsed);
}

export function validateActionLevels(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Action levels must be a JSON object.");
  const result = {};
  for (const [action, level] of Object.entries(value)) {
    if (!/^[a-z][A-Za-z0-9]{0,63}$/.test(action)) throw new Error(`Invalid action name: ${action}.`);
    if (!LEVELS.has(level)) throw new Error(`Action "${action}" must be allow, ask, or blocked.`);
    result[action] = level;
  }
  return Object.freeze(result);
}

export function buildReadBack(action, args = {}) {
  const name = typeof args.path === "string" ? win32.basename(args.path) : "";
  switch (action) {
    case "openApp": return `Open approved app ${String(args.id || "selected app").slice(0, 64)}`;
    case "openFolder": return `Open folder ${name || "selected folder"}`;
    case "openFile": return `Open file ${name || "selected file"}`;
    case "listFolder": return `List folder ${name || "selected folder"}`;
    case "fileInfo": return `View file information for ${name || "selected file"}`;
    case "takeScreenshot": return "Capture a screenshot of the primary display";
    case "screenContext": return `Inspect local screen text/OCR for ${String(args.processName || args.title || (args.imagePath ? win32.basename(args.imagePath) : "active window")).slice(0, 48)}`;
    case "clipboardWrite": return "Copy approved text to the clipboard";
    case "clipboardClear": return "Clear the clipboard";
    case "clipboardRead": return "Read clipboard contents";
    case "listWindows": return "List open application windows";
    case "focusWindow": {
      const label = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "selected window");
      return `Focus window ${String(label).slice(0, 64)}`;
    }
    case "closeWindow": {
      const label = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "selected window");
      return `Close window ${String(label).slice(0, 64)} gently`;
    }
    case "inspectUi": {
      const label = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "selected window");
      return `Inspect UI controls in ${String(label).slice(0, 64)}`;
    }
    case "uiClickControl": {
      const ctrl = args.name || args.automationId || "selected control";
      const win = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "target window");
      return `Click UI control "${String(ctrl).slice(0, 48)}" in ${String(win).slice(0, 48)}`;
    }
    case "sendKeys": {
      const win = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "target window");
      if (args.shortcut) return `Send shortcut ${String(args.shortcut).slice(0, 32)} to ${String(win).slice(0, 48)}`;
      const len = typeof args.text === "string" ? args.text.length : 0;
      return `Type ${len} approved characters into ${String(win).slice(0, 48)}`;
    }
    case "mouseAction": {
      const act = String(args.action || "click").slice(0, 20);
      const win = args.processName || args.title || (args.pid ? `PID ${args.pid}` : "target window");
      return `Perform mouse ${act} at (${Number(args.x)}, ${Number(args.y)}) inside ${String(win).slice(0, 48)}`;
    }
    case "sendNotification": return `Show Windows notification "${String(args.title || "ORACLE").slice(0, 48)}"`;
    case "audioControl": {
      const act = String(args.action || "get").slice(0, 16);
      return act === "set"
        ? `Set Windows volume to ${Number(args.level)}%`
        : `Run Windows audio action "${act}"`;
    }
    case "getUserSettings": return `Read Windows user settings (${String(args.setting || "all").slice(0, 24)})`;
    case "searchFiles": return `Search approved folders for ${String(args.query || "files").slice(0, 64)}`;
    case "searchPhotos": return `Search approved folders for photos${args.query ? ` matching ${String(args.query).slice(0, 48)}` : ""}`;
    case "copyFile": return `Copy file ${win32.basename(String(args.sourcePath || "source"))} to ${win32.basename(String(args.destinationPath || "destination"))}`;
    case "moveFile": return `Move file ${win32.basename(String(args.sourcePath || "source"))} to ${win32.basename(String(args.destinationPath || "destination"))}`;
    case "renameFile": return `Rename file ${win32.basename(String(args.sourcePath || "file"))} to ${String(args.newName || "new name").slice(0, 64)}`;
    case "undoLastFileOp": return "Undo the last reversible file operation";
    case "openBrowserUrl": return `Open ${String(args.url || "URL").slice(0, 80)} in your existing ${String(args.browser || "edge").slice(0, 16)} browser profile`;
    case "planBrowserWorkflow": return `Preview a ${Array.isArray(args.steps) ? args.steps.length : 0}-step ${String(args.browser || "edge").slice(0, 16)} browser workflow`;
    case "localVoiceStatus": return "Read local offline voice pipeline status";
    case "localVoiceControl": return `Run local voice control "${String(args.command || "action").slice(0, 32)}"`;
    default: return `Run action ${String(action).slice(0, 64)}`;
  }
}

export function createApprovalManager({
  levels = {},
  dispatch,
  ttlMs = 60_000,
  cancelWindowMs = 3_000,
  now = Date.now,
  randomUUID = nodeRandomUUID,
  delay = ms => new Promise(resolve => setTimeout(resolve, ms)),
  maxQueueEntries = 500
} = {}) {
  const safeLevels = validateActionLevels(levels);
  if (typeof dispatch !== "function") throw new Error("An action dispatcher is required.");
  if (!Number.isInteger(ttlMs) || ttlMs < 1000) throw new Error("Approval expiry must be at least 1000 ms.");
  if (!Number.isInteger(cancelWindowMs) || cancelWindowMs < 0 || cancelWindowMs > 30_000) throw new Error("Cancel window must be between 0 and 30000 ms.");
  if (!Number.isInteger(maxQueueEntries) || maxQueueEntries < 10 || maxQueueEntries > 10_000) throw new Error("maxQueueEntries must be between 10 and 10000.");

  const queue = new Map();

  function pruneTerminal() {
    const terminal = [...queue.values()].filter(item => !["pending", "approved-waiting", "executing"].includes(item.status));
    while (queue.size >= maxQueueEntries && terminal.length) queue.delete(terminal.shift().id);
  }

  function expirePending() {
    const time = now();
    for (const item of queue.values()) {
      if (item.status === "pending" && item.expiresAt <= time) {
        item.status = "expired";
        item.args = null;
      }
      if (item.status === "approved-waiting" && item.expiresAt <= time) {
        item.status = "expired";
        item.args = null;
      }
    }
  }

  async function submit(action, args = {}) {
    expirePending();
    pruneTerminal();
    if (queue.size >= maxQueueEntries) throw new ApprovalError("NOT_ALLOWED", "Approval queue is full; finish or expire pending requests first.");
    if (action === "clipboardWrite" && (typeof args.text !== "string" || args.text.length > MAX_CLIPBOARD_TEXT_LENGTH || looksLikeSecret(args.text))) {
      throw new ApprovalError("BLOCKED", "Clipboard text was refused before it could enter the approval queue.");
    }
    const level = safeLevels[action] || "blocked";
    if (level === "blocked") throw new ApprovalError("BLOCKED", "This action is blocked by the current action-level policy.");
    if (level === "allow") {
      return { executed: true, result: await dispatch(action, args) };
    }

    let id = randomUUID();
    while (queue.has(id)) id = randomUUID();
    const item = {
      id,
      action,
      args: { ...args },
      level,
      status: "pending",
      readBack: buildReadBack(action, args),
      createdAt: now(),
      expiresAt: now() + ttlMs,
      result: null
    };
    queue.set(id, item);
    return { approvalRequired: true, id, action, readBack: item.readBack, expiresAt: item.expiresAt };
  }

  async function approve(id) {
    expirePending();
    const item = queue.get(id);
    if (!item) throw new ApprovalError("NOT_FOUND", "Approval request was not found.");
    if (item.level === "blocked") throw new ApprovalError("BLOCKED", "Blocked actions cannot be approved.");
    if (item.status === "expired") throw new ApprovalError("EXPIRED", "Approval request has expired.");
    if (item.status !== "pending") throw new ApprovalError("NOT_ALLOWED", "Approval request is no longer pending.");

    item.status = "approved-waiting";
    item.executeAt = now() + cancelWindowMs;
    await delay(cancelWindowMs);

    expirePending();
    if (item.status === "cancelled" || item.status === "denied") return { executed: false, status: item.status };
    if (item.status === "expired") throw new ApprovalError("EXPIRED", "Approval request expired before execution.");
    if (item.status !== "approved-waiting") throw new ApprovalError("NOT_ALLOWED", "Approval request is no longer executable.");

    const args = { ...item.args };
    if (APPROVAL_REQUIRED_ACTIONS.has(item.action)) args.approved = true;
    item.args = null;
    item.status = "executing";
    try {
      const result = await dispatch(item.action, args);
      // Clipboard text is returned once to the caller but is never retained in the approval queue.
      item.result = item.action === "clipboardRead" ? null : result;
      item.status = "executed";
      return { executed: true, result };
    } catch (error) {
      item.status = "failed";
      item.result = { code: error?.code || "NOT_ALLOWED", message: "Approved action failed." };
      throw error;
    }
  }

  function deny(id) {
    expirePending();
    const item = queue.get(id);
    if (!item) throw new ApprovalError("NOT_FOUND", "Approval request was not found.");
    if (item.status === "pending" || item.status === "approved-waiting") {
      item.status = item.status === "approved-waiting" ? "cancelled" : "denied";
      item.args = null;
      return { ok: true, status: item.status };
    }
    throw new ApprovalError("NOT_ALLOWED", "Approval request can no longer be denied or cancelled.");
  }

  function listPending() {
    expirePending();
    return [...queue.values()]
      .filter(item => item.status === "pending" || item.status === "approved-waiting")
      .map(({ id, action, status, readBack, expiresAt, executeAt }) => ({ id, action, status, readBack, expiresAt, executeAt: executeAt ?? null }));
  }

  function queueSize() { return queue.size; }

  function counts() {
    expirePending();
    const result = { pending: 0, approvedWaiting: 0, executed: 0, denied: 0, cancelled: 0, expired: 0, failed: 0 };
    for (const item of queue.values()) {
      if (item.status === "pending") result.pending += 1;
      else if (item.status === "approved-waiting") result.approvedWaiting += 1;
      else if (item.status in result) result[item.status === "executed" ? "executed" : item.status] += 1;
    }
    return result;
  }

  return Object.freeze({ submit, approve, deny, listPending, counts, expirePending, queueSize });
}
