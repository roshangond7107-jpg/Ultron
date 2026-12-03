import http from "node:http";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.js";
import { jsonResponse } from "./util/json-response.js";
import { loadOrCreateToken, rotateStoredToken } from "./security/token-store.js";
import { createAuthManager, hasBearerAuthorization, isLoopbackHostHeader } from "./security/auth.js";

export const AGENT_VERSION = "0.2.0";
export const LOOPBACK_HOST = "127.0.0.1";
export const MAX_REQUEST_BYTES = 8 * 1024;

function readWithinLimit(request, maxBytes) {
  return new Promise(resolve => {
    let size = 0;
    let exceeded = false;
    request.on("data", chunk => {
      size += chunk.length;
      if (size > maxBytes) exceeded = true;
    });
    request.on("end", () => resolve(!exceeded));
    request.on("error", () => resolve(false));
  });
}

export function createAgentServer({
  host = LOOPBACK_HOST,
  version = AGENT_VERSION,
  token = "0".repeat(64),
  authManager = null,
  rotateToken = null,
  maxRequestBytes = MAX_REQUEST_BYTES
} = {}) {
  if (host !== LOOPBACK_HOST) {
    throw new Error('The Windows helper may bind only to "127.0.0.1".');
  }

  const auth = authManager ?? createAuthManager({ token });

  return http.createServer(async (request, response) => {
    if (!isLoopbackHostHeader(request.headers.host)) {
      return jsonResponse(response, { status: 403, ok: false, code: "HOST_NOT_ALLOWED", message: "Only loopback Host headers are accepted." });
    }

    const bodyWithinLimit = await readWithinLimit(request, maxRequestBytes);
    if (!bodyWithinLimit) {
      return jsonResponse(response, { status: 413, ok: false, code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size." });
    }

    if (request.method === "GET" && request.url === "/health") {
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
      const locked = authorization.code === "LOCKED";
      return jsonResponse(response, {
        status: locked ? 429 : 401,
        ok: false,
        code: authorization.code,
        message: locked ? "Too many failed attempts. Try again after the temporary lockout." : "A valid pairing token is required."
      });
    }

    if (request.method === "POST" && request.url === "/auth/rotate") {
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

    return jsonResponse(response, {
      status: 404,
      ok: false,
      code: "NOT_FOUND",
      message: "Route not found.",
      data: null
    });
  });
}

export async function startAgent({ config = null, tokenPath = undefined } = {}) {
  const settings = config ?? await loadConfig();
  const tokenOptions = tokenPath ? { path: tokenPath } : {};
  const token = await loadOrCreateToken(tokenOptions);
  const server = createAgentServer({
    host: settings.host,
    token,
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
