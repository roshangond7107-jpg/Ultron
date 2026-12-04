/**
 * Small, explicit tool-plan executor. It never executes a plan until approved.
 * The registry remains the sole allow-list of callable capabilities.
 */
const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;

function safeToolName(name) {
  return typeof name === "string" && TOOL_NAME.test(name) ? name : "unknown";
}

export function createAgentOrchestrator({ registry, maxSteps = 8, auditLog = null } = {}) {
  if (!registry || typeof registry.list !== "function" || typeof registry.invoke !== "function") {
    throw new TypeError("A registered tool registry is required.");
  }
  if (auditLog !== null && typeof auditLog?.append !== "function") {
    throw new TypeError("Audit log must provide an append function.");
  }

  function createPlan(steps) {
    if (!Array.isArray(steps) || !steps.length || steps.length > maxSteps) {
      throw new TypeError("A plan must contain between 1 and " + maxSteps + " steps.");
    }
    const allowed = new Set(registry.list().map(tool => tool.name));
    const normalized = steps.map((step, index) => {
      if (!step || typeof step.tool !== "string" || !allowed.has(step.tool)) {
        throw new Error("Step " + (index + 1) + " uses an unregistered tool.");
      }
      return Object.freeze({ tool: step.tool, input: step.input ?? null });
    });
    return Object.freeze({ id: "plan-" + Date.now().toString(36), steps: Object.freeze(normalized) });
  }

  async function recordDecision(plan, actor, result) {
    if (!auditLog) return;
    const argsSummary = "planStepCount=" + plan.steps.length;
    for (const step of plan.steps) {
      await auditLog.append({
        actor,
        tool: safeToolName(step?.tool),
        argsSummary,
        result
      });
    }
  }

  async function execute(plan, { approved = false, denied = false, dryRun = false } = {}) {
    if (!plan || !Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > maxSteps ||
        plan.steps.some(step => !step || typeof step.tool !== "string")) {
      throw new TypeError("Invalid execution plan.");
    }
    if (typeof approved !== "boolean" || typeof denied !== "boolean" || typeof dryRun !== "boolean" || (approved && denied)) {
      throw new TypeError("Invalid approval decision.");
    }
    if (dryRun) {
      const registered = new Map(registry.list().map(tool => [tool.name, tool.description]));
      const unavailableSteps = [];
      const planned = [];
      plan.steps.forEach((step, index) => {
        const description = step && typeof step.tool === "string" ? registered.get(step.tool) : null;
        if (typeof description !== "string" || !description.trim() || description.length > 500) {
          unavailableSteps.push(index + 1);
          return;
        }
        planned.push(Object.freeze({ tool: step.tool, effect: "Would: " + description.trim() }));
      });
      if (unavailableSteps.length) {
        return Object.freeze({
          status: "dry-run-unavailable",
          completed: 0,
          results: Object.freeze([]),
          unavailableSteps: Object.freeze(unavailableSteps)
        });
      }
      return Object.freeze({
        status: "dry-run",
        completed: 0,
        results: Object.freeze([]),
        planned: Object.freeze(planned)
      });
    }
    if (denied) {
      await recordDecision(plan, "user", "approval-denied");
      return Object.freeze({ status: "denied", completed: 0, results: [] });
    }
    if (!approved) {
      await recordDecision(plan, "assistant", "approval-required");
      return Object.freeze({ status: "approval-required", completed: 0, results: [] });
    }
    await recordDecision(plan, "user", "approval-granted");

    const results = [];
    for (const step of plan.steps) {
      try {
        const result = await registry.invoke(step.tool, step.input, { approved: true });
        if (result?.status === "blocked" || result?.status === "approval-required") {
          results.push(Object.freeze({ tool: step.tool, ok: false, error: result.status }));
          break;
        }
        results.push(Object.freeze({ tool: step.tool, ok: true, result }));
      } catch {
        results.push(Object.freeze({ tool: step.tool, ok: false, error: "Tool execution failed." }));
        break;
      }
    }
    return Object.freeze({
      status: results.length === plan.steps.length && results.every(item => item.ok) ? "completed" : "stopped",
      completed: results.filter(item => item.ok).length,
      results: Object.freeze(results)
    });
  }

  return Object.freeze({ createPlan, execute });
}
