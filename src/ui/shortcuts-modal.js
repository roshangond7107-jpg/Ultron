/**
 * Pure monochrome Keyboard Shortcuts cheat-sheet modal for ULTRON × ChatGPT Astra.
 * Opened with `?` (outside form inputs) and closed with `Esc`, backdrop click, or `×`.
 */

export const SHORTCUT_ITEMS = [
  { keys: "Ctrl + Shift + O", label: "New chat" },
  { keys: "/", label: "Focus message box" },
  { keys: "↑ / ↓", label: "Recall previous prompts" },
  { keys: "Enter", label: "Send message" },
  { keys: "Esc", label: "Close open drawers or voice overlay" },
  { keys: "?", label: "Show keyboard shortcuts" }
];

export function mountShortcutsModal({
  documentRef = globalThis.document,
  items = SHORTCUT_ITEMS
} = {}) {
  if (!documentRef?.createElement || !documentRef?.body) {
    return {
      isOpen: () => false,
      setOpen: () => {},
      toggle: () => {},
      element: null
    };
  }

  let open = false;
  const backdrop = documentRef.createElement("div");
  backdrop.id = "ultronShortcutsModal";
  backdrop.className = "shortcuts-modal-backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-label", "Keyboard shortcuts");
  backdrop.hidden = true;

  const card = documentRef.createElement("div");
  card.className = "shortcuts-modal-card";

  const header = documentRef.createElement("div");
  header.className = "shortcuts-modal-header";

  const title = documentRef.createElement("h2");
  title.className = "shortcuts-modal-title";
  title.textContent = "Keyboard shortcuts";

  const closeBtn = documentRef.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "shortcuts-modal-close";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close keyboard shortcuts");

  header.append(title, closeBtn);

  const list = documentRef.createElement("div");
  list.className = "shortcuts-modal-list";

  for (const item of items) {
    const row = documentRef.createElement("div");
    row.className = "shortcuts-modal-row";

    const label = documentRef.createElement("span");
    label.className = "shortcuts-modal-label";
    label.textContent = item.label;

    const kbd = documentRef.createElement("kbd");
    kbd.className = "shortcuts-modal-kbd";
    kbd.textContent = item.keys;

    row.append(label, kbd);
    list.appendChild(row);
  }

  card.append(header, list);
  backdrop.appendChild(card);
  documentRef.body.appendChild(backdrop);

  function setOpen(next) {
    open = Boolean(next);
    backdrop.hidden = !open;
    backdrop.dataset.open = open ? "true" : "false";
    if (open) closeBtn.focus?.();
  }

  closeBtn.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", event => {
    if (event.target === backdrop) setOpen(false);
  });

  return {
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    element: backdrop
  };
}
