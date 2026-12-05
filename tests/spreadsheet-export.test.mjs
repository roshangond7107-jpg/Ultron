import test from "node:test";
import assert from "node:assert/strict";
import { buildCsv, buildXlsx, createStudyCsvRows, createStudyExportSheets } from "../src/study/spreadsheet-export.js";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

test("CSV quotes every field and neutralizes formula-leading content", () => {
  const csv = buildCsv([["Name", "Value"], ["plain", "=HYPERLINK(\"https://bad.example\")"], [" +SUM(1,2)", "a\"b"]]);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"a""b"/);
  assert.match(csv, /"' \+SUM/);
});

test("XLSX is a valid ZIP package with inline strings and no formula cells", () => {
  const bytes = buildXlsx([{ name: "Notes", rows: [["Title", "Body"], ["=1+1", "A & B < C"]] }]);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  const text = new TextDecoder().decode(bytes);
  assert.match(text, /xl\/workbook.xml/);
  assert.match(text, /t="inlineStr"/);
  assert.match(text, /&amp;/);
  assert.match(text, /&lt;/);
  assert.doesNotMatch(text, /<f[ >]/);
  assert.match(text, />=1\+1<\/t>/);
});

test("XLSX strips XML control characters and makes worksheet names unique and valid", () => {
  const bytes = buildXlsx([
    { name: "Bad/Name", rows: [["A\u0001B"]] },
    { name: "Bad:Name", rows: [["Second"]] }
  ]);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes("<t xml:space=\"preserve\">AB</t>"), "XML cell text must not contain forbidden control characters");
  assert.match(text, /Bad Name/);
  assert.match(text, /Bad Name 2/);
});

test("study export includes all local workspace collections without mutating them", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
  const study = createStudyWorkspace({ storage, now: () => 1700000000000 });
  study.notes.add("Organic", "Acidity and basicity", ["chemistry"]);
  study.tasks.add("Revise GOC", { priority: "high" });
  study.flashcards.add("SN1?", "Two-step substitution", "Organic");
  const before = study.backup();
  const sheets = createStudyExportSheets(study);
  assert.equal(sheets.find(sheet => sheet.name === "Notes").rows.length, 2);
  assert.equal(sheets.find(sheet => sheet.name === "Tasks").rows.length, 2);
  assert.equal(sheets.find(sheet => sheet.name === "Flashcards").rows.length, 2);
  assert.equal(createStudyCsvRows(study).length, 4);
  assert.equal(study.backup(), before);
});
