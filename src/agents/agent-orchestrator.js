/**
 * Small, explicit tool-plan executor. It never executes a plan until approved.
 * The registry remains the sole allow-list of callable capabilities.
 */
const TOOL_NAME = /^[a-z][a-z0-9._-]{1,48}$/i;
const STEP_ID = /^[a-z][a-z0-9._-]{0,47}$/i;
const IDEMPOTENCY_KEY = /^[a-z0-9][a-z0-9._:-]{0,63}$/i;
const MAX_STEP_RETRIES = 3;
const MAX_RETRY_DELAY_MS = 2_000;
let planSequence = 0;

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
      if (step?.type === "approval") {
        if (typeof step.id !== "string" || !STEP_ID.test(step.id) ||
            (step.message !== undefined && (typeof step.message !== "string" || step.message.length > 240))) {
          throw new TypeError("Step " + (index + 1) + " has an invalid approval request.");
        }
        return Object.freeze({ type: "approval", id: step.id, message: step.message || "Confirm this step." });
      }
      if (!step || typeof step.tool !== "string" || !allowed.has(step.tool)) {
        throw new Error("Step " + (index + 1) + " uses an unregistered tool.");
      }
      const normalizedStep = { type: "tool", tool: step.tool, input: step.input ?? null };
      if (step.maxRetries !== undefined) {
        if (!Number.isInteger(step.maxRetries) || step.maxRetries < 0 || step.maxRetries > MAX_STEP_RETRIES) {
          throw new TypeError("Step " + (index + 1) + " maxRetries must be an integer from 0 to " + MAX_STEP_RETRIES + ".");
        }
        normalizedStep.maxRetries = step.maxRetries;
      }
      if (step.retryDelayMs !== undefined) {
        if (!Number.isInteger(step.retryDelayMs) || step.retryDelayMs < 0 || step.retryDelayMs > MAX_RETRY_DELAY_MS) {
          throw new TypeError("Step " + (index + 1) + " retryDelayMs must be an integer from 0 to " + MAX_RETRY_DELAY_MS + ".");
        }
        normalizedStep.retryDelayMs = step.retryDelayMs;
      }
      if (step.idempotencyKey !== undefined) {
        if (typeof step.idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(step.idempotencyKey)) {
          throw new TypeError("Step " + (index + 1) + " idempotencyKey is invalid.");
        }
        normalizedStep.idempotencyKey = step.idempotencyKey;
      }
      if (step.verify !== undefined) {
        if (typeof step.verify !== "function") {
          throw new TypeError("Step " + (index + 1) + " verify must be a function.");
        }
        normalizedStep.verify = step.verify;
      }
      return Object.freeze(normalizedStep);
    });
    return Object.freeze({ id: "plan-" + Date.now().toString(36) + "-" + (++planSequence).toString(36), steps: Object.freeze(normalized) });
  }

  async function recordDecision(plan, actor, result) {
    if (!auditLog) return;
    const argsSummary = "planStepCount=" + plan.steps.length;
    for (const step of plan.steps) {
      await auditLog.append({
        actor,
        tool: step?.type === "approval" ? "approval.step" : safeToolName(step?.tool),
        argsSummary,
        result
      });
    }
  }

  async function execute(plan, {
    approved = false,
    denied = false,
    dryRun = false,
    signal,
    onProgress,
    checkpoint,
    requestApproval,
    verifyStep = null,
    completedKeys = null,
    delay = ms => new Promise(resolve => setTimeout(resolve, ms))
  } = {}) {
    if (!plan || !Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > maxSteps ||
        plan.steps.some(step => step?.type === "approval"
          ? typeof step.id !== "string" || !STEP_ID.test(step.id) || typeof step.message !== "string" || step.message.length > 240
          : !step || typeof step.tool !== "string")) {
      throw new TypeError("Invalid execution plan.");
    }
    if (typeof approved !== "boolean" || typeof denied !== "boolean" || typeof dryRun !== "boolean" || (approved && denied)) {
      throw new TypeError("Invalid approval decision.");
    }
    if (onProgress !== undefined && typeof onProgress !== "function") throw new TypeError("Progress listener must be a function.");
    if (checkpoint !== undefined && typeof checkpoint !== "function") throw new TypeError("Checkpoint must be a function.");
    if (requestApproval !== undefined && typeof requestApproval !== "function") throw new TypeError("Approval handler must be a function.");

    async function progress(event) {
      try { await onProgress?.(Object.freeze(event)); } catch {}
    }

    function stopped(completed, results) {
      return Object.freeze({ status: signal?.aborted ? "cancelled" : "stopped", completed, results: Object.freeze(results) });
    }
    if (dryRun) {
      const registered = new Map(registry.list().map(tool => [tool.name, tool.description]));
      const unavailableSteps = [];
      const planned = [];
      plan.steps.forEach((step, index) => {
        if (step?.type === "approval") {
          planned.push(Object.freeze({ type: "approval", effect: "Would wait for user confirmation." }));
          return;
        }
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
    const executedKeys = new Set(Array.isArray(completedKeys) || completedKeys instanceof Set ? completedKeys : []);
    for (let index = 0; index < plan.steps.length; index += 1) {
      const step = plan.steps[index];
      if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
      if (checkpoint && await checkpoint(Object.freeze({ step: index + 1, totalSteps: plan.steps.length })) === false) {
        return stopped(results.filter(item => item.ok).length, results);
      }
      if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
      if (step.type === "approval") {
        await progress({ type: "approval-required", step: index + 1, totalSteps: plan.steps.length });
        if (!requestApproval) {
          return Object.freeze({
            status: "approval-required",
            completed: results.filter(item => item.ok).length,
            results: Object.freeze(results),
            pendingApproval: Object.freeze({ id: step.id, message: step.message })
          });
        }
        let granted = false;
        try { granted = await requestApproval(Object.freeze({ id: step.id, message: step.message, step: index + 1, totalSteps: plan.steps.length })) === true; }
        catch { granted = false; }
        if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
        if (!granted) {
          if (auditLog) await auditLog.append({ actor: "user", tool: "approval.step", argsSummary: "approvalStep=" + step.id, result: "approval-denied" });
          await progress({ type: "approval-denied", step: index + 1, totalSteps: plan.steps.length });
          return Object.freeze({ status: "denied", completed: results.filter(item => item.ok).length, results: Object.freeze(results) });
        }
        if (auditLog) await auditLog.append({ actor: "user", tool: "approval.step", argsSummary: "approvalStep=" + step.id, result: "approval-granted" });
        await progress({ type: "approval-granted", step: index + 1, totalSteps: plan.steps.length });
        continue;
      }

      if (step.idempotencyKey && executedKeys.has(step.idempotencyKey)) {
        results.push(Object.freeze({ tool: step.tool, ok: true, skippedDuplicate: true, idempotencyKey: step.idempotencyKey }));
        await progress({ type: "step-completed", step: index + 1, totalSteps: plan.steps.length, tool: safeToolName(step.tool) });
        continue;
      }

      const maxAttempts = 1 + (Number.isInteger(step.maxRetries) ? Math.min(MAX_STEP_RETRIES, Math.max(0, step.maxRetries)) : 0);
      const retryDelayMs = Number.isInteger(step.retryDelayMs) ? Math.min(MAX_RETRY_DELAY_MS, Math.max(0, step.retryDelayMs)) : 0;
      const stepVerifier = typeof step.verify === "function" ? step.verify : verifyStep;
      let stepSucceeded = false;
      let lastFailureMessage = "Tool execution failed.";
      let stepValue;

      await progress({ type: "step-started", step: index + 1, totalSteps: plan.steps.length, tool: safeToolName(step.tool) });

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
        if (attempt > 1) {
          await progress({ type: "step-retrying", attempt, step: index + 1, totalSteps: plan.steps.length, tool: safeToolName(step.tool) });
          if (retryDelayMs > 0) await delay(retryDelayMs);
          if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
          if (checkpoint && await checkpoint(Object.freeze({ step: index + 1, totalSteps: plan.steps.length })) === false) {
            return stopped(results.filter(item => item.ok).length, results);
          }
        }
        try {
          stepValue = await registry.invoke(step.tool, step.input, { approved: true, signal });
          if (typeof stepVerifier === "function") {
            const verified = await stepVerifier({ tool: step.tool, input: step.input, result: stepValue, step: index + 1 });
            if (verified === false) {
              lastFailureMessage = "Step verification failed.";
              continue;
            }
          }
          stepSucceeded = true;
          break;
        } catch (error) {
          if (signal?.aborted) return stopped(results.filter(item => item.ok).length, results);
          lastFailureMessage = error?.message === "Step verification failed." ? "Step verification failed." : "Tool execution failed.";
        }
      }

      if (!stepSucceeded) {
        results.push(Object.freeze({ tool: step.tool, ok: false, error: lastFailureMessage, attempts: maxAttempts }));
        await progress({ type: "step-failed", step: index + 1, totalSteps: plan.steps.length, tool: safeToolName(step.tool) });
        break;
      }

      if (step.idempotencyKey) executedKeys.add(step.idempotencyKey);
      results.push(Object.freeze({ tool: step.tool, ok: true, result: stepValue }));
      await progress({ type: "step-completed", step: index + 1, totalSteps: plan.steps.length, tool: safeToolName(step.tool) });
      if (checkpoint && await checkpoint(Object.freeze({ step: index + 1, totalSteps: plan.steps.length })) === false) {
        return stopped(results.filter(item => item.ok).length, results);
      }
    }
    const toolStepCount = plan.steps.filter(step => step.type !== "approval").length;
    return Object.freeze({
      status: signal?.aborted ? "cancelled" : results.length === toolStepCount && results.every(item => item.ok) ? "completed" : "stopped",
      completed: results.filter(item => item.ok).length,
      results: Object.freeze(results)
    });
  }

  return Object.freeze({ createPlan, execute });
}
