const KEY = "oracle_routine_history";
const LIMIT = 30;
const getStorage = () => { try { return globalThis.localStorage; } catch { return null; } };
const clean = (value, max = 160) => String(value ?? "").trim().slice(0, max);

export function readRoutineHistory({ storage = getStorage(), limit = LIMIT } = {}) {
  try {
    const raw = JSON.parse(storage?.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const max = Math.max(1, Math.min(LIMIT, Math.floor(Number(limit) || LIMIT)));
    return raw.filter(item => item && typeof item === "object" && typeof item.name === "string" && Number.isInteger(item.stepCount) && Number.isFinite(item.ranAt))
      .slice(0, max)
      .map(item => ({
        id: clean(item.id, 100),
        name: clean(item.name, 80),
        stepCount: Math.max(0, Math.min(20, item.stepCount)),
        ranAt: item.ranAt,
        status: item.status === "failed" ? "failed" : "executed"
      }));
  } catch {
    return [];
  }
}

export function recordRoutineRun(routine, { storage = globalThis.localStorage, now = () => Date.now() } = {}) {
  if (!routine || typeof routine !== "object" || !clean(routine.name, 80) || !Array.isArray(routine.steps)) return null;
  const ranAt = Number(now());
  if (!Number.isFinite(ranAt) || ranAt <= 0) return null;
  const entry = Object.freeze({
    id: "routine-run-" + ranAt.toString(36) + "-" + Math.random().toString(36).slice(2, 7),
    name: clean(routine.name, 80),
    stepCount: Math.min(20, routine.steps.length),
    ranAt,
    status: "executed"
  });
  const history = [entry, ...readRoutineHistory({ storage })].slice(0, LIMIT);
  try { storage?.setItem(KEY, JSON.stringify(history)); } catch {}
  return entry;
}
