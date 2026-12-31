/**
 * Lightweight ChatGPT-style word-by-word streaming reveal helper for ULTRON.
 * Respects prefers-reduced-motion, completes short replies instantly, and
 * supports clean cancellation without timers leaking.
 */

export function prefersReducedMotion(windowRef = globalThis.window) {
  try {
    return Boolean(windowRef?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  } catch {
    return false;
  }
}

export function splitIntoWordTokens(text) {
  const value = String(text ?? "");
  if (!value) return [];
  return value.match(/\S+\s*|\s+/g) || [value];
}

export function streamTextIntoElement(target, text, {
  wordsPerTick = 3,
  intervalMs = 24,
  minLengthToStream = 120,
  windowRef = globalThis.window,
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
  onProgress = null,
  onComplete = null
} = {}) {
  const fullText = String(text ?? "");
  if (!target) return { cancel() {}, done: Promise.resolve() };

  const skipStream =
    fullText.length < minLengthToStream ||
    prefersReducedMotion(windowRef) ||
    typeof setTimeoutFn !== "function";

  if (skipStream) {
    target.textContent = fullText;
    onProgress?.(fullText);
    onComplete?.(fullText);
    return { cancel() {}, done: Promise.resolve() };
  }

  const tokens = splitIntoWordTokens(fullText);
  const step = Math.max(1, Math.floor(Number(wordsPerTick) || 3));
  let index = 0;
  let timer = null;
  let cancelled = false;
  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });

  function finish() {
    if (timer !== null) {
      clearTimeoutFn?.(timer);
      timer = null;
    }
    target.textContent = fullText;
    onProgress?.(fullText);
    onComplete?.(fullText);
    resolveDone?.();
  }

  function tick() {
    timer = null;
    if (cancelled) {
      resolveDone?.();
      return;
    }
    index = Math.min(tokens.length, index + step);
    const partial = tokens.slice(0, index).join("");
    target.textContent = partial;
    onProgress?.(partial);
    if (index >= tokens.length) {
      onComplete?.(fullText);
      resolveDone?.();
      return;
    }
    timer = setTimeoutFn(tick, Math.max(4, intervalMs));
  }

  tick();

  return {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      finish();
    },
    done
  };
}
