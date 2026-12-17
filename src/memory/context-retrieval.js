/**
 * Opt-in, bounded retrieval from the existing on-device memory dashboard data.
 * Retrieval is disabled unless the caller explicitly enables it.
 */
import { readLegacyMemory, searchMemoryRecords } from "../ui/memory-dashboard.js";

export function createMemoryContextRetriever({
  storage = globalThis.localStorage,
  personalMemory = null,
  enabled = false,
  maxItems = 5,
  maxChars = 1800
} = {}) {
  let active = enabled === true;
  return Object.freeze({
    enable() { active = true; return true; },
    disable() { active = false; return true; },
    isEnabled() { return active; },
    retrieve(query) {
      if (!active || typeof query !== "string" || !query.trim()) return "";
      let output = "";
      if (personalMemory && typeof personalMemory.buildPromptContext === "function") {
        output = personalMemory.buildPromptContext({ query, maxChars: Math.floor(maxChars * 0.6) });
      }
      const records = searchMemoryRecords(readLegacyMemory(storage), query)
        .slice(0, Math.max(1, Math.min(10, maxItems)));
      for (const record of records) {
        const line = "[" + record.category + "] " + record.content.replace(/\s+/g, " ").slice(0, 500);
        if (output.length + line.length + 1 > maxChars) break;
        output += (output ? "\n" : "") + line;
      }
      return output;
    }
  });
}
