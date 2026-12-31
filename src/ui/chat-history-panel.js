/**
 * ChatGPT / Gemini style collapsible Chat History sidebar for ORACLE / ULTRON.
 * Provides "+ New Chat", live search, instant thread switching, and thread deletion.
 */

export function mountChatHistoryPanel({
  store,
  documentRef = globalThis.document,
  onSelectThread = () => {},
  onNewThread = () => {}
} = {}) {
  if (!store || !documentRef?.body) return null;
  if (documentRef.getElementById("oracleChatHistorySidebar")) return null;

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset" && v && typeof v === "object") Object.assign(node.dataset, v);
      else if (k.startsWith("aria-")) node.setAttribute(k, String(v));
      else node[k] = v;
    }
    for (const child of children) if (child) node.append(child);
    return node;
  };

  let searchQuery = "";
  let isOpen = false;

  const toggleBtn = el("button", {
    id: "oracleChatHistoryBtn",
    type: "button",
    className: "chat-history-toggle-btn",
    textContent: "Chats",
    "aria-label": "Toggle chat history",
    "aria-expanded": "false"
  });

  const newQuickBtn = el("button", {
    id: "oracleNewChatQuickBtn",
    type: "button",
    className: "chat-history-new-btn",
    textContent: "+ New",
    "aria-label": "Start new chat"
  });

  const topTriggerWrap = el("div", { className: "chat-history-triggers" }, [toggleBtn, newQuickBtn]);

  const sidebar = el("aside", {
    id: "oracleChatHistorySidebar",
    className: "chat-history-sidebar",
    "aria-label": "Chat history",
    hidden: true
  });

  const closeBtn = el("button", {
    type: "button",
    className: "chat-history-close",
    textContent: "×",
    "aria-label": "Close chat history"
  });

  const newChatBtn = el("button", {
    type: "button",
    className: "drawer-action chat-history-primary-new",
    textContent: "+ New chat"
  });

  const searchInput = el("input", {
    type: "search",
    className: "ui-field chat-history-search",
    placeholder: "Search chats...",
    "aria-label": "Search chat history"
  });

  const listHost = el("div", { className: "chat-history-list", role: "list" });

  function setOpen(next) {
    isOpen = Boolean(next);
    sidebar.hidden = !isOpen;
    sidebar.classList.toggle("is-open", isOpen);
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) render();
    else listHost.replaceChildren();
  }

  function render() {
    if (!isOpen) return;
    const activeId = store.getActiveId();
    const threads = searchQuery ? store.search(searchQuery) : store.list();
    listHost.replaceChildren();
    if (!threads.length) {
      listHost.append(el("p", { className: "chat-history-empty", textContent: searchQuery ? "No matching chats." : "No saved chats yet." }));
      return;
    }
    for (const thread of threads) {
      const isActive = thread.id === activeId;
      const openBtn = el("button", {
        type: "button",
        className: "chat-history-item-btn",
        dataset: { threadId: thread.id }
      }, [
        el("span", { className: "chat-history-item-title", textContent: thread.title }),
        el("span", { className: "chat-history-item-meta", textContent: `${thread.messageCount} msg · ${thread.preview}` })
      ]);
      openBtn.addEventListener("click", () => {
        const selected = store.select(thread.id);
        if (selected) {
          onSelectThread(selected);
          render();
          setOpen(false);
        }
      });

      const delBtn = el("button", {
        type: "button",
        className: "chat-history-item-del",
        textContent: "×",
        "aria-label": `Delete chat ${thread.title}`,
        dataset: { deleteThreadId: thread.id }
      });
      delBtn.addEventListener("click", event => {
        event?.stopPropagation?.();
        const wasActive = thread.id === store.getActiveId();
        store.remove(thread.id);
        if (wasActive) onSelectThread(store.getActive());
        render();
      });

      const row = el("div", {
        className: "chat-history-row" + (isActive ? " is-active" : ""),
        role: "listitem"
      }, [openBtn, delBtn]);
      listHost.append(row);
    }
  }

  function startNewChat() {
    const created = store.create();
    onNewThread(created);
    render();
    setOpen(false);
  }

  toggleBtn.addEventListener("click", () => setOpen(!isOpen));
  closeBtn.addEventListener("click", () => setOpen(false));
  newQuickBtn.addEventListener("click", startNewChat);
  newChatBtn.addEventListener("click", startNewChat);
  searchInput.addEventListener("input", () => {
    searchQuery = String(searchInput.value || "").trim();
    render();
  });

  const header = el("div", { className: "chat-history-header" }, [
    el("strong", { textContent: "CHAT HISTORY" }),
    closeBtn
  ]);
  sidebar.append(header, newChatBtn, searchInput, listHost);

  const topbar = documentRef.querySelector?.(".hud-top-actions, .top-bar, header");
  if (topbar) topbar.prepend(topTriggerWrap);
  else documentRef.body.append(topTriggerWrap);
  documentRef.body.append(sidebar);
  render();

  return Object.freeze({ render, setOpen, startNewChat });
}
