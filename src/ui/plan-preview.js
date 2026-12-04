import { readRoutineHistory } from "../app/routine-history.js";

const HISTORY_KEY = "oracle_agent_plan_preview_history";
const MAX_STEPS = 8;
const getStorage = () => { try { return globalThis.localStorage; } catch { return null; } };
const clean = (value, max = 120) => String(value ?? "").trim().slice(0, max);
function readPreviewHistory(storage) {
  try {
    const value = JSON.parse(storage?.getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(item => item && typeof item === "object" && typeof item.name === "string" && Array.isArray(item.steps) && Array.isArray(item.planned))
      .slice(0, 20)
      .map(item => ({
        id: clean(item.id, 100),
        name: clean(item.name, 80),
        createdAt: Number(item.createdAt) || 0,
        steps: item.steps.slice(0, MAX_STEPS).map(step => clean(step, 80)).filter(Boolean),
        planned: item.planned.slice(0, MAX_STEPS).map(item => ({ tool: clean(item.tool, 80), effect: clean(item.effect, 500) }))
      }));
  } catch { return []; }
}

export function createPlanPreviewController({ runtime, storage = getStorage(), now = () => Date.now() } = {}) {
  if (!runtime?.agents?.createPlan || !runtime?.agents?.execute || typeof runtime.listTools !== "function") {
    throw new TypeError("The ORACLE agent plan API is unavailable.");
  }
  const list = () => readPreviewHistory(storage);
  const save = history => {
    try { storage?.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 20))); return true; }
    catch { return false; }
  };
  const preview = async (name, toolNames) => {
    const label = clean(name, 80);
    if (!label) throw new TypeError("Give this plan a name.");
    if (!Array.isArray(toolNames) || !toolNames.length || toolNames.length > MAX_STEPS) {
      throw new TypeError("A preview must contain between 1 and 8 registered steps.");
    }
    const available = new Set(runtime.listTools().map(tool => tool.name));
    const steps = toolNames.map(tool => clean(tool, 80));
    if (steps.some(tool => !tool || !available.has(tool))) throw new Error("A selected tool is no longer available. Refresh the tool list.");
    const plan = runtime.agents.createPlan(steps.map(tool => ({ tool })));
    const result = await runtime.agents.execute(plan, { dryRun: true });
    if (result?.status !== "dry-run" || !Array.isArray(result.planned) || result.planned.length !== steps.length) {
      throw new Error("A safe preview is unavailable for one or more steps. No tool was executed.");
    }
    const createdAt = Number(now());
    const entry = {
      id: "plan-preview-" + createdAt.toString(36) + "-" + Math.random().toString(36).slice(2, 7),
      name: label,
      createdAt,
      steps,
      planned: result.planned.map(item => ({ tool: clean(item.tool, 80), effect: clean(item.effect, 500) }))
    };
    const saved = save([entry, ...list().filter(item => item.id !== entry.id)]);
    return Object.freeze({ ...entry, saved });
  };
  const replay = async id => {
    const entry = list().find(item => item.id === id);
    if (!entry) throw new Error("Saved preview not found.");
    return preview(entry.name, entry.steps);
  };
  const remove = id => save(list().filter(item => item.id !== id));
  return Object.freeze({ preview, replay, list, remove });
}

function button(label, action) {
  const node = document.createElement("button");
  node.type = "button";
  node.className = "drawer-action";
  node.textContent = label;
  node.addEventListener("click", action);
  return node;
}
function paragraph(text) {
  const node = document.createElement("p");
  node.textContent = text;
  return node;
}

export function mountPlanPreview(mount, { runtimeProvider = () => window.ULTRON, storage = getStorage() } = {}) {
  if (!mount || mount.querySelector("[data-agent-plan-preview]")) return;
  const runtime = runtimeProvider();
  const section = document.createElement("section");
  section.dataset.agentPlanPreview = "true";
  section.className = "study-card";
  const heading = document.createElement("h4");
  heading.textContent = "ROUTINE HISTORY & DRY-RUN PREVIEW";
  section.append(heading, paragraph("Preview registered tool effects without running them. Real actions remain behind the separate approval flow."));
  const routineHistory = readRoutineHistory({ storage, limit: 8 });
  const historyHeading = document.createElement("h5");
  historyHeading.textContent = "RECENT ROUTINE RUNS";
  section.append(historyHeading);
  if (!routineHistory.length) section.append(paragraph("No routine runs recorded on this device yet."));
  else routineHistory.forEach(item => {
    const row = document.createElement("div");
    row.className = "study-topic-row";
    row.textContent = item.name + " · " + new Date(item.ranAt).toLocaleString() + " · " + item.stepCount + " step(s)";
    section.append(row);
  });
  if (!runtime?.agents || typeof runtime.listTools !== "function") {
    section.append(paragraph("Runtime plan preview is unavailable until the ORACLE runtime is ready."));
    mount.append(section);
    return;
  }
  const tools = runtime.listTools();
  const controller = createPlanPreviewController({ runtime, storage });
  const name = document.createElement("input");
  name.type = "text";
  name.maxLength = 80;
  name.placeholder = "Name this routine preview";
  name.setAttribute("aria-label", "Routine preview name");
  name.style.cssText = "width:100%;margin:8px 0;padding:8px;background:#100b0c;color:#fff;border:1px solid #713039;border-radius:8px";
  const toolSelect = document.createElement("select");
  toolSelect.setAttribute("aria-label", "Registered tool for the next plan step");
  toolSelect.style.cssText = name.style.cssText;
  tools.forEach(tool => {
    const option = document.createElement("option");
    option.value = tool.name;
    option.textContent = tool.name + " — " + tool.description;
    toolSelect.append(option);
  });
  const steps = [];
  const stepList = document.createElement("ol");
  const status = paragraph(tools.length ? "Choose registered tools to build a preview." : "No tools are available. The runtime may be emergency-locked.");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const output = document.createElement("div");
  const renderSteps = () => {
    stepList.replaceChildren();
    steps.forEach((tool, index) => {
      const item = document.createElement("li");
      item.textContent = (index + 1) + ". " + tool;
      const removeStep = button("Remove", () => { steps.splice(index, 1); renderSteps(); });
      item.append(" ", removeStep);
      stepList.append(item);
    });
  };
  const addStep = button("ADD STEP", () => {
    if (!toolSelect.value) return;
    if (steps.length >= MAX_STEPS) { status.textContent = "A preview can contain at most 8 steps."; return; }
    steps.push(toolSelect.value);
    renderSteps();
    status.textContent = steps.length + " step(s) selected.";
  });
  addStep.disabled = tools.length === 0;
  const previewButton = button("PREVIEW EFFECTS (NO EXECUTION)", async () => {
    previewButton.disabled = true;
    try {
      const entry = await controller.preview(name.value, steps);
      output.replaceChildren();
      const title = document.createElement("h5");
      title.textContent = "PLANNED EFFECTS";
      output.append(title);
      entry.planned.forEach(item => output.append(paragraph(item.effect)));
      status.textContent = entry.saved ? "Dry-run saved to local history. No tool was executed." : "Dry-run completed, but local history could not be saved.";
      renderHistory();
    } catch (error) {
      status.textContent = error.message || "Could not preview this plan.";
    } finally { previewButton.disabled = false; }
  });
  const historyHeading2 = document.createElement("h5");
  historyHeading2.textContent = "SAVED PREVIEW HISTORY";
  const historyList = document.createElement("div");
  const renderHistory = () => {
    historyList.replaceChildren();
    const history = controller.list();
    if (!history.length) { historyList.append(paragraph("No dry-run previews saved yet.")); return; }
    history.forEach(item => {
      const row = document.createElement("div");
      row.className = "study-topic-row";
      const label = paragraph(item.name + " · " + new Date(item.createdAt).toLocaleString() + " · " + item.steps.join(" → "));
      row.append(label);
      const replayButton = button("PREVIEW AGAIN", async () => {
        try {
          const next = await controller.replay(item.id);
          status.textContent = next.saved ? "Preview repeated and saved. No tool was executed." : "Preview repeated, but local history could not be saved.";
          renderHistory();
        } catch (error) { status.textContent = error.message || "Could not repeat preview."; }
      });
      const deleteButton = button("DELETE", () => { controller.remove(item.id); renderHistory(); });
      row.append(replayButton, deleteButton);
      historyList.append(row);
    });
  };
  renderHistory();
  section.append(name, toolSelect, addStep, stepList, previewButton, status, output, historyHeading2, historyList);
  mount.append(section);
}
