const encoder = new TextEncoder();
const MAX_CELL_CHARS = 32767;
const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function cleanXmlText(value) {
  return String(value ?? "").replace(XML_INVALID, "").slice(0, MAX_CELL_CHARS);
}

function xmlEscape(value) {
  return cleanXmlText(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function csvSafe(value) {
  const text = cleanXmlText(value);
  return /^[\s\u0000-\u001f\uFEFF]*[=+\-@]/.test(text) ? "'" + text : text;
}

export function buildCsv(rows) {
  if (!Array.isArray(rows)) throw new TypeError("CSV rows must be an array.");
  return rows.map(row => (Array.isArray(row) ? row : [row]).map(value => '"' + csvSafe(value).replace(/"/g, '""') + '"').join(",")).join("\r\n") + (rows.length ? "\r\n" : "");
}

function columnName(index) {
  let value = index + 1, name = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function sheetName(value, used) {
  let name = String(value || "Sheet").replace(/[\\/?*\[\]:]/g, " ").trim().slice(0, 31) || "Sheet";
  const base = name;
  let suffix = 2;
  while (used.has(name.toLowerCase())) {
    const ending = " " + suffix++;
    name = base.slice(0, 31 - ending.length) + ending;
  }
  used.add(name.toLowerCase());
  return name;
}

function worksheetXml(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const sheetRows = safeRows.slice(0, 10001);
  const body = sheetRows.map((row, rowIndex) => {
    const values = Array.isArray(row) ? row : [row];
    const cells = values.map((value, columnIndex) => {
      const reference = columnName(columnIndex) + (rowIndex + 1);
      const text = xmlEscape(value);
      return '<c r="' + reference + '" t="inlineStr"><is><t xml:space="preserve">' + text + '</t></is></c>';
    }).join("");
    return '<row r="' + (rowIndex + 1) + '">' + cells + '</row>';
  }).join("");
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    body + '</sheetData></worksheet>';
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function write16(view, offset, value) { view.setUint16(offset, value, true); }
function write32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }

function zipStore(files) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    write32(lv, 0, 0x04034b50); write16(lv, 4, 20); write16(lv, 6, 0x0800);
    write16(lv, 8, 0); write16(lv, 10, 0); write16(lv, 12, 0x0021);
    write32(lv, 14, crc); write32(lv, 18, data.length); write32(lv, 22, data.length);
    write16(lv, 26, name.length); write16(lv, 28, 0); local.set(name, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    write32(cv, 0, 0x02014b50); write16(cv, 4, 20); write16(cv, 6, 20);
    write16(cv, 8, 0x0800); write16(cv, 10, 0); write16(cv, 12, 0);
    write16(cv, 14, 0x0021); write32(cv, 16, crc); write32(cv, 20, data.length);
    write32(cv, 24, data.length); write16(cv, 28, name.length); write16(cv, 30, 0);
    write16(cv, 32, 0); write16(cv, 34, 0); write16(cv, 36, 0);
    write32(cv, 38, 0); write32(cv, 42, offset); central.set(name, 46);
    centralParts.push(central);
    offset += local.length + data.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  write32(ev, 0, 0x06054b50); write16(ev, 4, 0); write16(ev, 6, 0);
  write16(ev, 8, files.length); write16(ev, 10, files.length);
  write32(ev, 12, centralSize); write32(ev, 16, offset); write16(ev, 20, 0);
  const parts = [...localParts, ...centralParts, end];
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of parts) { output.set(part, cursor); cursor += part.length; }
  return output;
}

export function buildXlsx(sheets) {
  if (!Array.isArray(sheets) || !sheets.length) throw new TypeError("At least one worksheet is required.");
  if (sheets.length > 50) throw new RangeError("A workbook can contain at most 50 worksheets.");
  const used = new Set();
  const normalized = sheets.map((sheet, index) => ({
    name: sheetName(sheet?.name || "Sheet " + (index + 1), used),
    rows: Array.isArray(sheet?.rows) ? sheet.rows : []
  }));
  const overrides = normalized.map((_, index) => '<Override PartName="/xl/worksheets/sheet' + (index + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("");
  const workbookSheets = normalized.map((sheet, index) => '<sheet name="' + xmlEscape(sheet.name) + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>').join("");
  const relationships = normalized.map((_, index) => '<Relationship Id="rId' + (index + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (index + 1) + '.xml"/>').join("");
  const files = [
    { name: "[Content_Types].xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + overrides + '</Types>' },
    { name: "_rels/.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: "xl/workbook.xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + workbookSheets + '</sheets></workbook>' },
    { name: "xl/_rels/workbook.xml.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + relationships + '</Relationships>' },
    ...normalized.map((sheet, index) => ({ name: "xl/worksheets/sheet" + (index + 1) + ".xml", content: worksheetXml(sheet.rows) }))
  ];
  return zipStore(files);
}

function records(method) {
  try { const value = method?.(); return Array.isArray(value) ? value : []; }
  catch { return []; }
}

const iso = value => {
  if (value === null || value === undefined || value === "") return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
};

function table(name, columns, items, map) {
  return { name, rows: [columns, ...items.slice(0, 10000).map(item => map(item))] };
}

export function createStudyExportSheets(study) {
  if (!study) throw new TypeError("A Study Hub workspace is required.");
  return [
    table("Tasks", ["Title", "Priority", "Due", "Status", "Created"], records(study.tasks?.list), x => [x.title, x.priority, iso(x.dueAt), x.done ? "Completed" : "Open", iso(x.createdAt)]),
    table("Notes", ["Title", "Content", "Tags", "Created"], records(study.notes?.list), x => [x.title, x.body, (x.tags || []).join(", "), iso(x.createdAt)]),
    table("Lessons", ["Title", "Content", "Created"], records(study.lessons?.list), x => [x.title, x.content, iso(x.createdAt)]),
    table("Flashcards", ["Question", "Answer", "Topic", "Reviews", "Next review"], records(study.flashcards?.list), x => [x.front, x.back, x.topic, x.reviews, iso(x.dueAt)]),
    table("Mistakes", ["Question", "Reference answer", "Topic", "Reviewed"], records(study.mistakes?.list), x => [x.question, x.correctAnswer, x.topic, x.reviewed ? "Yes" : "No"]),
    table("Exams", ["Exam", "Date"], records(study.exams?.list), x => [x.title, iso(x.date)]),
    table("Quiz history", ["Topic", "Score", "Total", "Percent", "Created"], records(study.quiz?.history), x => [x.topic, x.score, x.total, x.percent, iso(x.createdAt)]),
    table("Study sessions", ["Subject", "Started", "Ended", "Minutes"], records(study.sessions?.list), x => [x.subject, iso(x.startedAt), iso(x.endedAt), x.durationMinutes ?? ""]),
    table("Timetable", ["Class", "Starts", "Ends"], records(study.timetable?.list), x => [x.title, iso(x.startsAt), iso(x.endsAt)]),
    table("Reminders", ["Reminder", "When", "Repeat"], records(study.reminders?.list), x => [x.title, iso(x.at), x.repeat]),
    table("PDF library", ["Document", "Pages", "Last page", "Bookmarks"], records(study.pdf?.list), x => [x.name, x.pageCount, x.lastPage, (x.bookmarks || []).join(", ")])
  ];
}

export function createStudyCsvRows(study) {
  const sheets = createStudyExportSheets(study);
  const rows = [["Collection", "Field 1", "Field 2", "Field 3", "Field 4", "Field 5"]];
  for (const sheet of sheets) {
    for (const row of sheet.rows.slice(1)) rows.push([sheet.name, ...row.slice(0, 5)]);
  }
  return rows;
}
