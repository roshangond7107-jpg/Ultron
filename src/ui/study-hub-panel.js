import { createKnowledgeStore } from "../study/knowledge-store.js";
import { ingestLink, ingestStudyRecords } from "../study/knowledge-ingest.js";
import { retrieveFromKnowledgeStore } from "../study/knowledge-retrieval.js";
import { createDocumentTableStore, parseDelimitedText } from "../study/document-table-store.js";
import { buildXlsxBlob, createCsvExports } from "../study/spreadsheet-export.js";
import { buildStudyReportData, buildStudyReportDocx, buildStudyReportXlsx, buildStudyReportPrintHtml } from "../study/report-export.js";
import { extractPdfTextInChunks } from "../study/pdf-extraction.js";
import { formatDocumentCitations } from "../study/document-citations.js";
import { explainSelection, summarizeDocument } from "../study/document-insights.js";
import { buildFlashcardFromSelection } from "../study/document-flashcards.js";
import { compareDocuments } from "../study/document-compare.js";
import { createDocumentReadAloud } from "../study/document-read-aloud.js";
import { createLocalOcrWorker, rasterizePdfPageForOcr, validateOcrImageFile } from "../study/ocr-reader.js";
import { summarizeOcrQuality } from "../study/ocr-quality.js";
import { readDocxArchive } from "../study/docx-reader.js";
import { readPptxArchive } from "../study/pptx-reader.js";
import { readXlsxArchive } from "../study/xlsx-reader.js";
import { readTextDocument } from "../study/text-reader.js";
import { createApprovedFolderManager } from "../study/approved-folders.js";

const MAX_PDF_FILE_BYTES = 50 * 1024 * 1024;
const MAX_OFFICE_FILE_BYTES = 25 * 1024 * 1024;
let jsZipPromise = null;
async function loadJsZip() {
  if (globalThis.JSZip?.loadAsync) return globalThis.JSZip;
  if (!jsZipPromise) {
    jsZipPromise = import("../../vendor/jszip/jszip.min.js")
      .then(() => {
        if (!globalThis.JSZip?.loadAsync) throw new Error("The local JSZip reader could not be initialized.");
        return globalThis.JSZip;
      })
      .catch(error => { jsZipPromise = null; throw error; });
  }
  return jsZipPromise;
}
let pdfJsPromise = null;
async function loadPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = import("../../vendor/pdfjs/4.10.38/pdf.min.mjs")
      .then(pdfjs => {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("../../vendor/pdfjs/4.10.38/pdf.worker.min.mjs", import.meta.url).href;
        return pdfjs;
      })
      .catch(error => {
        pdfJsPromise = null;
        throw error;
      });
  }
  return pdfJsPromise;
}

/**
 * Interactive Study Hub drawer panel.
 * Replaces blocking prompt()/alert() popups with inline forms, flip-card reviews,
 * and persistent Focus Timer / PDF containers that survive list updates.
 */
export function mountStudyHubPanel({
  mount,
  study,
  confirmAction = message => (typeof globalThis.confirm === "function" ? globalThis.confirm(message) : true),
  documentRef = globalThis.document,
  createObjectUrl = file => URL.createObjectURL(file),
  revokeObjectUrl = url => URL.revokeObjectURL(url),
  loadPdfJsImpl = loadPdfJs,
  loadJsZipImpl = loadJsZip,
  createOcrWorkerImpl = createLocalOcrWorker,
  rasterizePdfPageImpl = rasterizePdfPageForOcr,
  folderManager = createApprovedFolderManager(),
  showDirectoryPickerImpl = globalThis.showDirectoryPicker,
  DOMParserImpl = globalThis.DOMParser
} = {}) {
  if (!mount || !study || !documentRef || mount.dataset.ready === "true") return null;
  mount.dataset.ready = "true";

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null) continue;
      if (key === "className") node.className = value;
      else if (key === "textContent") node.textContent = value;
      else if (key === "dataset") Object.assign(node.dataset, value);
      else if (key.startsWith("aria-") || key === "role" || key === "type" || key === "placeholder" || key === "accept" || key === "min" || key === "value" || key === "title" || key === "open") {
        if (key === "open" && typeof value === "boolean") {
          if (value) node.setAttribute("open", "");
        } else {
          node.setAttribute(key, String(value));
          if (key === "value" && "value" in node) node.value = String(value);
        }
      } else {
        node[key] = value;
      }
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child !== undefined && child !== null) node.append(child);
    }
    return node;
  };

  const button = (label, cls, handler) => {
    const b = el("button", { type: "button", className: cls || "drawer-action", textContent: label });
    b.addEventListener("click", handler);
    return b;
  };

  const section = (heading, { open = false, id } = {}) => {
    const details = el("details", { className: "study-section", open, id });
    details.append(el("summary", { textContent: heading }));
    const body = el("div");
    details.append(body);
    return { details, body };
  };

  const formatLocalDatetimeInput = timestamp => {
    const d = new Date(timestamp);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // 1. Persistent Overview & Focus Timer (survives list re-renders)
  const overviewWrap = el("div", { dataset: { studyOverview: "true" } });
  const statGrid = el("div", { className: "study-stat-grid" });
  const analyticsBox = el("div", { className: "study-inline-form", hidden: true });
  const refreshOverview = () => {
    const summary = study.dailySummary();
    const week = study.weeklyAnalytics();
    const streak = typeof study.studyStreak === "function" ? study.studyStreak() : { currentStreakDays: 0, longestStreakDays: 0 };
    statGrid.replaceChildren(
      el("div", { className: "study-stat" }, [el("small", { textContent: "TODAY TASKS" }), el("strong", { textContent: String(summary.completedTasks) })]),
      el("div", { className: "study-stat" }, [el("small", { textContent: "TODAY MIN" }), el("strong", { textContent: String(summary.studyMinutes) })]),
      el("div", { className: "study-stat" }, [el("small", { textContent: "WEEK MIN" }), el("strong", { textContent: String(week.studyMinutes) })]),
      el("div", { className: "study-stat" }, [el("small", { textContent: "STREAK" }), el("strong", { textContent: `${streak.currentStreakDays}d · best ${streak.longestStreakDays}d` })])
    );
    const subjectEntries = Object.entries(week.bySubject || {});
    analyticsBox.replaceChildren(
      el("p", { textContent: `7-day total: ${week.studyMinutes} min across ${week.sessions} session(s) · ${week.quizCount} quiz(zes)` }),
      el("p", { textContent: subjectEntries.length ? "By subject: " + subjectEntries.map(([s, m]) => `${s} (${m}m)`).join(", ") : "No logged study sessions this week." }),
      el("p", { textContent: week.weakTopics?.length ? "Weak topics (<60%): " + week.weakTopics.join(", ") : "No weak quiz topics flagged." })
    );
  };
  const analyticsToggle = button("WEEKLY ANALYTICS", "drawer-action", () => {
    refreshOverview();
    analyticsBox.hidden = !analyticsBox.hidden;
    analyticsToggle.textContent = analyticsBox.hidden ? "WEEKLY ANALYTICS" : "HIDE ANALYTICS";
  });
  const exportAnalyticsBtn = button("EXPORT ANALYTICS CSV", "drawer-action", () => {
    if (typeof study.exportAnalyticsCsv !== "function") return;
    const blob = new Blob([study.exportAnalyticsCsv()], { type: "text/csv;charset=utf-8" });
    const url = createObjectUrl(blob);
    const a = el("a", { href: url, download: "oracle-study-analytics-" + new Date().toISOString().slice(0, 10) + ".csv" });
    a.click();
    revokeObjectUrl(url);
  });
  overviewWrap.append(statGrid, analyticsToggle, exportAnalyticsBtn, analyticsBox);

  const focusBox = el("div", { id: "studyFocusBox", className: "study-inline-form" });
  let focusTimerId = null;
  let focusDeadline = 0;
  let focusPhase = "focus";
  let focusRemaining = 25 * 60000;
  const focusDisplay = el("p", { className: "study-status-msg", "aria-live": "polite", textContent: "FOCUS 25:00" });
  const focusBtn = button("START 25 / 5 FOCUS", "drawer-action drawer-action-primary", () => {
    if (focusTimerId) {
      focusRemaining = Math.max(0, focusDeadline - Date.now());
      clearInterval(focusTimerId);
      focusTimerId = null;
      focusDisplay.textContent = "TIMER PAUSED";
      focusBtn.textContent = "RESUME 25 / 5 FOCUS";
      return;
    }
    if (focusBtn.textContent.startsWith("RESUME")) {
      focusDeadline = Date.now() + focusRemaining;
    } else {
      focusPhase = "focus";
      focusRemaining = 25 * 60000;
      focusDeadline = Date.now() + focusRemaining;
    }
    focusBtn.textContent = "PAUSE FOCUS";
    const tick = () => {
      const left = Math.max(0, Math.ceil((focusDeadline - Date.now()) / 1000));
      focusDisplay.textContent = (focusPhase === "focus" ? "FOCUS " : "BREAK ") + String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
      if (left === 0 && focusTimerId) {
        if (focusPhase === "focus") {
          focusPhase = "break";
          focusRemaining = 5 * 60000;
          focusDeadline = Date.now() + focusRemaining;
          focusDisplay.textContent = "BREAK 05:00";
        } else {
          clearInterval(focusTimerId);
          focusTimerId = null;
          focusBtn.textContent = "START 25 / 5 FOCUS";
          focusDisplay.textContent = "SESSION COMPLETE";
        }
      }
    };
    tick();
    focusTimerId = setInterval(tick, 1000);
  });
  const resetFocusBtn = button("RESET TIMER", "drawer-action", () => {
    if (focusTimerId) { clearInterval(focusTimerId); focusTimerId = null; }
    focusPhase = "focus";
    focusRemaining = 25 * 60000;
    focusBtn.textContent = "START 25 / 5 FOCUS";
    focusDisplay.textContent = "FOCUS 25:00";
  });
  focusBox.append(focusDisplay, focusBtn, resetFocusBtn);

  // 2. Tasks & Exam Planner (open by default for fast entry and Playwright contract)
  const tasksSec = section("TASKS & EXAM PLANNER", { open: true });
  const taskInput = el("input", { className: "ui-field", placeholder: "Add a study task", "aria-label": "New study task" });
  const dueInput = el("input", { className: "ui-field", type: "date", "aria-label": "Task due date" });
  const prioritySelect = el("select", { className: "ui-field", "aria-label": "Task priority" }, [
    el("option", { value: "medium", textContent: "Medium priority" }),
    el("option", { value: "high", textContent: "High priority" }),
    el("option", { value: "low", textContent: "Low priority" })
  ]);
  const taskStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const taskListWrap = el("div");
  const examStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const examListWrap = el("div");
  const examSelect = el("select", { className: "ui-field", "aria-label": "Select exam for plan" });

  const renderTasksAndExams = () => {
    refreshOverview();
    taskListWrap.replaceChildren();
    const activeTasks = study.tasks.list().filter(t => !t.done);
    if (!activeTasks.length) {
      taskListWrap.append(el("p", { textContent: "No pending study tasks." }));
    } else {
      for (const task of activeTasks.slice(-10)) {
        const row = el("div", { className: "study-row" });
        const label = el("span", {
          className: "study-row-text",
          textContent: `${task.title} · ${task.priority}${task.dueAt ? " · " + new Date(task.dueAt).toLocaleDateString() : ""}`
        });
        const editBox = el("div", { className: "study-inline-form", hidden: true });
        const editTitle = el("input", { className: "ui-field", value: task.title, "aria-label": "Edit task title" });
        const editPriority = el("select", { className: "ui-field", "aria-label": "Edit task priority" }, [
          el("option", { value: "low", textContent: "low" }),
          el("option", { value: "medium", textContent: "medium" }),
          el("option", { value: "high", textContent: "high" })
        ]);
        editPriority.value = task.priority;
        editBox.append(
          editTitle,
          editPriority,
          button("SAVE", "drawer-action drawer-action-primary", () => {
            if (!editTitle.value.trim()) return;
            study.tasks.update(task.id, { title: editTitle.value.trim(), priority: editPriority.value });
            renderTasksAndExams();
          }),
          button("CANCEL", "drawer-action", () => { editBox.hidden = true; })
        );
        const editBtn = button("EDIT", "drawer-action", () => { editBox.hidden = !editBox.hidden; });
        const doneBtn = button("DONE", "drawer-action", () => {
          study.tasks.complete(task.id);
          taskStatus.textContent = `Completed: ${task.title}`;
          renderTasksAndExams();
        });
        row.append(label, editBtn, doneBtn);
        taskListWrap.append(row, editBox);
      }
    }

    const exams = study.exams.list();
    examListWrap.replaceChildren();
    examSelect.replaceChildren();
    if (!exams.length) {
      examListWrap.append(el("p", { textContent: "No exams added yet." }));
      examSelect.append(el("option", { value: "", textContent: "Add an exam first" }));
    } else {
      for (const exam of exams) {
        examListWrap.append(el("div", { className: "study-row" }, [
          el("span", { className: "study-row-text", textContent: `${exam.title} · ${study.exams.countdown(exam.id)} days left` }),
          button("DELETE", "drawer-action", () => {
            if (!confirmAction(`Delete exam ${exam.title}?`)) return;
            study.exams.remove(exam.id);
            renderTasksAndExams();
          })
        ]));
        examSelect.append(el("option", { value: exam.id, textContent: exam.title }));
      }
    }
  };

  const addTaskBtn = button("ADD TASK", "drawer-action drawer-action-primary", () => {
    const value = taskInput.value.trim();
    if (!value) { taskStatus.textContent = "Enter a task title first."; return; }
    study.tasks.add(value, {
      priority: prioritySelect.value,
      dueAt: dueInput.value ? new Date(dueInput.value + "T23:59:00").getTime() : null
    });
    taskInput.value = "";
    dueInput.value = "";
    taskStatus.textContent = "Task added.";
    renderTasksAndExams();
  });

  const examTitleInput = el("input", { className: "ui-field", placeholder: "Exam name", "aria-label": "Exam name" });
  const examDateInput = el("input", { className: "ui-field", type: "date", "aria-label": "Exam date" });
  const addExamBtn = button("ADD EXAM DATE", "drawer-action", () => {
    const title = examTitleInput.value.trim();
    const parsed = examDateInput.value ? new Date(examDateInput.value + "T09:00:00") : null;
    if (!title || !parsed || Number.isNaN(parsed.getTime())) {
      examStatus.textContent = "Enter an exam name and valid date.";
      return;
    }
    study.exams.add(title, parsed.getTime());
    examTitleInput.value = "";
    examDateInput.value = "";
    examStatus.textContent = "Exam saved.";
    renderTasksAndExams();
  });

  const planTopicsInput = el("input", { className: "ui-field", placeholder: "Topics for study plan (comma separated)", "aria-label": "Exam plan topics" });
  const planBtn = button("CREATE EXAM STUDY PLAN", "drawer-action", () => {
    const examId = examSelect.value;
    const topics = planTopicsInput.value.split(",").map(x => x.trim()).filter(Boolean);
    if (!examId) { examStatus.textContent = "Add an exam before creating a plan."; return; }
    if (!topics.length) { examStatus.textContent = "Enter comma-separated topics."; return; }
    try {
      const created = study.planner.create(examId, topics);
      planTopicsInput.value = "";
      examStatus.textContent = `Created ${created.length} planned revision task(s).`;
      renderTasksAndExams();
    } catch (error) {
      examStatus.textContent = error.message || "Could not create plan.";
    }
  });

  const revisionTopicInput = el("input", { className: "ui-field", placeholder: "Topic for 1 / 3 / 7 day revision", "aria-label": "Revision topic" });
  const revisionBtn = button("SCHEDULE 1 / 3 / 7 DAY REVISION", "drawer-action", () => {
    const topic = revisionTopicInput.value.trim();
    if (!topic) { examStatus.textContent = "Enter a topic to schedule revision."; return; }
    study.revision.schedule(topic);
    revisionTopicInput.value = "";
    examStatus.textContent = `Revision scheduled for ${topic} (1, 3 & 7 days).`;
    renderTasksAndExams();
  });

  tasksSec.body.append(
    taskInput, dueInput, prioritySelect, addTaskBtn, taskStatus, taskListWrap,
    el("div", { className: "study-inline-form" }, [
      examTitleInput, examDateInput, addExamBtn, examListWrap,
      examSelect, planTopicsInput, planBtn,
      revisionTopicInput, revisionBtn, examStatus
    ])
  );

  // 3. Flashcards (interactive flip card) & Mistakes
  const cardsSec = section("FLASHCARDS & MISTAKES");
  const cardFrontInput = el("input", { className: "ui-field", placeholder: "Flashcard question / front", "aria-label": "Flashcard front" });
  const cardBackInput = el("input", { className: "ui-field", placeholder: "Flashcard answer / back", "aria-label": "Flashcard back" });
  const cardTopicInput = el("input", { className: "ui-field", placeholder: "Topic (optional)", "aria-label": "Flashcard topic" });
  const cardStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const dueCardHost = el("div");
  const mistakeQInput = el("input", { className: "ui-field", placeholder: "Question or mistake", "aria-label": "Mistake question" });
  const mistakeAInput = el("input", { className: "ui-field", placeholder: "Correct concept / answer", "aria-label": "Mistake answer" });
  const mistakeTInput = el("input", { className: "ui-field", placeholder: "Topic (optional)", "aria-label": "Mistake topic" });
  const mistakeListHost = el("div");

  const renderCardsAndMistakes = () => {
    dueCardHost.replaceChildren();
    const due = study.flashcards.due();
    dueCardHost.append(el("p", { textContent: `FLASHCARDS DUE: ${due.length}` }));
    if (due.length) {
      const card = due[0];
      const box = el("div", { className: "study-flashcard" });
      const answerBox = el("div", { className: "study-flashcard-a", hidden: true, textContent: card.back });
      const ratings = el("div", { className: "study-rating-row", hidden: true });
      const ratingLabels = ["0 Forgot", "1 Hard", "2 Weak", "3 Good", "4 Easy", "5 Perfect"];
      ratingLabels.forEach((lbl, score) => {
        ratings.append(button(lbl, "drawer-action", () => {
          study.flashcards.review(card.id, score);
          cardStatus.textContent = `Reviewed card (${lbl}).`;
          renderCardsAndMistakes();
        }));
      });
      const revealBtn = button("SHOW ANSWER", "drawer-action drawer-action-primary", () => {
        answerBox.hidden = false;
        ratings.hidden = false;
        revealBtn.hidden = true;
      });
      box.append(
        el("div", { className: "study-flashcard-topic", textContent: card.topic || "General" }),
        el("div", { className: "study-flashcard-q", textContent: card.front }),
        revealBtn,
        answerBox,
        ratings
      );
      dueCardHost.append(box);
    }

    mistakeListHost.replaceChildren();
    const mistakes = study.mistakes.list();
    mistakeListHost.append(el("p", { textContent: `MISTAKE NOTEBOOK: ${mistakes.length} saved · ${mistakes.filter(x => !x.reviewed).length} pending` }));
    for (const m of mistakes.slice(-5)) {
      const row = el("div", { className: "study-row" }, [
        el("span", { className: "study-row-text", textContent: `${m.question} · ${m.topic} · ${m.reviewed ? "reviewed" : "pending"}` })
      ]);
      if (!m.reviewed) {
        row.append(button("MARK REVIEWED", "drawer-action", () => {
          study.mistakes.markReviewed(m.id);
          renderCardsAndMistakes();
        }));
      }
      mistakeListHost.append(row);
    }
  };

  cardsSec.body.append(
    el("div", { className: "study-inline-form" }, [
      cardFrontInput, cardBackInput, cardTopicInput,
      button("ADD FLASHCARD", "drawer-action drawer-action-primary", () => {
        if (!cardFrontInput.value.trim() || !cardBackInput.value.trim()) {
          cardStatus.textContent = "Enter both front and back text.";
          return;
        }
        study.flashcards.add(cardFrontInput.value.trim(), cardBackInput.value.trim(), cardTopicInput.value.trim() || "General");
        cardFrontInput.value = ""; cardBackInput.value = ""; cardTopicInput.value = "";
        cardStatus.textContent = "Flashcard saved.";
        renderCardsAndMistakes();
      }),
      cardStatus,
      dueCardHost
    ]),
    el("div", { className: "study-inline-form" }, [
      mistakeQInput, mistakeAInput, mistakeTInput,
      button("ADD MISTAKE", "drawer-action", () => {
        if (!mistakeQInput.value.trim()) return;
        study.mistakes.add(mistakeQInput.value.trim(), mistakeAInput.value.trim(), mistakeTInput.value.trim() || "General");
        mistakeQInput.value = ""; mistakeAInput.value = ""; mistakeTInput.value = "";
        renderCardsAndMistakes();
      }),
      mistakeListHost
    ])
  );

  // 4. Notes, Lessons & Search (all inline, zero alert/prompt)
  const notesSec = section("NOTES, LESSONS & SEARCH");
  const noteTitleIn = el("input", { className: "ui-field", placeholder: "Note title", "aria-label": "Note title" });
  const noteBodyIn = el("input", { className: "ui-field", placeholder: "Note content (optional)", "aria-label": "Note content" });
  const noteTagsIn = el("input", { className: "ui-field", placeholder: "Tags (comma separated)", "aria-label": "Note tags" });
  const noteSearch = el("input", { className: "ui-field", placeholder: "Search saved notes", "aria-label": "Search notes" });
  const noteResultsHost = el("div");
  const notesListHost = el("div");

  const lessonTitleIn = el("input", { className: "ui-field", placeholder: "Lesson title", "aria-label": "Lesson title" });
  const lessonContentIn = el("input", { className: "ui-field", placeholder: "Lesson notes (optional)", "aria-label": "Lesson notes" });
  const lessonsListHost = el("div");

  const quizHistoryHost = el("div");
  const globalSearchInput = el("input", { className: "ui-field", placeholder: "Search all study data", "aria-label": "Search all study data" });
  const globalResultsHost = el("div");

  const renderNotesAndLessons = () => {
    notesListHost.replaceChildren();
    for (const note of study.notes.list().slice(-5)) {
      const row = el("div", { className: "study-row" }, [
        el("span", { className: "study-row-text", textContent: `${note.title}${note.tags?.length ? " · " + note.tags.join(", ") : ""}` })
      ]);
      const editBox = el("div", { className: "study-inline-form", hidden: true });
      const eTitle = el("input", { className: "ui-field", value: note.title, "aria-label": "Edit note title" });
      const eBody = el("input", { className: "ui-field", value: note.body || "", "aria-label": "Edit note content" });
      const eTags = el("input", { className: "ui-field", value: (note.tags || []).join(", "), "aria-label": "Edit note tags" });
      editBox.append(
        eTitle, eBody, eTags,
        button("SAVE NOTE", "drawer-action drawer-action-primary", () => {
          if (!eTitle.value.trim()) return;
          study.notes.update(note.id, {
            title: eTitle.value.trim(),
            body: eBody.value.trim(),
            tags: eTags.value.split(",").map(x => x.trim()).filter(Boolean)
          });
          renderNotesAndLessons();
        }),
        button("CANCEL", "drawer-action", () => { editBox.hidden = true; })
      );
      row.append(
        button("EDIT", "drawer-action", () => { editBox.hidden = !editBox.hidden; }),
        button("DELETE", "drawer-action", () => {
          if (!confirmAction(`Delete note ${note.title}?`)) return;
          study.notes.remove(note.id);
          renderNotesAndLessons();
        })
      );
      notesListHost.append(row, editBox);
    }

    lessonsListHost.replaceChildren();
    for (const lesson of study.lessons.list().slice(-5)) {
      const row = el("div", { className: "study-row" }, [
        el("span", { className: "study-row-text", textContent: `LESSON: ${lesson.title}` })
      ]);
      const editBox = el("div", { className: "study-inline-form", hidden: true });
      const eTitle = el("input", { className: "ui-field", value: lesson.title, "aria-label": "Edit lesson title" });
      const eContent = el("input", { className: "ui-field", value: lesson.content || "", "aria-label": "Edit lesson content" });
      editBox.append(
        eTitle, eContent,
        button("SAVE LESSON", "drawer-action drawer-action-primary", () => {
          if (!eTitle.value.trim()) return;
          study.lessons.update(lesson.id, { title: eTitle.value.trim(), content: eContent.value.trim() });
          renderNotesAndLessons();
        }),
        button("CANCEL", "drawer-action", () => { editBox.hidden = true; })
      );
      row.append(
        button("EDIT", "drawer-action", () => { editBox.hidden = !editBox.hidden; }),
        button("DELETE", "drawer-action", () => {
          if (!confirmAction(`Delete lesson ${lesson.title}?`)) return;
          study.lessons.remove(lesson.id);
          renderNotesAndLessons();
        })
      );
      lessonsListHost.append(row, editBox);
    }

    const history = study.quiz.history();
    quizHistoryHost.replaceChildren(
      el("p", { textContent: history.length ? "Quiz history:" : "No quiz results yet." })
    );
    if (history.length) {
      const ul = el("ul", { className: "study-list" });
      for (const q of history.slice(-6)) {
        ul.append(el("li", { textContent: `${q.topic}: ${q.score}/${q.total} (${q.percent}%)` }));
      }
      quizHistoryHost.append(ul);
    }
  };

  notesSec.body.append(
    el("div", { className: "study-inline-form" }, [
      noteTitleIn, noteBodyIn, noteTagsIn,
      button("ADD NOTE", "drawer-action drawer-action-primary", () => {
        if (!noteTitleIn.value.trim()) return;
        study.notes.add(noteTitleIn.value.trim(), noteBodyIn.value.trim(), noteTagsIn.value.split(",").map(x => x.trim()).filter(Boolean));
        noteTitleIn.value = ""; noteBodyIn.value = ""; noteTagsIn.value = "";
        renderNotesAndLessons();
      }),
      noteSearch,
      button("SEARCH NOTES", "drawer-action", () => {
        const term = noteSearch.value.trim().toLowerCase();
        const found = study.notes.list().filter(n => (n.title + " " + n.body + " " + (n.tags || []).join(" ")).toLowerCase().includes(term));
        noteResultsHost.replaceChildren();
        if (!found.length) {
          noteResultsHost.append(el("p", { textContent: "No matching notes." }));
        } else {
          const ul = el("ul", { className: "study-list" });
          for (const n of found) ul.append(el("li", { textContent: `${n.title}${n.tags?.length ? " [" + n.tags.join(", ") + "]" : ""}${n.body ? ": " + n.body : ""}` }));
          noteResultsHost.append(ul);
        }
      }),
      noteResultsHost,
      notesListHost
    ]),
    el("div", { className: "study-inline-form" }, [
      lessonTitleIn, lessonContentIn,
      button("CREATE LESSON", "drawer-action", () => {
        if (!lessonTitleIn.value.trim()) return;
        study.lessons.add(lessonTitleIn.value.trim(), lessonContentIn.value.trim());
        lessonTitleIn.value = ""; lessonContentIn.value = "";
        renderNotesAndLessons();
      }),
      lessonsListHost
    ]),
    quizHistoryHost,
    el("div", { className: "study-inline-form" }, [
      globalSearchInput,
      button("SEARCH STUDY DATA", "drawer-action", () => {
        const results = study.search(globalSearchInput.value);
        globalResultsHost.replaceChildren();
        if (!results.length) {
          globalResultsHost.append(el("p", { textContent: "No matches found." }));
        } else {
          const ul = el("ul", { className: "study-list" });
          for (const r of results.slice(0, 20)) {
            ul.append(el("li", { textContent: `${r.collection}: ${r.item.title || r.item.name || r.item.question || r.item.front || "Saved item"}` }));
          }
          globalResultsHost.append(ul);
        }
      }),
      globalResultsHost
    ])
  );

  // 5. Local knowledge library: explicit import, local keyword search, source locators.
  const knowledgeSec = section("PERSONAL KNOWLEDGE");
  const knowledgeStore = createKnowledgeStore();
  const knowledgeStatus = el("p", { className: "study-status-msg", role: "status", "aria-live": "polite", textContent: "Local knowledge is ready when you choose to import your saved study records." });
  const knowledgeSearchInput = el("input", { className: "ui-field", placeholder: "Search your saved study knowledge", "aria-label": "Search personal knowledge" });
  const knowledgeUrlInput = el("input", { className: "ui-field", type: "url", placeholder: "https://example.org/resource", "aria-label": "Knowledge source URL" });
  const knowledgeLinkTitleInput = el("input", { className: "ui-field", placeholder: "Link title (optional)", "aria-label": "Knowledge link title" });
  const knowledgeOutput = el("div");
  const refreshKnowledgeSummary = async () => {
    const [sources, items, chunks, embeddings] = await Promise.all([
      knowledgeStore.listSources(), knowledgeStore.listItems(), knowledgeStore.listChunks(), knowledgeStore.listEmbeddings()
    ]);
    const counts = { verified: 0, inferred: 0, unknown: 0 };
    items.forEach(item => { counts[item.truthState] = (counts[item.truthState] || 0) + 1; });
    knowledgeStatus.textContent = "Knowledge library · " + sources.length + " sources · " + items.length +
      " items · " + chunks.length + " chunks · " + embeddings.length + " embeddings · " +
      counts.verified + " verified · " + counts.inferred + " inferred · " + counts.unknown +
      " unknown. No embedding model is installed by default.";
  };
  const importKnowledgeButton = button("IMPORT SAVED STUDY DATA", "drawer-action drawer-action-primary", async () => {
    knowledgeStatus.textContent = "Importing notes, lessons, mistakes and tasks locally…";
    try {
      const [notes, lessons, mistakes, tasks] = await Promise.all([
        study.notes.list(), study.lessons.list(), study.mistakes.list(), study.tasks.list()
      ]);
      const result = await ingestStudyRecords(knowledgeStore, { notes, lessons, mistakes, tasks });
      await refreshKnowledgeSummary();
      knowledgeStatus.textContent = "Imported or refreshed " + result.itemsAdded + " study records and created " +
        result.chunksAdded + " local chunks. Imported claims remain Unknown until verified.";
    } catch (error) {
      knowledgeStatus.textContent = error.message || "Could not import study data.";
    }
  });
  const saveKnowledgeLinkButton = button("SAVE LINK AS SOURCE", "drawer-action", async () => {
    try {
      const result = await ingestLink(knowledgeStore, { url: knowledgeUrlInput.value, title: knowledgeLinkTitleInput.value });
      knowledgeUrlInput.value = ""; knowledgeLinkTitleInput.value = "";
      await refreshKnowledgeSummary();
      knowledgeStatus.textContent = "Saved " + result.source.title + " as an Unknown link source. The page was not fetched.";
    } catch (error) {
      knowledgeStatus.textContent = error.message || "Could not save this link.";
    }
  });
  const searchKnowledgeButton = button("SEARCH PERSONAL KNOWLEDGE", "drawer-action", async () => {
    knowledgeStatus.textContent = "Searching local knowledge…";
    knowledgeOutput.replaceChildren();
    try {
      const result = await retrieveFromKnowledgeStore(knowledgeStore, knowledgeSearchInput.value, { limit: 10 });
      const sources = await knowledgeStore.listSources();
      const sourceMap = new Map(sources.map(item => [item.id, item]));
      if (!result.results.length) {
        knowledgeOutput.append(el("p", { textContent: "No matching chunks. Import study data first or try another query." }));
      }
      for (const item of result.results) {
        const source = sourceMap.get(item.sourceId);
        const locator = item.pageNumber ? "p. " + item.pageNumber :
          item.slideNumber ? "Slide " + item.slideNumber : item.sectionName || "";
        const heading = (source?.title || item.sourceId) + (locator ? " · " + locator : "");
        knowledgeOutput.append(el("div", { className: "study-row" }, [
          el("strong", { textContent: heading }),
          el("p", { textContent: item.text }),
          el("small", { textContent: "Score " + item.score.toFixed(3) + " · Matched: " + (item.matchedTerms.join(", ") || "semantic overlap") })
        ]));
      }
      knowledgeStatus.textContent = "Found " + result.results.length + " result(s) in " + result.totalChunks +
        " local chunks using " + result.method + " search. No model or network request was used.";
    } catch (error) {
      knowledgeStatus.textContent = error.message || "Knowledge search failed.";
    }
  });
  knowledgeSec.body.append(
    el("p", { textContent: "Local-first study memory. Import only when you choose; search runs on this device." }),
    importKnowledgeButton, knowledgeUrlInput, knowledgeLinkTitleInput, saveKnowledgeLinkButton,
    knowledgeSearchInput, searchKnowledgeButton, knowledgeStatus, knowledgeOutput
  );
  refreshKnowledgeSummary().catch(error => { knowledgeStatus.textContent = error.message || "Knowledge storage is unavailable."; });

  // Local document tables: explicit CSV/TSV import and safe CSV/XLSX export.
  const documentSec = section("DOCUMENT TABLES · LOCAL", { open: false });
  const documentStore = createDocumentTableStore();
  const documentInput = el("input", { className: "ui-field", type: "file", accept: ".csv,.tsv,text/csv,text/tab-separated-values", "aria-label": "Import CSV or TSV table" });
  const xlsxInput = el("input", { className: "ui-field", type: "file", accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "aria-label": "Import XLSX workbook" });
  const documentStatus = el("p", { className: "study-status-msg", role: "status", "aria-live": "polite", textContent: "Import a CSV or TSV file to keep a local table for export." });
  const documentList = el("div");
  const downloadBlob = (blob, filename) => {
    const url = createObjectUrl(blob);
    const anchor = el("a", { href: url, download: filename });
    anchor.click();
    setTimeout(() => revokeObjectUrl(url), 1000);
  };
  const renderDocumentTables = () => {
    const tables = documentStore.list();
    documentList.replaceChildren();
    if (!tables.length) documentList.append(el("p", { textContent: "No imported document tables yet." }));
    for (const table of tables) {
      const row = el("div", { className: "study-row" });
      row.append(el("span", { className: "study-row-text", textContent: table.name + " · " + table.rows.length + " rows" }));
      row.append(
        button("CSV", "drawer-action", () => {
          try {
            const file = createCsvExports([{ sheetName: table.name, rows: table.rows }])[0];
            downloadBlob(new Blob([file.content], { type: "text/csv;charset=utf-8" }), file.filename);
            documentStatus.textContent = "CSV exported: " + file.filename;
          } catch (error) { documentStatus.textContent = error.message || "CSV export failed."; }
        }),
        button("XLSX", "drawer-action", async () => {
          try {
            const blob = await buildXlsxBlob([{ sheetName: table.name, rows: table.rows }]);
            const filename = (table.name.replace(/[<>:"/\\|?*]/g, "-").replace(/\.[^.]+$/, "").slice(0, 90) || "table") + ".xlsx";
            downloadBlob(blob, filename);
            documentStatus.textContent = "Excel workbook exported: " + filename;
          } catch (error) { documentStatus.textContent = error.message || "XLSX export failed."; }
        }),
        button("DELETE", "drawer-action", () => {
          if (!confirmAction("Delete imported table " + table.name + "?")) return;
          documentStore.remove(table.id); renderDocumentTables();
          documentStatus.textContent = "Removed " + table.name + " from local document storage.";
        })
      );
      documentList.append(row);
    }
  };
  documentInput.addEventListener("change", async () => {
    const file = documentInput.files?.[0];
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new RangeError("Choose a file smaller than 5 MB.");
      const delimiter = file.name.toLowerCase().endsWith(".tsv") ? "\t" : ",";
      const rows = parseDelimitedText(await file.text(), delimiter);
      const saved = documentStore.add(file.name, rows);
      renderDocumentTables();
      documentStatus.textContent = "Imported " + saved.name + " locally (" + saved.rows.length + " rows).";
    } catch (error) {
      documentStatus.textContent = error.message || "Could not import this table.";
    } finally { documentInput.value = ""; }
  });
  xlsxInput.addEventListener("change", async () => {
    const file = xlsxInput.files?.[0];
    if (!file) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw new RangeError("XLSX workbooks must be 25 MB or smaller.");
      documentStatus.textContent = "Reading workbook locally…";
      const JSZip = await loadJsZipImpl();
      const archive = await JSZip.loadAsync(await file.arrayBuffer(), { checkCRC32: false });
      const result = await readXlsxArchive(archive, { DOMParserImpl });
      const tables = result.tables
        .filter(table => table.rows.some(row => row.some(value => String(value ?? "").trim())))
        .map(table => ({ name: file.name + " — " + table.sheetName, rows: table.rows }));
      if (!tables.length) throw new TypeError("The workbook contains no non-empty worksheet tables.");
      const saved = documentStore.addMany(tables);
      renderDocumentTables();
      documentStatus.textContent = "Imported " + saved.length + " sheet(s) from " + file.name +
        " locally (" + result.rowCount + " rows).";
      if (result.formulaCellCount) {
        documentStatus.textContent += " Formula cells use cached values only; no formulas were calculated or executed.";
      }
    } catch (error) {
      documentStatus.textContent = error.message || "Could not import this XLSX workbook.";
    } finally { xlsxInput.value = ""; }
  });
  documentSec.body.append(
    el("p", { textContent: "CSV, TSV and XLSX files stay on this device. Imported formula cells use cached values only; formulas are never executed. Exports are literal text cells." }),
    documentInput, xlsxInput, documentStatus, documentList
  );
  renderDocumentTables();

  // 5. Timetable, Reminders, Persistent PDF Library & Backups
  const scheduleSec = section("TIMETABLE, REMINDERS, PDF & BACKUP");
  const scheduleListHost = el("div");
  const classTitleIn = el("input", { className: "ui-field", placeholder: "Class / subject", "aria-label": "Class subject" });
  const classWhenIn = el("input", { className: "ui-field", type: "datetime-local", "aria-label": "Class date and time" });
  const reminderTitleIn = el("input", { className: "ui-field", placeholder: "Reminder title", "aria-label": "Reminder title" });
  const reminderWhenIn = el("input", { className: "ui-field", type: "datetime-local", "aria-label": "Reminder date and time" });
  const reminderRepeatIn = el("select", { className: "ui-field", "aria-label": "Reminder repeat" }, [
    el("option", { value: "none", textContent: "Repeat: none" }),
    el("option", { value: "daily", textContent: "Repeat: daily" }),
    el("option", { value: "weekly", textContent: "Repeat: weekly" })
  ]);
  const scheduleStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });

  const renderSchedule = () => {
    scheduleListHost.replaceChildren();
    const nextClass = study.timetable.next();
    scheduleListHost.append(el("p", { textContent: "NEXT CLASS: " + (nextClass ? `${nextClass.title} · ${new Date(nextClass.startsAt).toLocaleString()}` : "Not scheduled") }));
    if (nextClass) {
      const editBox = el("div", { className: "study-inline-form", hidden: true });
      const cTitle = el("input", { className: "ui-field", value: nextClass.title, "aria-label": "Edit class title" });
      const cTime = el("input", { className: "ui-field", type: "datetime-local", value: formatLocalDatetimeInput(nextClass.startsAt), "aria-label": "Edit class date and time" });
      editBox.append(
        cTitle, cTime,
        button("SAVE CLASS", "drawer-action drawer-action-primary", () => {
          const dt = new Date(cTime.value);
          if (!cTitle.value.trim() || Number.isNaN(dt.getTime())) return;
          study.timetable.update(nextClass.id, { title: cTitle.value.trim(), startsAt: dt.getTime() });
          renderSchedule();
        })
      );
      scheduleListHost.append(button("EDIT NEXT CLASS", "drawer-action", () => { editBox.hidden = !editBox.hidden; }), editBox);
    }

    for (const r of study.reminders.list().slice(-5)) {
      const row = el("div", { className: "study-row" });
      const text = el("span", { className: "study-row-text", textContent: `${r.title} · ${new Date(r.at).toLocaleString()} · ${r.repeat}` });
      const editBox = el("div", { className: "study-inline-form", hidden: true });
      const rTitle = el("input", { className: "ui-field", value: r.title, "aria-label": "Edit reminder title" });
      const rTime = el("input", { className: "ui-field", type: "datetime-local", value: formatLocalDatetimeInput(r.at), "aria-label": "Edit reminder time" });
      const rRepeat = el("select", { className: "ui-field", "aria-label": "Edit reminder repeat" }, [
        el("option", { value: "none", textContent: "none" }),
        el("option", { value: "daily", textContent: "daily" }),
        el("option", { value: "weekly", textContent: "weekly" })
      ]);
      rRepeat.value = r.repeat;
      editBox.append(
        rTitle, rTime, rRepeat,
        button("SAVE REMINDER", "drawer-action drawer-action-primary", () => {
          const dt = new Date(rTime.value);
          if (!rTitle.value.trim() || Number.isNaN(dt.getTime())) return;
          study.reminders.update(r.id, { title: rTitle.value.trim(), at: dt.getTime(), repeat: rRepeat.value });
          renderSchedule();
        })
      );
      row.append(
        text,
        button("SNOOZE 10M", "drawer-action", () => { study.reminders.snooze(r.id, 10); renderSchedule(); }),
        button("EDIT", "drawer-action", () => { editBox.hidden = !editBox.hidden; }),
        button("DELETE", "drawer-action", () => {
          if (!confirmAction(`Delete reminder ${r.title}?`)) return;
          study.reminders.remove(r.id);
          renderSchedule();
        })
      );
      scheduleListHost.append(row, editBox);
    }
  };

  // Persistent PDF container (never stacks or resets when lists change)
  const pdfBox = el("div", { id: "studyPdfBox", className: "study-inline-form" });
  const pdfLabel = el("p", { textContent: "PDF & OCR LIBRARY · files stay on this device. Preview, extract text, or run local English/Hindi OCR." });
  const pdfInput = el("input", { className: "ui-field", type: "file", accept: "application/pdf,.pdf", "aria-label": "Choose a PDF file" });
  const pdfControlsHost = el("div");
  const pdfStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  let currentPdfUrl = null;
  let currentPdfRecord = null;
  let currentPdfFile = null;
  let pdfGeneration = 0;
  let currentDocumentReady = Promise.resolve(null);
  let cancelPdfExtraction = null;
  const pageInput = el("input", { className: "ui-field", type: "number", min: "1", value: "1", "aria-label": "PDF page number" });
  const goPageBtn = button("GO TO PDF PAGE", "drawer-action", async () => {
    const n = Math.max(1, Number(pageInput.value) || 1);
    const frame = pdfControlsHost.querySelector('iframe[title="Local PDF preview"]');
    if (frame && currentPdfUrl) frame.src = currentPdfUrl + "#page=" + n;
    if (!currentPdfRecord) return;
    study.pdf.setPage(currentPdfRecord.id, n);
    try {
      await currentDocumentReady;
      await study.documents.setReadingPosition(currentPdfRecord.id, n);
      pdfStatus.textContent = "Reading position saved at page " + n + ".";
      await refreshSavedDocuments();
    } catch {
      pdfStatus.textContent = "Page opened, but its reading position could not be saved locally.";
    }
  });
  const saveBookmarkBtn = button("SAVE PAGE BOOKMARK", "drawer-action", async () => {
    if (!currentPdfRecord) return;
    const n = Math.max(1, Number(pageInput.value) || 1);
    study.pdf.setPage(currentPdfRecord.id, n);
    study.pdf.bookmark(currentPdfRecord.id, n);
    try {
      await currentDocumentReady;
      await study.documents.setReadingPosition(currentPdfRecord.id, n);
      await study.documents.addBookmark(currentPdfRecord.id, n, "Page " + n);
      pdfStatus.textContent = "Reading position and bookmark saved for page " + n + ".";
      await refreshSavedDocuments();
    } catch {
      pdfStatus.textContent = "The legacy bookmark was saved, but the local reading-position store is unavailable.";
    }
  });
  const pdfTextOutput = el("textarea", {
    className: "ui-field",
    rows: 10,
    placeholder: "Extracted PDF text will appear here.",
    "aria-label": "Extracted PDF text"
  });
  pdfTextOutput.readOnly = true;
  let currentPdfExtractionResult = null;
  let activeSavedDocumentId = null;
  let activeSavedDocumentType = "pdf";
  let activeSavedDocumentName = "";
  const savePdfTextBtn = button("SAVE TEXT TO LIBRARY", "drawer-action", async () => {
    const result = currentPdfExtractionResult;
    if (!currentPdfRecord || !result?.textChars) return;
    try {
      const saved = await study.documents.save({
        id: currentPdfRecord.id,
        name: currentPdfFile?.name || currentPdfRecord.name || "Local PDF",
        text: pdfTextOutput.value,
        pages: result.pages,
        pageCount: result.totalPages,
        pagesExtracted: result.pagesExtracted,
        complete: !result.cancelled && !result.truncated && !result.pageLimitReached && result.pagesExtracted === result.totalPages
      });
      activeSavedDocumentId = saved.id;
      activeSavedDocumentType = saved.fileType || "pdf";
      activeSavedDocumentName = saved.name || "";
      pdfStatus.textContent = "Extracted text saved locally in this browser.";
      await refreshSavedDocuments();
    } catch (error) {
      pdfStatus.textContent = error?.message || "Could not save extracted text to the local library.";
    }
  });
  savePdfTextBtn.hidden = true;
  const savedDocumentsStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const savedDocumentsHost = el("div", { className: "study-saved-documents" });
  const compareDocASelect = el("select", { className: "ui-field", "aria-label": "First document to compare" });
  const compareDocBSelect = el("select", { className: "ui-field", "aria-label": "Second document to compare" });
  const compareLabel = el("p", { className: "study-compare-label", textContent: "COMPARE SAVED DOCUMENTS" });
  const compareRow = el("div", { className: "study-compare-row" });
  compareRow.append(compareLabel, compareDocASelect, compareDocBSelect);
  const compareDocsBtn = button("COMPARE DOCUMENTS", "drawer-action", async () => {
    const idA = compareDocASelect.value;
    const idB = compareDocBSelect.value;
    if (!idA || !idB || idA === idB) {
      insightsHost.replaceChildren();
      insightsStatus.textContent = "Choose two different saved documents to compare.";
      return;
    }
    try {
      const [docA, docB] = await Promise.all([study.documents.get(idA), study.documents.get(idB)]);
      const diff = compareDocuments(docA, docB);
      const rows = [
        `Overall lexical overlap: ${diff.overlapScore}%`,
        diff.sharedTerms.length ? `Shared key terms: ${diff.sharedTerms.join(", ")}` : "Shared key terms: none.",
        diff.onlyInA.length ? `Unique to ${diff.docAName}: ${diff.onlyInA.join(", ")}` : `Unique to ${diff.docAName}: none.`,
        diff.onlyInB.length ? `Unique to ${diff.docBName}: ${diff.onlyInB.join(", ")}` : `Unique to ${diff.docBName}: none.`
      ];
      for (const match of diff.sectionMatches) {
        rows.push(`${match.labelA} ↔ ${match.labelB} (${match.similarity}% overlap: ${match.sharedTerms.join(", ")})`);
      }
      if (diff.unmatchedInA.length) rows.push(`Unmatched in ${diff.docAName}: ${diff.unmatchedInA.join(", ")}`);
      if (diff.unmatchedInB.length) rows.push(`Unmatched in ${diff.docBName}: ${diff.unmatchedInB.join(", ")}`);
      showInsights(`DOCUMENT COMPARISON · ${diff.docAName} VS ${diff.docBName}`, rows);
      insightsStatus.textContent = `Compared ${diff.docAName} and ${diff.docBName} locally (${diff.overlapScore}% overlap).`;
    } catch (error) {
      insightsHost.replaceChildren();
      insightsStatus.textContent = error?.message || "Could not compare the selected documents.";
    }
  });
  let activeCitationDocumentId = null;
  const citationStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const citationsHost = el("div", { className: "study-document-citations" });
  const insightsStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const insightsHost = el("div", { className: "study-document-insights" });
  async function chunksForActiveDocument() {
    if (!activeSavedDocumentId) return null;
    try {
      const chunks = await study.documents.getChunks(activeSavedDocumentId);
      return chunks?.length ? chunks : null;
    } catch {
      return null;
    }
  }
  function insightInput(chunks, text) {
    return chunks || [{ documentId: "unsaved-document", chunkIndex: 0, pageNumbers: [], text }];
  }
  function showInsights(heading, rows) {
    const list = el("ul", { className: "study-insight-list" });
    for (const row of rows) list.append(el("li", { textContent: row }));
    insightsHost.replaceChildren(el("p", { className: "study-insight-heading", textContent: heading }), list);
  }
  const summarizeBtn = button("SUMMARIZE DOCUMENT", "drawer-action", async () => {
    const text = pdfTextOutput.value.trim();
    if (!text) {
      insightsStatus.textContent = "Extract, import or open a document first.";
      return;
    }
    insightsStatus.textContent = "Scoring sentences locally. No AI model is used.";
    try {
      const result = summarizeDocument(insightInput(await chunksForActiveDocument(), text), {
        maxSentences: 5,
        fileType: activeSavedDocumentType
      });
      if (!result.sentences.length) {
        insightsHost.replaceChildren();
        insightsStatus.textContent = "There is not enough prose to summarize. Try a longer document.";
        return;
      }
      showInsights(
        "EXTRACTIVE SUMMARY · " + result.sentences.length + " OF " + result.sentenceCount + " SENTENCES",
        result.sentences.map(sentence => (sentence.label ? sentence.label + " " : "") + sentence.text)
      );
      insightsStatus.textContent = "Summarized locally from this document. No AI model was used." +
        (result.truncated ? " Only the first part of a very large document was read." : "");
    } catch (error) {
      insightsHost.replaceChildren();
      insightsStatus.textContent = error?.message || "Could not summarize this document.";
    }
  });
  const explainBtn = button("EXPLAIN SELECTION", "drawer-action", async () => {
    const start = pdfTextOutput.selectionStart ?? 0;
    const end = pdfTextOutput.selectionEnd ?? 0;
    const selected = pdfTextOutput.value.slice(start, end).trim();
    if (selected.length < 20) {
      insightsStatus.textContent = "Select at least 20 characters inside the extracted text box first.";
      return;
    }
    insightsStatus.textContent = "Looking for definitions and related sentences locally.";
    try {
      const result = explainSelection(
        insightInput(await chunksForActiveDocument(), pdfTextOutput.value),
        selected,
        { maxRelated: 3, maxDefinitions: 3, fileType: activeSavedDocumentType }
      );
      const rows = [
        "Key terms: " + result.keyTerms.map(item => item.surface).join(", ") + "."
      ];
      for (const definition of result.definitions) {
        rows.push("Definition · " + definition.term + ": " + definition.text +
          (definition.label ? " [" + definition.label + "]" : ""));
      }
      if (!result.definitions.length) {
        rows.push("No definition sentence for these terms was found in this document.");
      } else if (result.missingTerms.length) {
        rows.push("No definition found for: " + result.missingTerms.join(", ") + ".");
      }
      for (const related of result.related) {
        rows.push("Related" + (related.label ? " [" + related.label + "]" : "") + ": " + related.text);
      }
      if (!result.related.length) {
        rows.push("No other sentence in this document shares two or more key terms.");
      }
      showInsights("LOCAL EXPLANATION · NO AI MODEL", rows);
      insightsStatus.textContent = result.foundInDocument
        ? "Shown from this document only. Nothing was generated or sent anywhere." +
          (result.selectionTruncated ? " The selection was shortened to its first 4,000 characters." : "")
        : "The selection was not found verbatim in the saved text, so results come from the open text.";
    } catch (error) {
      insightsHost.replaceChildren();
      insightsStatus.textContent = error?.message || "Could not explain this selection.";
    }
  });
  const selectionFlashcardBtn = button("FLASHCARD FROM SELECTION", "drawer-action", async () => {
    const start = pdfTextOutput.selectionStart ?? 0;
    const end = pdfTextOutput.selectionEnd ?? 0;
    const selected = pdfTextOutput.value.slice(start, end).trim();
    if (selected.length < 15) {
      insightsStatus.textContent = "Select at least 15 characters inside the extracted text box first.";
      return;
    }
    try {
      const chunks = (await chunksForActiveDocument()) || [];
      const docName = activeSavedDocumentName || currentPdfFile?.name || currentPdfRecord?.name || "";
      const card = buildFlashcardFromSelection({
        selection: selected,
        chunks,
        documentName: docName,
        fileType: activeSavedDocumentType
      });
      study.flashcards.add(card.front, card.back, card.topic);
      renderCardsAndMistakes();
      const sourceNote = [card.documentName, card.pageLabel].filter(Boolean).join(" · ");
      insightsStatus.textContent = sourceNote
        ? `Flashcard saved from ${sourceNote}.`
        : "Flashcard saved from selection.";
    } catch (error) {
      insightsStatus.textContent = error?.message || "Could not create a flashcard from this selection.";
    }
  });
  const readAloud = createDocumentReadAloud();
  const readAloudRate = el("select", { className: "drawer-select", "aria-label": "Read aloud speed" });
  for (const [value, label] of [["0.85", "0.85x"], ["1", "1x"], ["1.25", "1.25x"], ["1.5", "1.5x"]]) {
    readAloudRate.append(el("option", { value, textContent: label }));
  }
  readAloudRate.value = "1";
  readAloudRate.addEventListener("change", () => {
    readAloud.setRate(readAloudRate.value);
  });
  const readAloudBtn = button("READ ALOUD", "drawer-action", () => {
    const start = pdfTextOutput.selectionStart ?? 0;
    const end = pdfTextOutput.selectionEnd ?? 0;
    const selectedText = pdfTextOutput.value.slice(start, end).trim();
    const result = readAloud.start({
      text: pdfTextOutput.value,
      selectedText,
      rate: readAloudRate.value
    });
    if (!result.ok) {
      insightsStatus.textContent = result.reason === "unavailable"
        ? "Speech synthesis is not available in this browser."
        : "Extract, import or open a document first.";
    }
  });
  const readAloudPauseBtn = button("PAUSE", "drawer-action", () => {
    if (readAloud.getState().state === "paused") readAloud.resume();
    else readAloud.pause();
  });
  readAloudPauseBtn.hidden = true;
  const readAloudStopBtn = button("STOP", "drawer-action", () => {
    readAloud.stop();
    insightsStatus.textContent = "Read-aloud stopped.";
  });
  readAloudStopBtn.hidden = true;
  readAloud.subscribe((snapshot) => {
    const active = snapshot.state !== "idle";
    readAloudPauseBtn.hidden = !active;
    readAloudStopBtn.hidden = !active;
    readAloudPauseBtn.textContent = snapshot.state === "paused" ? "RESUME" : "PAUSE";
    if (!active) return;
    const targetLabel = snapshot.source === "selection" ? "selection" : "document";
    const progress = snapshot.totalChunks ? ` (part ${snapshot.chunkIndex || 1} of ${snapshot.totalChunks})` : "";
    const note = snapshot.truncated ? " First 60,000 characters only." : "";
    insightsStatus.textContent = snapshot.state === "paused"
      ? `Paused ${targetLabel} read-aloud${progress}.`
      : `Reading ${targetLabel} aloud at ${snapshot.rate}x${progress}.${note}`;
  });
  async function refreshSavedDocuments() {
    try {
      const records = await study.documents.list();
      savedDocumentsHost.replaceChildren(...records.map(record => {
        const row = el("div", { className: "study-inline-form study-saved-document" });
        const label = el("p", {
          textContent: `${record.name} · ${record.fileType === "pptx" ? record.pagesExtracted + " slides" : record.pagesExtracted + "/" + record.pageCount + " pages"} · ${record.chunkCount} chunks${record.complete ? "" : " · partial"}`
        });
        const openSavedBtn = button("OPEN SAVED TEXT", "drawer-action", async () => {
          try {
            const saved = await study.documents.get(record.id);
            if (!saved) {
              pdfStatus.textContent = "That saved document is no longer available.";
              await refreshSavedDocuments();
              return;
            }
            pdfTextOutput.value = saved.text;
            pdfControlsHost.append(pdfTextOutput);
            activeSavedDocumentId = saved.id;
            activeSavedDocumentType = saved.fileType || "pdf";
            activeSavedDocumentName = saved.name || "";
            currentPdfExtractionResult = null;
            savePdfTextBtn.hidden = true;
            readAloud.stop();
            insightsHost.replaceChildren();
            insightsStatus.textContent = "";
            pdfStatus.textContent = `Opened ${saved.name} from the local document library.`;
          } catch {
            pdfStatus.textContent = "Could not open this saved document.";
          }
        });
        const showCitationsBtn = button("SHOW PAGE CITATIONS", "drawer-action", async () => {
          try {
            const [saved, chunks] = await Promise.all([
              study.documents.get(record.id),
              study.documents.getChunks(record.id)
            ]);
            if (!saved || !chunks.length) {
              activeCitationDocumentId = null;
              citationsHost.replaceChildren();
              citationStatus.textContent = "No page-linked text is available for citations.";
              return;
            }
            const citations = formatDocumentCitations(chunks, new Map([[saved.id, saved]]));
            activeCitationDocumentId = saved.id;
            citationsHost.replaceChildren(...citations.map(citation => el("p", { textContent: citation.label })));
            citationStatus.textContent = citations.length
              ? `${citations.length} page citation(s) for ${saved.name}.`
              : "No valid page citations are available for this document.";
          } catch {
            citationStatus.textContent = "Could not load page citations for this document.";
          }
        });
        const showBookmarksBtn = button("SHOW BOOKMARKS", "drawer-action", async () => {
          try {
            const bookmarks = await study.documents.getBookmarks(record.id);
            pdfStatus.textContent = bookmarks.length
              ? "Saved bookmarks: " + bookmarks.map(item => "p. " + item.page + " — " + item.label).join(" · ")
              : "No saved bookmarks for this document.";
          } catch {
            pdfStatus.textContent = "Could not load saved bookmarks for this document.";
          }
        });
        const deleteSavedBtn = button("DELETE SAVED TEXT", "drawer-action", async () => {
          if (!confirmAction(`Delete saved text for ${record.name}?`)) return;
          try {
            await study.documents.remove(record.id);
            if (activeSavedDocumentId === record.id) {
              activeSavedDocumentId = null;
              activeSavedDocumentType = "pdf";
              activeSavedDocumentName = "";
              pdfTextOutput.value = "";
              readAloud.stop();
              insightsHost.replaceChildren();
              insightsStatus.textContent = "";
            }
            if (activeCitationDocumentId === record.id) {
              activeCitationDocumentId = null;
              citationsHost.replaceChildren();
              citationStatus.textContent = "";
            }
            await refreshSavedDocuments();
            pdfStatus.textContent = "Saved document deleted from this browser.";
          } catch {
            pdfStatus.textContent = "Could not delete this saved document.";
          }
        });
        row.append(label, openSavedBtn, showCitationsBtn, showBookmarksBtn, deleteSavedBtn);
        return row;
      }));
      savedDocumentsStatus.textContent = records.length
        ? `${records.length} saved document(s) stored locally.`
        : "No saved text documents yet.";
      const prevA = compareDocASelect.value;
      const prevB = compareDocBSelect.value;
      compareDocASelect.replaceChildren(...records.map(r => el("option", { value: r.id, textContent: r.name })));
      compareDocBSelect.replaceChildren(...records.map(r => el("option", { value: r.id, textContent: r.name })));
      if (records.length >= 2) {
        compareDocASelect.value = records.some(r => r.id === prevA) ? prevA : records[0].id;
        compareDocBSelect.value = records.some(r => r.id === prevB && r.id !== compareDocASelect.value)
          ? prevB
          : records.find(r => r.id !== compareDocASelect.value)?.id || records[1].id;
      } else if (records.length === 1) {
        compareDocASelect.value = records[0].id;
        compareDocBSelect.value = records[0].id;
      } else {
        compareDocASelect.value = "";
        compareDocBSelect.value = "";
      }
      compareRow.hidden = records.length < 2;
      compareDocsBtn.disabled = records.length < 2;
    } catch {
      savedDocumentsHost.replaceChildren();
      savedDocumentsStatus.textContent = "Local document storage is unavailable in this browser.";
    }
  }
  const cancelPdfBtn = button("CANCEL EXTRACTION", "drawer-action", () => {
    if (!cancelPdfExtraction) return;
    cancelPdfExtraction();
    pdfStatus.textContent = "Cancelling after the current page…";
  });
  cancelPdfBtn.hidden = true;
  const extractPdfBtn = button("EXTRACT PDF TEXT", "drawer-action drawer-action-primary", async () => {
    const file = currentPdfFile;
    if (!file) {
      pdfStatus.textContent = "Choose a PDF before extracting text.";
      return;
    }
    if (file.size > MAX_PDF_FILE_BYTES) {
      pdfStatus.textContent = "This PDF is larger than the 50 MB local-processing limit.";
      return;
    }
    const generation = pdfGeneration;
    let cancelRequested = false;
    cancelPdfExtraction = () => { cancelRequested = true; };
    currentPdfExtractionResult = null;
    savePdfTextBtn.hidden = true;
    extractPdfBtn.disabled = true;
    extractPdfBtn.textContent = "LOADING PDF READER…";
    cancelPdfBtn.hidden = false;
    pdfTextOutput.value = "";
    let pdfDocument = null;
    try {
      const pdfjs = await loadPdfJsImpl();
      pdfDocument = await pdfjs.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false
      }).promise;
      if (generation !== pdfGeneration) return;
      extractPdfBtn.textContent = "EXTRACTING PDF…";
      const result = await extractPdfTextInChunks(pdfDocument, {
        batchSize: 3,
        maxPages: 300,
        maxTextChars: 5 * 1024 * 1024,
        shouldCancel: () => cancelRequested || generation !== pdfGeneration,
        onProgress: progress => {
          if (generation === pdfGeneration) {
            const pageLimit = Math.min(progress.totalPages, 300);
            pdfStatus.textContent = `Extracting PDF · ${progress.pagesExtracted}/${pageLimit} pages`;
          }
        }
      });
      if (generation !== pdfGeneration) return;
      currentPdfExtractionResult = result;
      savePdfTextBtn.hidden = !result.textChars;
      pdfTextOutput.value = result.text.trim();
      if (result.cancelled) {
        pdfStatus.textContent = result.pagesExtracted
          ? `Extraction cancelled after ${result.pagesExtracted} page(s); partial text is shown.`
          : "PDF extraction cancelled.";
      } else if (!result.textChars) {
        pdfStatus.textContent = "No selectable text was found. This may be a scanned PDF; use OCR CURRENT PDF PAGE below.";
      } else {
        const limitNote = result.truncated
          ? " · stopped at the 5 MB extracted-text safety limit"
          : result.pageLimitReached ? " · stopped at the 300-page safety limit" : "";
        pdfStatus.textContent = `Extracted text from ${result.pagesExtracted} page(s)${limitNote}. Text remains on this device.`;
      }
    } catch {
      if (generation === pdfGeneration) {
        pdfStatus.textContent = "PDF text extraction failed. Check that the file is a valid PDF and the local reader assets are available.";
      }
    } finally {
      if (pdfDocument) {
        try { await pdfDocument.destroy(); } catch { /* The selected file may have changed. */ }
      }
      if (generation === pdfGeneration) {
        cancelPdfExtraction = null;
        cancelPdfBtn.hidden = true;
        extractPdfBtn.disabled = false;
        extractPdfBtn.textContent = "EXTRACT PDF TEXT";
      }
    }
  });
  pdfInput.addEventListener("change", () => {
    const file = pdfInput.files?.[0];
    if (!file) return;
    cancelPdfExtraction?.();
    cancelPdfExtraction = null;
    pdfGeneration += 1;
    currentPdfFile = file;
    currentPdfExtractionResult = null;
    activeSavedDocumentId = null;
    activeSavedDocumentType = "pdf";
    activeSavedDocumentName = file.name || "";
    insightsHost.replaceChildren();
    insightsStatus.textContent = "";
    savePdfTextBtn.hidden = true;
    pdfTextOutput.value = "";
    if (currentPdfUrl) revokeObjectUrl(currentPdfUrl);
    currentPdfUrl = createObjectUrl(file);
    currentPdfRecord = study.pdf.add(file.name, 0, { fileSize: file.size, lastModified: file.lastModified });
    pageInput.value = String(currentPdfRecord.lastPage || 1);
    const generation = pdfGeneration;
    currentDocumentReady = study.documents.ensure({ id: currentPdfRecord.id, name: file.name })
      .catch(() => {
        if (generation === pdfGeneration) pdfStatus.textContent = "Local reading-position storage is unavailable.";
        return null;
      });
    const frame = el("iframe", { title: "Local PDF preview", className: "study-pdf-frame" });
    frame.src = currentPdfUrl;
    extractPdfBtn.disabled = false;
    extractPdfBtn.textContent = "EXTRACT PDF TEXT";
    cancelPdfBtn.hidden = true;
    pdfControlsHost.replaceChildren(frame, pageInput, goPageBtn, saveBookmarkBtn, extractPdfBtn, cancelPdfBtn, pdfTextOutput);
    pdfStatus.textContent = `Loaded ${file.name}. Text extraction runs locally.`;
    currentDocumentReady.then(async record => {
      if (!record || generation !== pdfGeneration) return;
      try {
        const position = await study.documents.getReadingPosition(currentPdfRecord.id);
        if (generation !== pdfGeneration || !position?.page) return;
        pageInput.value = String(position.page);
        frame.src = currentPdfUrl + "#page=" + position.page;
      } catch { /* The preview remains usable if progress storage is unavailable. */ }
    });
    void currentDocumentReady.then(() => refreshSavedDocuments());
  });
  const officeReaderLabel = el("p", {
    textContent: "OFFICE DOCUMENTS · DOCX and PPTX are read locally. Macros, embedded objects and external links are never executed."
  });
  const docxInput = el("input", {
    className: "ui-field", type: "file", accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "aria-label": "Choose a DOCX file"
  });
  const docxStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  docxStatus.textContent = "Choose a Word document to extract its text into the local library.";
  const pptxInput = el("input", {
    className: "ui-field", type: "file", accept: ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "aria-label": "Choose a PPTX file"
  });
  const pptxStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  pptxStatus.textContent = "Choose a PowerPoint file to extract slide text into the local library.";

  async function readOfficeFile(file, fileType, statusNode) {
    if (!file) return;
    if (file.size > MAX_OFFICE_FILE_BYTES) {
      statusNode.textContent = "Office files must be 25 MB or smaller.";
      return;
    }
    statusNode.textContent = "Reading " + fileType.toUpperCase() + " locally…";
    try {
      const JSZip = await loadJsZipImpl();
      const archive = await JSZip.loadAsync(await file.arrayBuffer(), { checkCRC32: false });
      let pages;
      let pageCount;
      let complete = true;
      if (fileType === "docx") {
        const result = await readDocxArchive(archive, { DOMParserImpl });
        pages = [{ pageNumber: 1, text: result.text }];
        pageCount = 1;
      } else {
        const result = await readPptxArchive(archive, { DOMParserImpl });
        if (!result.textChars) throw new Error("No readable text was found in this presentation.");
        pages = result.slides.map(slide => ({ pageNumber: slide.slideNumber, text: slide.text }));
        pageCount = result.slideCount;
        complete = !result.truncated && result.slidesExtracted === result.slidesFound;
      }
      const id = fileType + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      await study.documents.save({ id, name: file.name, fileType, pages, pageCount, pagesExtracted: pages.length, complete });
      pdfTextOutput.value = fileType === "pptx"
        ? pages.map(page => "[Slide " + page.pageNumber + "]\n" + page.text).join("\n\n")
        : pages[0].text;
      pdfControlsHost.append(pdfTextOutput);
      activeSavedDocumentId = id;
      activeSavedDocumentType = fileType;
      activeSavedDocumentName = file.name || "";
      currentPdfExtractionResult = null;
      savePdfTextBtn.hidden = true;
      await refreshSavedDocuments();
      statusNode.textContent = fileType === "pptx"
        ? "Extracted " + pages.length + " slide(s) from " + file.name + " and saved locally."
        : "Extracted " + pages[0].text.length.toLocaleString() + " characters from " + file.name + " and saved locally.";
      if (!complete) statusNode.textContent += " The saved text is partial because the safety limit was reached.";
    } catch (error) {
      statusNode.textContent = error?.message || "Could not read this Office document locally.";
    }
  }
  docxInput.addEventListener("change", () => readOfficeFile(docxInput.files?.[0], "docx", docxStatus));
  pptxInput.addEventListener("change", () => readOfficeFile(pptxInput.files?.[0], "pptx", pptxStatus));
  const textReaderLabel = el("p", {
    textContent: "TEXT DOCUMENTS · TXT and Markdown are imported as plain text. Markdown is not rendered as HTML."
  });
  const textDocumentInput = el("input", {
    className: "ui-field", type: "file", accept: ".txt,.md,.markdown,text/plain,text/markdown",
    "aria-label": "Choose a TXT or Markdown file"
  });
  const textDocumentStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  textDocumentStatus.textContent = "Choose a text file to save it to the local document library.";
  textDocumentInput.addEventListener("change", async () => {
    const file = textDocumentInput.files?.[0];
    if (!file) return;
    try {
      textDocumentStatus.textContent = "Reading text locally…";
      const result = await readTextDocument(file);
      const id = result.fileType + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      await study.documents.save({
        id,
        name: result.name,
        fileType: result.fileType,
        pages: [{ pageNumber: 1, text: result.text }],
        pageCount: 1,
        pagesExtracted: 1,
        complete: true
      });
      pdfTextOutput.value = result.text;
      pdfControlsHost.append(pdfTextOutput);
      activeSavedDocumentId = id;
      activeSavedDocumentType = result.fileType;
      activeSavedDocumentName = result.name || "";
      currentPdfExtractionResult = null;
      savePdfTextBtn.hidden = true;
      await refreshSavedDocuments();
      textDocumentStatus.textContent = "Imported " + result.name + " locally (" +
        result.characterCount.toLocaleString() + " characters, " + result.lineCount + " lines).";
    } catch (error) {
      textDocumentStatus.textContent = error.message || "Could not read this text document.";
    } finally { textDocumentInput.value = ""; }
  });

  const ocrLabel = el("p", {
    textContent: "LOCAL OCR · English and Hindi text recognition runs locally on images (max 10 MB) or one scanned PDF page at a time."
  });
  const ocrLanguageSelect = el("select", { className: "ui-field", "aria-label": "OCR language" }, [
    el("option", { value: "eng+hin", textContent: "English + Hindi (eng+hin)" }),
    el("option", { value: "eng", textContent: "English only (eng)" }),
    el("option", { value: "hin", textContent: "Hindi only (hin)" })
  ]);
  ocrLanguageSelect.value = "eng+hin";
  const ocrImageInput = el("input", {
    className: "ui-field",
    type: "file",
    accept: "image/png,image/jpeg,image/webp,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.bmp,.gif",
    "aria-label": "Choose an image for OCR"
  });
  const ocrProgress = el("progress", { className: "study-ocr-progress", value: 0, "aria-label": "OCR progress" });
  ocrProgress.setAttribute("max", "100");
  ocrProgress.hidden = true;
  const ocrStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  ocrStatus.textContent = "Choose an image or load a PDF and click OCR CURRENT PDF PAGE.";
  let activeOcrCancel = null;
  let ocrBusy = false;
  const ocrCancelBtn = button("CANCEL OCR", "drawer-action", () => {
    activeOcrCancel?.();
  });
  ocrCancelBtn.hidden = true;

  async function runOcrJob({ label, inputPromise, onRecognized }) {
    if (ocrBusy) {
      ocrStatus.textContent = "Wait for the current OCR job to finish or cancel it first.";
      return;
    }
    ocrBusy = true;
    let cancelled = false;
    let worker = null;
    activeOcrCancel = () => {
      cancelled = true;
      ocrStatus.textContent = "Cancelling local OCR…";
      void worker?.terminate();
    };
    ocrCancelBtn.hidden = false;
    ocrProgress.hidden = false;
    ocrProgress.value = 0;
    ocrStatus.textContent = "Preparing local OCR for " + label + "…";
    try {
      const input = await inputPromise();
      if (cancelled) return;
      worker = await createOcrWorkerImpl({
        language: ocrLanguageSelect.value || "eng+hin",
        onProgress: (msg) => {
          if (cancelled) return;
          const pct = Math.max(0, Math.min(100, Math.round((Number(msg?.progress) || 0) * 100)));
          ocrProgress.value = pct;
          const stage = msg?.status ? String(msg.status) : "recognizing";
          ocrStatus.textContent = `OCR (${stage}) · ${pct}%`;
        }
      });
      if (cancelled) return;
      const result = await worker.recognize(input);
      if (cancelled) return;
      const quality = summarizeOcrQuality(result);
      await onRecognized({ ...result, quality });
      const confText = quality.confidence === null ? "confidence unrated" : `confidence ${quality.confidence}% (${quality.rating})`;
      ocrStatus.textContent = `OCR finished (${confText}, ${quality.wordCount} words).` +
        (quality.warning ? " " + quality.warning : " Review OCR text for recognition errors.");
    } catch (error) {
      if (cancelled) {
        ocrStatus.textContent = "OCR cancelled.";
      } else {
        ocrStatus.textContent = error?.message || "Local OCR failed.";
      }
    } finally {
      try { await worker?.terminate(); } catch {}
      activeOcrCancel = null;
      ocrBusy = false;
      ocrCancelBtn.hidden = true;
      ocrProgress.hidden = true;
    }
  }

  ocrImageInput.addEventListener("change", async () => {
    const file = ocrImageInput.files?.[0];
    if (!file) return;
    try {
      const meta = validateOcrImageFile(file);
      await runOcrJob({
        label: meta.name,
        inputPromise: async () => file,
        onRecognized: async ({ text, quality }) => {
          const clean = text || "(No text recognized)";
          const id = "ocr-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
          await study.documents.save({
            id,
            name: meta.name + " (OCR)",
            fileType: "txt",
            pages: [{ pageNumber: 1, text: clean }],
            pageCount: 1,
            pagesExtracted: 1,
            complete: true
          });
          pdfTextOutput.value = clean;
          pdfControlsHost.append(pdfTextOutput);
          activeSavedDocumentId = id;
          activeSavedDocumentType = "txt";
          activeSavedDocumentName = meta.name + " (OCR)";
          currentPdfExtractionResult = null;
          savePdfTextBtn.hidden = true;
          insightsHost.replaceChildren();
          insightsStatus.textContent = quality.warning || `OCR quality: ${quality.rating}.`;
          await refreshSavedDocuments();
        }
      });
    } catch (error) {
      ocrStatus.textContent = error?.message || "Could not run image OCR.";
    } finally {
      ocrImageInput.value = "";
    }
  });

  const ocrPdfPageBtn = button("OCR CURRENT PDF PAGE", "drawer-action", async () => {
    const file = currentPdfFile;
    if (!file || !currentPdfRecord) {
      ocrStatus.textContent = "Choose a PDF first to run page OCR.";
      return;
    }
    if (file.size > MAX_PDF_FILE_BYTES) {
      ocrStatus.textContent = "This PDF exceeds the 50 MB local limit.";
      return;
    }
    const targetPage = Math.max(1, Math.trunc(Number(pageInput.value) || 1));
    let pdfDocument = null;
    try {
      await runOcrJob({
        label: `${file.name} p. ${targetPage}`,
        inputPromise: async () => {
          const pdfjs = await loadPdfJsImpl();
          pdfDocument = await pdfjs.getDocument({
            data: new Uint8Array(await file.arrayBuffer()),
            isEvalSupported: false
          }).promise;
          const rendered = await rasterizePdfPageImpl(pdfDocument, targetPage);
          return rendered.canvas;
        },
        onRecognized: async ({ text }) => {
          if (!text) return;
          const existing = await study.documents.get(currentPdfRecord.id);
          const pageMap = new Map((existing?.pages || []).map(p => [p.pageNumber, p.text]));
          pageMap.set(targetPage, text);
          const mergedPages = [...pageMap.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([pageNumber, pageText]) => ({ pageNumber, text: pageText }));
          const pageCount = Math.max(existing?.pageCount || 0, pdfDocument?.numPages || 0, targetPage);
          await study.documents.save({
            id: currentPdfRecord.id,
            name: file.name,
            fileType: "pdf",
            pages: mergedPages,
            pageCount,
            pagesExtracted: mergedPages.length,
            complete: mergedPages.length >= pageCount
          });
          pdfTextOutput.value = mergedPages.map(p => `[Page ${p.pageNumber}]\n${p.text}`).join("\n");
          pdfControlsHost.append(pdfTextOutput);
          activeSavedDocumentId = currentPdfRecord.id;
          activeSavedDocumentType = "pdf";
          activeSavedDocumentName = file.name || "";
          savePdfTextBtn.hidden = true;
          await refreshSavedDocuments();
        }
      });
    } finally {
      if (pdfDocument) {
        try { await pdfDocument.destroy(); } catch {}
      }
    }
  });

  const folderLabel = el("p", {
    textContent: "APPROVED FOLDERS · Search read-only folders granted via the File System Access API. Revoke access anytime."
  });
  const folderQueryInput = el("input", {
    className: "ui-field",
    placeholder: "Search approved folders (min 2 chars)…",
    "aria-label": "Search approved folders"
  });
  const folderStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const approvedFoldersHost = el("div", { className: "study-approved-folders" });
  const folderResultsHost = el("div", { className: "study-folder-results" });

  async function refreshApprovedFolders() {
    try {
      const folders = await folderManager.listFolders();
      approvedFoldersHost.replaceChildren(...folders.map(folder => {
        const row = el("div", { className: "study-inline-form study-approved-folder" });
        const name = el("span", { textContent: folder.name });
        const revokeBtn = button("REVOKE FOLDER", "drawer-action", async () => {
          await folderManager.revokeFolder(folder.id);
          folderResultsHost.replaceChildren();
          folderStatus.textContent = `Revoked access to ${folder.name}.`;
          await refreshApprovedFolders();
        });
        row.append(name, revokeBtn);
        return row;
      }));
      if (!folders.length && !folderStatus.textContent) {
        folderStatus.textContent = "No approved folders yet.";
      }
    } catch {
      approvedFoldersHost.replaceChildren();
    }
  }

  const addFolderBtn = button("ADD APPROVED FOLDER", "drawer-action", async () => {
    try {
      const folder = await folderManager.requestFolder({ showDirectoryPicker: showDirectoryPickerImpl });
      folderStatus.textContent = `Approved read-only access to ${folder.name}.`;
      await refreshApprovedFolders();
    } catch (error) {
      if (error?.name === "AbortError") return;
      folderStatus.textContent = error?.message || "Could not approve this folder.";
    }
  });
  const searchFoldersBtn = button("SEARCH FOLDERS", "drawer-action", async () => {
    try {
      const result = await folderManager.search(folderQueryInput.value);
      folderResultsHost.replaceChildren(...result.matches.map(match =>
        el("p", { textContent: `${match.folderName}/${match.relativePath} (${match.matchType}) · ${match.snippet}` })
      ));
      folderStatus.textContent = result.matches.length
        ? `Found ${result.matches.length} match(es) across ${result.filesScanned} file(s).` +
          (result.limitReached ? " Scan cap reached." : "")
        : `No matches found across ${result.filesScanned} scanned file(s).`;
    } catch (error) {
      folderResultsHost.replaceChildren();
      folderStatus.textContent = error?.message || "Could not search approved folders.";
    }
  });

  compareRow.append(compareDocsBtn);
  pdfBox.append(pdfLabel, pdfInput, pdfControlsHost, pdfStatus, savePdfTextBtn, summarizeBtn, explainBtn, selectionFlashcardBtn, readAloudBtn, readAloudRate, readAloudPauseBtn, readAloudStopBtn, insightsStatus, insightsHost, ocrLabel, ocrLanguageSelect, ocrImageInput, ocrPdfPageBtn, ocrCancelBtn, ocrProgress, ocrStatus, savedDocumentsStatus, savedDocumentsHost, compareRow, citationStatus, citationsHost, officeReaderLabel, docxInput, docxStatus, pptxInput, pptxStatus, textReaderLabel, textDocumentInput, textDocumentStatus, folderLabel, addFolderBtn, folderQueryInput, searchFoldersBtn, folderStatus, approvedFoldersHost, folderResultsHost);
  void refreshSavedDocuments();
  void refreshApprovedFolders();

  const timetableCsvInput = el("input", { className: "ui-field", type: "file", accept: ".csv,text/csv", "aria-label": "Import timetable CSV" });
  timetableCsvInput.addEventListener("change", async () => {
    const file = timetableCsvInput.files?.[0];
    if (!file || typeof study.importTimetableCsv !== "function") return;
    try {
      const result = study.importTimetableCsv(await file.text());
      scheduleStatus.textContent = `Imported ${result.importedCount} class(es) from CSV.`;
      renderSchedule();
    } catch (error) {
      scheduleStatus.textContent = error?.message || "Could not import timetable CSV.";
    } finally {
      timetableCsvInput.value = "";
    }
  });
  const quietInitial = typeof study.reminders?.getQuietHours === "function"
    ? study.reminders.getQuietHours()
    : { enabled: false, startHour: 22, endHour: 7 };
  const quietEnabledCheck = el("input", { type: "checkbox", checked: quietInitial.enabled, "aria-label": "Enable reminder quiet hours" });
  const quietStartIn = el("input", { className: "ui-field", type: "number", min: "0", max: "23", value: String(quietInitial.startHour), "aria-label": "Quiet hours start" });
  const quietEndIn = el("input", { className: "ui-field", type: "number", min: "0", max: "23", value: String(quietInitial.endHour), "aria-label": "Quiet hours end" });
  const saveQuietBtn = button("SAVE QUIET HOURS", "drawer-action", () => {
    if (typeof study.reminders?.setQuietHours !== "function") return;
    const saved = study.reminders.setQuietHours({
      enabled: Boolean(quietEnabledCheck.checked),
      startHour: Number(quietStartIn.value),
      endHour: Number(quietEndIn.value)
    });
    quietEnabledCheck.checked = saved.enabled;
    quietStartIn.value = String(saved.startHour);
    quietEndIn.value = String(saved.endHour);
    scheduleStatus.textContent = saved.enabled
      ? `Quiet hours active (${String(saved.startHour).padStart(2, "0")}:00–${String(saved.endHour).padStart(2, "0")}:00).`
      : "Quiet hours disabled.";
  });
  const backupStatus = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const preRestoreDownloadBtn = button("DOWNLOAD PRE-RESTORE SNAPSHOT", "drawer-action", () => {
    const snapshot = typeof study.lastPreRestoreBackup === "function" ? study.lastPreRestoreBackup() : null;
    if (!snapshot) return;
    const blob = new Blob([snapshot], { type: "application/json" });
    const url = createObjectUrl(blob);
    const a = el("a", { href: url, download: "oracle-study-pre-restore-" + new Date().toISOString().slice(0, 10) + ".json" });
    a.click();
    revokeObjectUrl(url);
  });
  preRestoreDownloadBtn.hidden = !(typeof study.lastPreRestoreBackup === "function" && study.lastPreRestoreBackup());
  const backupBtn = button(study.backupReminderDue() ? "BACKUP REMINDER · EXPORT NOW" : "EXPORT STUDY BACKUP", "drawer-action", () => {
    const blob = new Blob([study.backup()], { type: "application/json" });
    const url = createObjectUrl(blob);
    const a = el("a", { href: url, download: "oracle-study-backup-" + new Date().toISOString().slice(0, 10) + ".json" });
    a.click();
    revokeObjectUrl(url);
    study.markBackupDone();
    backupBtn.textContent = "BACKUP EXPORTED";
  });
  const downloadStudyReport = async (ext, buildBlobFn, successMsg) => {
    try {
      const report = buildStudyReportData(study);
      const blob = await buildBlobFn(report);
      const url = createObjectUrl(blob);
      const a = el("a", { href: url, download: `oracle-study-report-${new Date().toISOString().slice(0, 10)}.${ext}` });
      a.click();
      revokeObjectUrl(url);
      backupStatus.textContent = successMsg;
    } catch (error) {
      backupStatus.textContent = error?.message || "Could not export study report.";
    }
  };
  const exportReportDocxBtn = button("EXPORT REPORT DOCX", "drawer-action", () =>
    downloadStudyReport("docx", buildStudyReportDocx, "Exported Study report DOCX (originals unchanged).")
  );
  const exportReportXlsxBtn = button("EXPORT REPORT XLSX", "drawer-action", () =>
    downloadStudyReport("xlsx", buildStudyReportXlsx, "Exported Study report XLSX (originals unchanged).")
  );
  const exportReportHtmlBtn = button("EXPORT PRINT / PDF REPORT", "drawer-action", () =>
    downloadStudyReport(
      "html",
      report => new Blob([buildStudyReportPrintHtml(report)], { type: "text/html;charset=utf-8" }),
      "Exported printable HTML/PDF report (originals unchanged)."
    )
  );
  const restoreInput = el("input", { className: "ui-field", type: "file", accept: ".json,application/json", "aria-label": "Restore study backup" });
  restoreInput.addEventListener("change", async () => {
    const file = restoreInput.files?.[0];
    if (!file) return;
    if (!confirmAction("Replace the Study Hub data with this backup?")) {
      restoreInput.value = "";
      return;
    }
    try {
      study.restore(await file.text());
      const report = typeof study.lastMigrationReport === "function" ? study.lastMigrationReport() : null;
      backupStatus.textContent = report && report.migratedFrom < report.version
        ? `Migrated backup v${report.migratedFrom} to v${report.version}; pre-restore safety snapshot saved.`
        : "Study backup restored; pre-restore safety snapshot saved.";
      preRestoreDownloadBtn.hidden = !(typeof study.lastPreRestoreBackup === "function" && study.lastPreRestoreBackup());
      renderTasksAndExams();
      renderCardsAndMistakes();
      renderNotesAndLessons();
      renderSchedule();
      refreshOverview();
      refreshKnowledgeSummary().catch(error => { knowledgeStatus.textContent = error.message || "Knowledge storage is unavailable."; });
    } catch {
      backupStatus.textContent = "This backup file could not be restored.";
    } finally {
      restoreInput.value = "";
    }
  });

  scheduleSec.body.append(
    el("div", { className: "study-inline-form" }, [
      classTitleIn, classWhenIn,
      button("ADD CLASS", "drawer-action", () => {
        const dt = new Date(classWhenIn.value);
        if (!classTitleIn.value.trim() || Number.isNaN(dt.getTime())) {
          scheduleStatus.textContent = "Enter class name and valid date/time.";
          return;
        }
        study.timetable.add(classTitleIn.value.trim(), dt.getTime());
        classTitleIn.value = ""; classWhenIn.value = "";
        scheduleStatus.textContent = "Class added.";
        renderSchedule();
      }),
      timetableCsvInput,
      reminderTitleIn, reminderWhenIn, reminderRepeatIn,
      button("ADD REMINDER", "drawer-action", () => {
        const dt = new Date(reminderWhenIn.value);
        if (!reminderTitleIn.value.trim() || Number.isNaN(dt.getTime())) {
          scheduleStatus.textContent = "Enter reminder text and valid date/time.";
          return;
        }
        study.reminders.add(reminderTitleIn.value.trim(), dt.getTime(), reminderRepeatIn.value);
        reminderTitleIn.value = ""; reminderWhenIn.value = "";
        scheduleStatus.textContent = "Reminder saved (keep ORACLE open for alerts).";
        renderSchedule();
      }),
      el("label", {}, [quietEnabledCheck, el("span", { textContent: " Quiet hours" })]),
      quietStartIn,
      quietEndIn,
      saveQuietBtn,
      scheduleStatus,
      scheduleListHost
    ]),
    pdfBox,
    el("div", { className: "study-inline-form" }, [
      el("p", { textContent: "PRIVACY: " + (study.dataStatus().localOnly ? "LOCAL-ONLY STORAGE · NO CLOUD SYNC" : "Storage status unavailable") }),
      backupBtn,
      preRestoreDownloadBtn,
      exportReportDocxBtn,
      exportReportXlsxBtn,
      exportReportHtmlBtn,
      restoreInput,
      backupStatus
    ])
  );

  mount.append(overviewWrap, focusBox, tasksSec.details, cardsSec.details, notesSec.details, knowledgeSec.details, documentSec.details, scheduleSec.details);
  renderTasksAndExams();
  renderCardsAndMistakes();
  renderNotesAndLessons();
  renderSchedule();
  return Object.freeze({
    refresh: () => {
      renderTasksAndExams();
      renderCardsAndMistakes();
      renderNotesAndLessons();
      renderSchedule();
    }
  });
}
