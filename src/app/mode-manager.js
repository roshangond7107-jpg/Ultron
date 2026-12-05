export function createModeManager({
  getStorage = () => globalThis.localStorage,
  identity,
  button,
  documentRef = globalThis.document,
  onChange = () => {}
} = {}) {
  const KEY = "oracle_mode";
  const valid = value => value === "ULTRON" ? "ULTRON" : "ORACLE";
  let active = "ORACLE";
  try { active = valid(getStorage().getItem(KEY)); } catch {}

  function render() {
    identity.textContent = active;
    button.textContent = "MODE: " + active;
    button.setAttribute("aria-label", "Switch assistant mode. Current mode: " + active);
    button.setAttribute("aria-pressed", String(active === "ULTRON"));
    documentRef.title = active + " Assistant";
    documentRef.documentElement.dataset.assistantMode = active.toLowerCase();
  }
  function set(mode) {
    active = valid(mode);
    try { getStorage().setItem(KEY, active); } catch {}
    render();
    onChange(active);
    return active;
  }
  function toggle() { return set(active === "ORACLE" ? "ULTRON" : "ORACLE"); }
  function get() { return active; }
  return { get, set, toggle, render };
}
