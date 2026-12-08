import http from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { loadConfig } from "./config.js";
import { jsonResponse } from "./util/json-response.js";
import { loadOrCreateToken, rotateStoredToken } from "./security/token-store.js";
import { createAuthManager, hasBearerAuthorization, isLoopbackHostHeader } from "./security/auth.js";
import { parseAppsAllowList, parseApprovedFolders } from "./security/allow-lists.js";
import { loadActionLevels, createApprovalManager } from "./security/approval-manager.js";
import { createActionDispatcher } from "./actions/dispatcher.js";
import { createCapabilityBroker } from "./security/capability-broker.js";
import { createAuditLogger, DEFAULT_AUDIT_PATH } from "./security/audit-log.js";
import { runStartupSelfCheck } from "./security/startup-check.js";
import { emergencyStopExists, DEFAULT_EMERGENCY_STOP_FILE } from "./security/emergency-stop.js";

export const AGENT_VERSION = "0.4.0";
export const EXIT_CODES = Object.freeze({ OK: 0, CONFIG_ERROR: 2, TOKEN_ERROR: 3, SELF_CHECK_FAILED: 4, SERVER_ERROR: 5 });
const AGENT_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const LOOPBACK_HOST = "127.0.0.1";
export const MAX_REQUEST_BYTES = 8 * 1024;

function readRequestBody(request, maxBytes, capture = false) {
  return new Promise(resolve => {
    let size = 0;
    let exceeded = false;
    const chunks = [];
    request.on("data", chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        exceeded = true;
        chunks.length = 0;
      } else if (capture && !exceeded) {
        chunks.push(chunk);
      }
    });
    request.on("end", () => resolve({
      ok: !exceeded,
      body: capture && !exceeded ? Buffer.concat(chunks).toString("utf8") : ""
    }));
    request.on("error", () => resolve({ ok: false, body: "" }));
  });
}

function errorStatus(code) {
  if (code === "BLOCKED") return 403;
  if (code === "NOT_FOUND") return 404;
  if (code === "EXPIRED") return 410;
  if (code === "LOCKED") return 429;
  if (code === "AUDIT_TAMPERED") return 503;
  return 400;
}

function sendActionError(response, error) {
  const code = typeof error?.code === "string" ? error.code : "NOT_ALLOWED";
  return jsonResponse(response, {
    status: errorStatus(code),
    ok: false,
    code,
    message: error?.message || "The requested operation was refused."
  });
}

export function createAgentServer({
  host = LOOPBACK_HOST,
  version = AGENT_VERSION,
  token = null,
  authManager = null,
  rotateToken = null,
  approvalManager = null,
  statusProvider = null,
  capabilityBroker = null,
  maxRequestBytes = MAX_REQUEST_BYTES,
  appOrigin = "http://127.0.0.1:3000"
} = {}) {
  if (host !== LOOPBACK_HOST) {
    throw new Error('The Windows helper may bind only to "127.0.0.1".');
  }

  let allowedOrigin;
  try {
    const parsed = new URL(appOrigin);
    if (parsed.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) ||
        parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw new Error();
    allowedOrigin = parsed.origin;
  } catch {
    throw new Error("The ORACLE app origin must be an HTTP loopback origin.");
  }

  const auth = authManager ?? createAuthManager({ token });

  return http.createServer(async (request, response) => {
    if (!isLoopbackHostHeader(request.headers.host)) {
      const rejectedBody = await readRequestBody(request, maxRequestBytes, false);
      if (!rejectedBody.ok) return jsonResponse(response, { status: 413, ok: false, code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size." });
      return jsonResponse(response, { status: 403, ok: false, code: "HOST_NOT_ALLOWED", message: "Only loopback Host headers are accepted." });
    }

    const origin = request.headers.origin;
    if (origin) {
      if (origin !== allowedOrigin) {
        request.resume();
        return jsonResponse(response, { status: 403, ok: false, code: "ORIGIN_NOT_ALLOWED", message: "This browser origin is not approved." });
      }
      response.setHeader("access-control-allow-origin", allowedOrigin);
      response.setHeader("vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      const requestedMethod = request.headers["access-control-request-method"];
      const requestedHeaders = String(request.headers["access-control-request-headers"] || "")
        .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
      if (origin !== allowedOrigin || !["GET", "POST"].includes(requestedMethod) ||
          requestedHeaders.some(value => !["authorization", "content-type"].includes(value))) {
        request.resume();
        return jsonResponse(response, { status: 403, ok: false, code: "PREFLIGHT_NOT_ALLOWED", message: "The browser request is not allowed." });
      }
      response.writeHead(204, {
        "access-control-allow-origin": allowedOrigin,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "Authorization, Content-Type",
        "access-control-max-age": "300",
        "vary": "Origin"
      });
      response.end();
      return;
    }

    let pathname;
    try { pathname = new URL(request.url, "http://127.0.0.1").pathname; }
    catch { request.resume(); return jsonResponse(response, { status: 400, ok: false, code: "BAD_REQUEST", message: "Request path is invalid." }); }

    if (request.method === "GET" && pathname === "/health") {
      const healthBody = await readRequestBody(request, maxRequestBytes, false);
      if (!healthBody.ok) {
        return jsonResponse(response, { status: 413, ok: false, code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size." });
      }
      return jsonResponse(response, {
        status: 200,
        ok: true,
        code: "HEALTHY",
        message: "Windows helper is running.",
        data: { status: "ok", version }
      });
    }

    const actionMatch = request.method === "POST" && /^\/actions\/([A-Za-z][A-Za-z0-9]{0,63})$/.exec(pathname);
    const authorization = hasBearerAuthorization(request, auth);
    if (!authorization.ok) {
      const rejectedBody = await readRequestBody(request, maxRequestBytes, false);
      if (!rejectedBody.ok) return jsonResponse(response, { status: 413, ok: false, code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size." });
      const locked = authorization.code === "LOCKED";
      return jsonResponse(response, {
        status: locked ? 429 : 401,
        ok: false,
        code: authorization.code,
        message: locked ? "Too many failed attempts. Try again after the temporary lockout." : "A valid pairing token is required."
      });
    }

    const isCapabilityMutation = request.method === "POST" && (pathname === "/capabilities/revoke" || pathname === "/capabilities/restore");
    const shouldCaptureBody = Boolean(actionMatch) || isCapabilityMutation;
    const bodyResult = await readRequestBody(request, maxRequestBytes, shouldCaptureBody);
    if (!bodyResult.ok) {
      return jsonResponse(response, { status: 413, ok: false, code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size." });
    }

    if (request.method === "POST" && pathname === "/auth/rotate") {
      if (typeof rotateToken !== "function") {
        return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Token rotation is not configured." });
      }
      try {
        const nextToken = await rotateToken();
        auth.setToken(nextToken);
        return jsonResponse(response, {
          status: 200, ok: true, code: "TOKEN_ROTATED",
          message: "Pairing token rotated. Store the new token securely; the old token no longer works.",
          data: { token: nextToken }
        });
      } catch {
        return jsonResponse(response, { status: 500, ok: false, code: "TOKEN_ROTATION_FAILED", message: "Pairing token could not be rotated." });
      }
    }

    if (actionMatch) {
      if (!approvalManager) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Action dispatcher and approval policy are not configured." });
      let args = {};
      if (bodyResult.body.trim()) {
        try { args = JSON.parse(bodyResult.body); }
        catch { return jsonResponse(response, { status: 400, ok: false, code: "BAD_JSON", message: "Action body must be valid JSON." }); }
      }
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        return jsonResponse(response, { status: 400, ok: false, code: "BAD_JSON", message: "Action body must be a JSON object." });
      }
      try {
        const result = await approvalManager.submit(actionMatch[1], args);
        const pending = result?.approvalRequired === true;
        return jsonResponse(response, {
          status: pending ? 202 : 200,
          ok: true,
          code: pending ? "APPROVAL_REQUIRED" : "ACTION_COMPLETED",
          message: pending ? result.readBack : "Action completed.",
          data: result
        });
      } catch (error) { return sendActionError(response, error); }
    }

    if (request.method === "GET" && pathname === "/status") {
      try {
        const counts = typeof statusProvider === "function"
          ? await statusProvider()
          : approvalManager?.counts?.() ?? { pending: 0, approvedWaiting: 0, executed: 0, denied: 0, cancelled: 0, expired: 0, failed: 0 };
        return jsonResponse(response, { status: 200, ok: true, code: "OK", message: "Local helper counts.", data: counts });
      } catch {
        return jsonResponse(response, { status: 503, ok: false, code: "STATUS_UNAVAILABLE", message: "Status counts are unavailable." });
      }
    }

    if (request.method === "GET" && pathname === "/capabilities") {
      if (!capabilityBroker) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Capability broker is not configured." });
      return jsonResponse(response, { status: 200, ok: true, code: "OK", message: "Windows capability catalog.", data: capabilityBroker.listCapabilities() });
    }

    if (isCapabilityMutation) {
      if (!capabilityBroker) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Capability broker is not configured." });
      let args = {};
      try { args = JSON.parse(bodyResult.body || "{}"); }
      catch { return jsonResponse(response, { status: 400, ok: false, code: "BAD_JSON", message: "Capability scope payload must be valid JSON." }); }
      try {
        const updated = pathname === "/capabilities/revoke"
          ? capabilityBroker.revokeScope(args.scope)
          : capabilityBroker.restoreScope(args.scope);
        return jsonResponse(response, { status: 200, ok: true, code: "OK", message: "Capability scope updated.", data: updated });
      } catch (error) { return sendActionError(response, error); }
    }

    if (request.method === "GET" && pathname === "/approvals") {
      if (!approvalManager) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Approval policy is not configured." });
      return jsonResponse(response, { status: 200, ok: true, code: "OK", message: "Pending approvals.", data: approvalManager.listPending() });
    }

    const approveMatch = request.method === "POST" && /^\/approve\/([A-Za-z0-9-]{1,100})$/.exec(pathname);
    if (approveMatch) {
      if (!approvalManager) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Approval policy is not configured." });
      try {
        const result = await approvalManager.approve(decodeURIComponent(approveMatch[1]));
        return jsonResponse(response, { status: 200, ok: true, code: "APPROVED", message: "Approval processed.", data: result });
      } catch (error) { return sendActionError(response, error); }
    }

    const denyMatch = request.method === "POST" && /^\/deny\/([A-Za-z0-9-]{1,100})$/.exec(pathname);
    if (denyMatch) {
      if (!approvalManager) return jsonResponse(response, { status: 503, ok: false, code: "UNAVAILABLE", message: "Approval policy is not configured." });
      try {
        const result = approvalManager.deny(decodeURIComponent(denyMatch[1]));
        return jsonResponse(response, { status: 200, ok: true, code: result.status === "cancelled" ? "CANCELLED" : "DENIED", message: "Approval request closed.", data: result });
      } catch (error) { return sendActionError(response, error); }
    }

    return jsonResponse(response, {
      status: 404,
      ok: false,
      code: "NOT_FOUND",
      message: "Route not found.",
      data: null
    });
  });
}

export async function startAgent({
  config = null,
  tokenPath = undefined,
  appsPath = resolve(AGENT_DIRECTORY, "apps.json"),
  approvedFoldersPath = resolve(AGENT_DIRECTORY, "approved-folders.json"),
  approvalLevelsPath = resolve(AGENT_DIRECTORY, "approval-levels.json"),
  emergencyStopPath = DEFAULT_EMERGENCY_STOP_FILE,
  auditPath = DEFAULT_AUDIT_PATH
} = {}) {
  let settings;
  try { settings = config ?? await loadConfig(); }
  catch (error) { error.exitCode = EXIT_CODES.CONFIG_ERROR; throw error; }

  const tokenOptions = tokenPath ? { path: tokenPath } : {};
  let token;
  try { token = await loadOrCreateToken(tokenOptions); }
  catch (error) { error.exitCode = EXIT_CODES.TOKEN_ERROR; throw error; }

  async function readOptional(path, fallback) {
    try { return await readFile(path, "utf8"); }
    catch (error) { if (error?.code === "ENOENT") return fallback; throw error; }
  }

  let apps;
  let approvedFolders;
  let levels;
  try {
    apps = parseAppsAllowList(await readOptional(appsPath, "[]"));
    const foldersText = await readOptional(approvedFoldersPath, "");
    approvedFolders = foldersText ? parseApprovedFolders(foldersText) : [];
    levels = await loadActionLevels({ path: approvalLevelsPath });
  } catch (error) {
    error.exitCode = EXIT_CODES.CONFIG_ERROR;
    throw error;
  }

  try {
    await runStartupSelfCheck({ config: settings, token, approvedFolders });
  } catch (error) {
    error.exitCode = EXIT_CODES.SELF_CHECK_FAILED;
    throw error;
  }

  const auditLogger = createAuditLogger({ path: auditPath });
  const capabilityBroker = createCapabilityBroker({
    onAudit: event => auditLogger.append({ action: `${event.action}:${event.scope}`, result: event.outcome, approval: false, code: event.outcome === "scope-revoked" ? "BLOCKED" : "OK" })
  });
  const dispatcher = createActionDispatcher({
    apps,
    approvedFolders,
    capabilityBroker,
    screenshotOptions: { screenshotsFolder: settings.screenshotsFolder },
    isEmergencyStopped: () => emergencyStopExists({ path: emergencyStopPath })
  });

  const approvalManager = createApprovalManager({
    levels,
    dispatch: async (action, args) => {
      await auditLogger.append({ action, result: "requested", approval: args?.approved === true, code: "REQUESTED" });
      try {
        const result = await dispatcher.dispatch(action, args);
        await auditLogger.append({ action, result: "success", approval: args?.approved === true, code: "OK" });
        return result;
      } catch (error) {
        await auditLogger.append({ action, result: "failed", approval: args?.approved === true, code: error?.code || "NOT_ALLOWED" }).catch(() => {});
        throw error;
      }
    }
  });

  const server = createAgentServer({
    host: settings.host,
    token,
    approvalManager,
    capabilityBroker,
    statusProvider: () => approvalManager.counts(),
    rotateToken: () => rotateStoredToken(tokenOptions),
    appOrigin: settings.appOrigin
  });

  try {
    await new Promise((resolveListen, reject) => {
      server.once("error", reject);
      server.listen(settings.port, LOOPBACK_HOST, resolveListen);
    });
  } catch (error) {
    error.exitCode = EXIT_CODES.SERVER_ERROR;
    throw error;
  }
  return server;
}

export function installGracefulShutdown(server, processObject = process) {
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    server.close(() => { processObject.exitCode = EXIT_CODES.OK; });
  };
  processObject.once("SIGINT", shutdown);
  processObject.once("SIGTERM", shutdown);
  return () => {
    processObject.removeListener("SIGINT", shutdown);
    processObject.removeListener("SIGTERM", shutdown);
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startAgent().then(server => {
    installGracefulShutdown(server);
    const address = server.address();
    process.stdout.write(`Windows helper listening at http://127.0.0.1:${address.port}\n`);
  }).catch(error => {
    process.stderr.write(`Windows helper failed to start: ${error.message}\n`);
    process.exitCode = error.exitCode || EXIT_CODES.SERVER_ERROR;
  });
}
