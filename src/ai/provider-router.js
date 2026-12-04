/**
 * Consent-aware provider router. It contains no credentials and performs no
 * network calls: adapters are injected by the trusted server/runtime layer.
 * Providers are unavailable until explicitly registered and enabled.
 */
const PROVIDER_ID = /^[a-z][a-z0-9._-]{1,39}$/i;
const TASKS = new Set(["general", "reasoning", "coding", "research", "fast"]);

export function inferProviderTask(input) {
  const text = String(input || "").toLowerCase();
  // Image payloads are not supported yet; keep these requests text-only/general.
  if (/\b(image|photo|picture|screenshot|see this|visual)\b/.test(text)) return "general";
  if (/\b(code|coding|program|debug|javascript|python|sql|compile)\b/.test(text)) return "coding";
  if (/\b(research|sources|compare studies|latest|investigate|find evidence)\b/.test(text)) return "research";
  if (/\b(reason|proof|prove|derive|complex|analy[sz]e|strategy|why|explain why)\b/.test(text)) return "reasoning";
  if (/\b(quick|brief|short|fast|one line)\b/.test(text)) return "fast";
  return "general";
}

export function createProviderRouter({ maxInputChars = 8000 } = {}) {
  const providers = new Map();
  let selected = null;
  let routingDefault = null;
  let taskRoutes = {};

  function register(id, handler, { enabled = false, consented = false, tasks = ["general"], label = id } = {}) {
    if (typeof id !== "string" || !PROVIDER_ID.test(id) || typeof handler !== "function") {
      throw new TypeError("A valid provider id and handler are required.");
    }
    if (!Array.isArray(tasks) || tasks.some(task => !TASKS.has(task))) throw new TypeError("Unsupported provider task capability.");
    providers.set(id, { id, handler, enabled: enabled === true && consented === true, consented: consented === true, tasks: new Set(tasks), label: String(label).slice(0, 60) });
    return id;
  }

  function setConsent(id, consented) {
    const item = providers.get(id);
    if (!item) return false;
    item.consented = consented === true;
    item.enabled = item.consented;
    return item.enabled;
  }

  function configureRouting({ defaultProvider = null, routes = {} } = {}) {
    routingDefault = typeof defaultProvider === "string" && providers.has(defaultProvider) ? defaultProvider : null;
    taskRoutes = {};
    if (routes && typeof routes === "object" && !Array.isArray(routes)) {
      for (const [task, id] of Object.entries(routes)) {
        const provider = typeof id === "string" ? providers.get(id) : null;
        if (TASKS.has(task) && provider?.tasks.has(task)) taskRoutes[task] = id;
      }
    }
    return Object.freeze({ defaultProvider: routingDefault, taskRoutes: { ...taskRoutes } });
  }

  function select(id) {
    if (id !== null && (!providers.has(id) || !providers.get(id).enabled)) {
      throw new Error("Provider is not configured and consent-enabled.");
    }
    selected = id;
    return selected;
  }

  function candidates(task, requested) {
    const taskType = task;
    if (requested || selected) {
      const manual = providers.get(requested || selected);
      return manual?.enabled && manual.tasks.has(taskType) ? [manual] : [];
    }
    const routed = taskRoutes[taskType];
    if (routed) {
      const item = providers.get(routed);
      return item?.enabled && item.tasks.has(taskType) ? [item] : [];
    }
    const preferred = routingDefault ? [routingDefault] : [];
    const ordered = [...preferred, ...[...providers.keys()].filter(id => id !== routingDefault)];
    return ordered.map(id => providers.get(id)).filter(item => item?.enabled && item.tasks.has(taskType));
  }

  async function ask(input, { task = "auto", provider: requestedProvider = null, signal, ...context } = {}) {
    if (typeof input !== "string" || !input.trim() || input.length > maxInputChars) {
      return { ok: false, code: "invalid-input", text: "Please send a valid message within the supported length." };
    }
    if (signal?.aborted) return { ok: false, code: "aborted", text: "The request was cancelled." };
    const taskType = task === "auto" ? inferProviderTask(input) : task;
    if (!TASKS.has(taskType)) return { ok: false, code: "unsupported-task", text: "This task type is not supported by the current text-only AI gateway." };
    const available = candidates(taskType, requestedProvider);
    if (!available.length) return { ok: false, code: "provider-not-configured", text: "No consent-enabled provider is available for this task. Nothing was sent." };
    const provider = available[0];
    try {
      const result = await provider.handler({ input: input.trim(), task: taskType, signal, ...context });
      if (signal?.aborted) return { ok: false, code: "aborted", text: "The request was cancelled." };
      const answer = typeof result === "string" ? result : result?.text;
      if (typeof answer !== "string" || !answer.trim()) return { ok: false, code: "invalid-provider-response", text: "The provider returned an invalid response." };
      return { ok: true, code: "ok", provider: provider.id, text: answer.trim().slice(0, 12000) };
    } catch {
      return { ok: false, code: "provider-error", provider: provider.id, text: "The selected provider could not complete the request. No automatic paid fallback was attempted." };
    }
  }

  function list() {
    return [...providers.values()].map(({ id, label, enabled, consented, tasks }) => ({
      id, label, enabled, consented, tasks: [...tasks]
    }));
  }

  return Object.freeze({ register, setConsent, configureRouting, select, ask, list, selected: () => selected });
}
