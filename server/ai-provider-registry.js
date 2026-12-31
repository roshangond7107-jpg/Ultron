const PROVIDERS = Object.freeze({
  openai: { kind: "openai", key: "AI_OPENAI_API_KEY", model: "AI_OPENAI_MODEL", base: "AI_OPENAI_BASE_URL", fallback: "https://api.openai.com/v1/" },
  grok: { kind: "openai", key: "AI_GROK_API_KEY", model: "AI_GROK_MODEL", base: "AI_GROK_BASE_URL", fallback: "https://api.x.ai/v1/" },
  anthropic: { kind: "anthropic", key: "AI_ANTHROPIC_API_KEY", model: "AI_ANTHROPIC_MODEL" },
  gemini: { kind: "gemini", key: "AI_GEMINI_API_KEY", model: "AI_GEMINI_MODEL" },
  ollama: { kind: "ollama", key: null, model: "AI_OLLAMA_MODEL", base: "AI_OLLAMA_BASE_URL", fallback: "http://127.0.0.1:11434/v1/" }
});

const TASKS = new Set(["general", "reasoning", "coding", "research", "fast"]);
const TASK_CAPABILITIES = Object.freeze({
  openai: Object.freeze(["general", "reasoning", "coding", "fast"]),
  grok: Object.freeze(["general", "reasoning", "fast"]),
  anthropic: Object.freeze(["general", "reasoning", "coding", "research", "fast"]),
  gemini: Object.freeze(["general", "research", "fast"]),
  ollama: Object.freeze(["general", "reasoning", "coding", "fast"]),
  custom: Object.freeze(["general", "reasoning", "coding", "research", "fast"])
});
const tasksFor = id => TASK_CAPABILITIES[id] || TASK_CAPABILITIES.custom;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

function safeLoopbackBase(value) {
  try {
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) return null;
    if (!LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    return url;
  } catch { return null; }
}

function safeBase(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    return url;
  } catch { return null; }
}

export function createServerProviderRegistry({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const configs = new Map();
  for (const [id, spec] of Object.entries(PROVIDERS)) {
    const key = spec.key ? env[spec.key] : "";
    const model = env[spec.model];
    if (!model || (spec.key && !key)) continue;
    let base = null;
    if (spec.kind === "openai") {
      base = safeBase(env[spec.base] || spec.fallback);
      if (!base) continue;
    } else if (spec.kind === "ollama") {
      base = safeLoopbackBase(env[spec.base] || spec.fallback);
      if (!base) continue;
    }
    configs.set(id, { id, kind: spec.kind, key, model, base });
  }
  // Backward-compatible custom OpenAI-compatible gateway configuration.
  if (!configs.size && env.AI_API_KEY && env.AI_MODEL) {
    const base = safeBase(env.AI_BASE_URL);
    if (base) configs.set("custom", { id: "custom", kind: "openai", key: env.AI_API_KEY, model: env.AI_MODEL, base });
  }
  const configured = [...configs.keys()];
  let taskRoutes = {};
  try {
    const parsed = JSON.parse(env.AI_TASK_ROUTES || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) taskRoutes = parsed;
  } catch {}

  function choose(requested, task = "general") {
    if (!TASKS.has(task)) return null;
    const id = requested || taskRoutes[task] || env.AI_DEFAULT_PROVIDER || configured[0];
    const config = configs.get(id);
    return config && tasksFor(id).includes(task) ? config : null;
  }

  async function complete({ messages, mode, languageInstruction, preferenceInstruction, provider, task = "general", signal }) {
    const config = choose(provider, task);
    if (!config) return { ok: false, code: "provider-not-configured" };
    const system = (mode === "ULTRON" ? "You are ULTRON, concise and execution-oriented. Never claim an action succeeded until verified." : "You are ORACLE, calm, clear and conversational.") + " " + languageInstruction + preferenceInstruction;
    const conversation = messages.map(({ role, content }) => ({ role, content }));
    let url, headers, body;
    if (config.kind === "openai" || config.kind === "ollama") {
      url = new URL("chat/completions", config.base).toString();
      headers = config.kind === "ollama"
        ? { "content-type": "application/json" }
        : { authorization: "Bearer " + config.key, "content-type": "application/json" };
      body = { model: config.model, messages: [{ role: "system", content: system }, ...conversation], temperature: mode === "ULTRON" ? 0.35 : 0.65 };
    } else if (config.kind === "anthropic") {
      url = "https://api.anthropic.com/v1/messages";
      headers = { "x-api-key": config.key, "anthropic-version": "2023-06-01", "content-type": "application/json" };
      body = { model: config.model, max_tokens: 2048, system, messages: conversation };
    } else {
      url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(config.model) + ":generateContent";
      headers = { "x-goog-api-key": config.key, "content-type": "application/json" };
      body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: conversation.map(message => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] })),
        generationConfig: { temperature: mode === "ULTRON" ? 0.35 : 0.65, maxOutputTokens: 2048 }
      };
    }
    const response = await fetchImpl(url, { method: "POST", headers, body: JSON.stringify(body), signal });
    if (!response.ok) return { ok: false, code: "provider-error", provider: config.id };
    const data = await response.json();
    const answer = (config.kind === "openai" || config.kind === "ollama") ? data?.choices?.[0]?.message?.content
      : config.kind === "anthropic" ? data?.content?.filter(part => part.type === "text").map(part => part.text).join("\n")
      : data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("\n");
    if (typeof answer !== "string" || !answer.trim()) return { ok: false, code: "invalid-provider-response", provider: config.id };
    return { ok: true, provider: config.id, text: answer.trim().slice(0, 12000) };
  }

  const orderedProviders = [...configured].sort((a, b) => Number(b === env.AI_DEFAULT_PROVIDER) - Number(a === env.AI_DEFAULT_PROVIDER));
  return Object.freeze({
    configured: () => orderedProviders.map(id => ({ id, kind: configs.get(id).kind, model: configs.get(id).model, tasks: [...tasksFor(id)] })),
    routing: () => ({
      defaultProvider: configs.has(env.AI_DEFAULT_PROVIDER) ? env.AI_DEFAULT_PROVIDER : null,
      taskRoutes: Object.fromEntries(Object.entries(taskRoutes).filter(([task, id]) => TASKS.has(task) && configs.has(id) && tasksFor(id).includes(task)))
    }),
    hasAny: () => configs.size > 0,
    complete
  });
}
