const FIELDS = ["time", "actor", "tool", "argsSummary", "result"];

export function filterAuditEntries(entries, { query = "", result = "all" } = {}) {
  const source = Array.isArray(entries) ? entries : [];
  const needle = String(query).trim().toLocaleLowerCase();
  const outcome = String(result || "all").toLocaleLowerCase();
  return source.filter(entry => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    if (outcome !== "all" && String(entry.result || "").toLocaleLowerCase() !== outcome) return false;
    if (!needle) return true;
    return FIELDS.some(field => String(entry[field] ?? "").toLocaleLowerCase().includes(needle));
  });
}

function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replaceAll('"', '""').replace(/\r\n|\r|\n/g, " ") + '"';
}

export function toAuditCsv(entries) {
  const rows = [FIELDS.map(csvCell).join(",")];
  for (const entry of Array.isArray(entries) ? entries : []) {
    rows.push(FIELDS.map(field => csvCell(entry?.[field])).join(","));
  }
  return rows.join("\r\n") + "\r\n";
}
