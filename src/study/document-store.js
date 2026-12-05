const DB_NAME = "oracle-study-documents";
const DB_VERSION = 1;
const STORE_NAME = "documents";
const MAX_RECORDS = 25;
const MAX_TEXT_CHARS = 5 * 1024 * 1024;

function cleanCount(value) {
  return Math.max(0, Math.min(1000, Math.floor(Number(value) || 0)));
}

function publicMetadata(record) {
  return Object.freeze({
    id: record.id,
    name: record.name,
    pageCount: record.pageCount,
    pagesExtracted: record.pagesExtracted,
    complete: record.complete,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  });
}

export function createDocumentStore({
  indexedDB = globalThis.indexedDB,
  now = () => Date.now(),
  maxRecords = MAX_RECORDS,
  maxTextChars = MAX_TEXT_CHARS
} = {}) {
  const recordLimit = Math.max(1, Math.min(MAX_RECORDS, Math.floor(Number(maxRecords) || MAX_RECORDS)));
  const textLimit = Math.max(1, Math.min(MAX_TEXT_CHARS, Math.floor(Number(maxTextChars) || MAX_TEXT_CHARS)));
  let databasePromise = null;

  function open() {
    if (databasePromise) return databasePromise;
    if (!indexedDB || typeof indexedDB.open !== "function") {
      return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
    }
    databasePromise = new Promise((resolve, reject) => {
      let request;
      try { request = indexedDB.open(DB_NAME, DB_VERSION); }
      catch (error) { databasePromise = null; reject(error); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        databasePromise = null;
        reject(request.error || new Error("Could not open the local document database."));
      };
      request.onblocked = () => {
        databasePromise = null;
        reject(new Error("The local document database is blocked by another tab."));
      };
    });
    return databasePromise;
  }

  async function transact(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      let result;
      let tx;
      try {
        tx = db.transaction(STORE_NAME, mode);
        const request = action(tx.objectStore(STORE_NAME));
        if (request) {
          request.onsuccess = () => { result = request.result; };
          request.onerror = () => reject(request.error || new Error("Local document request failed."));
        }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || new Error("Local document transaction failed."));
        tx.onabort = () => reject(tx.error || new Error("Local document transaction was aborted."));
      } catch (error) { reject(error); }
    });
  }

  async function save(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new TypeError("A document record is required.");
    }
    const id = typeof input.id === "string" ? input.id.trim() : "";
    const name = typeof input.name === "string" ? input.name.trim().slice(0, 180) : "";
    const text = typeof input.text === "string" ? input.text : null;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(id) || !name || text === null) {
      throw new TypeError("Document id, name and extracted text are required.");
    }
    if (text.length > textLimit) throw new RangeError("Extracted text exceeds the local 5 MB safety limit.");
    const rows = await transact("readonly", store => store.getAll());
    const previous = (rows || []).find(row => row.id === id);
    if (!previous && rows.length >= recordLimit) {
      throw new RangeError("The local document library is full. Delete a saved document before adding another.");
    }
    const timestamp = Number(now());
    if (!Number.isFinite(timestamp) || timestamp < 0) throw new Error("Local document clock is unavailable.");
    const record = {
      id, name, text,
      pageCount: cleanCount(input.pageCount),
      pagesExtracted: Math.min(cleanCount(input.pagesExtracted), cleanCount(input.pageCount)),
      complete: input.complete !== false,
      createdAt: previous?.createdAt ?? timestamp,
      updatedAt: Math.max(previous?.updatedAt || 0, timestamp)
    };
    await transact("readwrite", store => store.put(record));
    return publicMetadata(record);
  }

  async function get(id) {
    if (typeof id !== "string" || !id.trim()) return null;
    const record = await transact("readonly", store => store.get(id));
    return record ? Object.freeze({ ...record }) : null;
  }

  async function list() {
    const rows = await transact("readonly", store => store.getAll());
    return (rows || [])
      .map(publicMetadata)
      .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
  }

  async function remove(id) {
    if (typeof id !== "string" || !id.trim()) return false;
    const existing = await transact("readonly", store => store.get(id));
    if (!existing) return false;
    await transact("readwrite", store => store.delete(id));
    return true;
  }

  return Object.freeze({ save, get, list, remove, maxRecords: recordLimit, maxTextChars: textLimit });
}
