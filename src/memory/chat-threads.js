/**
 * Local-only multi-thread chat history store (ChatGPT / Gemini style).
 * Persists named conversation threads in browser storage with search, rename, switch, and delete.
 */

const DEFAULT_KEY = "oracle:chat-threads:v1";
const DEFAULT_MAX_THREADS = 50;
const DEFAULT_MAX_MESSAGES = 200;
const DEFAULT_TITLE = "New chat";

function cleanTitle(value, fallback = DEFAULT_TITLE) {
  const cleaned = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 56);
  return cleaned || fallback;
}

function makeThreadId() {
  return `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeMessage(item) {
  if (!item || (item.role !== "user" && item.role !== "assistant")) return null;
  if (typeof item.content !== "string" || !item.content.trim()) return null;
  return {
    role: item.role,
    content: item.content.trim(),
    at: Number.isFinite(Number(item.at)) ? Number(item.at) : Date.now()
  };
}

function normalizeThread(raw, maxMessages) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim().slice(0, 48) : makeThreadId();
  const messages = Array.isArray(raw.messages)
    ? raw.messages.map(normalizeMessage).filter(Boolean).slice(-maxMessages)
    : [];
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now();
  const updatedAt = Number.isFinite(Number(raw.updatedAt))
    ? Number(raw.updatedAt)
    : (messages[messages.length - 1]?.at || createdAt);
  const firstUser = messages.find(m => m.role === "user");
  const title = cleanTitle(raw.title, firstUser ? cleanTitle(firstUser.content, DEFAULT_TITLE) : DEFAULT_TITLE);
  return { id, title, pinned: raw.pinned === true, createdAt, updatedAt, messages };
}

export function createChatThreadStore({
  storage = globalThis.localStorage,
  key = DEFAULT_KEY,
  legacyConversationKey = "ultron:conversation",
  maxThreads = DEFAULT_MAX_THREADS,
  maxMessages = DEFAULT_MAX_MESSAGES
} = {}) {
  const threadCap = Math.max(1, Math.min(200, Math.floor(Number(maxThreads) || DEFAULT_MAX_THREADS)));
  const msgCap = Math.max(1, Math.min(500, Math.floor(Number(maxMessages) || DEFAULT_MAX_MESSAGES)));

  function readState() {
    try {
      const raw = storage?.getItem?.(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.threads)) {
          const threads = parsed.threads.map(t => normalizeThread(t, msgCap)).filter(Boolean).slice(0, threadCap);
          if (threads.length > 0) {
            const activeId = threads.some(t => t.id === parsed.activeId) ? parsed.activeId : threads[0].id;
            return { activeId, threads };
          }
        }
      }
    } catch { /* fall through to migration or fresh thread */ }

    // Migrate legacy single-thread history if present
    let legacyMessages = [];
    try {
      const legacyRaw = storage?.getItem?.(legacyConversationKey);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy)) {
          legacyMessages = parsedLegacy.map(normalizeMessage).filter(Boolean).slice(-msgCap);
        }
      }
    } catch { legacyMessages = []; }

    const firstUser = legacyMessages.find(m => m.role === "user");
    const now = Date.now();
    const initial = {
      id: makeThreadId(),
      title: firstUser ? cleanTitle(firstUser.content, DEFAULT_TITLE) : DEFAULT_TITLE,
      createdAt: legacyMessages[0]?.at || now,
      updatedAt: legacyMessages[legacyMessages.length - 1]?.at || now,
      messages: legacyMessages
    };
    const state = { activeId: initial.id, threads: [initial] };
    writeState(state);
    return state;
  }

  function writeState(state) {
    try {
      const sorted = [...state.threads]
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .slice(0, threadCap);
      const activeId = sorted.some(t => t.id === state.activeId) ? state.activeId : (sorted[0]?.id || null);
      storage?.setItem?.(key, JSON.stringify({ activeId, threads: sorted }));
      return true;
    } catch {
      return false;
    }
  }

  function summarize(thread) {
    const last = thread.messages[thread.messages.length - 1];
    return {
      id: thread.id,
      title: thread.title,
      pinned: thread.pinned === true,
      createdAt: thread.createdAt,
      updatedAt: thread.updatedAt,
      messageCount: thread.messages.length,
      preview: last ? cleanTitle(last.content, "") : "No messages yet"
    };
  }

  function sortThreads(threads) {
    return threads.slice().sort((a, b) => {
      const pinDiff = Number(b.pinned === true) - Number(a.pinned === true);
      if (pinDiff !== 0) return pinDiff;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  return Object.freeze({
    list() {
      const state = readState();
      return sortThreads(state.threads).map(summarize);
    },
    search(query) {
      const q = String(query ?? "").trim().toLowerCase();
      if (!q) return this.list();
      const state = readState();
      return sortThreads(
        state.threads.filter(t =>
          t.title.toLowerCase().includes(q) ||
          t.messages.some(m => m.content.toLowerCase().includes(q))
        )
      ).map(summarize);
    },
    getActiveId() {
      return readState().activeId;
    },
    getActive() {
      const state = readState();
      const found = state.threads.find(t => t.id === state.activeId) || state.threads[0];
      return { ...found, messages: found.messages.map(m => ({ ...m })) };
    },
    create({ title = DEFAULT_TITLE } = {}) {
      const state = readState();
      const now = Date.now();
      const thread = {
        id: makeThreadId(),
        title: cleanTitle(title, DEFAULT_TITLE),
        createdAt: now,
        updatedAt: now,
        messages: []
      };
      state.threads.unshift(thread);
      state.activeId = thread.id;
      writeState(state);
      return { ...thread, messages: [] };
    },
    select(id) {
      const state = readState();
      const found = state.threads.find(t => t.id === id);
      if (!found) return null;
      state.activeId = found.id;
      writeState(state);
      return { ...found, messages: found.messages.map(m => ({ ...m })) };
    },
    appendMessage(role, content) {
      if (role !== "user" && role !== "assistant") throw new TypeError("Invalid conversation role");
      if (typeof content !== "string" || !content.trim()) throw new TypeError("Conversation content must be non-empty text");
      const state = readState();
      const active = state.threads.find(t => t.id === state.activeId) || state.threads[0];
      const msg = { role, content: content.trim(), at: Date.now() };
      active.messages = [...active.messages, msg].slice(-msgCap);
      active.updatedAt = msg.at;
      if (role === "user" && active.title === DEFAULT_TITLE) {
        active.title = cleanTitle(content, DEFAULT_TITLE);
      }
      writeState(state);
      return { threadId: active.id, title: active.title, message: msg };
    },
    rename(id, newTitle) {
      const state = readState();
      const found = state.threads.find(t => t.id === id);
      if (!found) return false;
      found.title = cleanTitle(newTitle, found.title);
      found.updatedAt = Date.now();
      writeState(state);
      return true;
    },
    togglePin(id) {
      const state = readState();
      const found = state.threads.find(t => t.id === id);
      if (!found) return null;
      found.pinned = !found.pinned;
      writeState(state);
      return found.pinned;
    },
    exportMarkdown(id) {
      const state = readState();
      const found = state.threads.find(t => t.id === id);
      if (!found) return "";
      const header = `# ${found.title}\n\n`;
      const body = found.messages
        .map(m => `**${m.role === "user" ? "You" : "ULTRON"}:**\n${m.content}`)
        .join("\n\n---\n\n");
      return header + (body || "_No messages yet._") + "\n";
    },
    remove(id) {
      const state = readState();
      const nextThreads = state.threads.filter(t => t.id !== id);
      if (nextThreads.length === state.threads.length) return false;
      if (nextThreads.length === 0) {
        const now = Date.now();
        const fresh = { id: makeThreadId(), title: DEFAULT_TITLE, createdAt: now, updatedAt: now, messages: [] };
        writeState({ activeId: fresh.id, threads: [fresh] });
      } else {
        const nextActive = state.activeId === id ? nextThreads[0].id : state.activeId;
        writeState({ activeId: nextActive, threads: nextThreads });
      }
      return true;
    },
    clearAll() {
      const now = Date.now();
      const fresh = { id: makeThreadId(), title: DEFAULT_TITLE, createdAt: now, updatedAt: now, messages: [] };
      writeState({ activeId: fresh.id, threads: [fresh] });
      return fresh;
    }
  });
}
