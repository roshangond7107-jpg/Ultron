export function publishRuntime({ windowRef = globalThis.window, runtime, mount = () => {} } = {}) {
  if (!windowRef || !runtime) return false;
  Object.defineProperty(windowRef, "ULTRON", {
    value: runtime,
    configurable: false,
    writable: false
  });
  windowRef.dispatchEvent(new windowRef.CustomEvent("ultron:ready", {
    detail: { version: runtime.version }
  }));
  try {
    mount();
  } catch (error) {
    windowRef.console?.error?.("ORACLE UI mount failed after runtime publication.", error);
    windowRef.dispatchEvent(new windowRef.CustomEvent("ultron:mount-error", {
      detail: { message: String(error?.message || error) }
    }));
  }
  return true;
}
