import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import { createStudyWorkspace } from "../src/study/study-workspace.js";
import { readXlsxArchive } from "../src/study/xlsx-reader.js";
import {
  buildStudyReportData,
  buildStudyReportDocx,
  buildStudyReportXlsx,
  buildStudyReportPrintHtml
} from "../src/study/report-export.js";

function memoryStorage() {
  const data = new Map();
  return { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)) };
}

test("buildStudyReportData snapshots Study Hub data without mutating originals and rejects empty workspaces", () => {
  const empty = createStudyWorkspace({ storage: memoryStorage() });
  assert.throws(() => buildStudyReportData(empty), /Add at least one note, task, or exam/);

  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => Date.UTC(2026, 11, 6, 9) });
  const note = w.notes.add("Cell Biology", "Osmosis moves water across <semipermeable> & selective membranes", ["biology"]);
  const task = w.tasks.add("Revise enzymes", { priority: "high" });
  const exam = w.exams.add("Midterm", Date.UTC(2026, 11, 15));

  const snapshotBefore = JSON.stringify({ notes: w.notes.list(), tasks: w.tasks.list(), exams: w.exams.list() });
  const report = buildStudyReportData(w, { title: "Biology Revision <2026>" });
  report.notes[0].title = "Mutated in report only";
  assert.equal(w.notes.list()[0].id, note.id);
  assert.equal(w.tasks.list()[0].id, task.id);
  assert.equal(w.exams.list()[0].id, exam.id);
  assert.equal(JSON.stringify({ notes: w.notes.list(), tasks: w.tasks.list(), exams: w.exams.list() }), snapshotBefore);
});

test("buildStudyReportDocx creates a valid parseable OOXML DOCX archive and escapes XML characters", async () => {
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => Date.UTC(2026, 11, 6, 9) });
  w.notes.add("Optics & Waves", "Snell's law: n1 * sin(a) < n2", ["physics"]);
  const task = w.tasks.add("Practice derivations");
  w.tasks.complete(task.id);
  w.exams.add("Physics Test", Date.UTC(2026, 11, 18));

  const report = buildStudyReportData(w, { title: "Physics <Summary>" });
  const blob = await buildStudyReportDocx(report);
  const bytes = await blob.arrayBuffer();
  const zip = await JSZip.loadAsync(bytes);

  const docXml = await zip.file("word/document.xml").async("string");
  assert.match(docXml, /Physics &lt;Summary&gt;/);
  assert.match(docXml, /Optics &amp; Waves/);
  assert.match(docXml, /\[DONE\] Practice derivations/);
  const parsed = new DOMParser().parseFromString(docXml, "application/xml");
  assert.equal(parsed.getElementsByTagName("w:p").length > 3, true);
  assert.ok(zip.file("[Content_Types].xml"));
  assert.ok(zip.file("_rels/.rels"));
});

test("buildStudyReportXlsx and buildStudyReportPrintHtml produce valid non-destructive exports", async () => {
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => Date.UTC(2026, 11, 6, 9) });
  w.notes.add("Acid & Base", "pH = -log[H+]", ["chemistry"]);
  w.tasks.add("Solve buffer problems", { priority: "high" });
  const before = w.notes.list();

  const report = buildStudyReportData(w);
  const xlsxBlob = await buildStudyReportXlsx(report);
  const archive = await JSZip.loadAsync(await xlsxBlob.arrayBuffer());
  const workbook = await readXlsxArchive(archive, { DOMParserImpl: DOMParser });
  assert.equal(workbook.tables.length, 3);
  assert.equal(workbook.tables[1].rows[1][0], "Acid & Base");

  const html = buildStudyReportPrintHtml({
    ...report,
    notes: [{ title: "<script>alert(1)</script>", body: "Safe & sound" }]
  });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.deepEqual(w.notes.list(), before);
});
