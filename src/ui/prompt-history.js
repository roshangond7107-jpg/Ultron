/**
 * Terminal / ChatGPT-style prompt history recall for the composer input.
 * Supports Up/Down arrow navigation while preserving an in-progress draft.
 */

const DEFAULT_LIMIT = 50;

export function createPromptHistory({ limit = DEFAULT_LIMIT } = {}) {
  const max = Math.max(1, Math.min(200, Math.floor(Number(limit) || DEFAULT_LIMIT)));
  const items = [];
  let cursor = -1;
  let draft = "";

  return Object.freeze({
    record(text) {
      const value = String(text ?? "").trim();
      if (!value) return;
      if (items[items.length - 1] !== value) {
        items.push(value);
        if (items.length > max) items.shift();
      }
      cursor = -1;
      draft = "";
    },
    prev(currentValue = "") {
      if (!items.length) return null;
      if (cursor === -1) {
        draft = String(currentValue ?? "");
        cursor = items.length - 1;
      } else if (cursor > 0) {
        cursor -= 1;
      }
      return items[cursor];
    },
    next() {
      if (cursor === -1) return null;
      if (cursor < items.length - 1) {
        cursor += 1;
        return items[cursor];
      }
      cursor = -1;
      const restored = draft;
      draft = "";
      return restored;
    },
    reset() {
      cursor = -1;
      draft = "";
    },
    list() {
      return [...items];
    }
  });
}
