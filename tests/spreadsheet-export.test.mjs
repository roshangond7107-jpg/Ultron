import test from "node:test";
import assert from "node:assert/strict";
import { buildXlsxBlob, createCsvExports } from "../src/study/spreadsheet-export.js";

class FakeZip {
  static latest;
  constructor() { this.files = new Map(); FakeZip.latest = this; }
  file(name, content) { this.files.set(name, content); }
  async generateAsync(options) {
    this.options = options;
    return new Blob(["mock-xlsx"], { type: options.mimeType });
  }
}

test("CSV exports use UTF-8 BOM, quote commas, quotes and multiline values", () => {
  const files = createCsvExports([{ sheetName: "Biology", rows: [
    ["Term", "Meaning"], ["Cell, membrane", 'A "selective" barrier'], ["Line", "one\ntwo"]
  ] }]);
  assert.equal(files.length, 1);
  assert.ok(files[0].content.startsWith("\ufeff"));
  assert.ok(files[0].content.includes('"Cell, membrane"'));
  assert.ok(files[0].content.includes('"A ""selective"" barrier"'));
  assert.ok(files[0].content.includes('"one\ntwo"'));
});

test("CSV neutralizes formulas after spaces, controls and BOM", () => {
  const files = createCsvExports([{ rows: [[
    "=1+1", "+cmd", "-4", "@SUM(A1)", "  =1+1", "\t=1+1", "\n@SUM(A1)", "\ufeff+cmd", "safe"
  ]] }]);
  for (const value of ["'=1+1", "'+cmd", "'-4", "'@SUM(A1)", "'  =1+1", "'\t=1+1", "'\n@SUM(A1)", "'\ufeff+cmd"]) {
    assert.ok(files[0].content.includes(value), "expected protected value " + JSON.stringify(value));
  }
  assert.ok(files[0].content.includes('"safe"'));
});

test("CSV filenames are unique and cannot contain path separators", () => {
  const files = createCsvExports([
    { sheetName: "../same", rows: [["one"]] },
    { sheetName: "../same", rows: [["two"]] }
  ]);
  assert.equal(new Set(files.map(file => file.filename.toLowerCase())).size, 2);
  assert.ok(files.every(file => !file.filename.includes("/") && !file.filename.includes("\\")));
});

test("XLSX writes literal inline strings and strips XML-invalid code points", async () => {
  const blob = await buildXlsxBlob([{ sheetName: "Biology", rows: [
    ["Topic", "Notes"], ["Cell", "<script>\u0001bad\u0000</script>"], ["Formula", "=1+1"]
  ] }], FakeZip);
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  const sheet = FakeZip.latest.files.get("xl/worksheets/sheet1.xml");
  assert.match(sheet, /t="inlineStr"/);
  assert.doesNotMatch(sheet, /<f(?:\s|>)/);
  assert.match(sheet, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.match(sheet, />=1\+1</);
  assert.doesNotMatch(sheet, /\u0001|\u0000/);
});

test("XLSX sanitizes duplicate sheet names and validates limits", async () => {
  await buildXlsxBlob([
    { sheetName: "Same", rows: [["A"]] },
    { sheetName: "Same", rows: [["B"]] }
  ], FakeZip);
  const workbook = FakeZip.latest.files.get("xl/workbook.xml");
  assert.match(workbook, /name="Same"/);
  assert.match(workbook, /name="Same 2"/);
  assert.throws(() => createCsvExports([]), /Choose a saved document/);
  assert.throws(() => createCsvExports([{ rows: Array.from({ length: 50001 }, () => ["x"]) }]), /row export limit/);
  assert.throws(() => createCsvExports([{ rows: [["x".repeat(1), ...Array(256).fill("x")]] }]), /column export limit/);
  await assert.rejects(() => buildXlsxBlob([{ rows: [["x"]] }], null), /library is unavailable/);
});

test("XLSX creates a real dependency-free ZIP workbook", async () => {
  const blob = await buildXlsxBlob([{ sheetName: "Biology", rows: [["Topic"], ["Cell"]] }]);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x50, 0x4b, 0x03, 0x04]);
  const signature = new TextDecoder().decode(bytes);
  assert.ok(signature.includes("xl/workbook.xml"));
  assert.ok(signature.includes("xl/worksheets/sheet1.xml"));
  assert.ok(signature.includes('t="inlineStr"'));
});
