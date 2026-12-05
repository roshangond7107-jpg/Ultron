const KEY = "oracle_study_document_tables_v1";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 50000;
const MAX_COLUMNS = 256;
const MAX_TABLES = 25;
const text = value => String(value ?? "").slice(0, 20000);
const makeId = () => "doc-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);

export function parseDelimitedText(source, delimiter = ",") {
  if (typeof source !== "string") throw new TypeError("Document text must be a string.");
  if (source.length > MAX_FILE_BYTES) throw new RangeError("Document exceeds the 5 MB import limit.");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.length === 0) quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (quoted) throw new TypeError("The CSV file has an unfinished quoted field.");
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  while (rows.length && rows.at(-1).every(value => value === "")) rows.pop();
  if (rows.length > MAX_ROWS) throw new RangeError("Document exceeds the 50,000 row import limit.");
  const width = rows.reduce((n, values) => Math.max(n, values.length), 0);
  if (width > MAX_COLUMNS) throw new RangeError("Document exceeds the 256 column import limit.");
  return rows;
}

export function createDocumentTableStore({ storage = globalThis.localStorage } = {}) {
  const read = () => {
    try {
      const value = JSON.parse(storage?.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  };
  const write = tables => {
    if (!storage?.setItem) throw new Error("Local document storage is unavailable.");
    storage.setItem(KEY, JSON.stringify(tables));
  };
  function addMany(items) {
    if (!Array.isArray(items) || !items.length || items.length > MAX_TABLES) {
      throw new TypeError("Provide one or more valid document tables.");
    }
    const prepared = items.map((input, index) => {
      const rows = input?.rows;
      if (!Array.isArray(rows) || !rows.length) throw new TypeError("Table " + (index + 1) + " contains no rows.");
      if (rows.length > MAX_ROWS || rows.some(row => !Array.isArray(row) || row.length > MAX_COLUMNS)) {
        throw new RangeError("Table " + (index + 1) + " exceeds supported limits.");
      }
      return {
        id: makeId(),
        name: text(input.name).trim().slice(0, 120) || "Imported table " + (index + 1),
        importedAt: Date.now(),
        rows: rows.map(row => row.map(text))
      };
    });
    const tables = read();
    if (tables.length + prepared.length > MAX_TABLES) {
      throw new RangeError("Remove old tables before importing this workbook.");
    }
    write([...tables, ...prepared]);
    return prepared.map(item => ({ ...item, rows: item.rows.map(row => [...row]) }));
  }

  return Object.freeze({
    list: () => read().map(item => ({ ...item, rows: item.rows.map(row => [...row]) })),
    add: (name, rows) => addMany([{ name, rows }])[0],
    addMany,
    remove: id => {
      const tables = read(), next = tables.filter(item => item.id !== id);
      if (next.length === tables.length) return false;
      write(next); return true;
    },
    clear: () => write([])
  });
}
