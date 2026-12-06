const DB_NAME = "oracle-approved-folders";
const DB_VERSION = 1;
const STORE = "folders";
const MAX_FOLDERS = 12;
const DEFAULT_MAX_DEPTH = 5;
const DEFAULT_MAX_FILES = 200;
const DEFAULT_MAX_FILE_BYTES = 512 * 1024;
const DEFAULT_MAX_MATCHES = 30;
const TEXT_FILE_PATTERN = /\.(?:txt|md|markdown|csv|tsv|json|log|js|mjs|ts|html|css)$/i;

function cleanLabel(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 120) || "Approved folder";
}

function openFoldersDb(indexedDB) {
  if (!indexedDB || typeof indexedDB.open !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function ensureReadPermission(handle) {
  if (!handle) return false;
  if (typeof handle.queryPermission === "function") {
    const status = await handle.queryPermission({ mode: "read" });
    if (status === "granted") return true;
    if (typeof handle.requestPermission === "function") {
      return (await handle.requestPermission({ mode: "read" })) === "granted";
    }
    return false;
  }
  return true;
}

/**
 * Local-only read-only manager and bounded search for user-approved folders
 * via the browser File System Access API.
 */
export function createApprovedFolderManager({
  indexedDB = globalThis.indexedDB,
  now = () => Date.now(),
  maxFolders = MAX_FOLDERS
} = {}) {
  const inMemory = new Map();
  let hydrated = false;

  async function hydrate() {
    if (hydrated) return;
    hydrated = true;
    const db = await openFoldersDb(indexedDB);
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => {
          for (const row of req.result || []) {
            if (row?.id && row?.handle && !inMemory.has(row.id)) {
              inMemory.set(row.id, { id: row.id, name: cleanLabel(row.name), addedAt: Number(row.addedAt) || 0, handle: row.handle });
            }
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      } finally {
        try { db.close?.(); } catch {}
      }
    });
  }

  async function persistRecord(record) {
    const db = await openFoldersDb(indexedDB);
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      } finally {
        try { db.close?.(); } catch {}
      }
    });
  }

  async function deleteRecord(id) {
    const db = await openFoldersDb(indexedDB);
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      } finally {
        try { db.close?.(); } catch {}
      }
    });
  }

  async function listFolders() {
    await hydrate();
    return Object.freeze([...inMemory.values()]
      .sort((a, b) => b.addedAt - a.addedAt)
      .map(({ id, name, addedAt }) => Object.freeze({ id, name, addedAt })));
  }

  async function addHandle(handle) {
    await hydrate();
    if (!handle || typeof handle.values !== "function") {
      throw new TypeError("A readable directory handle is required.");
    }
    if (inMemory.size >= maxFolders) {
      throw new RangeError(`At most ${maxFolders} approved folders can be saved at once. Revoke one first.`);
    }
    const granted = await ensureReadPermission(handle);
    if (!granted) {
      throw new Error("Folder read permission was denied.");
    }
    const id = "folder-" + now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
    const record = { id, name: cleanLabel(handle.name), addedAt: now(), handle };
    inMemory.set(id, record);
    await persistRecord(record);
    return Object.freeze({ id: record.id, name: record.name, addedAt: record.addedAt });
  }

  async function requestFolder({ showDirectoryPicker = globalThis.showDirectoryPicker } = {}) {
    if (typeof showDirectoryPicker !== "function") {
      throw new Error("Approved folder access requires a browser supporting showDirectoryPicker.");
    }
    const handle = await showDirectoryPicker({ mode: "read" });
    return addHandle(handle);
  }

  async function revokeFolder(id) {
    await hydrate();
    const removed = inMemory.delete(id);
    if (removed) await deleteRecord(id);
    return removed;
  }

  async function revokeAll({ confirmed = false } = {}) {
    if (confirmed !== true) return false;
    await hydrate();
    const ids = [...inMemory.keys()];
    inMemory.clear();
    for (const id of ids) await deleteRecord(id);
    return true;
  }

  async function search(query, {
    maxDepth = DEFAULT_MAX_DEPTH,
    maxFiles = DEFAULT_MAX_FILES,
    maxFileBytes = DEFAULT_MAX_FILE_BYTES,
    maxMatches = DEFAULT_MAX_MATCHES
  } = {}) {
    await hydrate();
    const needle = String(query ?? "").trim().toLowerCase();
    if (needle.length < 2) {
      throw new TypeError("Enter at least 2 characters to search approved folders.");
    }

    const matches = [];
    const skippedFolders = [];
    let filesScanned = 0;
    let limitReached = false;

    async function walkDir(dirHandle, folderName, prefix, depth) {
      if (depth > maxDepth || filesScanned >= maxFiles || matches.length >= maxMatches) {
        limitReached = true;
        return;
      }
      for await (const entry of dirHandle.values()) {
        if (filesScanned >= maxFiles || matches.length >= maxMatches) {
          limitReached = true;
          return;
        }
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.kind === "directory") {
          await walkDir(entry, folderName, rel, depth + 1);
          continue;
        }
        if (entry.kind !== "file") continue;
        filesScanned += 1;
        if (entry.name.toLowerCase().includes(needle)) {
          matches.push(Object.freeze({
            folderName,
            relativePath: rel,
            matchType: "filename",
            snippet: entry.name
          }));
          continue;
        }
        if (!TEXT_FILE_PATTERN.test(entry.name) || typeof entry.getFile !== "function") continue;
        try {
          const file = await entry.getFile();
          if (!file || file.size > maxFileBytes) continue;
          const text = await file.text();
          const idx = text.toLowerCase().indexOf(needle);
          if (idx !== -1) {
            const start = Math.max(0, idx - 35);
            const end = Math.min(text.length, idx + needle.length + 75);
            const snippet = text.slice(start, end).replace(/\s+/g, " ").trim();
            matches.push(Object.freeze({
              folderName,
              relativePath: rel,
              matchType: "content",
              snippet
            }));
          }
        } catch {
          /* Skip unreadable files without crashing the search. */
        }
      }
    }

    for (const record of inMemory.values()) {
      let permitted = false;
      try {
        if (typeof record.handle.queryPermission === "function") {
          permitted = (await record.handle.queryPermission({ mode: "read" })) === "granted";
        } else {
          permitted = true;
        }
      } catch {
        permitted = false;
      }
      if (!permitted) {
        skippedFolders.push(record.name);
        continue;
      }
      await walkDir(record.handle, record.name, "", 1);
    }

    return Object.freeze({
      matches: Object.freeze(matches),
      filesScanned,
      limitReached,
      skippedFolders: Object.freeze(skippedFolders)
    });
  }

  return Object.freeze({
    listFolders,
    addHandle,
    requestFolder,
    revokeFolder,
    revokeAll,
    search
  });
}
