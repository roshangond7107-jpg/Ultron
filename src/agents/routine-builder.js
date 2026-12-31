/**
 * B-079 & B-080: Multi-step Routine Builder & Study Templates (Morning Study, Exam Week).
 * Local-only persistence, dry-run preview without execution, and agent-plan conversion.
 */

const MAX_TITLE_LENGTH = 80;
const MAX_STEP_TITLE_LENGTH = 100;
const MAX_COMMAND_LENGTH = 160;
const DEFAULT_MAX_ROUTINES = 30;
const DEFAULT_MAX_STEPS = 12;

export const ROUTINE_TEMPLATES = Object.freeze([
  Object.freeze({
    id: "morning-study",
    name: "Morning Study",
    category: "study",
    description: "Review today's schedule, drill due flashcards, and start a 25-minute focus block.",
    steps: Object.freeze([
      Object.freeze({
        id: "step-1",
        title: "Check next class and today's study overview",
        tool: "study.overview",
        command: "study overview",
        requiresApproval: false
      }),
      Object.freeze({
        id: "step-2",
        title: "Review due SM-2 flashcards",
        tool: "study.flashcards.review",
        command: "review flashcards",
        requiresApproval: false
      }),
      Object.freeze({
        id: "step-3",
        title: "Start 25-minute morning focus timer",
        tool: "study.focus.start",
        command: "start focus timer 25",
        requiresApproval: true
      })
    ])
  }),
  Object.freeze({
    id: "exam-week",
    name: "Exam Week",
    category: "study",
    description: "Inspect exam countdowns, target weak topics, review mistake notebook, and run a timed quiz.",
    steps: Object.freeze([
      Object.freeze({
        id: "step-1",
        title: "Check exam countdowns and daily revision plan",
        tool: "study.exam.plan",
        command: "exam plan",
        requiresApproval: false
      }),
      Object.freeze({
        id: "step-2",
        title: "Inspect weak-topic priorities",
        tool: "study.weakTopics",
        command: "weak topics",
        requiresApproval: false
      }),
      Object.freeze({
        id: "step-3",
        title: "Review mistake notebook entries",
        tool: "study.mistakes.review",
        command: "review mistakes",
        requiresApproval: false
      }),
      Object.freeze({
        id: "step-4",
        title: "Generate a focused revision quiz from notes",
        tool: "study.quiz.generate",
        command: "generate quiz",
        requiresApproval: true
      })
    ])
  })
]);

function cleanText(value, maxLen) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function normalizeToolName(value) {
  const cleaned = String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return /^[a-z][a-z0-9._-]{1,48}$/.test(cleaned) ? cleaned : "routine.step";
}

function normalizeStep(step, index) {
  if (!step || typeof step !== "object") {
    const title = cleanText(step, MAX_STEP_TITLE_LENGTH);
    if (!title) return null;
    return {
      id: `step-${index + 1}`,
      title,
      tool: "routine.step",
      command: cleanText(title, MAX_COMMAND_LENGTH),
      requiresApproval: false
    };
  }
  const title = cleanText(step.title || step.command || step.tool, MAX_STEP_TITLE_LENGTH);
  if (!title) return null;
  return {
    id: cleanText(step.id, 32) || `step-${index + 1}`,
    title,
    tool: normalizeToolName(step.tool || "routine.step"),
    command: cleanText(step.command || title, MAX_COMMAND_LENGTH),
    requiresApproval: Boolean(step.requiresApproval)
  };
}

export function validateRoutine(input, { maxSteps = DEFAULT_MAX_STEPS } = {}) {
  if (!input || typeof input !== "object") {
    throw new TypeError("Routine definition must be an object.");
  }
  const name = cleanText(input.name, MAX_TITLE_LENGTH);
  if (!name) throw new Error("Routine name is required.");
  const rawSteps = Array.isArray(input.steps) ? input.steps : [];
  if (rawSteps.length === 0) throw new Error("Routine must contain at least one step.");
  if (rawSteps.length > maxSteps) throw new Error(`Routine cannot exceed ${maxSteps} steps.`);
  const steps = rawSteps.map((s, idx) => normalizeStep(s, idx)).filter(Boolean);
  if (steps.length === 0) throw new Error("Routine must contain at least one valid step.");
  const id = cleanText(input.id, 48) || `routine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name,
    category: cleanText(input.category || "custom", 24) || "custom",
    description: cleanText(input.description || "", 200),
    templateId: input.templateId ? cleanText(input.templateId, 40) : null,
    steps,
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : new Date().toISOString()
  };
}

/**
 * Dry-run preview (A-018 compatible): inspects every step without executing any tool handler.
 */
export function previewRoutine(routine, { toolRegistry = null } = {}) {
  const valid = validateRoutine(routine);
  const steps = valid.steps.map((step, index) => {
    const permissionLevel = toolRegistry?.permissions?.getPermission
      ? toolRegistry.permissions.getPermission(step.tool)
      : (step.requiresApproval ? "ask-first" : "safe");
    const blocked = permissionLevel === "blocked";
    const needsApproval = blocked ? true : (step.requiresApproval || permissionLevel === "ask-first");
    return {
      order: index + 1,
      id: step.id,
      title: step.title,
      tool: step.tool,
      command: step.command,
      permissionLevel,
      blocked,
      needsApproval,
      effectSummary: blocked
        ? `Blocked by permission policy (${step.tool}).`
        : needsApproval
          ? `Will pause for explicit confirmation before running "${step.title}".`
          : `Will run local step "${step.title}" (${step.tool}).`
    };
  });
  return {
    dryRun: true,
    routineId: valid.id,
    name: valid.name,
    stepCount: steps.length,
    approvalStepCount: steps.filter(s => s.needsApproval && !s.blocked).length,
    blockedStepCount: steps.filter(s => s.blocked).length,
    steps
  };
}

export function toAgentPlan(routine) {
  const valid = validateRoutine(routine);
  return valid.steps.map(step => ({
    id: step.id,
    tool: step.tool,
    input: { command: step.command, routineId: valid.id, routineName: valid.name },
    requiresApproval: step.requiresApproval,
    description: step.title
  }));
}

export function createRoutineStore({
  storage = globalThis.localStorage,
  storageKey = "oracle_routines_v1",
  maxRoutines = DEFAULT_MAX_ROUTINES,
  maxSteps = DEFAULT_MAX_STEPS
} = {}) {
  function readAll() {
    try {
      const raw = storage?.getItem?.(storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const valid = [];
      for (const item of parsed) {
        try { valid.push(validateRoutine(item, { maxSteps })); } catch { /* skip corrupt entry */ }
      }
      return valid.slice(0, maxRoutines);
    } catch {
      return [];
    }
  }

  function writeAll(list) {
    try {
      storage?.setItem?.(storageKey, JSON.stringify(list.slice(0, maxRoutines)));
      return true;
    } catch {
      return false;
    }
  }

  return Object.freeze({
    list() {
      return readAll();
    },
    listTemplates() {
      return ROUTINE_TEMPLATES.map(tpl => ({
        ...tpl,
        steps: tpl.steps.map(s => ({ ...s }))
      }));
    },
    save(input) {
      const routine = validateRoutine(input, { maxSteps });
      const current = readAll().filter(item => item.id !== routine.id);
      if (current.length >= maxRoutines) {
        throw new Error(`Routine limit (${maxRoutines}) reached. Delete an unused routine first.`);
      }
      const next = [routine, ...current];
      writeAll(next);
      return routine;
    },
    fromTemplate(templateId, overrides = {}) {
      const tpl = ROUTINE_TEMPLATES.find(item => item.id === templateId);
      if (!tpl) throw new Error(`Unknown routine template: ${String(templateId)}`);
      return this.save({
        id: overrides.id || `${tpl.id}-${Date.now().toString(36)}`,
        name: overrides.name || tpl.name,
        category: tpl.category,
        description: overrides.description || tpl.description,
        templateId: tpl.id,
        steps: overrides.steps || tpl.steps.map(s => ({ ...s }))
      });
    },
    remove(id) {
      const current = readAll();
      const next = current.filter(item => item.id !== id);
      if (next.length === current.length) return false;
      writeAll(next);
      return true;
    },
    preview(routineOrId, options) {
      const target = typeof routineOrId === "string"
        ? readAll().find(item => item.id === routineOrId) || ROUTINE_TEMPLATES.find(item => item.id === routineOrId)
        : routineOrId;
      if (!target) throw new Error("Routine not found.");
      return previewRoutine(target, options);
    },
    toAgentPlan
  });
}
