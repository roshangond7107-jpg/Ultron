import { chunkPdfPages } from "./pdf-chunker.js";

const DB_NAME = "oracle-study-documents";
const DB_VERSION = 2;
const STORE = "documents";
const MAX_DOCUMENTS = 25;
const MAX_TEXT_CHARS = 5 * 1024 * 1024;
const MAX_PAGES = 100_000;
const MAX_EXTRACTED_PAGES = 300;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/i;
const INPUT_KEYS = new Set(["id", "name", "fileType", "text", "pages", "pageCount", "pagesExtracted", "complete"]);
const FILE_TYPES = new Set(["pdf", "docx", "pptx"]);
function cleanFileType(value) { return FILE_TYPES.has(value) ? value : "pdf"; }

function cleanName(value) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[\\/]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120)
    : "";
}

function normalizePages(value) {
  if (!Array.isArray(value) || value.length > MAX_EXTRACTED_PAGES) {
    throw new TypeError("Extracted page records are invalid.");
  }
  const seen = new Set();
  let previous = 0;
  let totalChars = 0;
  const pages = value.map(page => {
    if (!page || typeof page !== "object" || Array.isArray(page) ||
        Object.keys(page).some(key => key !== "pageNumber" && key !== "text")) {
      throw new TypeError("Each extracted page must contain only its page number and text.");
    }
    const pageNumber = Number(page.pageNumber);
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > MAX_PAGES ||
        seen.has(pageNumber) || pageNumber <= previous || typeof page.text !== "string") {
      throw new TypeError("Extracted page numbers and text must be valid and ordered.");
    }
    seen.add(pageNumber);
    previous = pageNumber;
    totalChars += page.text.length;
    return Object.freeze({ pageNumber, text: page.text });
  });
  if (totalChars > MAX_TEXT_CHARS) throw new RangeError("Extracted document text exceeds the 5 MB local limit.");
  return pages;
}

function pagesFromLegacyText(text) {
  const source = typeof text === "string" ? text : "";
  const marker = /(?:^|\n)\[Page (\d+)\]\n/g;
  const matches = [];
  let match;
  while ((match = marker.exec(source))) {
    matches.push({
      pageNumber: Number(match[1]),
      start: marker.lastIndex,
      index: match.index
    });
  }
  if (!matches.length) return source ? [{ pageNumber: 1, text: source }] : [];
  return matches.map((item, index) => ({
    pageNumber: item.pageNumber,
    text: source.slice(item.start, matches[index + 1]?.index ?? source.length)
  }));
}

function formatPages(pages) {
  return pages.map(page => `[Page ${page.pageNumber}]\n${page.text}`).join("\n");
}

function metadata(record) {
  return Object.freeze({
    schemaVersion: 2,
    fileType: cleanFileType(record.fileType),
    id: record.id,
    name: record.name,
    pageCount: record.pageCount,
    pagesExtracted: record.pagesExtracted,
    chunkCount: record.chunkCount,
    complete: record.complete,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  });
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
      try {
        const tx = db.transaction(STORE, mode);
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
    let value = await run("readonly", store => store.get(id));
    if (!value) return null;

    if (value.schemaVersion !== 2 || !Array.isArray(value.pages)) {
      let pages;
      try { pages = normalizePages(pagesFromLegacyText(value.text)); } catch { return null; }
      if (!pages.length) return null;
      const pageCount = Math.max(Number(value.pageCount) || 0, pages.at(-1)?.pageNumber || pages.length);
      const pagesExtracted = pages.length;
      const migrated = {
        schemaVersion: 2,
        id: value.id,
        name: cleanName(value.name),
        pages,
        pageCount,
        pagesExtracted,
        chunkCount: chunkPdfPages(pages, { documentId: value.id }).length,
        complete: value.complete === true && pagesExtracted === pageCount,
        createdAt: Number(value.createdAt) || timestamp(),
        updatedAt: Number(value.updatedAt) || timestamp()
      };
      await run("readwrite", store => store.put(migrated));
      value = migrated;
    }

    let pages;
    try { pages = normalizePages(value.pages); } catch { return null; }
    const text = formatPages(pages);
    return Object.freeze({
      ...value,
      fileType: cleanFileType(value.fileType),
      pages: Object.freeze(pages),
      text
    });
  }

  async function list() {
    const rows = await run("readonly", store => store.getAll());
    return Object.freeze((rows || []).map(record => {
      if (record.schemaVersion === 2 && Array.isArray(record.pages)) return metadata(record);
      return Object.freeze({
        schemaVersion: 1,
        fileType: cleanFileType(record.fileType),
        id: record.id,
        name: cleanName(record.name),
        pageCount: Number(record.pageCount) || 0,
        pagesExtracted: Number(record.pagesExtracted) || 0,
        chunkCount: 0,
        complete: record.complete === true,
        createdAt: Number(record.createdAt) || 0,
        updatedAt: Number(record.updatedAt) || 0
      });
    }).sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt));
  }

  async function save(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => !INPUT_KEYS.has(key))) {
      throw new TypeError("Only document id, name, extracted pages and page metadata can be saved.");
    }
    const id = typeof input.id === "string" ? input.id.trim() : "";
    const name = cleanName(input.name);
    if (!ID_PATTERN.test(id) || !name) throw new TypeError("A valid document id and name are required.");
    const previous = await get(id);
    const fileType = cleanFileType(input.fileType ?? previous?.fileType);
    if (input.fileType !== undefined && !FILE_TYPES.has(input.fileType)) throw new TypeError("Document file type is not supported.");
    const pages = normalizePages(input.pages ?? pagesFromLegacyText(input.text));
    if (!pages.length) throw new TypeError("At least one extracted page is required.");
    const pageCount = Number(input.pageCount ?? pages.at(-1).pageNumber);
    const pagesExtracted = Number(input.pagesExtracted ?? pages.length);
    const complete = input.complete === undefined ? true : input.complete;
    if (!Number.isInteger(pageCount) || pageCount < pages.at(-1).pageNumber || pageCount > MAX_PAGES ||
        !Number.isInteger(pagesExtracted) || pagesExtracted !== pages.length ||
        typeof complete !== "boolean" || (complete && fileType !== "pptx" && pagesExtracted !== pageCount)) {
      throw new TypeError("Document page metadata is invalid.");
    }
    const text = formatPages(pages);
    if (typeof input.text === "string" && input.text.trim() !== text.trim()) {
      throw new TypeError("Extracted text must match the supplied page records.");
    }
    const updatedAt = timestamp();
    if (updatedAt === null) throw new Error("Document-store clock is unavailable.");
    if (!previous) {
      const current = await list();
      if (current.length >= limit) throw new RangeError("Local document library is full. Remove a saved document first.");
    }
    const record = {
      schemaVersion: 2,
      fileType,
      id,
      name,
      pages,
      pageCount,
      pagesExtracted,
      chunkCount: chunkPdfPages(pages, { documentId: id }).length,
      complete,
      createdAt: previous?.createdAt ?? updatedAt,
      updatedAt
    };
    await run("readwrite", store => store.put(record));
    return metadata(record);
  }

  async function getChunks(id, options = {}) {
    const record = await get(id);
    if (!record) return Object.freeze([]);
    return chunkPdfPages(record.pages, { ...options, documentId: record.id });
  }

  async function remove(id) {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) return false;
    const existing = await run("readonly", store => store.get(id));
    if (!existing) return false;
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

  return Object.freeze({ save, get, list, getChunks, remove, clear, health, maxDocuments: limit });
}
