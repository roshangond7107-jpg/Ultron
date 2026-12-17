export const NAV_RAIL_ITEMS = Object.freeze([
  { id: "home", glyph: "◎", label: "Core", title: "Return to conversation centerpiece" },
  { id: "memory", glyph: "◈", label: "Memory", title: "Local personal memory" },
  { id: "universe", glyph: "✧", label: "Universe", title: "Neural knowledge graph" },
  { id: "projects", glyph: "◫", label: "Projects", title: "Project clusters & goals" },
  { id: "study", glyph: "▤", label: "Research", title: "Study Hub, documents & OCR" },
  { id: "tasks", glyph: "⚡", label: "Automation", title: "Tasks & automation queue" },
  { id: "systems", glyph: "⌘", label: "Systems", title: "Windows operations & approvals" },
  { id: "settings", glyph: "⚙", label: "Settings", title: "Preferences & network mode" },
  { id: "diagnostics", glyph: "△", label: "Diagnostics", title: "Capability & offline matrix" },
  { id: "privacy", glyph: "⊘", label: "Privacy", title: "Permissions & local audit" }
]);

/** Creates the slim collapsible spatial navigation rail. */
export function createNavigationRail({
  documentRef = globalThis.document,
  items = NAV_RAIL_ITEMS,
  onSelect = () => {},
  onLowPowerToggle = null
} = {}) {
  if (!documentRef) return null;

  const rail = documentRef.createElement("nav");
  rail.id = "oracleNavRail";
  rail.className = "oracle-nav-rail";
  rail.setAttribute("aria-label", "Workspace navigation rail");

  const expandBtn = documentRef.createElement("button");
  expandBtn.type = "button";
  expandBtn.className = "oracle-rail-toggle";
  expandBtn.setAttribute("aria-expanded", "false");
  expandBtn.setAttribute("aria-label", "Expand or collapse navigation rail");
  const expandGlyph = documentRef.createElement("span");
  expandGlyph.className = "oracle-rail-glyph";
  expandGlyph.textContent = "☰";
  const expandLabel = documentRef.createElement("span");
  expandLabel.className = "oracle-rail-label";
  expandLabel.textContent = "Menu";
  expandBtn.append(expandGlyph, expandLabel);

  expandBtn.addEventListener("click", () => {
    const expanded = !rail.classList.contains("is-expanded");
    rail.classList.toggle("is-expanded", expanded);
    expandBtn.setAttribute("aria-expanded", String(expanded));
  });

  rail.append(expandBtn);

  const buttons = new Map();
  let activeId = "home";

  function setActive(id) {
    activeId = id;
    for (const [key, btn] of buttons) {
      const selected = key === id;
      btn.classList.toggle("is-active", selected);
      btn.setAttribute("aria-current", selected ? "page" : "false");
    }
  }

  for (const item of items) {
    const btn = documentRef.createElement("button");
    btn.type = "button";
    btn.className = "oracle-rail-item" + (item.id === activeId ? " is-active" : "");
    btn.dataset.railSection = item.id;
    btn.title = item.title || item.label;
    btn.setAttribute("aria-label", item.label);
    btn.setAttribute("aria-current", item.id === activeId ? "page" : "false");

    const glyph = documentRef.createElement("span");
    glyph.className = "oracle-rail-glyph";
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = item.glyph;

    const label = documentRef.createElement("span");
    label.className = "oracle-rail-label";
    label.textContent = item.label;

    btn.append(glyph, label);
    btn.addEventListener("click", () => {
      setActive(item.id);
      onSelect(item.id);
    });
    buttons.set(item.id, btn);
    rail.append(btn);
  }

  let lowPowerBtn = null;
  if (typeof onLowPowerToggle === "function") {
    const footer = documentRef.createElement("div");
    footer.className = "oracle-rail-footer";
    lowPowerBtn = documentRef.createElement("button");
    lowPowerBtn.type = "button";
    lowPowerBtn.className = "oracle-rail-item";
    lowPowerBtn.setAttribute("aria-pressed", "false");
    lowPowerBtn.title = "Toggle low-power static core";
    lowPowerBtn.setAttribute("aria-label", "Low-power core mode");
    const glyph = documentRef.createElement("span");
    glyph.className = "oracle-rail-glyph";
    glyph.textContent = "◐";
    const label = documentRef.createElement("span");
    label.className = "oracle-rail-label";
    label.textContent = "Eco core";
    lowPowerBtn.append(glyph, label);
    lowPowerBtn.addEventListener("click", () => {
      const next = lowPowerBtn.getAttribute("aria-pressed") !== "true";
      lowPowerBtn.setAttribute("aria-pressed", String(next));
      lowPowerBtn.classList.toggle("is-active", next);
      onLowPowerToggle(next);
    });
    footer.append(lowPowerBtn);
    rail.append(footer);
  }

  return Object.freeze({
    element: rail,
    setActive,
    getActive: () => activeId,
    setExpanded(expanded) {
      rail.classList.toggle("is-expanded", Boolean(expanded));
      expandBtn.setAttribute("aria-expanded", String(Boolean(expanded)));
    }
  });
}
