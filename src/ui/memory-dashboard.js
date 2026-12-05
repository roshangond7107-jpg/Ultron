/**
 * Read-only dashboard for legacy ORACLE data stored on this device.
 * It never sends data over the network or changes existing saved items.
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

export function mountMemoryDashboard({ documentRef = globalThis.document, storage = globalThis.localStorage } = {}) {
  if (!documentRef || documentRef.getElementById("ultron-memory-dashboard")) return null;
  const host = documentRef.getElementById("ultron-telemetry");
  if (!host) return null;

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

  const search = documentRef.createElement("input");
  search.type = "search";
  search.className = "memory-search";
  search.placeholder = "Search notes, tasks, timetable…";
  search.setAttribute("aria-label", "Search saved local information");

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
    const records = searchMemoryRecords(readLegacyMemory(storage), search.value);
    results.replaceChildren();
    summary.textContent = records.length + " saved item" + (records.length === 1 ? "" : "s");
    if (!records.length) {
      const empty = documentRef.createElement("p");
      empty.className = "memory-empty";
      empty.textContent = search.value ? "No matching saved information." : "No saved notes, tasks or other items found on this device.";
      results.appendChild(empty);
      return;
    }
    for (const item of records) {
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

  panel.append(heading, search, summary, results, close);
  host.append(toggle, panel);
  return Object.freeze({ refresh: render, close: () => close.click() });
}
