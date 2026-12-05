const DB_NAME = "oracle-study-documents";
const DB_VERSION = 1;
const STORE = "documents";
const MAX_DOCUMENTS = 25;
const MAX_TEXT_CHARS = 5 * 1024 * 1024;
const MAX_PAGES = 100_000;
const MAX_EXTRACTED_PAGES = 300;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/i;
const INPUT_KEYS = new Set(["id", "name", "text", "pageCount", "pagesExtracted", "complete"]);

function metadata(record) {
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

function cleanName(value) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[\\/]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120)
    : "";
}

export function createDocumentStore(options = {}) {
  const now = options.now ?? (() => Date.now());
  const maxDocuments = options.maxDocuments ?? MAX_DOCUMENTS;
  let indexedDB = options.indexedDB;
  if (indexedDB === undefined) {
    try { indexedDB = globalThis.indexedDB; } catch { indexedDB = null; }
  }
  if (typeof now !== "function") throw new TypeError("Document-store clock must be a function.");
  const numericLimit = Number(maxDocuments);
  const limit = Number.isFinite(numericLimit) ? Math.max(1, Math.min(MAX_DOCUMENTS, Math.floor(numericLimit))) : MAX_DOCUMENTS;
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
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          databasePromise = null;
        };
        resolve(db);
      };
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

  async function run(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      let result;
      let tx;
      try {
        tx = db.transaction(STORE, mode);
        const request = action(tx.objectStore(STORE));
        if (request) {
          request.onsuccess = () => { result = request.result; };
          request.onerror = () => reject(request.error || new Error("Document storage request failed."));
        }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || new Error("Document storage transaction failed."));
        tx.onabort = () => reject(tx.error || new Error("Document storage transaction was aborted."));
      } catch (error) {
        reject(error);
      }
    });
  }

  function timestamp() {
    let value;
    try { value = Number(now()); } catch { return null; }
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  async function get(id) {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) return null;
    const value = await run("readonly", store => store.get(id));
    return value ? Object.freeze({ ...value }) : null;
  }

  async function list() {
    const rows = await run("readonly", store => store.getAll());
    return Object.freeze((rows || [])
      .map(metadata)
      .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt));
  }

  async function save(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => !INPUT_KEYS.has(key))) {
      throw new TypeError("Only document id, name, extracted text and page metadata can be saved.");
    }
    const id = typeof input.id === "string" ? input.id.trim() : "";
    const name = cleanName(input.name);
    const text = typeof input.text === "string" ? input.text : null;
    if (!ID_PATTERN.test(id) || !name || text === null) {
      throw new TypeError("A valid document id, name and extracted text are required.");
    }
    if (text.length > MAX_TEXT_CHARS) throw new RangeError("Extracted document text exceeds the 5 MB local limit.");
    const pageCount = Number(input.pageCount ?? 0);
    const pagesExtracted = Number(input.pagesExtracted ?? pageCount);
    const complete = input.complete === undefined ? true : input.complete;
    if (!Number.isInteger(pageCount) || pageCount < 0 || pageCount > MAX_PAGES ||
        !Number.isInteger(pagesExtracted) || pagesExtracted < 0 || pagesExtracted > MAX_EXTRACTED_PAGES || pagesExtracted > pageCount ||
        typeof complete !== "boolean" || (complete && pagesExtracted !== pageCount)) {
      throw new TypeError("Document page metadata is invalid.");
    }
    const updatedAt = timestamp();
    if (updatedAt === null) throw new Error("Document-store clock is unavailable.");
    const previous = await get(id);
    if (!previous) {
      const current = await list();
      if (current.length >= limit) throw new RangeError("Local document library is full. Remove a saved document first.");
    }
    const record = {
      id,
      name,
      text,
      pageCount,
      pagesExtracted,
      complete,
      createdAt: previous?.createdAt ?? updatedAt,
      updatedAt
    };
    await run("readwrite", store => store.put(record));
    return metadata(record);
  }

  async function remove(id) {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) return false;
    if (!await get(id)) return false;
    await run("readwrite", store => store.delete(id));
    return true;
  }

  async function clear() {
    await run("readwrite", store => store.clear());
    return true;
  }

  async function health() {
    try {
      await open();
      return Object.freeze({ available: true, count: (await list()).length, maxDocuments: limit });
    } catch {
      return Object.freeze({ available: false, count: 0, maxDocuments: limit });
    }
  }

  return Object.freeze({ save, get, list, remove, clear, health, maxDocuments: limit });
}
