export const LEGACY_KEYS = Object.freeze([
  "notes", "tasks", "timetable", "quiz", "links", "name", "events",
  "routines", "contacts", "lessons", "studySessions", "lessonResults"
]);

export function createLegacyStore({ getStorage = () => globalThis.localStorage } = {}) {
  const mem = {};
  return {
    get(k) {
      try {
        const raw = getStorage().getItem("oracle_" + k);
        if (raw === null) return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : [];
        const value = JSON.parse(raw);
        return value === null || value === undefined ? [] : value;
      } catch {
        return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : [];
      }
    },
    set(k, v) {
      mem[k] = v;
      try { getStorage().setItem("oracle_" + k, JSON.stringify(v)); } catch {}
    },
    mem
  };
}
