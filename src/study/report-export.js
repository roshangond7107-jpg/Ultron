import { buildXlsxBlob, escapeXml, StoredZip } from "./spreadsheet-export.js";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const clone = value => JSON.parse(JSON.stringify(value));

/**
 * Collects a strictly read-only snapshot of Study Hub notes, tasks, exams, and metrics.
 * Never mutates the source Study Hub records.
 */
export function buildStudyReportData(study, { title = "ORACLE Study Report", generatedAt = Date.now() } = {}) {
  if (!study) throw new TypeError("A Study Hub workspace is required to generate a report.");

  const notes = clone(study.notes?.list?.() || []);
  const tasks = clone(study.tasks?.list?.() || []);
  const exams = clone(study.exams?.list?.() || []);
  const week = clone(study.weeklyAnalytics?.() || { studyMinutes: 0, sessions: 0, quizCount: 0, weakTopics: [] });
  const streak = clone(study.studyStreak?.() || { currentStreakDays: 0, longestStreakDays: 0 });

  if (!notes.length && !tasks.length && !exams.length) {
    throw new TypeError("Add at least one note, task, or exam before exporting a study report.");
  }

  return {
    title: String(title || "ORACLE Study Report").trim().slice(0, 120),
    generatedAt: Number.isFinite(Number(generatedAt)) ? Number(generatedAt) : Date.now(),
    summary: {
      noteCount: notes.length,
      taskCount: tasks.length,
      completedTaskCount: tasks.filter(t => t.done).length,
      examCount: exams.length,
      weeklyMinutes: week.studyMinutes || 0,
      weeklyQuizzes: week.quizCount || 0,
      currentStreakDays: streak.currentStreakDays || 0,
      longestStreakDays: streak.longestStreakDays || 0
    },
    notes,
    tasks,
    exams
  };
}

/** Exports a non-destructive multi-sheet .xlsx report via spreadsheet-export.js. */
export async function buildStudyReportXlsx(report) {
  const safe = report || {};
  const s = safe.summary || {};
  const tables = [
    {
      sheetName: "Summary",
      rows: [
        ["Metric", "Value"],
        ["Report Title", safe.title || "ORACLE Study Report"],
        ["Generated At", new Date(safe.generatedAt || Date.now()).toISOString()],
        ["Notes", String(s.noteCount ?? 0)],
        ["Tasks Completed / Total", `${s.completedTaskCount ?? 0} / ${s.taskCount ?? 0}`],
        ["Upcoming Exams", String(s.examCount ?? 0)],
        ["Weekly Study Minutes", String(s.weeklyMinutes ?? 0)],
        ["Current / Best Streak (days)", `${s.currentStreakDays ?? 0} / ${s.longestStreakDays ?? 0}`]
      ]
    },
    {
      sheetName: "Notes",
      rows: [
        ["Title", "Tags", "Content"],
        ...(safe.notes || []).map(n => [
          n.title || "",
          Array.isArray(n.tags) ? n.tags.join(", ") : "",
          n.body || ""
        ])
      ]
    },
    {
      sheetName: "Tasks and Exams",
      rows: [
        ["Type", "Title", "Priority or Date", "Status"],
        ...(safe.tasks || []).map(t => [
          "Task",
          t.title || "",
          t.priority || "medium",
          t.done ? "Completed" : "Pending"
        ]),
        ...(safe.exams || []).map(e => [
          "Exam",
          e.title || "",
          Number.isFinite(e.date) ? new Date(e.date).toISOString().slice(0, 10) : "",
          "Scheduled"
        ])
      ]
    }
  ];
  return buildXlsxBlob(tables);
}

function docxParagraph(text, { bold = false } = {}) {
  const props = bold ? "<w:rPr><w:b/></w:rPr>" : "";
  return `<w:p><w:r>${props}<w:t xml:space="preserve">${escapeXml(String(text ?? ""))}</w:t></w:r></w:p>`;
}

/** Exports a valid Office Open XML (.docx) document archive without touching original records. */
export async function buildStudyReportDocx(report, ZipImpl = StoredZip) {
  if (typeof ZipImpl !== "function") {
    throw new TypeError("The local archive library is unavailable.");
  }
  const safe = report || {};
  const s = safe.summary || {};
  const paragraphs = [
    docxParagraph(safe.title || "ORACLE Study Report", { bold: true }),
    docxParagraph(`Generated: ${new Date(safe.generatedAt || Date.now()).toISOString()}`),
    docxParagraph(`Summary: ${s.noteCount ?? 0} note(s), ${s.completedTaskCount ?? 0}/${s.taskCount ?? 0} completed task(s), ${s.examCount ?? 0} exam(s), streak ${s.currentStreakDays ?? 0}d (best ${s.longestStreakDays ?? 0}d)`),
    docxParagraph("NOTES", { bold: true }),
    ...((safe.notes || []).length
      ? (safe.notes || []).flatMap(n => [
          docxParagraph(`${n.title || "Note"}${Array.isArray(n.tags) && n.tags.length ? ` [${n.tags.join(", ")}]` : ""}`, { bold: true }),
          docxParagraph(n.body || "(Empty note)")
        ])
      : [docxParagraph("No notes recorded.")]),
    docxParagraph("TASKS", { bold: true }),
    ...((safe.tasks || []).length
      ? (safe.tasks || []).map(t => docxParagraph(`[${t.done ? "DONE" : "OPEN"}] ${t.title || "Task"} (${t.priority || "medium"})`))
      : [docxParagraph("No tasks recorded.")]),
    docxParagraph("EXAMS", { bold: true }),
    ...((safe.exams || []).length
      ? (safe.exams || []).map(e => docxParagraph(`${e.title || "Exam"} · ${Number.isFinite(e.date) ? new Date(e.date).toISOString().slice(0, 10) : "Unscheduled"}`))
      : [docxParagraph("No exams scheduled.")])
  ];

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${paragraphs.join("")}<w:sectPr/></w:body></w:document>`;

  const zip = new ZipImpl();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    "</Types>"
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    "</Relationships>"
  );
  zip.file("word/document.xml", documentXml);
  return zip.generateAsync({ type: "blob", mimeType: DOCX_MIME });
}

/** Builds a self-contained HTML print/PDF-export document with safe HTML escaping. */
export function buildStudyReportPrintHtml(report) {
  const safe = report || {};
  const s = safe.summary || {};
  const noteItems = (safe.notes || []).map(n =>
    `<article><h3>${escapeXml(n.title || "Note")}</h3><p>${escapeXml(n.body || "")}</p></article>`
  ).join("") || "<p>No notes recorded.</p>";
  const taskItems = (safe.tasks || []).map(t =>
    `<li>${escapeXml(`[${t.done ? "DONE" : "OPEN"}] ${t.title || "Task"} (${t.priority || "medium"})`)}</li>`
  ).join("") || "<li>No tasks recorded.</li>";
  const examItems = (safe.exams || []).map(e =>
    `<li>${escapeXml(`${e.title || "Exam"} · ${Number.isFinite(e.date) ? new Date(e.date).toISOString().slice(0, 10) : "Unscheduled"}`)}</li>`
  ).join("") || "<li>No exams scheduled.</li>";

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>${escapeXml(safe.title || "ORACLE Study Report")}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#111827;line-height:1.5}
  h1,h2{border-bottom:1px solid #cbd5e1;padding-bottom:6px}
  .meta{color:#475569;font-size:13px}
  @media print{body{margin:0}}
</style>
<body>
  <h1>${escapeXml(safe.title || "ORACLE Study Report")}</h1>
  <p class="meta">Generated ${escapeXml(new Date(safe.generatedAt || Date.now()).toISOString())} · Notes: ${s.noteCount ?? 0} · Completed Tasks: ${s.completedTaskCount ?? 0}/${s.taskCount ?? 0} · Exams: ${s.examCount ?? 0} · Streak: ${s.currentStreakDays ?? 0}d</p>
  <h2>Notes</h2>
  ${noteItems}
  <h2>Tasks</h2>
  <ul>${taskItems}</ul>
  <h2>Exams</h2>
  <ul>${examItems}</ul>
</body>
</html>`;
}
