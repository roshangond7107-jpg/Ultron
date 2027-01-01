/**
 * Antigravity-style compact floating live voice mini-transcript tab.
 * Shows the most recent live spoken turns (user + assistant) in a sleek
 * translucent top-center card without cluttering or scrolling the main chat list.
 * Uses textContent only (zero innerHTML).
 */

export function mountVoiceMiniTranscript({
  documentRef = globalThis.document,
  maxTurns = 4,
  onClear = null
} = {}) {
  if (!documentRef?.createElement || !documentRef?.body) return null;
  if (documentRef.getElementById?.("ultronVoiceMiniBar")) return null;

  const limit = Math.max(1, Math.min(8, Math.floor(Number(maxTurns) || 4)));
  const turns = [];
  let isOpen = false;

  const root = documentRef.createElement("aside");
  root.id = "ultronVoiceMiniBar";
  root.className = "voice-mini-bar";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Live voice transcript");
  root.hidden = true;

  const header = documentRef.createElement("div");
  header.className = "voice-mini-header";

  const titleWrap = documentRef.createElement("span");
  titleWrap.className = "voice-mini-title-wrap";
  const dot = documentRef.createElement("span");
  dot.className = "voice-mini-dot";
  dot.setAttribute("aria-hidden", "true");
  const title = documentRef.createElement("span");
  title.className = "voice-mini-title";
  title.textContent = "LIVE VOICE";
  titleWrap.append(dot, title);

  const actions = documentRef.createElement("span");
  actions.className = "voice-mini-actions";

  const clearBtn = documentRef.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "voice-mini-btn";
  clearBtn.textContent = "Clear";
  clearBtn.setAttribute("aria-label", "Clear live voice transcript");

  const closeBtn = documentRef.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "voice-mini-btn voice-mini-close";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Hide live voice transcript");

  actions.append(clearBtn, closeBtn);
  header.append(titleWrap, actions);

  const list = documentRef.createElement("div");
  list.className = "voice-mini-list";
  list.setAttribute("aria-live", "polite");

  root.append(header, list);
  documentRef.body.appendChild(root);

  function render() {
    if (typeof list.replaceChildren === "function") list.replaceChildren();
    else list.children = [];

    for (const turn of turns) {
      const row = documentRef.createElement("div");
      row.className = "voice-mini-row" + (turn.role === "user" ? " is-user" : " is-assistant");

      const who = documentRef.createElement("span");
      who.className = "voice-mini-role";
      who.textContent = turn.role === "user" ? "YOU" : "ULTRON";

      const text = documentRef.createElement("span");
      text.className = "voice-mini-text";
      text.textContent = turn.text;

      row.append(who, text);
      list.appendChild(row);
    }
  }

  function setOpen(next) {
    isOpen = Boolean(next);
    root.hidden = !isOpen;
    root.dataset.open = isOpen ? "true" : "false";
  }

  function recordTurn(role, rawText) {
    const text = String(rawText || "").trim();
    if (!text) return false;
    const normalizedRole = role === "user" ? "user" : "assistant";
    const last = turns[turns.length - 1];
    if (last && last.role === normalizedRole && last.text === text) return false;
    turns.push({ role: normalizedRole, text, at: Date.now() });
    while (turns.length > limit) turns.shift();
    render();
    setOpen(true);
    return true;
  }

  function clear() {
    turns.length = 0;
    render();
    onClear?.();
  }

  clearBtn.addEventListener("click", clear);
  closeBtn.addEventListener("click", () => setOpen(false));

  return Object.freeze({
    element: root,
    recordTurn,
    setOpen,
    clear,
    isOpen: () => isOpen,
    getTurns: () => turns.map(item => ({ ...item }))
  });
}
