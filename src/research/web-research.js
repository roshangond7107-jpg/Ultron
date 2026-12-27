/**
 * Web research, safe source extraction, freshness checks, source comparison,
 * citations (W-019), and multi-source research plans & structured reports (W-020).
 * Network fetches are gated strictly behind explicit online mode and SSRF URL checks.
 */

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"]);
const PRIVATE_IPV4 = /^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
const STOP_WORDS = new Set("the and for with that this from into then than when where which while about after before because their there these those have has had are was were been being will would should could can may might not but or nor of to in on at by as is it an a be do does did if so we they them you your our its".split(/\s+/));

function cleanText(value, maxLen = 8000) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function tokenize(value) {
  return (String(value || "").toLowerCase().match(/[a-z0-9]{2,}/g) || [])
    .filter(token => !STOP_WORDS.has(token));
}

export function validateResearchUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    throw new TypeError("Invalid research URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new TypeError("Only HTTP and HTTPS research URLs are allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || PRIVATE_IPV4.test(host) || host.endsWith(".local")) {
    throw new TypeError("Private or loopback research URLs are blocked.");
  }
  return parsed.href;
}

export function assessFreshness(publishedAt, nowMs = Date.now()) {
  if (!publishedAt) {
    return Object.freeze({ status: "unknown", ageDays: null, label: "Publication date not found" });
  }
  const ts = typeof publishedAt === "number" ? publishedAt : Date.parse(String(publishedAt));
  if (!Number.isFinite(ts) || ts <= 0) {
    return Object.freeze({ status: "unknown", ageDays: null, label: "Unparseable date" });
  }
  const ageDays = Math.max(0, Math.round((nowMs - ts) / 86_400_000));
  if (ageDays <= 7) return Object.freeze({ status: "fresh", ageDays, label: `Fresh (${ageDays}d old)` });
  if (ageDays <= 90) return Object.freeze({ status: "recent", ageDays, label: `Recent (${ageDays}d old)` });
  if (ageDays <= 365) return Object.freeze({ status: "aging", ageDays, label: `Aging (${ageDays}d old)` });
  return Object.freeze({ status: "stale", ageDays, label: `Stale (${ageDays}d old)` });
}

export function extractPageContent(html, { url = "", fetchedAt = Date.now() } = {}) {
  const source = typeof html === "string" ? html.slice(0, 500_000) : "";
  const titleMatch = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = source.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    || source.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const dateMatch = source.match(/<meta[^>]+(?:property|name)=["'](?:article:published_time|datePublished|pubdate|date)["'][^>]+content=["']([^"']+)["']/i)
    || source.match(/<time[^>]+datetime=["']([^"']+)["']/i);

  const stripped = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");

  const text = cleanText(stripped, 12_000);
  const title = cleanText(titleMatch?.[1] || "", 180) || url || "Untitled Source";
  const description = cleanText(descMatch?.[1] || "", 400);
  const publishedAt = dateMatch?.[1] ? cleanText(dateMatch[1], 64) : null;
  const freshness = assessFreshness(publishedAt, fetchedAt);

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map(s => cleanText(s, 300))
    .filter(s => s.length >= 25)
    .slice(0, 12);

  return Object.freeze({
    url,
    title,
    description,
    publishedAt,
    freshness,
    fetchedAt,
    text,
    keyPoints: Object.freeze(sentences)
  });
}

export function buildResearchPlan(topic, { depth = "standard" } = {}) {
  const cleanTopic = cleanText(topic, 240);
  if (!cleanTopic) throw new TypeError("Enter a research topic.");
  const steps = [
    { id: "overview", goal: `Core definition and fundamentals of ${cleanTopic}`, query: `${cleanTopic} overview fundamentals` },
    { id: "recent", goal: `Recent developments and freshness verification for ${cleanTopic}`, query: `${cleanTopic} latest updates` },
    { id: "compare", goal: `Compare perspectives, pros/cons, and trade-offs on ${cleanTopic}`, query: `${cleanTopic} comparison tradeoffs` }
  ];
  if (depth === "deep") {
    steps.push({ id: "primary", goal: `Primary documentation or benchmark evidence for ${cleanTopic}`, query: `${cleanTopic} documentation benchmark` });
  }
  return Object.freeze({
    topic: cleanTopic,
    depth,
    steps: Object.freeze(steps.map(s => Object.freeze(s)))
  });
}

export function compareResearchSources(sources, query = "") {
  const list = (Array.isArray(sources) ? sources : []).filter(s => s && (s.text || s.keyPoints?.length));
  const qTokens = new Set(tokenize(query));
  const termSourceCount = new Map();

  const scored = list.map((src, index) => {
    const tokens = tokenize(`${src.title || ""} ${src.text || ""}`);
    const unique = new Set(tokens);
    for (const tok of unique) {
      termSourceCount.set(tok, (termSourceCount.get(tok) || 0) + 1);
    }
    let overlap = 0;
    for (const tok of qTokens) {
      if (unique.has(tok)) overlap += 1;
    }
    const relevance = qTokens.size ? overlap / qTokens.size : 0.5;
    const freshnessBonus = src.freshness?.status === "fresh" ? 0.2
      : src.freshness?.status === "recent" ? 0.1 : 0;
    return Object.freeze({
      citationIndex: index + 1,
      url: src.url || "",
      title: src.title || `Source ${index + 1}`,
      publishedAt: src.publishedAt || null,
      freshness: src.freshness || assessFreshness(src.publishedAt),
      relevance: Number(Math.min(1, relevance + freshnessBonus).toFixed(3)),
      keyPoints: Object.freeze((src.keyPoints || []).slice(0, 4))
    });
  }).sort((a, b) => b.relevance - a.relevance);

  const sharedConcepts = [...termSourceCount.entries()]
    .filter(([, count]) => count >= Math.min(2, list.length) && list.length >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([term]) => term);

  return Object.freeze({
    sourceCount: scored.length,
    sharedConcepts: Object.freeze(sharedConcepts),
    sources: Object.freeze(scored)
  });
}

export function buildStructuredResearchReport({ topic, sources = [], nowMs = Date.now() } = {}) {
  const cleanTopic = cleanText(topic, 240);
  if (!cleanTopic) throw new TypeError("Enter a research topic.");
  const comparison = compareResearchSources(sources, cleanTopic);
  const findings = [];
  for (const src of comparison.sources) {
    const point = src.keyPoints[0];
    if (point) {
      findings.push(`${point} [${src.citationIndex}]`);
    }
  }
  const gaps = [];
  if (comparison.sourceCount < 2) {
    gaps.push("Fewer than 2 verified sources were provided; cross-source corroboration is limited.");
  }
  const unknownOrStale = comparison.sources.filter(s => s.freshness.status === "unknown" || s.freshness.status === "stale");
  if (unknownOrStale.length > 0) {
    gaps.push(`${unknownOrStale.length} source(s) have stale or missing publication dates.`);
  }

  const citations = comparison.sources.map(s => Object.freeze({
    index: s.citationIndex,
    title: s.title,
    url: s.url,
    freshness: s.freshness.label,
    publishedAt: s.publishedAt
  }));

  return Object.freeze({
    topic: cleanTopic,
    generatedAt: nowMs,
    executiveSummary: findings.length
      ? findings.slice(0, 3).join(" ")
      : `No extracted findings were available for "${cleanTopic}".`,
    findings: Object.freeze(findings),
    sharedConcepts: comparison.sharedConcepts,
    gaps: Object.freeze(gaps),
    citations: Object.freeze(citations)
  });
}

export function createWebResearchEngine({
  isOnline = () => false,
  fetchImpl = globalThis.fetch,
  now = () => Date.now()
} = {}) {
  async function readPage(rawUrl) {
    if (!isOnline()) {
      throw new Error("OFFLINE_RESEARCH_BLOCKED: Enable temporary online mode before fetching web pages.");
    }
    if (typeof fetchImpl !== "function") {
      throw new Error("Fetch implementation is unavailable.");
    }
    const safeUrl = validateResearchUrl(rawUrl);
    const response = await fetchImpl(safeUrl, { method: "GET" });
    if (!response.ok) {
      throw new Error(`HTTP_${response.status}: Failed to read research source.`);
    }
    const html = await response.text();
    return extractPageContent(html, { url: safeUrl, fetchedAt: now() });
  }

  return Object.freeze({
    validateUrl: validateResearchUrl,
    assessFreshness,
    extractPageContent,
    buildPlan: buildResearchPlan,
    compareSources: compareResearchSources,
    buildReport: buildStructuredResearchReport,
    readPage
  });
}
