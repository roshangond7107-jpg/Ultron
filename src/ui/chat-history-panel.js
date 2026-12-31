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

      const pinBtn = el("button", {
        type: "button",
        className: "chat-history-item-action" + (thread.pinned ? " is-pinned" : ""),
        textContent: thread.pinned ? "★" : "☆",
        title: thread.pinned ? "Unpin chat" : "Pin chat",
        "aria-label": `${thread.pinned ? "Unpin" : "Pin"} chat ${thread.title}`,
        dataset: { pinThreadId: thread.id }
      });
      pinBtn.addEventListener("click", event => {
        event?.stopPropagation?.();
        store.togglePin?.(thread.id);
        render();
      });

      const renameBtn = el("button", {
        type: "button",
        className: "chat-history-item-action",
        textContent: "✎",
        title: "Rename chat",
        "aria-label": `Rename chat ${thread.title}`,
        dataset: { renameThreadId: thread.id }
      });
      renameBtn.addEventListener("click", event => {
        event?.stopPropagation?.();
        const nextTitle = globalThis.prompt?.("Rename chat:", thread.title);
        if (nextTitle && nextTitle.trim()) {
          store.rename?.(thread.id, nextTitle.trim());
          render();
        }
      });

      const exportBtn = el("button", {
        type: "button",
        className: "chat-history-item-action",
        textContent: "↓",
        title: "Export Markdown",
        "aria-label": `Export chat ${thread.title}`,
        dataset: { exportThreadId: thread.id }
      });
      exportBtn.addEventListener("click", event => {
        event?.stopPropagation?.();
        const md = store.exportMarkdown?.(thread.id);
        if (!md || typeof Blob === "undefined" || typeof URL === "undefined") return;
        const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = documentRef.createElement("a");
        link.href = url;
        link.download = `${thread.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ultron-chat"}.md`;
        link.click?.();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      const delBtn = el("button", {
        type: "button",
        className: "chat-history-item-del",
        textContent: "×",
        title: "Delete chat",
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

      const rowActions = el("div", { className: "chat-history-row-actions" }, [pinBtn, renameBtn, exportBtn, delBtn]);

      const row = el("div", {
        className: "chat-history-row" + (isActive ? " is-active" : "") + (thread.pinned ? " is-pinned" : ""),
        role: "listitem"
      }, [openBtn, rowActions]);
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
