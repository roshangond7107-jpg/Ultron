const DEFAULT_BASE_URL = "http://127.0.0.1:4317";
const ACTIONS = new Set([
  "openApp", "openFolder", "openFile", "listFolder", "fileInfo",
  "takeScreenshot", "screenContext", "clipboardRead", "clipboardWrite", "clipboardClear",
  "listWindows", "focusWindow", "closeWindow",
  "inspectUi", "uiClickControl", "sendKeys", "mouseAction",
  "sendNotification", "audioControl", "getUserSettings",
  "searchFiles", "searchPhotos", "copyFile", "moveFile", "renameFile", "undoLastFileOp",
  "openBrowserUrl", "planBrowserWorkflow", "localVoiceStatus", "localVoiceControl"
]);

function validToken(value) {
  return typeof value === "string" && /^[A-Za-z0-9]{32,256}$/.test(value);
}

export function createWindowsAgentClient({
  fetchImpl = globalThis.fetch,
  baseUrl = DEFAULT_BASE_URL
} = {}) {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" || base.hostname !== "127.0.0.1" || base.port !== "4317" ||
      base.username || base.password || base.pathname !== "/" || base.search || base.hash) {
    throw new TypeError("The Windows helper must use its fixed loopback address.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required.");

  let token = null;
  let connected = false;

  function status() {
    return Object.freeze({ connected, address: DEFAULT_BASE_URL });
  }

  async function request(path, { method = "GET", body, authToken = token } = {}) {
    const headers = { accept: "application/json" };
    if (authToken) headers.authorization = "Bearer " + authToken;
    if (body !== undefined) headers["content-type"] = "application/json";
    let response;
    try {
      response = await fetchImpl(new URL(path, base).toString(), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer"
      });
    } catch {
      return { ok: false, code: "HELPER_UNREACHABLE", message: "The local Windows helper could not be reached." };
    }
    let payload;
    try { payload = await response.json(); }
    catch { payload = null; }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { ok: false, code: "INVALID_RESPONSE", message: "The Windows helper returned an invalid response." };
    }
    if (response.status === 401 && authToken === token) {
      token = null;
      connected = false;
    }
    return {
      ok: response.ok && payload.ok === true,
      status: response.status,
      code: typeof payload.code === "string" ? payload.code : "UNKNOWN",
      message: typeof payload.message === "string" ? payload.message : "The helper request did not complete.",
      data: payload.data ?? null
    };
  }

  async function connect(candidate) {
    if (!validToken(candidate)) {
      return { ok: false, code: "INVALID_TOKEN", message: "Enter the local pairing token (32–256 letters or numbers)." };
    }
    const health = await request("/health", { authToken: null });
    if (!health.ok) return health;
    const verified = await request("/status", { authToken: candidate });
    if (!verified.ok) return verified;
    token = candidate;
    connected = true;
    return { ok: true, code: "CONNECTED", message: "Windows helper connected.", data: verified.data };
  }

  function disconnect() {
    token = null;
    connected = false;
    return status();
  }

  async function submit(action, args = {}) {
    if (!connected || !token) return { ok: false, code: "NOT_CONNECTED", message: "Connect the Windows helper first." };
    if (!ACTIONS.has(action)) return { ok: false, code: "ACTION_NOT_ALLOWED", message: "That Windows action is not supported." };
    if (!args || typeof args !== "object" || Array.isArray(args)) return { ok: false, code: "INVALID_INPUT", message: "Action input must be an object." };
    return request("/actions/" + action, { method: "POST", body: args });
  }

  async function listApprovals() {
    if (!connected) return { ok: false, code: "NOT_CONNECTED", message: "Connect the Windows helper first." };
    return request("/approvals");
  }

  async function approve(id) {
    if (!connected || typeof id !== "string" || !/^[A-Za-z0-9-]{1,100}$/.test(id)) {
      return { ok: false, code: "INVALID_APPROVAL", message: "A valid pending approval is required." };
    }
    return request("/approve/" + encodeURIComponent(id), { method: "POST", body: {} });
  }

  async function deny(id) {
    if (!connected || typeof id !== "string" || !/^[A-Za-z0-9-]{1,100}$/.test(id)) {
      return { ok: false, code: "INVALID_APPROVAL", message: "A valid pending approval is required." };
    }
    return request("/deny/" + encodeURIComponent(id), { method: "POST", body: {} });
  }

  async function listCapabilities() {
    if (!connected) return { ok: false, code: "NOT_CONNECTED", message: "Connect the Windows helper first." };
    return request("/capabilities");
  }

  async function revokeScope(scope) {
    if (!connected || typeof scope !== "string" || !scope.trim()) {
      return { ok: false, code: "INVALID_INPUT", message: "A valid capability scope is required." };
    }
    return request("/capabilities/revoke", { method: "POST", body: { scope: scope.trim() } });
  }

  async function restoreScope(scope) {
    if (!connected || typeof scope !== "string" || !scope.trim()) {
      return { ok: false, code: "INVALID_INPUT", message: "A valid capability scope is required." };
    }
    return request("/capabilities/restore", { method: "POST", body: { scope: scope.trim() } });
  }

  return Object.freeze({ connect, disconnect, status, submit, listApprovals, approve, deny, listCapabilities, revokeScope, restoreScope });
}
