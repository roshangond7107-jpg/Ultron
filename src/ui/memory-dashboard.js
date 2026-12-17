import { createPersonalMemory } from "../memory/personal-memory.js";

/**
 * Dashboard for local personal memory, adaptive preference memory, and legacy ORACLE data.
 * It never sends data over the network or alters legacy keys.
 */
const SOURCES = Object.freeze([
  ["notes", "Notes"],
  ["tasks", "Tasks"],
  ["timetable", "Timetable"],
  ["quiz", "Study questions"],
  ["links", "Saved links"],
  ["routines", "Routines"],
  ["events", "Reminders"]
]);

function describe(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return String(value ?? "");
  return String(value.what || value.q || value.name || value.msg || value.title || value.text || "");
}

export function readLegacyMemory(storage = globalThis.localStorage) {
  const records = [];
  for (const [key, label] of SOURCES) {
    let values = [];
    try {
      const raw = storage?.getItem("oracle_" + key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) values = parsed;
    } catch { /* Ignore malformed local entries without breaking the dashboard. */ }
    values.forEach((value, index) => {
      const content = describe(value).trim();
      if (!content) return;
      records.push(Object.freeze({
        id: key + ":" + index,
        category: label,
        content: content.slice(0, 2000),
        detail: key === "timetable" && value?.day ? String(value.day) : ""
      }));
    });
  }
  return records;
}

export function searchMemoryRecords(records, query = "") {
  const term = String(query).trim().toLocaleLowerCase();
  if (!term) return records.slice();
  return records.filter(item =>
    (item.category + " " + item.content + " " + item.detail).toLocaleLowerCase().includes(term)
  );
}

export function mountMemoryDashboard({
  documentRef = globalThis.document,
  storage = globalThis.localStorage,
  personalMemory = null,
  confirmAction = msg => globalThis.confirm?.(msg) ?? false,
  onExport = null
} = {}) {
  if (!documentRef || documentRef.getElementById("ultron-memory-dashboard")) return null;
  const host = documentRef.getElementById("ultron-telemetry");
  if (!host) return null;

  const pm = personalMemory || createPersonalMemory({ storage });

  const toggle = documentRef.createElement("button");
  toggle.type = "button";
  toggle.className = "telemetry-action";
  toggle.dataset.memoryToggle = "true";
  toggle.textContent = "OPEN MEMORY";
  toggle.setAttribute("aria-expanded", "false");

  const panel = documentRef.createElement("section");
  panel.id = "ultron-memory-dashboard";
  panel.className = "memory-dashboard";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Local memory dashboard");

  const heading = documentRef.createElement("div");
  heading.className = "memory-dashboard-heading";
  heading.textContent = "LOCAL MEMORY · THIS DEVICE ONLY";

  const statusLine = documentRef.createElement("p");
  statusLine.className = "memory-summary";
  statusLine.setAttribute("aria-live", "polite");

  const search = documentRef.createElement("input");
  search.type = "search";
  search.className = "memory-search";
  search.placeholder = "Search notes, tasks, facts, projects…";
  search.setAttribute("aria-label", "Search saved local information");

  const topicInput = documentRef.createElement("input");
  topicInput.type = "text";
  topicInput.className = "memory-search";
  topicInput.placeholder = "Topic (e.g. study, workflow, goal)";
  topicInput.setAttribute("aria-label", "Personal memory topic");

  const factInput = documentRef.createElement("input");
  factInput.type = "text";
  factInput.className = "memory-search";
  factInput.placeholder = "Remember a personal note or preference";
  factInput.setAttribute("aria-label", "Personal memory note");

  const saveFactBtn = documentRef.createElement("button");
  saveFactBtn.type = "button";
  saveFactBtn.className = "telemetry-action";
  saveFactBtn.textContent = "SAVE MEMORY";

  const prefRow = documentRef.createElement("div");
  prefRow.className = "telemetry-controls";
  const buildSelect = (label, key, options) => {
    const sel = documentRef.createElement("select");
    sel.className = "ui-field";
    sel.setAttribute("aria-label", label);
    for (const [val, txt] of options) {
      const opt = documentRef.createElement("option");
      opt.value = val;
      opt.textContent = txt;
      sel.append(opt);
    }
    sel.addEventListener("change", () => {
      pm.updatePreferences({ [key]: sel.value });
      statusLine.textContent = `Updated ${label}: ${sel.value}`;
    });
    return sel;
  };
  const langSelect = buildSelect("Preferred language", "language", [
    ["auto", "Lang: Auto"], ["en", "Lang: English"], ["hi", "Lang: Hindi"], ["hinglish", "Lang: Hinglish"]
  ]);
  const depthSelect = buildSelect("Answer depth", "answerDepth", [
    ["concise", "Depth: Concise"], ["balanced", "Depth: Balanced"], ["deep", "Depth: Deep"]
  ]);
  const styleSelect = buildSelect("Explanation style", "explanationStyle", [
    ["direct", "Style: Direct"], ["step-by-step", "Style: Step-by-step"], ["conceptual", "Style: Conceptual"], ["examples-first", "Style: Examples-first"]
  ]);
  prefRow.append(langSelect, depthSelect, styleSelect);

  const projectInput = documentRef.createElement("input");
  projectInput.type = "text";
  projectInput.className = "memory-search";
  projectInput.placeholder = "Ongoing project name";
  projectInput.setAttribute("aria-label", "Ongoing project name");
  const addProjectBtn = documentRef.createElement("button");
  addProjectBtn.type = "button";
  addProjectBtn.className = "telemetry-action";
  addProjectBtn.textContent = "ADD PROJECT";

  const exportBtn = documentRef.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "telemetry-action";
  exportBtn.textContent = "EXPORT MEMORY JSON";

  const clearBtn = documentRef.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "telemetry-action";
  clearBtn.textContent = "CLEAR PERSONAL MEMORY";

  const exportPreview = documentRef.createElement("pre");
  exportPreview.className = "telemetry-diagnostics";
  exportPreview.hidden = true;

  const summary = documentRef.createElement("p");
  summary.className = "memory-summary";
  summary.setAttribute("aria-live", "polite");

  const results = documentRef.createElement("div");
  results.className = "memory-results";

  const close = documentRef.createElement("button");
  close.type = "button";
  close.className = "telemetry-action";
  close.textContent = "CLOSE";

  const render = () => {
    const prefs = pm.getPreferences();
    langSelect.value = prefs.language;
    depthSelect.value = prefs.answerDepth;
    styleSelect.value = prefs.explanationStyle;

    const personalFacts = pm.listFacts({ query: search.value });
    const term = String(search.value || "").trim().toLowerCase();
    const projects = pm.listProjects().filter(p => !term || `${p.name} ${p.summary} ${p.status}`.toLowerCase().includes(term));
    const legacyRecords = searchMemoryRecords(readLegacyMemory(storage), search.value);
    const total = personalFacts.length + projects.length + legacyRecords.length;

    results.replaceChildren();
    summary.textContent = `${total} saved item${total === 1 ? "" : "s"} (${personalFacts.length} facts · ${projects.length} projects · ${legacyRecords.length} device notes/tasks)`;
    if (!total) {
      const empty = documentRef.createElement("p");
      empty.className = "memory-empty";
      empty.textContent = search.value ? "No matching saved information." : "No saved personal facts, projects, notes or tasks found on this device.";
      results.appendChild(empty);
      return;
    }

    for (const project of projects) {
      const card = documentRef.createElement("article");
      card.className = "memory-item";
      const label = documentRef.createElement("small");
      label.textContent = `Project · ${project.status}`;
      const body = documentRef.createElement("p");
      body.textContent = project.name + (project.summary ? ` — ${project.summary}` : "");
      const toggleStatus = documentRef.createElement("button");
      toggleStatus.type = "button";
      toggleStatus.className = "telemetry-action";
      toggleStatus.textContent = project.status === "active" ? "PAUSE PROJECT" : "RESUME PROJECT";
      toggleStatus.addEventListener("click", () => {
        pm.upsertProject({ id: project.id, status: project.status === "active" ? "paused" : "active" });
        render();
      });
      const delProj = documentRef.createElement("button");
      delProj.type = "button";
      delProj.className = "telemetry-action";
      delProj.textContent = "DELETE PROJECT";
      delProj.addEventListener("click", () => {
        pm.deleteProject(project.id);
        render();
      });
      card.append(label, body, toggleStatus, delProj);
      results.appendChild(card);
    }

    for (const fact of personalFacts) {
      const card = documentRef.createElement("article");
      card.className = "memory-item";
      const label = documentRef.createElement("small");
      label.textContent = `Personal · ${fact.topic}${fact.pinned ? " · pinned" : ""}`;
      const content = documentRef.createElement("p");
      content.textContent = fact.content;

      const editField = documentRef.createElement("input");
      editField.type = "text";
      editField.className = "memory-search";
      editField.value = fact.content;
      editField.setAttribute("aria-label", `Edit memory ${fact.id}`);

      const saveEditBtn = documentRef.createElement("button");
      saveEditBtn.type = "button";
      saveEditBtn.className = "telemetry-action";
      saveEditBtn.textContent = "UPDATE FACT";
      saveEditBtn.addEventListener("click", () => {
        const nextText = editField.value.trim();
        if (!nextText) return;
        pm.updateFact(fact.id, { content: nextText });
        statusLine.textContent = "Personal memory updated.";
        render();
      });

      const pinBtn = documentRef.createElement("button");
      pinBtn.type = "button";
      pinBtn.className = "telemetry-action";
      pinBtn.textContent = fact.pinned ? "UNPIN FACT" : "PIN FACT";
      pinBtn.addEventListener("click", () => {
        pm.updateFact(fact.id, { pinned: !fact.pinned });
        render();
      });

      const delBtn = documentRef.createElement("button");
      delBtn.type = "button";
      delBtn.className = "telemetry-action";
      delBtn.textContent = "DELETE FACT";
      delBtn.addEventListener("click", () => {
        pm.deleteFact(fact.id);
        statusLine.textContent = "Personal memory deleted.";
        render();
      });

      card.append(label, content, editField, saveEditBtn, pinBtn, delBtn);
      results.appendChild(card);
    }

    for (const item of legacyRecords) {
      const card = documentRef.createElement("article");
      card.className = "memory-item";
      const category = documentRef.createElement("small");
      category.textContent = item.category + (item.detail ? " · " + item.detail : "");
      const content = documentRef.createElement("p");
      content.textContent = item.content;
      card.append(category, content);
      results.appendChild(card);
    }
  };

  saveFactBtn.addEventListener("click", () => {
    const content = factInput.value.trim();
    if (!content) {
      statusLine.textContent = "Enter a memory note before saving.";
      return;
    }
    pm.addFact({ topic: topicInput.value.trim() || "personal", content });
    factInput.value = "";
    statusLine.textContent = "Saved local personal memory.";
    render();
  });

  addProjectBtn.addEventListener("click", () => {
    const name = projectInput.value.trim();
    if (!name) {
      statusLine.textContent = "Enter a project name first.";
      return;
    }
    pm.upsertProject({ name, status: "active" });
    projectInput.value = "";
    statusLine.textContent = `Tracking project: ${name}`;
    render();
  });

  exportBtn.addEventListener("click", () => {
    const bundle = pm.exportBundle();
    const json = JSON.stringify(bundle, null, 2);
    exportPreview.textContent = json;
    exportPreview.hidden = false;
    onExport?.(bundle, json);
    try {
      if (typeof globalThis.Blob === "function" && typeof globalThis.URL?.createObjectURL === "function") {
        const blob = new globalThis.Blob([json], { type: "application/json" });
        const href = globalThis.URL.createObjectURL(blob);
        const link = documentRef.createElement("a");
        link.href = href;
        link.download = "oracle-personal-memory.json";
        link.click?.();
        setTimeout(() => globalThis.URL.revokeObjectURL?.(href), 5000);
      }
    } catch {}
    statusLine.textContent = `Exported ${bundle.facts.length} fact(s) and ${bundle.projects.length} project(s).`;
  });

  clearBtn.addEventListener("click", () => {
    if (!confirmAction("Clear all saved personal memory facts and projects on this device?")) return;
    pm.clearAll({ confirm: true });
    exportPreview.hidden = true;
    statusLine.textContent = "Cleared personal memory and projects.";
    render();
  });

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    toggle.textContent = panel.hidden ? "OPEN MEMORY" : "CLOSE MEMORY";
    if (!panel.hidden) { search.value = ""; render(); search.focus(); }
  });
  search.addEventListener("input", render);
  close.addEventListener("click", () => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "OPEN MEMORY";
  });

  panel.append(
    heading, statusLine, search,
    topicInput, factInput, saveFactBtn,
    prefRow,
    projectInput, addProjectBtn,
    exportBtn, clearBtn, exportPreview,
    summary, results, close
  );
  host.append(toggle, panel);
  return Object.freeze({ refresh: render, close: () => close.click(), exportBundle: () => pm.exportBundle() });
}
