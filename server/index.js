/**
 * Same-origin API gateway for an OpenAI-compatible chat endpoint.
 * Secrets stay in server environment variables; never put them in browser code.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";
import { createAuditLog } from "./audit-log.js";
import { createTaskEventHub, isValidTaskEventId, isValidTaskProgressEvent } from "./task-events.js";
import { createServerProviderRegistry } from "./ai-provider-registry.js";
import { createSlidingWindowRateLimiter } from "./rate-limit.js";
import { extractRequestToken, verifyApiToken } from "./api-token.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_AUDIT_LOG_PATH = path.join(ROOT, ".oracle-local", "audit.jsonl");
const MAX_AUDIT_LOG_BYTES = 1024 * 1024;
const MAX_AUDIT_EVENT_BYTES = 4096;
const MAX_TASK_EVENT_BYTES = 4096;
const LANGUAGE_INSTRUCTIONS = {
  hinglish: "Reply in natural conversational Hinglish (Roman Hindi mixed with familiar English words). Keep the language consistent and easy to understand.",
  hi: "Reply in natural, clear Hindi using Devanagari script. Keep technical terms in English only when that is clearer.",
  en: "Reply in clear, natural English."
};
const PROFILES = {
  ORACLE: "You are ORACLE, the default assistant identity. Be calm, clear, conversational and helpful. Explain at an appropriate level.",
  ULTRON: "You are ULTRON, the advanced operating identity. Be focused, concise, strategic and execution-oriented. Never claim an action succeeded until verified."
};
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm", ".md": "text/markdown; charset=utf-8"
};

function isLoopbackAddress(address) {
  if (typeof address !== "string" || !address) return false;
  const normalized = address.toLowerCase().split("%")[0];
  if (normalized === "::1") return true;
  if (isIP(normalized) === 4) return normalized.split(".")[0] === "127";
  if (isIP(normalized) !== 6 || !normalized.startsWith("::ffff:")) return false;
  const mapped = normalized.slice(7);
  if (isIP(mapped) === 4) return mapped.split(".")[0] === "127";
  const words = mapped.split(":");
  if (words.length !== 2 || words.some(word => !/^[0-9a-f]{1,4}$/.test(word))) return false;
  return (Number.parseInt(words[0], 16) >> 8) === 127;
}

async function readAuditEntries(auditLogPath) {
  try {
    const directory = await fs.promises.lstat(path.dirname(auditLogPath));
    if (!directory.isDirectory() || directory.isSymbolicLink()) {
      return { status: 500, error: "Audit log could not be read." };
    }
  } catch (error) {
    if (error.code === "ENOENT") return { entries: [] };
    return { status: 500, error: "Audit log could not be read." };
  }

  let file;
  try { file = await fs.promises.lstat(auditLogPath); }
  catch (error) {
    if (error.code === "ENOENT") return { entries: [] };
    return { status: 500, error: "Audit log could not be read." };
  }
  if (!file.isFile() || file.isSymbolicLink()) return { status: 500, error: "Audit log could not be read." };
  if (file.size > MAX_AUDIT_LOG_BYTES) return { status: 413, error: "Audit log is too large." };

  let handle;
  try {
    const noFollow = fs.constants.O_NOFOLLOW || 0;
    handle = await fs.promises.open(auditLogPath, fs.constants.O_RDONLY | noFollow);
    const openFile = await handle.stat();
    if (!openFile.isFile()) return { status: 500, error: "Audit log could not be read." };
    if (openFile.size > MAX_AUDIT_LOG_BYTES) return { status: 413, error: "Audit log is too large." };

    const buffer = Buffer.alloc(MAX_AUDIT_LOG_BYTES + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > MAX_AUDIT_LOG_BYTES) return { status: 413, error: "Audit log is too large." };

    let contents;
    try { contents = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytesRead)); }
    catch { return { status: 500, error: "Audit log could not be read." }; }

    const entries = [];
    for (const line of contents.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let entry;
      try { entry = JSON.parse(line); }
      catch { return { status: 500, error: "Audit log could not be read." }; }
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return { status: 500, error: "Audit log could not be read." };
      }
      entries.push(entry);
    }
    return { entries };
  } catch {
    return { status: 500, error: "Audit log could not be read." };
  } finally {
    if (handle) await handle.close().catch(() => {});
  }
}

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

async function readJson(req, limit = 48000) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > limit) throw Object.assign(new Error("Request too large"), { status: 413 });
  }
  try { return JSON.parse(body || "{}"); }
  catch { throw Object.assign(new Error("Invalid JSON"), { status: 400 }); }
}

function isValidAuditEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return false;
  const keys = Object.keys(event);
  if (keys.length !== 4 || keys.some(key => !["actor", "tool", "argsSummary", "result"].includes(key))) return false;
  return ["assistant", "user", "system"].includes(event.actor) &&
    typeof event.tool === "string" && /^[a-z][a-z0-9._-]{1,48}$/i.test(event.tool) &&
    typeof event.argsSummary === "string" && Buffer.byteLength(event.argsSummary, "utf8") <= 500 &&
    typeof event.result === "string" && event.result.trim().length > 0 && Buffer.byteLength(event.result, "utf8") <= 160;
}

export function createAppServer({
  env = process.env,
  fetchImpl = globalThis.fetch,
  staticRoot = ROOT,
  auditLogPath = DEFAULT_AUDIT_LOG_PATH,
  auditLog: suppliedAuditLog,
  taskEventHub = createTaskEventHub(),
  getClientAddress = request => request.socket.remoteAddress,
  now = () => Date.now(),
  rateLimits = {},
  apiToken = null
} = {}) {
  const configuredApiToken = typeof apiToken === "string" && apiToken.trim()
    ? apiToken.trim()
    : typeof env?.ORACLE_API_TOKEN === "string" && env.ORACLE_API_TOKEN.trim()
      ? env.ORACLE_API_TOKEN.trim()
      : "";
  const auditLog = suppliedAuditLog || createAuditLog({ path: auditLogPath });
  const providerRegistry = createServerProviderRegistry({ env, fetchImpl });
  if (typeof auditLog.append !== "function") throw new TypeError("Audit log writer is required.");
  if (!taskEventHub || typeof taskEventHub.publish !== "function" || typeof taskEventHub.subscribe !== "function") {
    throw new TypeError("Task event hub is required.");
  }
  const chatLimiter = createSlidingWindowRateLimiter({ maxRequests: rateLimits.chat ?? 12, windowMs: 60_000, now });
  const auditWriteLimiter = createSlidingWindowRateLimiter({ maxRequests: rateLimits.auditWrite ?? 60, windowMs: 60_000, now });
  const auditReadLimiter = createSlidingWindowRateLimiter({ maxRequests: rateLimits.auditRead ?? 30, windowMs: 60_000, now });
  const taskEventLimiter = createSlidingWindowRateLimiter({ maxRequests: rateLimits.taskEvents ?? 120, windowMs: 60_000, now });
  function enforceLimit(limiter, req, res) {
    const result = limiter.consume(getClientAddress(req) || "unknown");
    if (result.allowed) return true;
    res.setHeader("retry-after", String(result.retryAfterSeconds));
    send(res, 429, { error: "Rate limit reached. Try again shortly." });
    return false;
  }
  const server = http.createServer(async (req, res) => {
    try {
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "no-referrer");
    res.setHeader("x-frame-options", "DENY");
    const origin = req.headers.origin;
    const host = req.headers.host;
    const expectedPort = server.address()?.port;
    if (!expectedPort || !["127.0.0.1:" + expectedPort, "localhost:" + expectedPort].includes(String(host || "").toLowerCase())) {
      return send(res, 403, { error: "Only localhost Host headers are accepted." });
    }
    if (origin) {
      try {
        if (new URL(origin).host !== host) return send(res, 403, { error: "Cross-origin request rejected." });
      } catch { return send(res, 403, { error: "Invalid request origin." }); }
    }

    let url;
    try { url = new URL(req.url || "/", "http://localhost"); }
    catch { return send(res, 400, { error: "Invalid request path." }); }
    if (url.pathname === "/api/health" && req.method === "GET") {
      const payload = configuredApiToken
        ? { ok: true, aiConfigured: providerRegistry.hasAny(), tokenRequired: true }
        : { ok: true, aiConfigured: providerRegistry.hasAny() };
      return send(res, 200, payload);
    }
    if (configuredApiToken && url.pathname.startsWith("/api/")) {
      const provided = extractRequestToken(req.headers);
      if (!verifyApiToken(provided, configuredApiToken)) {
        return send(res, 401, { error: "Valid API token is required." });
      }
    }
    const taskEventsMatch = url.pathname.match(/^\/api\/tasks\/(task-[a-z0-9-]{1,48})\/events$/i);
    if (taskEventsMatch) {
      const taskId = taskEventsMatch[1];
      if (!isValidTaskEventId(taskId)) return send(res, 400, { error: "Invalid task identifier." });
      if (!isLoopbackAddress(getClientAddress(req))) {
        return send(res, 403, { error: "Task progress is available only to local clients." });
      }
      if (req.method === "POST") {
        if (!enforceLimit(taskEventLimiter, req, res)) return;
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
          return send(res, 415, { error: "Task progress event must be JSON." });
        }
        let event;
        try { event = await readJson(req, MAX_TASK_EVENT_BYTES); }
        catch (error) {
          return send(res, error.status === 413 ? 413 : 400, {
            error: error.status === 413 ? "Task progress event is too large." : "Invalid task progress event."
          });
        }
        if (!isValidTaskProgressEvent(event)) return send(res, 400, { error: "Invalid task progress event." });
        if (!taskEventHub.publish(taskId, event)) return send(res, 429, { error: "Task progress capacity is full." });
        return send(res, 202, { ok: true });
      }
      if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
      const lastEventIdHeader = req.headers["last-event-id"] || "0";
      if (!/^(0|[1-9]\d{0,15})$/.test(lastEventIdHeader) || !Number.isSafeInteger(Number(lastEventIdHeader))) {
        return send(res, 400, { error: "Invalid event cursor." });
      }
      const pendingEvents = [];
      let streamReady = false;
      const writeTaskEvent = event => {
        if (res.destroyed || res.writableEnded) return;
        res.write("id: " + event.id + "\nevent: task-progress\ndata: " + JSON.stringify(event) + "\n\n");
      };
      const subscription = taskEventHub.subscribe(taskId, Number(lastEventIdHeader), event => {
        if (streamReady) writeTaskEvent(event);
        else pendingEvents.push(event);
      });
      if (!subscription) return send(res, 429, { error: "Task progress capacity is full." });
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-store",
        "connection": "keep-alive",
        "x-accel-buffering": "no",
        "x-content-type-options": "nosniff"
      });
      res.write(": connected\n\n");
      streamReady = true;
      for (const event of pendingEvents) writeTaskEvent(event);
      res.on("close", () => subscription.unsubscribe());
      return;
    }
    if (url.pathname === "/api/audit/events") {
      if (!isLoopbackAddress(getClientAddress(req))) {
        return send(res, 403, { error: "Audit log is available only to local clients." });
      }
      if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
      if (!enforceLimit(auditWriteLimiter, req, res)) return;
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
        return send(res, 415, { error: "Audit event must be JSON." });
      }
      let event;
      try { event = await readJson(req, MAX_AUDIT_EVENT_BYTES); }
      catch (error) {
        return send(res, error.status === 413 ? 413 : 400, { error: error.status === 413 ? "Audit event is too large." : "Invalid audit event." });
      }
      if (!isValidAuditEvent(event)) return send(res, 400, { error: "Invalid audit event." });
      try {
        await auditLog.append(event);
        return send(res, 201, { ok: true });
      } catch {
        return send(res, 500, { error: "Audit event could not be recorded." });
      }
    }
    if (url.pathname === "/api/audit") {
      if (!isLoopbackAddress(getClientAddress(req))) {
        return send(res, 403, { error: "Audit log is available only to local clients." });
      }
      if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
      if (!enforceLimit(auditReadLimiter, req, res)) return;
      const result = await readAuditEntries(path.resolve(auditLogPath));
      if (result.error) return send(res, result.status, { error: result.error });
      return send(res, 200, { entries: result.entries });
    }
    if (url.pathname === "/api/providers") {
      if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
      return send(res, 200, { providers: providerRegistry.configured(), routing: providerRegistry.routing() });
    }
    if (url.pathname === "/api/chat") {
      if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
      if (!enforceLimit(chatLimiter, req, res)) return;
      let input;
      try { input = await readJson(req); }
      catch (error) { return send(res, error.status || 400, { error: error.message }); }
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        return send(res, 400, { error: "Chat request must be a JSON object." });
      }
      const messages = Array.isArray(input.messages) ? input.messages : [];
      const language = Object.prototype.hasOwnProperty.call(LANGUAGE_INSTRUCTIONS, input.language) ? input.language : "en";
      const preferences = input.preferences && typeof input.preferences === "object" ? input.preferences : {};
      const humour = ["off","low","high"].includes(preferences.humour) ? preferences.humour : "off";
      const responseLength = ["short","balanced","detailed"].includes(preferences.responseLength) ? preferences.responseLength : "balanced";
      const preferenceInstruction = " Response length: " + responseLength + ". Humour level: " + humour + ". Follow these preferences without sacrificing accuracy or safety.";
      if (!["ORACLE", "ULTRON"].includes(input.mode) || !messages.length || messages.length > 14 ||
          messages.some(m => !m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim() || m.content.length > 8000) ||
          (input.provider !== undefined && (typeof input.provider !== "string" || !/^[a-z][a-z0-9_-]{1,30}$/i.test(input.provider))) ||
          (input.task !== undefined && !["general","reasoning","coding","research","fast"].includes(input.task))) {
        return send(res, 400, { error: "Invalid chat request." });
      }
      if (!providerRegistry.hasAny()) return send(res, 503, { error: "No AI provider is configured on the server." });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 65000);
      try {
        const result = await providerRegistry.complete({
          messages, mode: input.mode, languageInstruction: LANGUAGE_INSTRUCTIONS[language],
          preferenceInstruction, provider: input.provider, task: input.task || "general", signal: controller.signal
        });
        if (!result.ok) return send(res, result.code === "provider-not-configured" ? 503 : 502, { error: "The selected AI provider could not complete the request." });
        return send(res, 200, { text: result.text });
      } catch {
        return send(res, 502, { error: "AI provider is temporarily unavailable." });
      } finally { clearTimeout(timer); }
    }

    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Method not allowed." });
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, { error: "Invalid path." }); }
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const segments = relative.split(/[\\/]+/);
    // Never expose environment files, VCS metadata, or installed dependencies through static hosting.
    if (segments.some(segment => segment.startsWith(".") || segment === "node_modules")) {
      return send(res, 404, { error: "Not found." });
    }
    const target = path.resolve(staticRoot, relative);
    const staticRootPath = path.resolve(staticRoot);
    const sourceRootPath = path.resolve(staticRootPath, "src");
    const vendorRootPath = path.resolve(staticRootPath, "vendor");
    const isSourceAsset = relative.startsWith("src/") && target.startsWith(sourceRootPath + path.sep);
    const isVendorAsset = relative.startsWith("vendor/") && target.startsWith(vendorRootPath + path.sep);
    const isPublicRootAsset = ["index.html", "sw.js", "manifest.json", "icon-192.png", "icon-512.png"].includes(relative);
    if (!isSourceAsset && !isVendorAsset && !isPublicRootAsset) return send(res, 404, { error: "Not found." });
    if (!target.startsWith(staticRootPath + path.sep) && target !== path.resolve(staticRootPath, "index.html")) {
      return send(res, 403, { error: "Path rejected." });
    }
    try {
      const realStaticRoot = await fs.promises.realpath(staticRootPath);
      const realTarget = await fs.promises.realpath(target);
      if (isSourceAsset) {
        const realSourceRoot = await fs.promises.realpath(sourceRootPath);
        if (!realSourceRoot.startsWith(realStaticRoot + path.sep) ||
            !realTarget.startsWith(realSourceRoot + path.sep)) {
          return send(res, 404, { error: "Not found." });
        }
      } else if (isVendorAsset) {
        const realVendorRoot = await fs.promises.realpath(vendorRootPath);
        if (!realVendorRoot.startsWith(realStaticRoot + path.sep) ||
            !realTarget.startsWith(realVendorRoot + path.sep)) {
          return send(res, 404, { error: "Not found." });
        }
      } else if (realTarget !== path.resolve(realStaticRoot, relative)) {
        // Root allow-list entries must be regular files, not symlinks to other data.
        return send(res, 404, { error: "Not found." });
      }
      const stat = await fs.promises.stat(realTarget);
      if (!stat.isFile()) throw new Error("Not a file");
      res.writeHead(200, {
        "content-type": MIME[path.extname(realTarget)] || "application/octet-stream",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "x-frame-options": "DENY"
      });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(realTarget).pipe(res);
    } catch { return send(res, 404, { error: "Not found." }); }
    } catch {
      if (res.destroyed || res.writableEnded) return;
      if (res.headersSent) return res.destroy();
      return send(res, 500, { error: "Internal server error." });
    }
  });
  return server;
}

export function loadLocalEnvFile(envPath = path.join(ROOT, ".env"), targetEnv = process.env) {
  try {
    const stat = fs.lstatSync(envPath);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 65536) return {};
    const loaded = {};
    const content = fs.readFileSync(envPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) continue;
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (targetEnv[key] === undefined) {
        targetEnv[key] = val;
        loaded[key] = val;
      }
    }
    return loaded;
  } catch {
    return {};
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadLocalEnvFile();
  const server = createAppServer();
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  server.listen(port, host, () => process.stdout.write("ORACLE / ULTRON server listening on " + host + ":" + port + "\n"));
}
