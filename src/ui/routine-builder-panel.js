/**
 * B-079 & B-080 UI Panel: Multi-step Routine Builder & Study Templates (Morning Study, Exam Week).
 * Mounts inside #tasksMount alongside the Task Dashboard. Always supports dry-run preview before queueing.
 */
import { createRoutineStore } from "../agents/routine-builder.js";

export function mountRoutineBuilderPanel({
  mount,
  runtime = null,
  store = createRoutineStore(),
  documentRef = globalThis.document,
  onQueueRoutine = null
} = {}) {
  if (!mount || !documentRef) return null;
  if (mount.dataset?.routineBuilderMounted === "true") return null;
  mount.dataset.routineBuilderMounted = "true";

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset" && v && typeof v === "object") Object.assign(node.dataset, v);
      else if (k.startsWith("aria-")) node.setAttribute(k, String(v));
      else node[k] = v;
    }
    for (const child of children) if (child) node.append(child);
    return node;
  };

  const section = el("section", { className: "routine-builder-section", "aria-label": "Multi-step routines and templates" });
  const heading = el("h4", { textContent: "ROUTINES & STUDY TEMPLATES" });
  const status = el("p", { className: "study-status-msg", "aria-live": "polite", textContent: "Load a study template or build a custom multi-step routine. Dry-run previews never execute tools." });

  const tplRow = el("div", { className: "panel-action-row" });
  for (const tpl of store.listTemplates()) {
    const btn = el("button", {
      type: "button",
      className: "drawer-action",
      textContent: `LOAD ${tpl.name.toUpperCase()}`,
      dataset: { routineTemplate: tpl.id }
    });
    btn.addEventListener("click", () => {
      const saved = store.fromTemplate(tpl.id);
      status.textContent = `Loaded "${saved.name}" template (${saved.steps.length} steps).`;
      render();
    });
    tplRow.append(btn);
  }

  const nameInput = el("input", {
    type: "text",
    className: "ui-field",
    placeholder: "Routine name (e.g. Evening Revision)",
    "aria-label": "Routine name"
  });
  const stepsInput = el("textarea", {
    className: "ui-field",
    rows: 3,
    placeholder: "One step per line (e.g. Review flashcards)",
    "aria-label": "Routine steps"
  });
  const saveBtn = el("button", { type: "button", className: "drawer-action", textContent: "SAVE ROUTINE" });
  saveBtn.addEventListener("click", () => {
    const lines = String(stepsInput.value || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    try {
      const saved = store.save({
        name: nameInput.value,
        steps: lines.map((line, i) => ({ id: `step-${i + 1}`, title: line, command: line, requiresApproval: false }))
      });
      nameInput.value = "";
      stepsInput.value = "";
      status.textContent = `Saved routine "${saved.name}" (${saved.steps.length} steps).`;
      render();
    } catch (error) {
      status.textContent = error.message || "Could not save routine.";
    }
  });

  const form = el("div", { className: "study-inline-form" }, [nameInput, stepsInput, saveBtn]);
  const previewBox = el("div", { className: "study-list", "aria-label": "Routine dry-run preview" });
  const listHost = el("div", { className: "study-list", "aria-label": "Saved routines" });

  function renderPreview(preview) {
    previewBox.replaceChildren(
      el("strong", {
        textContent: `DRY-RUN PREVIEW · ${preview.name} (${preview.stepCount} steps · ${preview.approvalStepCount} need confirmation)`
      })
    );
    for (const step of preview.steps) {
      previewBox.append(el("p", {
        textContent: `${step.order}. [${step.permissionLevel}] ${step.effectSummary}`
      }));
    }
  }

  function render() {
    const routines = store.list();
    listHost.replaceChildren();
    if (!routines.length) {
      listHost.append(el("p", { textContent: "No saved routines yet. Load Morning Study or Exam Week above." }));
      return;
    }
    for (const routine of routines) {
      const card = el("div", { className: "study-inline-form" }, [
        el("strong", { textContent: `${routine.name} (${routine.steps.length} steps)` })
      ]);
      const actions = el("div", { className: "panel-action-row" });

      const previewBtn = el("button", { type: "button", className: "drawer-action", textContent: "DRY-RUN PREVIEW" });
      previewBtn.addEventListener("click", () => {
        const preview = store.preview(routine, { toolRegistry: runtime?.security ? { permissions: { getPermission: tool => runtime.security.permissions.get(tool) } } : null });
        renderPreview(preview);
        status.textContent = `Dry-run preview ready for "${routine.name}" — no tools were executed.`;
      });

      const queueBtn = el("button", { type: "button", className: "drawer-action", textContent: "QUEUE ROUTINE" });
      queueBtn.addEventListener("click", () => {
        const plan = store.toAgentPlan(routine);
        if (typeof onQueueRoutine === "function") {
          onQueueRoutine(routine, plan);
          status.textContent = `Queued "${routine.name}" (${plan.length} steps).`;
          return;
        }
        if (runtime?.tasks?.start) {
          runtime.tasks.start({ steps: plan }, { requiresApproval: true });
          status.textContent = `Queued "${routine.name}" in Task Operations for approval.`;
        } else {
          status.textContent = `Previewed "${routine.name}" (${plan.length} steps). Task runtime unavailable.`;
        }
      });

      const delBtn = el("button", { type: "button", className: "drawer-action", textContent: "DELETE" });
      delBtn.addEventListener("click", () => {
        store.remove(routine.id);
        status.textContent = `Removed routine "${routine.name}".`;
        render();
      });

      actions.append(previewBtn, queueBtn, delBtn);
      card.append(actions);
      listHost.append(card);
    }
  }

  section.append(heading, status, tplRow, form, previewBox, listHost);
  mount.append(section);
  render();
  return Object.freeze({ render, store });
}
