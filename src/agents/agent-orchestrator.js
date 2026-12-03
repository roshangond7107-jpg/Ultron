/**
 * Small, explicit tool-plan executor. It never executes a plan until approved.
 * The registry remains the sole allow-list of callable capabilities.
 */
export function createAgentOrchestrator({ registry, maxSteps = 8 } = {}) {
  if (!registry || typeof registry.list !== "function" || typeof registry.invoke !== "function") {
    throw new TypeError("A registered tool registry is required.");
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

  async function execute(plan, { approved = false, dryRun = false } = {}) {
    if (!plan || !Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > maxSteps) {
      throw new TypeError("Invalid execution plan.");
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
    if (!approved) return Object.freeze({ status: "approval-required", completed: 0, results: [] });
    const results = [];
    for (const step of plan.steps) {
      try {
        results.push(Object.freeze({ tool: step.tool, ok: true, result: await registry.invoke(step.tool, step.input) }));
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
