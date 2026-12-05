import { parseOfficeXml } from "./office-xml.js";

const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const MAX_ARCHIVE_ENTRIES = 10_000;
const MAX_SHEETS = 100;
const MAX_ROWS = 10_000;
const MAX_COLUMNS = 256;
const MAX_XML_PART_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_XML_BYTES = 50 * 1024 * 1024;
const MAX_CELLS = 500_000;
const MAX_TEXT_CHARS = 5 * 1024 * 1024;

function localName(node) {
  return node?.localName || String(node?.nodeName || "").split(":").pop();
}

function requiredEntrySize(entry, label) {
  const size = Number(entry?._data?.uncompressedSize);
  if (!Number.isSafeInteger(size) || size < 0) {
    throw new TypeError(label + " has unreadable archive size metadata.");
  }
  if (size > MAX_XML_PART_BYTES) {
    throw new RangeError(label + " exceeds the 20 MB XML-part limit.");
  }
  return size;
}

function resolveWorksheetTarget(value) {
  const target = String(value || "").trim();
  if (!target || target.includes("\\") || target.includes("?") || target.includes("#") ||
      /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) {
    throw new TypeError("The workbook contains an unsupported worksheet relationship.");
  }
  const raw = target.startsWith("/") ? target.slice(1) : "xl/" + target;
  const parts = raw.split("/");
  if (parts.some(part => !part || part === "." || part === "..")) {
    throw new TypeError("The workbook contains an unsafe worksheet path.");
  }
  const normalized = parts.join("/");
  if (!normalized.startsWith("xl/worksheets/") || !normalized.toLowerCase().endsWith(".xml")) {
    throw new TypeError("The workbook worksheet relationship points outside the worksheets folder.");
  }
  return normalized;
}

function relationshipMap(document) {
  if (localName(document.documentElement) !== "Relationships") {
    throw new TypeError("The workbook relationships part is invalid.");
  }
  const result = new Map();
  for (const relation of Array.from(document.getElementsByTagNameNS(PKG_REL_NS, "Relationship"))) {
    const id = relation.getAttribute("Id");
    const type = relation.getAttribute("Type");
    const mode = relation.getAttribute("TargetMode");
    if (!id || result.has(id)) throw new TypeError("The workbook contains duplicate or missing relationship IDs.");
    if (mode === "External") continue;
    if (typeof type !== "string" || !type.endsWith("/worksheet")) continue;
    result.set(id, resolveWorksheetTarget(relation.getAttribute("Target")));
  }
  return result;
}

function parseColumn(reference) {
  const match = String(reference || "").match(/^([A-Z]+)([1-9][0-9]*)?$/i);
  if (!match) return null;
  let column = 0;
  for (const character of match[1].toUpperCase()) {
    column = column * 26 + character.charCodeAt(0) - 64;
  }
  return { column: column - 1, row: match[2] ? Number(match[2]) : null };
}

function textFromNodes(node, name) {
  return Array.from(node.getElementsByTagNameNS(MAIN_NS, name))
    .map(item => item.textContent || "").join("");
}

async function readXml(entry, label, state, DOMParserImpl) {
  const size = requiredEntrySize(entry, label);
  state.totalXmlBytes += size;
  if (state.totalXmlBytes > MAX_TOTAL_XML_BYTES) {
    throw new RangeError("The workbook exceeds the 50 MB aggregate XML limit.");
  }
  const xml = await entry.async("string");
  if (typeof xml !== "string" || xml.length > MAX_XML_PART_BYTES) {
    throw new RangeError(label + " exceeds the XML text limit.");
  }
  return parseOfficeXml(xml, DOMParserImpl, label);
}

function readSharedStrings(document) {
  if (localName(document.documentElement) !== "sst") {
    throw new TypeError("The workbook shared-strings part is invalid.");
  }
  const items = Array.from(document.getElementsByTagNameNS(MAIN_NS, "si"));
  if (items.length > MAX_CELLS) throw new RangeError("The workbook has too many shared strings.");
  let chars = 0;
  const values = items.map(item => {
    const value = textFromNodes(item, "t");
    chars += value.length;
    if (chars > MAX_TEXT_CHARS) throw new RangeError("Workbook shared strings exceed the 5 MB text limit.");
    return value;
  });
  return values;
}

function parseWorksheet(document, {
  sheetName,
  sharedStrings,
  state,
  maxRows,
  maxColumns
}) {
  if (localName(document.documentElement) !== "worksheet") {
    throw new TypeError("Worksheet " + sheetName + " has an invalid XML root.");
  }
  const sheetData = document.getElementsByTagNameNS(MAIN_NS, "sheetData")[0];
  if (!sheetData) return { sheetName, rows: [], rowCount: 0, columnCount: 0, formulaCellCount: 0 };

  const rowNodes = Array.from(sheetData.getElementsByTagNameNS(MAIN_NS, "row"));
  if (rowNodes.length > maxRows) throw new RangeError("Worksheet " + sheetName + " exceeds the row limit.");
  const rows = [];
  const seenRows = new Set();
  let columnCount = 0;
  let formulaCellCount = 0;
  let textChars = 0;

  for (let rowIndex = 0; rowIndex < rowNodes.length; rowIndex += 1) {
    const rowNode = rowNodes[rowIndex];
    const cells = Array.from(rowNode.getElementsByTagNameNS(MAIN_NS, "c"));
    const explicitRow = rowNode.getAttribute("r");
    const firstCellRow = cells.map(cell => parseColumn(cell.getAttribute("r"))?.row).find(Boolean);
    const rowNumber = explicitRow ? Number(explicitRow) : firstCellRow || rowIndex + 1;
    if (!Number.isSafeInteger(rowNumber) || rowNumber < 1 || rowNumber > maxRows || seenRows.has(rowNumber)) {
      throw new TypeError("Worksheet " + sheetName + " contains an invalid or duplicate row number.");
    }
    seenRows.add(rowNumber);
    const row = [];
    let sequentialColumn = 0;
    for (const cell of cells) {
      const rawReference = cell.getAttribute("r");
      const reference = parseColumn(rawReference);
      if (rawReference && !reference) throw new TypeError("Worksheet " + sheetName + " contains an invalid cell reference.");
      const column = reference?.column ?? sequentialColumn;
      if (column < 0 || column >= maxColumns || (reference?.row && reference.row !== rowNumber)) {
        throw new RangeError("Worksheet " + sheetName + " contains a cell outside supported dimensions.");
      }
      sequentialColumn = column + 1;
      state.cells += 1;
      if (state.cells > MAX_CELLS) throw new RangeError("Workbook exceeds the 500,000 cell limit.");

      const type = cell.getAttribute("t");
      const valueNode = cell.getElementsByTagNameNS(MAIN_NS, "v")[0];
      const raw = valueNode?.textContent ?? "";
      let value = raw;
      if (type === "s") {
        const index = Number(raw);
        if (!Number.isSafeInteger(index) || index < 0 || index >= sharedStrings.length) {
          throw new TypeError("Worksheet " + sheetName + " references an invalid shared string.");
        }
        value = sharedStrings[index];
      } else if (type === "inlineStr") {
        value = textFromNodes(cell, "t");
      } else if (type === "b") {
        if (raw !== "0" && raw !== "1") throw new TypeError("Worksheet " + sheetName + " contains an invalid boolean cell.");
        value = raw === "1" ? "TRUE" : "FALSE";
      }
      // Formula cells are never evaluated. Only the workbook's cached <v> value is read.
      if (cell.getElementsByTagNameNS(MAIN_NS, "f").length) formulaCellCount += 1;
      value = String(value ?? "");
      textChars += value.length;
      if (textChars > MAX_TEXT_CHARS) throw new RangeError("Workbook extracted text exceeds the 5 MB limit.");
      while (row.length <= column) row.push("");
      row[column] = value;
      columnCount = Math.max(columnCount, column + 1);
    }
    while (rows.length < rowNumber) rows.push([]);
    rows[rowNumber - 1] = row;
  }

  return {
    sheetName,
    rows,
    rowCount: rows.length,
    columnCount,
    formulaCellCount
  };
}

function safeSheetName(value, fallback) {
  const name = String(value || fallback)
    .replace(/[\\/?*:[\]]/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return name || fallback;
}

function tableText(tables) {
  return tables.map(table =>
    "[Sheet: " + table.sheetName + "]\n" +
    table.rows.map(row => row.map(value => String(value ?? "")).join("\t")).join("\n")
  ).join("\n\n");
}

export async function readXlsxArchive(archive, {
  DOMParserImpl = globalThis.DOMParser,
  maxSheets = MAX_SHEETS,
  maxRows = MAX_ROWS,
  maxColumns = MAX_COLUMNS
} = {}) {
  if (!archive?.files || typeof archive.file !== "function") {
    throw new TypeError("A readable XLSX archive is required.");
  }
  if (typeof DOMParserImpl !== "function") {
    throw new Error("An XML parser is unavailable in this browser.");
  }
  const entryNames = Object.keys(archive.files);
  if (entryNames.length > MAX_ARCHIVE_ENTRIES) {
    throw new RangeError("The XLSX archive contains too many entries.");
  }
  const sheetLimit = Math.max(1, Math.min(MAX_SHEETS, Math.floor(Number(maxSheets) || MAX_SHEETS)));
  const rowLimit = Math.max(1, Math.min(MAX_ROWS, Math.floor(Number(maxRows) || MAX_ROWS)));
  const columnLimit = Math.max(1, Math.min(MAX_COLUMNS, Math.floor(Number(maxColumns) || MAX_COLUMNS)));
  const workbookEntry = archive.file("xl/workbook.xml");
  const relsEntry = archive.file("xl/_rels/workbook.xml.rels");
  if (!workbookEntry || !relsEntry) throw new TypeError("The XLSX workbook structure is incomplete.");

  const state = { totalXmlBytes: 0, cells: 0 };
  const workbook = await readXml(workbookEntry, "Workbook metadata", state, DOMParserImpl);
  const relationships = await readXml(relsEntry, "Workbook relationships", state, DOMParserImpl);
  if (localName(workbook.documentElement) !== "workbook") {
    throw new TypeError("The XLSX workbook metadata is invalid.");
  }
  const relationTargets = relationshipMap(relationships);
  const sheetNodes = Array.from(workbook.getElementsByTagNameNS(MAIN_NS, "sheet"));
  if (!sheetNodes.length) throw new TypeError("The XLSX workbook contains no sheets.");
  if (sheetNodes.length > sheetLimit) throw new RangeError("The XLSX workbook exceeds the " + sheetLimit + " sheet limit.");

  let sharedStrings = [];
  const sharedEntry = archive.file("xl/sharedStrings.xml");
  if (sharedEntry) {
    const shared = await readXml(sharedEntry, "Shared strings", state, DOMParserImpl);
    sharedStrings = readSharedStrings(shared);
  }

  const tables = [];
  const usedNames = new Set();
  for (let index = 0; index < sheetNodes.length; index += 1) {
    const sheet = sheetNodes[index];
    const relationId = sheet.getAttributeNS(REL_NS, "id") || sheet.getAttribute("r:id");
    const target = relationTargets.get(relationId);
    if (!target) throw new TypeError("A workbook sheet has no safe internal worksheet relationship.");
    const entry = archive.file(target);
    if (!entry) throw new TypeError("A workbook worksheet part is missing.");
    const sheetXml = await readXml(entry, "Worksheet " + (index + 1), state, DOMParserImpl);
    let name = safeSheetName(sheet.getAttribute("name"), "Sheet " + (index + 1));
    const base = name;
    let suffix = 2;
    while (usedNames.has(name.toLocaleLowerCase("en-US"))) {
      const ending = " " + suffix++;
      name = base.slice(0, Math.max(1, 120 - ending.length)) + ending;
    }
    usedNames.add(name.toLocaleLowerCase("en-US"));
    tables.push(parseWorksheet(sheetXml, {
      sheetName: name,
      sharedStrings,
      state,
      maxRows: rowLimit,
      maxColumns: columnLimit
    }));
  }

  const text = tableText(tables);
  if (text.length > MAX_TEXT_CHARS) throw new RangeError("Workbook extracted text exceeds the 5 MB limit.");
  return Object.freeze({
    tables: Object.freeze(tables.map(table => Object.freeze({
      ...table,
      rows: Object.freeze(table.rows.map(row => Object.freeze([...row])))
    }))),
    text,
    sheetCount: tables.length,
    rowCount: tables.reduce((sum, table) => sum + table.rowCount, 0),
    cellCount: state.cells,
    totalXmlBytes: state.totalXmlBytes,
    formulaCellCount: tables.reduce((sum, table) => sum + table.formulaCellCount, 0)
  });
}
