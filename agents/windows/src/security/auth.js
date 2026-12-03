import { createHash, timingSafeEqual } from "node:crypto";

export function constantTimeTokenEqual(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  const left = createHash("sha256").update(provided, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right) && provided.length > 0;
}

export function bearerTokenFromHeader(header) {
  if (typeof header !== "string") return null;
  const match = /^Bearer ([A-Za-z0-9]+)$/i.exec(header);
  return match ? match[1] : null;
}

export function createAuthManager({
  token,
  maxFailures = 5,
  lockoutMs = 60_000,
  now = Date.now
} = {}) {
  if (typeof token !== "string" || token.length < 32) {
    throw new Error("A valid pairing token is required before authentication can start.");
  }

  let currentToken = token;
  const attempts = new Map();

  function check(address, provided) {
    const key = address || "unknown";
    const record = attempts.get(key) || { failures: 0, lockedUntil: 0 };
    const time = now();

    if (record.lockedUntil > time) return { ok: false, code: "LOCKED", retryAfterMs: record.lockedUntil - time };

    if (constantTimeTokenEqual(provided, currentToken)) {
      attempts.delete(key);
      return { ok: true, code: "OK" };
    }

    record.failures += 1;
    if (record.failures >= maxFailures) {
      record.failures = 0;
      record.lockedUntil = time + lockoutMs;
      attempts.set(key, record);
      return { ok: false, code: "LOCKED", retryAfterMs: lockoutMs };
    }

    attempts.set(key, record);
    return { ok: false, code: "UNAUTHORIZED" };
  }

  return Object.freeze({
    check,
    setToken(next) {
      if (typeof next !== "string" || next.length < 32) throw new Error("Replacement pairing token is invalid.");
      currentToken = next;
      attempts.clear();
    }
  });
}

export function isLoopbackHostHeader(value) {
  if (typeof value !== "string" || value.length > 255) return false;
  try {
    const hostname = new URL(`http://${value}`).hostname.toLowerCase();
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "[::1]" || hostname === "::1";
  } catch {
    return false;
  }
}

export function hasBearerAuthorization(request, authManager) {
  const provided = bearerTokenFromHeader(request.headers.authorization);
  return authManager.check(request.socket?.remoteAddress, provided);
}
