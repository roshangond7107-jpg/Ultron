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

  async function execute(plan, { approved = false } = {}) {
    if (!plan || !Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > maxSteps) {
      throw new TypeError("Invalid execution plan.");
    }
    if (!approved) return Object.freeze({ status: "approval-required", completed: 0, results: [] });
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
