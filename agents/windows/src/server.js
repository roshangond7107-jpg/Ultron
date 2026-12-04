import http from "node:http";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { jsonResponse } from "./util/json-response.js";
import { loadOrCreateToken, rotateStoredToken } from "./security/token-store.js";
import { createAuthManager, hasBearerAuthorization, isLoopbackHostHeader } from "./security/auth.js";

export const AGENT_VERSION = "0.3.0";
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
  token = "0".repeat(64),
  authManager = null,
  rotateToken = null,
  approvalManager = null,
  maxRequestBytes = MAX_REQUEST_BYTES
} = {}) {
  if (host !== LOOPBACK_HOST) {
    throw new Error('The Windows helper may bind only to "127.0.0.1".');
  }

  const auth = authManager ?? createAuthManager({ token });

  return http.createServer(async (request, response) => {
    if (!isLoopbackHostHeader(request.headers.host)) {
      request.resume();
      return jsonResponse(response, { status: 403, ok: false, code: "HOST_NOT_ALLOWED", message: "Only loopback Host headers are accepted." });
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

    const authorization = hasBearerAuthorization(request, auth);
    if (!authorization.ok) {
      request.resume();
      const locked = authorization.code === "LOCKED";
      return jsonResponse(response, {
        status: locked ? 429 : 401,
        ok: false,
        code: authorization.code,
        message: locked ? "Too many failed attempts. Try again after the temporary lockout." : "A valid pairing token is required."
      });
    }

    const actionMatch = request.method === "POST" && /^\/actions\/([A-Za-z][A-Za-z0-9]{0,63})$/.exec(pathname);
    const shouldCaptureBody = Boolean(actionMatch);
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

export async function startAgent({ config = null, tokenPath = undefined, approvalManager = null } = {}) {
  const settings = config ?? await loadConfig();
  const tokenOptions = tokenPath ? { path: tokenPath } : {};
  const token = await loadOrCreateToken(tokenOptions);
  const server = createAgentServer({
    host: settings.host,
    token,
    approvalManager,
    rotateToken: () => rotateStoredToken(tokenOptions)
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(settings.port, LOOPBACK_HOST, resolve);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startAgent().then(server => {
    const address = server.address();
    process.stdout.write(`Windows helper listening at http://127.0.0.1:${address.port}\n`);
  }).catch(error => {
    process.stderr.write(`Windows helper failed to start: ${error.message}\n`);
    process.exitCode = 1;
  });
}
