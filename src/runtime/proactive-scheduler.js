/**
 * Opt-in scheduled research, reminders, and proactive notifications with pause/revoke controls (W-031).
 * Disabled until explicitly opted in; respects offline mode, quiet hours, and emergency lock.
 */

const DEFAULT_STORAGE_KEY = "oracle:proactive-schedules:v1";
const VALID_KINDS = new Set(["reminder", "research", "study-review"]);
const MAX_SCHEDULES = 32;
const MIN_INTERVAL_MS = 60_000;
const MAX_INTERVAL_MS = 30 * 24 * 3600_000;

function cleanText(value, maxLen = 200) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function makeId(nowValue) {
  return `sched-${Number(nowValue).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isWithinQuietHours(nowMs, quietHours) {
  if (!quietHours || !quietHours.enabled) return false;
  const start = Number(quietHours.startHour);
  const end = Number(quietHours.endHour);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > 23 || end < 0 || end > 23) {
    return false;
  }
  const hour = new Date(nowMs).getHours();
  if (start === end) return true;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export function createProactiveScheduler({
  storage,
  storageKey = DEFAULT_STORAGE_KEY,
  now = () => Date.now(),
  isOnline = () => false,
  isLocked = () => false,
  onNotify = async () => ({ ok: true }),
  onResearch = async () => ({ ok: true }),
  onAudit = () => {}
} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }

  let state = {
    optIn: false,
    pausedAll: false,
    quietHours: { enabled: false, startHour: 22, endHour: 7 },
    schedules: []
  };

  function clock() {
    const t = Number(now());
    return Number.isFinite(t) && t >= 0 ? t : Date.now();
  }

  function normalizeSchedule(raw, nowMs) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const kind = VALID_KINDS.has(raw.kind) ? raw.kind : "reminder";
    const title = cleanText(raw.title, 180);
    if (!title) return null;
    const intervalMs = Math.max(MIN_INTERVAL_MS, Math.min(MAX_INTERVAL_MS, Math.floor(Number(raw.intervalMs) || 3600_000)));
    const createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : nowMs;
    const nextRunAt = Number.isFinite(raw.nextRunAt) ? raw.nextRunAt : nowMs + intervalMs;
    const id = typeof raw.id === "string" && /^[a-z0-9._-]{3,64}$/i.test(raw.id) ? raw.id : makeId(nowMs);
    return {
      id,
      kind,
      title,
      intervalMs,
      paused: raw.paused === true,
      requiresNetwork: kind === "research",
      createdAt,
      nextRunAt,
      lastRunAt: Number.isFinite(raw.lastRunAt) ? raw.lastRunAt : null,
      lastStatus: cleanText(raw.lastStatus || "scheduled", 48) || "scheduled"
    };
  }

  function load() {
    if (!storage || typeof storage.getItem !== "function") return;
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      const nowMs = clock();
      state.optIn = parsed.optIn === true;
      state.pausedAll = parsed.pausedAll === true;
      if (parsed.quietHours && typeof parsed.quietHours === "object") {
        state.quietHours = {
          enabled: parsed.quietHours.enabled === true,
          startHour: Number.isInteger(parsed.quietHours.startHour) ? parsed.quietHours.startHour : 22,
          endHour: Number.isInteger(parsed.quietHours.endHour) ? parsed.quietHours.endHour : 7
        };
      }
      state.schedules = Array.isArray(parsed.schedules)
        ? parsed.schedules.map(item => normalizeSchedule(item, nowMs)).filter(Boolean).slice(0, MAX_SCHEDULES)
        : [];
    } catch {
      // Keep clean default state on corrupt storage
    }
  }

  function persist() {
    if (!storage || typeof storage.setItem !== "function") return;
    try {
      storage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Best-effort local persistence
    }
  }

  load();

  function setOptIn(enabled) {
    state.optIn = enabled === true;
    persist();
    onAudit({ action: state.optIn ? "proactive.opt_in" : "proactive.opt_out" });
    return status();
  }

  function setQuietHours({ enabled, startHour, endHour } = {}) {
    state.quietHours = {
      enabled: enabled === true,
      startHour: Number.isInteger(startHour) && startHour >= 0 && startHour <= 23 ? startHour : state.quietHours.startHour,
      endHour: Number.isInteger(endHour) && endHour >= 0 && endHour <= 23 ? endHour : state.quietHours.endHour
    };
    persist();
    return status();
  }

  function addSchedule({ kind = "reminder", title, intervalMs = 3600_000, firstRunAt } = {}) {
    if (!state.optIn) {
      return {
        ok: false,
        code: "OPT_IN_REQUIRED",
        message: "Proactive schedules are opt-in. Enable proactive notifications first."
      };
    }
    if (state.schedules.length >= MAX_SCHEDULES) {
      return { ok: false, code: "LIMIT_REACHED", message: `Maximum of ${MAX_SCHEDULES} proactive schedules reached.` };
    }
    const nowMs = clock();
    const record = normalizeSchedule({
      kind,
      title,
      intervalMs,
      nextRunAt: Number.isFinite(firstRunAt) ? firstRunAt : nowMs + Math.max(MIN_INTERVAL_MS, Math.floor(Number(intervalMs) || 3600_000))
    }, nowMs);
    if (!record) {
      return { ok: false, code: "INVALID_SCHEDULE", message: "A valid schedule title is required." };
    }
    state.schedules.push(record);
    persist();
    onAudit({ action: "proactive.schedule.add", kind: record.kind, id: record.id });
    return { ok: true, schedule: Object.freeze({ ...record }) };
  }

  function pause(id) {
    const item = state.schedules.find(s => s.id === id);
    if (!item) return { ok: false, code: "NOT_FOUND" };
    item.paused = true;
    item.lastStatus = "paused";
    persist();
    onAudit({ action: "proactive.schedule.pause", id });
    return { ok: true, schedule: Object.freeze({ ...item }) };
  }

  function resume(id) {
    const item = state.schedules.find(s => s.id === id);
    if (!item) return { ok: false, code: "NOT_FOUND" };
    item.paused = false;
    item.lastStatus = "scheduled";
    persist();
    onAudit({ action: "proactive.schedule.resume", id });
    return { ok: true, schedule: Object.freeze({ ...item }) };
  }

  function pauseAll() {
    state.pausedAll = true;
    persist();
    onAudit({ action: "proactive.pause_all" });
    return status();
  }

  function resumeAll() {
    state.pausedAll = false;
    persist();
    onAudit({ action: "proactive.resume_all" });
    return status();
  }

  function revoke(id) {
    const before = state.schedules.length;
    state.schedules = state.schedules.filter(s => s.id !== id);
    if (state.schedules.length === before) return { ok: false, code: "NOT_FOUND" };
    persist();
    onAudit({ action: "proactive.schedule.revoke", id });
    return { ok: true };
  }

  function revokeAll() {
    const removed = state.schedules.length;
    state.schedules = [];
    state.optIn = false;
    state.pausedAll = false;
    persist();
    onAudit({ action: "proactive.revoke_all", removed });
    return { ok: true, removed };
  }

  async function runDue({ at } = {}) {
    const nowMs = Number.isFinite(at) ? at : clock();
    if (!state.optIn) return { executed: [], skipped: [], reason: "opt-in-disabled" };
    if (state.pausedAll) return { executed: [], skipped: [], reason: "paused-all" };
    if (isLocked()) return { executed: [], skipped: [], reason: "emergency-locked" };
    if (isWithinQuietHours(nowMs, state.quietHours)) {
      return { executed: [], skipped: state.schedules.map(s => s.id), reason: "quiet-hours" };
    }

    const executed = [];
    const skipped = [];

    for (const item of state.schedules) {
      if (item.paused || item.nextRunAt > nowMs) continue;
      if (item.requiresNetwork && !isOnline()) {
        item.lastStatus = "skipped-offline";
        skipped.push({ id: item.id, reason: "offline" });
        continue;
      }

      try {
        if (item.kind === "research") {
          await onResearch(Object.freeze({ ...item }));
        }
        await onNotify(Object.freeze({
          id: item.id,
          kind: item.kind,
          title: item.title,
          at: nowMs
        }));
        item.lastRunAt = nowMs;
        item.nextRunAt = nowMs + item.intervalMs;
        item.lastStatus = "delivered";
        executed.push(item.id);
      } catch {
        item.lastStatus = "error";
        item.nextRunAt = nowMs + item.intervalMs;
        skipped.push({ id: item.id, reason: "handler-error" });
      }
    }

    persist();
    return { executed, skipped, reason: "ok" };
  }

  function status() {
    return Object.freeze({
      optIn: state.optIn,
      pausedAll: state.pausedAll,
      quietHours: Object.freeze({ ...state.quietHours }),
      total: state.schedules.length,
      active: state.schedules.filter(s => !s.paused).length,
      schedules: state.schedules.map(s => Object.freeze({ ...s }))
    });
  }

  return Object.freeze({
    setOptIn,
    setQuietHours,
    addSchedule,
    pause,
    resume,
    pauseAll,
    resumeAll,
    revoke,
    revokeAll,
    runDue,
    status
  });
}
