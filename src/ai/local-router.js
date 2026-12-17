/**
 * Provider-free local intent router (W-034 / W-035) and lightweight priority resource scheduler (W-038).
 * Routes deterministic actions locally, handles local synthesis via on-device tools/knowledge,
 * routes fresh web lookups to browser research only when online, and keeps paid AI providers strictly optional.
 */

const DETERMINISTIC_PATTERN = /\b(open|focus|close|list windows|find file|search files|search photos|copy file|move file|rename file|undo file|screenshot|clipboard|add task|my tasks|add note|read notes|timetable|reminder|timer|stopwatch|quiz|flashcard|calculate|mute|unmute|volume|go online|go offline|wake)\b/i;
const LOCAL_REASONING_PATTERN = /\b(summari[sz]e|explain|notes|chapter|pdf|docx|pptx|flashcards|memory|remembered|study hub|compare document|revision|quiz me|my project)\b/i;
const FRESH_WEB_PATTERN = /\b(latest|today'?s?\s+news|current\s+(?:price|weather|score|status)|breaking|news\s+(?:on|about)|search\s+(?:the\s+)?web|look\s+up\s+online|fresh\s+facts|online\s+sources)\b/i;

export function classifyRequestRoute(input, {
  isOnline = false,
  providerConfigured = false,
  windowsConnected = false
} = {}) {
  const text = typeof input === "string" ? input.trim() : "";
  if (!text) {
    return Object.freeze({
      route: "invalid",
      requiresExternalProvider: false,
      requiresNetwork: false,
      available: false,
      reason: "Enter a command or question."
    });
  }

  if (DETERMINISTIC_PATTERN.test(text)) {
    const needsHelper = /\b(open|focus|close|list windows|find file|search files|search photos|copy file|move file|rename file|undo file|screenshot|clipboard|volume|mute|unmute)\b/i.test(text);
    return Object.freeze({
      route: "deterministic-local",
      requiresExternalProvider: false,
      requiresNetwork: false,
      requiresWindowsHelper: needsHelper,
      available: !needsHelper || windowsConnected || /\b(notepad|calculator)\b/i.test(text),
      reason: needsHelper && !windowsConnected
        ? "Deterministic Windows action (connect local Windows helper on 127.0.0.1:4317)."
        : "Deterministic local command executed without any external AI provider."
    });
  }

  if (FRESH_WEB_PATTERN.test(text)) {
    return Object.freeze({
      route: isOnline ? "browser-research" : "offline-blocked",
      requiresExternalProvider: false,
      requiresNetwork: true,
      available: isOnline === true,
      reason: isOnline === true
        ? "Route fresh internet facts through browser research with source citations."
        : "Fresh web facts require temporary online access; offline mode avoids guessing live information."
    });
  }

  if (LOCAL_REASONING_PATTERN.test(text)) {
    return Object.freeze({
      route: "local-reasoning",
      requiresExternalProvider: false,
      requiresNetwork: false,
      available: true,
      reason: "Use local extractive readers, BM25 knowledge search, and local memory with no external API required."
    });
  }

  return Object.freeze({
    route: providerConfigured && isOnline ? "optional-provider" : "local-reasoning",
    requiresExternalProvider: false,
    providerOptional: true,
    requiresNetwork: Boolean(providerConfigured && isOnline),
    available: true,
    reason: providerConfigured && isOnline
      ? "Optional consent-enabled provider is available; local Study/Memory fallback remains active."
      : "No external AI provider configured; local commands and Study/Memory retrieval stay available."
  });
}

const PRIORITY_RANK = Object.freeze({ interactive: 0, background: 1, maintenance: 2 });

export function createResourceScheduler({
  maxConcurrent = 2,
  lowPower = false,
  isHidden = () => false,
  now = () => Date.now()
} = {}) {
  const limit = Math.max(1, Math.min(8, Math.floor(Number(maxConcurrent) || 2)));
  let isLowPower = lowPower === true;
  let running = 0;
  let sequence = 0;
  const queue = [];

  function effectiveLimit(priority) {
    const hidden = Boolean(isHidden());
    if (priority !== "interactive" && (isLowPower || hidden)) {
      return 0;
    }
    return isLowPower ? 1 : limit;
  }

  function pump() {
    while (queue.length > 0) {
      queue.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.seq - b.seq);
      const next = queue[0];
      const cap = effectiveLimit(next.priority);
      if (running >= cap) break;

      queue.shift();
      running += 1;
      Promise.resolve()
        .then(() => next.task())
        .then(value => {
          running -= 1;
          next.resolve(value);
          pump();
        }, error => {
          running -= 1;
          next.reject(error);
          pump();
        });
    }
  }

  function schedule(task, { priority = "background", label = "task" } = {}) {
    if (typeof task !== "function") throw new TypeError("Scheduled task must be a function.");
    const cleanPriority = Object.prototype.hasOwnProperty.call(PRIORITY_RANK, priority) ? priority : "background";
    return new Promise((resolve, reject) => {
      queue.push({
        seq: ++sequence,
        priority: cleanPriority,
        label: String(label || "task").slice(0, 64),
        enqueuedAt: now(),
        task,
        resolve,
        reject
      });
      pump();
    });
  }

  function setLowPower(enabled) {
    isLowPower = Boolean(enabled);
    if (!isLowPower) pump();
    return status();
  }

  function resumeDeferred() {
    pump();
    return status();
  }

  function status() {
    return Object.freeze({
      lowPower: isLowPower,
      hidden: Boolean(isHidden()),
      running,
      queued: queue.length,
      maxConcurrent: limit
    });
  }

  return Object.freeze({
    schedule,
    setLowPower,
    resumeDeferred,
    status
  });
}
