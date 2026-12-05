import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import JSZip from "jszip";
import { readXlsxArchive } from "../src/study/xlsx-reader.js";

const MAIN = "xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"";
const REL = "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"";
const PKG = "xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"";
const entry = (xml, size = Buffer.byteLength(xml)) => ({ _data: { uncompressedSize: size }, async: async () => xml });
const archive = files => ({ files: Object.fromEntries(Object.keys(files).map(path => [path, {}])), file: path => files[path] || null });

function workbook(sheets) {
  return '<workbook ' + MAIN + ' ' + REL + '><sheets>' +
    sheets.map((sheet, index) => '<sheet name="' + sheet.name + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>').join("") +
    '</sheets></workbook>';
}
function relationships(sheets) {
  return '<Relationships ' + PKG + '>' +
    sheets.map((sheet, index) => '<Relationship Id="rId' + (index + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="' + sheet.target + '"/>').join("") +
    '</Relationships>';
}
function sheet(rows) {
  return '<worksheet ' + MAIN + '><sheetData>' + rows.join("") + '</sheetData></worksheet>';
}

test("reads workbook sheets in order with shared strings, rich text, inline strings and booleans", async () => {
  const sheets = [{ name: "Biology", target: "worksheets/sheet1.xml" }, { name: "Chemistry", target: "worksheets/sheet2.xml" }];
  const shared = '<sst ' + MAIN + '><si><t>Cell</t></si><si><r><t>Study </t></r><r><t>Hub</t></r></si></sst>';
  const biology = sheet([
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>Notes</t></is></c></row>',
    '<row r="2"><c r="A2"><v>42</v></c><c r="B2" t="b"><v>1</v></c><c r="C2" t="s"><v>1</v></c><c r="D2"><f>1+1</f><v>2</v></c></row>'
  ]);
  const chemistry = sheet(['<row r="1"><c r="A1" t="inlineStr"><is><t>Ionic</t></is></c></row>']);
  const result = await readXlsxArchive(archive({
    "xl/workbook.xml": entry(workbook(sheets)),
    "xl/_rels/workbook.xml.rels": entry(relationships(sheets)),
    "xl/sharedStrings.xml": entry(shared),
    "xl/worksheets/sheet1.xml": entry(biology),
    "xl/worksheets/sheet2.xml": entry(chemistry)
  }), { DOMParserImpl: DOMParser });
  assert.deepEqual(result.tables.map(table => table.sheetName), ["Biology", "Chemistry"]);
  assert.deepEqual(result.tables[0].rows[1], ["42", "TRUE", "Study Hub", "2"]);
  assert.equal(result.formulaCellCount, 1, "formula cells are counted but never evaluated");
  assert.match(result.text, /\[Sheet: Biology\]/);
  assert.match(result.text, /\[Sheet: Chemistry\]/);
});

test("preserves row gaps and rejects cells outside supported dimensions", async () => {
  const sheets = [{ name: "Gaps", target: "worksheets/sheet1.xml" }];
  const rows = sheet(['<row r="3"><c r="A3" t="inlineStr"><is><t>Later</t></is></c></row>']);
  const result = await readXlsxArchive(archive({
    "xl/workbook.xml": entry(workbook(sheets)),
    "xl/_rels/workbook.xml.rels": entry(relationships(sheets)),
    "xl/worksheets/sheet1.xml": entry(rows)
  }), { DOMParserImpl: DOMParser });
  assert.equal(result.tables[0].rows.length, 3);
  assert.deepEqual(result.tables[0].rows[0], []);
  await assert.rejects(() => readXlsxArchive(archive({
    "xl/workbook.xml": entry(workbook(sheets)),
    "xl/_rels/workbook.xml.rels": entry(relationships(sheets)),
    "xl/worksheets/sheet1.xml": entry(sheet(['<row r="1"><c r="C1"><v>1</v></c></row>']))
  }), { DOMParserImpl: DOMParser, maxColumns: 2 }), /outside supported dimensions/);
});

test("rejects unsafe or external worksheet relationship targets", async () => {
  for (const target of ["../worksheets/secret.xml", "https://example.test/sheet.xml", "//example.test/sheet.xml", "worksheets/../../secret.xml"]) {
    const sheets = [{ name: "Bad", target }];
    await assert.rejects(() => readXlsxArchive(archive({
      "xl/workbook.xml": entry(workbook(sheets)),
      "xl/_rels/workbook.xml.rels": entry(relationships(sheets))
    }), { DOMParserImpl: DOMParser }), /unsupported worksheet relationship|unsafe worksheet path|outside the worksheets folder/);
  }
});

test("enforces archive entry, sheet, row, XML-part and aggregate XML limits", async () => {
  const tooManyEntries = Object.fromEntries(Array.from({ length: 10001 }, (_, index) => ["part-" + index, {}]));
  await assert.rejects(() => readXlsxArchive({ files: tooManyEntries, file: () => null }, { DOMParserImpl: DOMParser }), /too many entries/);

  const twoSheets = [{ name: "A", target: "worksheets/sheet1.xml" }, { name: "B", target: "worksheets/sheet2.xml" }];
  const basic = {
    "xl/workbook.xml": entry(workbook(twoSheets)),
    "xl/_rels/workbook.xml.rels": entry(relationships(twoSheets)),
    "xl/worksheets/sheet1.xml": entry(sheet(['<row r="1"><c r="A1"><v>1</v></c></row>', '<row r="2"><c r="A2"><v>2</v></c></row>'])),
    "xl/worksheets/sheet2.xml": entry(sheet(['<row r="1"><c r="A1"><v>3</v></c></row>']))
  };
  await assert.rejects(() => readXlsxArchive(archive(basic), { DOMParserImpl: DOMParser, maxSheets: 1 }), /sheet limit/);
  await assert.rejects(() => readXlsxArchive(archive(basic), { DOMParserImpl: DOMParser, maxRows: 1 }), /row limit/);

  const oversizedPart = { ...basic, "xl/worksheets/sheet1.xml": entry("<worksheet/>", 21 * 1024 * 1024) };
  await assert.rejects(() => readXlsxArchive(archive(oversizedPart), { DOMParserImpl: DOMParser }), /20 MB XML-part limit/);

  const oneSheet = [{ name: "A", target: "worksheets/sheet1.xml" }];
  const aggregate = {
    "xl/workbook.xml": entry(workbook(oneSheet), 18 * 1024 * 1024),
    "xl/_rels/workbook.xml.rels": entry(relationships(oneSheet), 18 * 1024 * 1024),
    "xl/sharedStrings.xml": entry('<sst ' + MAIN + '/>', 18 * 1024 * 1024)
  };
  await assert.rejects(() => readXlsxArchive(archive(aggregate), { DOMParserImpl: DOMParser }), /50 MB aggregate XML limit/);
});

test("rejects DTD/entity declarations and invalid shared-string indexes", async () => {
  const sheets = [{ name: "Bad", target: "worksheets/sheet1.xml" }];
  const dtdWorkbook = '<!DOCTYPE workbook><workbook ' + MAIN + ' ' + REL + '><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>';
  await assert.rejects(() => readXlsxArchive(archive({
    "xl/workbook.xml": entry(dtdWorkbook),
    "xl/_rels/workbook.xml.rels": entry(relationships(sheets))
  }), { DOMParserImpl: DOMParser }), /declarations are not supported/);
  await assert.rejects(() => readXlsxArchive(archive({
    "xl/workbook.xml": entry(workbook(sheets)),
    "xl/_rels/workbook.xml.rels": entry(relationships(sheets)),
    "xl/sharedStrings.xml": entry('<sst ' + MAIN + '><si><t>Text</t></si></sst>'),
    "xl/worksheets/sheet1.xml": entry(sheet(['<row r="1"><c r="A1" t="s"><v>9</v></c></row>']))
  }), { DOMParserImpl: DOMParser }), /invalid shared string/);
});

test("reads a real JSZip workbook archive, not only mocked archive entries", async () => {
  const sheets = [{ name: "NEET", target: "worksheets/sheet1.xml" }];
  const zip = new JSZip();
  zip.file("xl/workbook.xml", workbook(sheets));
  zip.file("xl/_rels/workbook.xml.rels", relationships(sheets));
  zip.file("xl/worksheets/sheet1.xml", sheet(['<row r="1"><c r="A1" t="inlineStr"><is><t>Biology</t></is></c></row>']));
  const bytes = await zip.generateAsync({ type: "nodebuffer" });
  const loaded = await JSZip.loadAsync(bytes);
  const result = await readXlsxArchive(loaded, { DOMParserImpl: DOMParser });
  assert.equal(result.tables[0].rows[0][0], "Biology");
});
