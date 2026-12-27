/**
 * Spoken news/research briefings with follow-up deep dives (W-021)
 * and optional "ask ChatGPT" browser-session handoff with zero API requirement (W-022).
 */

function cleanText(value, maxLen = 1200) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function formatSpokenBriefing(report, { maxItems = 3 } = {}) {
  const topic = cleanText(report?.topic || "Briefing", 140);
  const findings = Array.isArray(report?.findings) ? report.findings : [];
  const citations = Array.isArray(report?.citations) ? report.citations : [];
  const limit = Math.max(1, Math.min(6, Math.floor(Number(maxItems) || 3)));
  const items = findings.slice(0, limit).map((text, idx) => {
    const spoken = cleanText(String(text).replace(/\[\d+\]/g, ""), 280);
    const citation = citations[idx] || null;
    return Object.freeze({
      index: idx + 1,
      display: cleanText(String(text), 320),
      spoken,
      citation
    });
  });

  if (items.length === 0) {
    const fallback = `No verified briefing items were available for ${topic}.`;
    return Object.freeze({
      topic,
      items: Object.freeze([]),
      spokenText: fallback,
      displayText: fallback
    });
  }

  const spokenParts = [
    `Here is your briefing on ${topic}.`,
    ...items.map(item => `Point ${item.index}: ${item.spoken}`),
    "Say deep dive followed by a point number to hear more."
  ];
  const displayParts = [
    `Briefing: ${topic}`,
    ...items.map(item => `${item.index}. ${item.display}`)
  ];
  if (citations.length) {
    displayParts.push("Sources: " + citations.slice(0, limit).map(c => `[${c.index}] ${c.title} (${c.freshness})`).join(" | "));
  }

  return Object.freeze({
    topic,
    items: Object.freeze(items),
    spokenText: spokenParts.join(" "),
    displayText: displayParts.join("\n")
  });
}

export function createBriefingSession() {
  let activeBriefing = null;
  let activeReport = null;
  let cursor = 0;

  function load(report, options = {}) {
    activeReport = report || null;
    activeBriefing = formatSpokenBriefing(report, options);
    cursor = 0;
    return activeBriefing;
  }

  function deepDive(selector = "next") {
    if (!activeBriefing || activeBriefing.items.length === 0) {
      return {
        ok: false,
        spokenText: "There is no active briefing yet. Start a research briefing first.",
        displayText: "There is no active briefing yet."
      };
    }

    const items = activeBriefing.items;
    let target = null;
    const raw = String(selector ?? "next").trim().toLowerCase();

    if (/^\d+$/.test(raw)) {
      const idx = Number(raw) - 1;
      target = items[idx] || null;
      if (target) cursor = idx + 1;
    } else if (raw === "next" || raw === "more" || raw === "continue") {
      target = items[Math.min(cursor, items.length - 1)] || items[0];
      cursor = Math.min(items.length, cursor + 1);
    } else {
      target = items.find(i => i.display.toLowerCase().includes(raw) || i.citation?.title?.toLowerCase?.().includes(raw)) || null;
    }

    if (!target) {
      return {
        ok: false,
        spokenText: `I couldn't find a briefing item matching ${raw}. Choose point 1 to ${items.length}.`,
        displayText: `No briefing point matching "${raw}" (1-${items.length}).`
      };
    }

    const sourceLine = target.citation
      ? `Source: ${target.citation.title} (${target.citation.freshness})${target.citation.url ? " — " + target.citation.url : ""}`
      : "Source citation unavailable.";
    const spokenText = `Deep dive on point ${target.index}: ${target.spoken}. ${target.citation ? `From ${target.citation.title}, ${target.citation.freshness}.` : ""}`;
    const displayText = `Deep dive #${target.index} (${activeBriefing.topic}):\n${target.display}\n${sourceLine}`;

    return {
      ok: true,
      item: target,
      spokenText,
      displayText
    };
  }

  function clear() {
    activeBriefing = null;
    activeReport = null;
    cursor = 0;
  }

  return Object.freeze({
    load,
    deepDive,
    clear,
    status: () => Object.freeze({
      active: Boolean(activeBriefing && activeBriefing.items.length > 0),
      topic: activeBriefing?.topic || "",
      itemCount: activeBriefing?.items?.length || 0,
      hasReport: Boolean(activeReport)
    })
  });
}

export function buildChatGptBrowserHandoff(prompt, {
  contextSnippet = "",
  isOnline = false
} = {}) {
  const cleanPrompt = cleanText(prompt, 1500);
  if (!cleanPrompt) {
    throw new TypeError("Enter a question or prompt for ChatGPT.");
  }

  const safeContext = cleanText(contextSnippet, 300);
  const fullQuery = safeContext
    ? `${cleanPrompt}\n\n[Local context: ${safeContext}]`
    : cleanPrompt;
  const targetUrl = `https://chatgpt.com/?q=${encodeURIComponent(fullQuery)}`;

  return Object.freeze({
    ok: true,
    requiresApiKey: false,
    requiresOnline: true,
    onlineReady: isOnline === true,
    prompt: fullQuery,
    targetUrl,
    notice: isOnline === true
      ? "Prepared browser handoff for your already signed-in ChatGPT session (no API key required)."
      : "Prepared ChatGPT browser handoff. Network access is currently off — say 'go online' to open it."
  });
}
