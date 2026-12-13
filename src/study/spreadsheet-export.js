const MAX_TABLES = 25;
const MAX_ROWS = 50000;
const MAX_COLUMNS = 256;
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const asText = value => value === null || value === undefined ? "" : String(value);

function validateTables(tables) {
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new TypeError("Choose a saved document that contains tables first.");
  }
  if (tables.length > MAX_TABLES) {
    throw new RangeError("A maximum of " + MAX_TABLES + " tables can be exported at once.");
  }
  return tables.map((table, index) => {
    const rows = Array.isArray(table?.rows) ? table.rows : [];
    if (rows.length > MAX_ROWS) {
      throw new RangeError("Table " + (index + 1) + " exceeds the " + MAX_ROWS + " row export limit.");
    }
    const normalizedRows = rows.map(row => Array.isArray(row) ? row.map(asText) : []);
    const width = normalizedRows.reduce((max, row) => Math.max(max, row.length), 0);
    if (width > MAX_COLUMNS) {
      throw new RangeError("Table " + (index + 1) + " exceeds the " + MAX_COLUMNS + " column export limit.");
    }
    return {
      sheetName: asText(table?.sheetName || table?.name || "Table " + (index + 1)),
      rows: normalizedRows
    };
  });
}

function safeSheetName(value) {
  const name = asText(value)
    .replace(/[\\/?*:[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^'+|'+$/g, "")
    .slice(0, 31);
  return name || "Table";
}

function uniqueNames(tables, sanitizer) {
  const used = new Set();
  return tables.map((table, index) => {
    const base = sanitizer(table.sheetName || "Table " + (index + 1));
    let name = base;
    let suffixNumber = 2;
    while (used.has(name.toLocaleLowerCase("en-US"))) {
      const suffix = " " + suffixNumber++;
      name = base.slice(0, Math.max(1, 31 - suffix.length)) + suffix;
    }
    used.add(name.toLocaleLowerCase("en-US"));
    return name;
  });
}

function safeCsvFilename(value) {
  const name = asText(value)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/[. ]+$/g, "")
    .replace(/\s+/g, "-")
    .trim()
    .slice(0, 100);
  return (name || "Table") + ".csv";
}

function csvCell(value) {
  const cell = asText(value);
  // Spreadsheet applications may ignore leading whitespace/control characters
  // before interpreting a formula. Neutralize the cell from its first byte.
  const formulaLike = /^[\s\u0000-\u001f\u007f\ufeff]*[=+@-]/u.test(cell);
  const safe = formulaLike ? "'" + cell : cell;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function createCsvExports(tables) {
  const normalized = validateTables(tables);
  const used = new Set();
  return normalized.map((table, index) => {
    const base = safeCsvFilename(table.sheetName || "Table " + (index + 1)).replace(/\.csv$/i, "");
    let filename = base + ".csv";
    let suffix = 2;
    while (used.has(filename.toLowerCase())) filename = base + "-" + suffix++ + ".csv";
    used.add(filename.toLowerCase());
    return {
      filename,
      content: "\ufeff" + table.rows.map(row => row.map(csvCell).join(",")).join("\r\n")
    };
  });
}

function xmlSafeText(value) {
  let valid = "";
  for (const character of asText(value)) {
    const point = character.codePointAt(0);
    if (point === 0x9 || point === 0xa || point === 0xd ||
        (point >= 0x20 && point <= 0xd7ff) ||
        (point >= 0xe000 && point <= 0xfffd) ||
        (point >= 0x10000 && point <= 0x10ffff)) {
      valid += character;
    }
  }
  return valid;
}

export function escapeXml(value) {
  return xmlSafeText(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const xml = escapeXml;

function columnName(index) {
  let number = index + 1;
  let result = "";
  while (number) {
    const remainder = (number - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    number = Math.floor((number - 1) / 26);
  }
  return result;
}

function worksheetXml(rows) {
  const body = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      const reference = columnName(columnIndex) + (rowIndex + 1);
      return '<c r="' + reference + '" t="inlineStr"><is><t xml:space="preserve">' +
        xml(value) + "</t></is></c>";
    }).join("");
    return '<row r="' + (rowIndex + 1) + '">' + cells + "</row>";
  }).join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    "<sheetData>" + body + "</sheetData></worksheet>";
}

export async function buildXlsxBlob(tables, JSZipImpl = StoredZip) {
  if (typeof JSZipImpl !== "function") {
    throw new TypeError("The local spreadsheet export library is unavailable.");
  }
  const normalized = validateTables(tables);
  const names = uniqueNames(normalized, safeSheetName);
  const zip = new JSZipImpl();
  const types = [
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    ...normalized.map((_, index) => '<Override PartName="/xl/worksheets/sheet' + (index + 1) +
      '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'),
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
  ];
  zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + types.join("") + "</Types>");
  zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    "</Relationships>");
  const sheets = names.map((name, index) => '<sheet name="' + xml(name) + '" sheetId="' +
    (index + 1) + '" r:id="rId' + (index + 1) + '"/>').join("");
  zip.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    "<sheets>" + sheets + "</sheets></workbook>");
  const relationships = normalized.map((_, index) => '<Relationship Id="rId' + (index + 1) +
    '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
    'Target="worksheets/sheet' + (index + 1) + '.xml"/>').join("");
  zip.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    relationships + "</Relationships>");
  normalized.forEach((table, index) => {
    zip.file("xl/worksheets/sheet" + (index + 1) + ".xml", worksheetXml(table.rows));
  });
  return zip.generateAsync({ type: "blob", mimeType: XLSX_MIME });
}

export class StoredZip {
  constructor() { this.entries = []; }
  file(name, content) { this.entries.push({ name, content: String(content) }); }
  async generateAsync(options = {}) {
    const encoder = new TextEncoder();
    const crc32 = bytes => {
      let crc = -1;
      for (const byte of bytes) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
      return (crc ^ -1) >>> 0;
    };
    const locals = [], centrals = [];
    let offset = 0;
    for (const entry of this.entries) {
      const name = encoder.encode(entry.name), data = encoder.encode(entry.content), crc = crc32(data);
      const local = new Uint8Array(30 + name.length + data.length), lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true);
      local.set(name, 30); local.set(data, 30 + name.length); locals.push(local);
      const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); central.set(name, 46);
      centrals.push(central); offset += local.length;
    }
    const centralSize = centrals.reduce((n, part) => n + part.length, 0);
    const end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, centrals.length, true);
    ev.setUint16(10, centrals.length, true); ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    return new Blob([...locals, ...centrals, end], { type: options.mimeType || "application/zip" });
  }
}
