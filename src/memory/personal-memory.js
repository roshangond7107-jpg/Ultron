/**
 * Inspectable, editable, exportable, and deletable local personal & adaptive preference memory.
 * Stored strictly in local browser storage; zero cloud sync or implicit secret capture.
 */
const DEFAULT_STORAGE_KEY = "oracle:personal-memory:v1";
const LEGACY_PREFS_KEY = "oracle_reply_preferences";
const SCHEMA_VERSION = 1;
const MAX_FACTS_HARD_LIMIT = 200;
const MAX_PROJECTS_HARD_LIMIT = 50;
const MAX_TOPIC_LENGTH = 48;
const MAX_FACT_LENGTH = 600;
const MAX_PROJECT_NAME_LENGTH = 80;
const MAX_PROJECT_SUMMARY_LENGTH = 280;

const LANGUAGES = new Set(["auto", "en", "hi", "hinglish"]);
const ANSWER_DEPTHS = new Set(["concise", "balanced", "deep"]);
const EXPLANATION_STYLES = new Set(["direct", "step-by-step", "conceptual", "examples-first"]);
const HUMOUR_LEVELS = new Set(["off", "low", "high"]);
const RESPONSE_LENGTHS = new Set(["short", "balanced", "detailed"]);
const PROJECT_STATUSES = new Set(["active", "paused", "completed"]);

const DEFAULT_PREFERENCES = Object.freeze({
  language: "auto",
  answerDepth: "balanced",
  explanationStyle: "step-by-step",
  responseLength: "balanced",
  humour: "off"
});

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function makeId(prefix, nowValue) {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Number(nowValue).toString(36)}-${rand}`;
}

export function normalizePreferences(raw = {}, fallback = DEFAULT_PREFERENCES) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const base = fallback && typeof fallback === "object" ? { ...DEFAULT_PREFERENCES, ...fallback } : { ...DEFAULT_PREFERENCES };
  return Object.freeze({
    language: LANGUAGES.has(source.language) ? source.language : base.language,
    answerDepth: ANSWER_DEPTHS.has(source.answerDepth) ? source.answerDepth : base.answerDepth,
    explanationStyle: EXPLANATION_STYLES.has(source.explanationStyle) ? source.explanationStyle : base.explanationStyle,
    responseLength: RESPONSE_LENGTHS.has(source.responseLength) ? source.responseLength : base.responseLength,
    humour: HUMOUR_LEVELS.has(source.humour) ? source.humour : base.humour
  });
}

function normalizeFactRecord(raw, nowValue) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const content = cleanText(raw.content, MAX_FACT_LENGTH);
  if (!content) return null;
  const topic = cleanText(raw.topic || "personal", MAX_TOPIC_LENGTH).toLowerCase() || "personal";
  const source = cleanText(raw.source || "user", 32).toLowerCase() || "user";
  const createdAt = Number.isFinite(raw.createdAt) && raw.createdAt >= 0 ? raw.createdAt : nowValue;
  const updatedAt = Number.isFinite(raw.updatedAt) && raw.updatedAt >= createdAt ? raw.updatedAt : createdAt;
  const id = typeof raw.id === "string" && /^[a-z0-9._-]{3,64}$/i.test(raw.id)
    ? raw.id
    : makeId("mem", updatedAt);
  return Object.freeze({
    id,
    topic,
    content,
    source,
    pinned: raw.pinned === true,
    createdAt,
    updatedAt
  });
}

function normalizeProjectRecord(raw, nowValue) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const name = cleanText(raw.name, MAX_PROJECT_NAME_LENGTH);
  if (!name) return null;
  const summary = cleanText(raw.summary || "", MAX_PROJECT_SUMMARY_LENGTH);
  const status = PROJECT_STATUSES.has(raw.status) ? raw.status : "active";
  const createdAt = Number.isFinite(raw.createdAt) && raw.createdAt >= 0 ? raw.createdAt : nowValue;
  const updatedAt = Number.isFinite(raw.updatedAt) && raw.updatedAt >= createdAt ? raw.updatedAt : createdAt;
  const id = typeof raw.id === "string" && /^[a-z0-9._-]{3,64}$/i.test(raw.id)
    ? raw.id
    : makeId("proj", updatedAt);
  return Object.freeze({
    id,
    name,
    summary,
    status,
    createdAt,
    updatedAt
  });
}

export function createPersonalMemory({
  storage,
  storageKey = DEFAULT_STORAGE_KEY,
  maxFacts = MAX_FACTS_HARD_LIMIT,
  maxProjects = MAX_PROJECTS_HARD_LIMIT,
  now = () => Date.now()
} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  const factsLimit = Math.max(1, Math.min(MAX_FACTS_HARD_LIMIT, Math.floor(Number(maxFacts) || MAX_FACTS_HARD_LIMIT)));
  const projectsLimit = Math.max(1, Math.min(MAX_PROJECTS_HARD_LIMIT, Math.floor(Number(maxProjects) || MAX_PROJECTS_HARD_LIMIT)));

  function clock() {
    const value = Number(now());
    return Number.isFinite(value) && value >= 0 ? value : Date.now();
  }

  function readLegacyPrefs() {
    if (!storage || typeof storage.getItem !== "function") return {};
    try {
      const raw = storage.getItem(LEGACY_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function emptyState() {
    return {
      version: SCHEMA_VERSION,
      preferences: normalizePreferences(readLegacyPrefs()),
      facts: [],
      projects: [],
      signals: { languageCounts: {}, styleCounts: {}, topicCounts: {} }
    };
  }

  function readState() {
    const fallback = emptyState();
    if (!storage || typeof storage.getItem !== "function") return fallback;
    let raw;
    try { raw = storage.getItem(storageKey); } catch { return fallback; }
    if (!raw || typeof raw !== "string") return fallback;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
      const nowValue = clock();
      const facts = Array.isArray(parsed.facts)
        ? parsed.facts.map(item => normalizeFactRecord(item, nowValue)).filter(Boolean).slice(0, factsLimit)
        : [];
      const projects = Array.isArray(parsed.projects)
        ? parsed.projects.map(item => normalizeProjectRecord(item, nowValue)).filter(Boolean).slice(0, projectsLimit)
        : [];
      const prefs = normalizePreferences({ ...readLegacyPrefs(), ...(parsed.preferences || {}) });
      const rawSignals = parsed.signals && typeof parsed.signals === "object" ? parsed.signals : {};
      return {
        version: SCHEMA_VERSION,
        preferences: prefs,
        facts,
        projects,
        signals: {
          languageCounts: rawSignals.languageCounts && typeof rawSignals.languageCounts === "object" ? { ...rawSignals.languageCounts } : {},
          styleCounts: rawSignals.styleCounts && typeof rawSignals.styleCounts === "object" ? { ...rawSignals.styleCounts } : {},
          topicCounts: rawSignals.topicCounts && typeof rawSignals.topicCounts === "object" ? { ...rawSignals.topicCounts } : {}
        }
      };
    } catch {
      return fallback;
    }
  }

  function writeState(state) {
    if (!storage || typeof storage.setItem !== "function") return false;
    try {
      storage.setItem(storageKey, JSON.stringify({
        version: SCHEMA_VERSION,
        preferences: state.preferences,
        facts: state.facts.slice(0, factsLimit),
        projects: state.projects.slice(0, projectsLimit),
        signals: state.signals
      }));
      // Keep legacy humour/responseLength in sync when set.
      storage.setItem(LEGACY_PREFS_KEY, JSON.stringify({
        humour: state.preferences.humour,
        responseLength: state.preferences.responseLength
      }));
      return true;
    } catch {
      return false;
    }
  }

  function listFacts({ topic, query, pinnedOnly = false } = {}) {
    const cleanTopic = typeof topic === "string" && topic.trim() ? topic.trim().toLowerCase() : "";
    const term = typeof query === "string" ? query.trim().toLowerCase() : "";
    return Object.freeze(
      readState().facts
        .filter(item => {
          if (pinnedOnly && !item.pinned) return false;
          if (cleanTopic && item.topic !== cleanTopic) return false;
          if (term && !(`${item.topic} ${item.content}`.toLowerCase().includes(term))) return false;
          return true;
        })
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
    );
  }

  function addFact({ topic = "personal", content, source = "user", pinned = false } = {}) {
    const cleanContent = cleanText(content, MAX_FACT_LENGTH);
    if (!cleanContent) throw new TypeError("Memory content is required.");
    const state = readState();
    const nowValue = clock();
    const record = normalizeFactRecord({
      id: makeId("mem", nowValue),
      topic,
      content: cleanContent,
      source,
      pinned: pinned === true,
      createdAt: nowValue,
      updatedAt: nowValue
    }, nowValue);
    const nextFacts = [record, ...state.facts].slice(0, factsLimit);
    writeState({ ...state, facts: nextFacts });
    return record;
  }

  function updateFact(id, patch = {}) {
    if (typeof id !== "string" || !id.trim()) throw new TypeError("Memory id is required.");
    const state = readState();
    const idx = state.facts.findIndex(item => item.id === id);
    if (idx < 0) return null;
    const prev = state.facts[idx];
    const nowValue = clock();
    const next = normalizeFactRecord({
      ...prev,
      topic: patch.topic !== undefined ? patch.topic : prev.topic,
      content: patch.content !== undefined ? patch.content : prev.content,
      pinned: patch.pinned !== undefined ? patch.pinned === true : prev.pinned,
      createdAt: prev.createdAt,
      updatedAt: Math.max(prev.updatedAt, nowValue)
    }, nowValue);
    if (!next) throw new TypeError("Updated memory content cannot be empty.");
    const nextFacts = state.facts.map((item, i) => (i === idx ? next : item));
    writeState({ ...state, facts: nextFacts });
    return next;
  }

  function deleteFact(id) {
    if (typeof id !== "string" || !id.trim()) return false;
    const state = readState();
    const filtered = state.facts.filter(item => item.id !== id);
    if (filtered.length === state.facts.length) return false;
    writeState({ ...state, facts: filtered });
    return true;
  }

  function getPreferences() {
    return readState().preferences;
  }

  function updatePreferences(patch = {}) {
    const state = readState();
    const next = normalizePreferences(patch, state.preferences);
    writeState({ ...state, preferences: next });
    return next;
  }

  function listProjects({ status } = {}) {
    const cleanStatus = PROJECT_STATUSES.has(status) ? status : "";
    return Object.freeze(
      readState().projects
        .filter(item => !cleanStatus || item.status === cleanStatus)
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  }

  function upsertProject({ id, name, summary = "", status = "active" } = {}) {
    const state = readState();
    const nowValue = clock();
    const existingIdx = id ? state.projects.findIndex(item => item.id === id) : -1;
    if (existingIdx >= 0) {
      const prev = state.projects[existingIdx];
      const next = normalizeProjectRecord({
        ...prev,
        name: name !== undefined ? name : prev.name,
        summary: summary !== undefined ? summary : prev.summary,
        status: status !== undefined ? status : prev.status,
        createdAt: prev.createdAt,
        updatedAt: Math.max(prev.updatedAt, nowValue)
      }, nowValue);
      if (!next) throw new TypeError("Project name cannot be empty.");
      const nextProjects = state.projects.map((item, i) => (i === existingIdx ? next : item));
      writeState({ ...state, projects: nextProjects });
      return next;
    }

    const record = normalizeProjectRecord({
      id: id || makeId("proj", nowValue),
      name,
      summary,
      status,
      createdAt: nowValue,
      updatedAt: nowValue
    }, nowValue);
    if (!record) throw new TypeError("Project name is required.");
    const nextProjects = [record, ...state.projects].slice(0, projectsLimit);
    writeState({ ...state, projects: nextProjects });
    return record;
  }

  function deleteProject(id) {
    if (typeof id !== "string" || !id.trim()) return false;
    const state = readState();
    const filtered = state.projects.filter(item => item.id !== id);
    if (filtered.length === state.projects.length) return false;
    writeState({ ...state, projects: filtered });
    return true;
  }

  function recordInteractionSignal({ language, answerDepth, explanationStyle, topic } = {}) {
    const state = readState();
    const signals = {
      languageCounts: { ...state.signals.languageCounts },
      styleCounts: { ...state.signals.styleCounts },
      topicCounts: { ...state.signals.topicCounts }
    };
    if (typeof language === "string" && LANGUAGES.has(language) && language !== "auto") {
      signals.languageCounts[language] = (signals.languageCounts[language] || 0) + 1;
    }
    if (typeof answerDepth === "string" && ANSWER_DEPTHS.has(answerDepth)) {
      signals.styleCounts[answerDepth] = (signals.styleCounts[answerDepth] || 0) + 1;
    }
    if (typeof explanationStyle === "string" && EXPLANATION_STYLES.has(explanationStyle)) {
      signals.styleCounts[`style:${explanationStyle}`] = (signals.styleCounts[`style:${explanationStyle}`] || 0) + 1;
    }
    const cleanTopic = cleanText(topic || "", MAX_TOPIC_LENGTH).toLowerCase();
    if (cleanTopic) {
      signals.topicCounts[cleanTopic] = (signals.topicCounts[cleanTopic] || 0) + 1;
    }
    writeState({ ...state, signals });
    return Object.freeze(signals);
  }

  function suggestAdaptivePreferences() {
    const state = readState();
    const topKey = (counts, threshold = 2) => {
      let best = null;
      let bestCount = threshold - 1;
      for (const [key, count] of Object.entries(counts || {})) {
        if (Number(count) > bestCount) {
          best = key;
          bestCount = Number(count);
        }
      }
      return best;
    };

    const suggestedLanguage = state.preferences.language === "auto"
      ? (topKey(state.signals.languageCounts, 2) || "auto")
      : state.preferences.language;
    const depthCandidate = topKey(
      Object.fromEntries(Object.entries(state.signals.styleCounts).filter(([k]) => ANSWER_DEPTHS.has(k))),
      3
    );
    const styleKey = topKey(
      Object.fromEntries(Object.entries(state.signals.styleCounts).filter(([k]) => k.startsWith("style:"))),
      3
    );

    return Object.freeze({
      language: suggestedLanguage,
      answerDepth: depthCandidate || state.preferences.answerDepth,
      explanationStyle: styleKey ? styleKey.slice(6) : state.preferences.explanationStyle
    });
  }

  function exportBundle() {
    const state = readState();
    return Object.freeze({
      version: SCHEMA_VERSION,
      exportedAt: new Date(clock()).toISOString(),
      preferences: state.preferences,
      facts: Object.freeze([...state.facts]),
      projects: Object.freeze([...state.projects]),
      signals: Object.freeze({
        languageCounts: Object.freeze({ ...state.signals.languageCounts }),
        styleCounts: Object.freeze({ ...state.signals.styleCounts }),
        topicCounts: Object.freeze({ ...state.signals.topicCounts })
      })
    });
  }

  function importBundle(bundleOrJson, { merge = true } = {}) {
    const parsed = typeof bundleOrJson === "string" ? JSON.parse(bundleOrJson) : bundleOrJson;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new TypeError("Personal memory import must be a valid JSON object.");
    }
    const nowValue = clock();
    const current = merge ? readState() : emptyState();
    const incomingFacts = Array.isArray(parsed.facts)
      ? parsed.facts.map(item => normalizeFactRecord(item, nowValue)).filter(Boolean)
      : [];
    const incomingProjects = Array.isArray(parsed.projects)
      ? parsed.projects.map(item => normalizeProjectRecord(item, nowValue)).filter(Boolean)
      : [];

    const factMap = new Map(current.facts.map(item => [item.id, item]));
    for (const item of incomingFacts) factMap.set(item.id, item);

    const projectMap = new Map(current.projects.map(item => [item.id, item]));
    for (const item of incomingProjects) projectMap.set(item.id, item);

    const nextPreferences = parsed.preferences
      ? normalizePreferences(parsed.preferences, current.preferences)
      : current.preferences;

    const nextState = {
      version: SCHEMA_VERSION,
      preferences: nextPreferences,
      facts: [...factMap.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, factsLimit),
      projects: [...projectMap.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, projectsLimit),
      signals: current.signals
    };
    writeState(nextState);
    return exportBundle();
  }

  function clearAll({ confirm = false } = {}) {
    if (confirm !== true) {
      throw new Error("Clearing all personal memory requires explicit confirmation.");
    }
    const blank = emptyState();
    blank.preferences = DEFAULT_PREFERENCES;
    writeState(blank);
    return true;
  }

  function buildPromptContext({ query = "", maxChars = 1600 } = {}) {
    const state = readState();
    const term = String(query || "").trim().toLowerCase();
    const lines = [
      `[Preferences] language=${state.preferences.language}, depth=${state.preferences.answerDepth}, style=${state.preferences.explanationStyle}`
    ];
    for (const proj of state.projects.filter(p => p.status === "active").slice(0, 5)) {
      lines.push(`[Project] ${proj.name}${proj.summary ? `: ${proj.summary}` : ""}`);
    }
    const matchingFacts = state.facts.filter(item =>
      item.pinned || !term || `${item.topic} ${item.content}`.toLowerCase().includes(term)
    );
    for (const fact of matchingFacts.slice(0, 8)) {
      lines.push(`[Memory:${fact.topic}] ${fact.content}`);
    }
    let out = "";
    for (const line of lines) {
      if (out.length + line.length + 1 > maxChars) break;
      out += (out ? "\n" : "") + line;
    }
    return out;
  }

  return Object.freeze({
    listFacts,
    addFact,
    updateFact,
    deleteFact,
    getPreferences,
    updatePreferences,
    listProjects,
    upsertProject,
    deleteProject,
    recordInteractionSignal,
    suggestAdaptivePreferences,
    exportBundle,
    importBundle,
    clearAll,
    buildPromptContext
  });
}
