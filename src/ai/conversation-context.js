/**
 * Adaptive conversation context engine (W-007).
 * Handles follow-up reference resolution, clarification prompts for underspecified
 * queries, inline response depth/style adjustments, and natural session continuity.
 */

const PURE_STYLE_PATTERNS = [
  {
    regex: /^(?:please\s+)?(?:keep\s+(?:it|answers?|replies?)\s+(?:short|brief|concise)|be\s+(?:brief|concise)|shorter(?:\s+please)?|in\s+short|tl;?dr|संक्षेप\s+में|छोटा\s+जवाब)$/i,
    patch: { responseLength: "short", answerDepth: "concise" },
    summary: "short, concise replies"
  },
  {
    regex: /^(?:please\s+)?(?:go\s+deeper|explain\s+(?:in\s+detail|thoroughly|more)|more\s+detail(?:s)?|be\s+(?:thorough|detailed)|deep\s+dive|elaborate(?:\s+more)?|विस्तार\s+से)$/i,
    patch: { responseLength: "detailed", answerDepth: "deep" },
    summary: "detailed, deep replies"
  },
  {
    regex: /^(?:please\s+)?(?:explain\s+)?step[\s-]+by[\s-]+step$/i,
    patch: { explanationStyle: "step-by-step" },
    summary: "step-by-step explanations"
  },
  {
    regex: /^(?:please\s+)?(?:give\s+examples?|examples?\s+first|with\s+examples)$/i,
    patch: { explanationStyle: "examples-first" },
    summary: "examples-first explanations"
  },
  {
    regex: /^(?:please\s+)?(?:be\s+direct|direct\s+answer|just\s+the\s+answer)$/i,
    patch: { explanationStyle: "direct" },
    summary: "direct answers"
  },
  {
    regex: /^(?:please\s+)?(?:conceptual(?:\s+explanation)?|explain\s+the\s+concept)$/i,
    patch: { explanationStyle: "conceptual" },
    summary: "conceptual explanations"
  }
];

const INLINE_STYLE_MODIFIERS = [
  {
    regex: /\b(?:briefly|in\s+short|keep\s+it\s+(?:short|brief|concise))\b[:\s-]*/i,
    patch: { responseLength: "short", answerDepth: "concise" }
  },
  {
    regex: /\b(?:in\s+detail|deep\s+dive|thoroughly|step[\s-]+by[\s-]+step|with\s+examples)\b[:\s-]*/i,
    patch: null // resolved below per match
  }
];

const FOLLOW_UP_PATTERN = /^(?:and\s+|what\s+about\s+|how\s+about\s+|tell\s+me\s+more(?:\s+about\s+(?:it|that|this))?|explain\s+(?:that|it|this)(?:\s+again)?|simplify\s+(?:that|it|this)|elaborate(?:\s+on\s+(?:that|it|this))?|give\s+(?:an\s+)?example(?:\s+of\s+(?:that|it|this))?|why\??|how\s+does\s+(?:that|it|this)\s+work\??|same\s+for\s+|do\s+(?:it|that)\s+again|repeat\s+(?:that|it)|iska\s+example\s+do|ise\s+(?:aur\s+)?(?:detail|short)\s+me\s+samjhao|aur\s+batao)\b/i;

const AMBIGUOUS_NO_CONTEXT_ACTIONS = [
  {
    regex: /^(?:open|launch|start)$/i,
    prompt: "Which app, window, or file should I open?",
    pendingIntent: "open"
  },
  {
    regex: /^(?:find|search|look\s+up)$/i,
    prompt: "What would you like me to search for?",
    pendingIntent: "find"
  },
  {
    regex: /^(?:summarize|explain|compare)$/i,
    prompt: "What topic, note, or document would you like me to work on?",
    pendingIntent: "explain"
  }
];

const BARE_PRONOUN_FOLLOW_UP = /^(?:tell\s+me\s+more(?:\s+about\s+(?:it|that|this))?|explain\s+(?:that|it|this)(?:\s+again)?|simplify\s+(?:that|it|this)|elaborate(?:\s+on\s+(?:that|it|this))?|give\s+(?:an\s+)?example(?:\s+of\s+(?:that|it|this))?|why\??|how\s+does\s+(?:that|it|this)\s+work\??|do\s+(?:it|that)\s+again|repeat\s+(?:that|it)|open\s+(?:it|that)|compare\s+(?:them|those)|aur\s+batao)\s*[.?!]*$/i;

function cleanText(value, maxLen = 400) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

export function detectStyleAdjustment(input) {
  const clean = cleanText(input, 400);
  if (!clean) return { matched: false, pure: false, patch: null, summary: "", strippedQuery: "" };

  for (const item of PURE_STYLE_PATTERNS) {
    if (item.regex.test(clean)) {
      return {
        matched: true,
        pure: true,
        patch: { ...item.patch },
        summary: item.summary,
        strippedQuery: ""
      };
    }
  }

  const patch = {};
  let stripped = clean;

  if (/\b(?:briefly|in\s+short|keep\s+it\s+(?:short|brief|concise))\b/i.test(stripped)) {
    patch.responseLength = "short";
    patch.answerDepth = "concise";
    stripped = stripped.replace(/\b(?:briefly|in\s+short|keep\s+it\s+(?:short|brief|concise))\b[:\s-]*/gi, " ");
  }
  if (/\b(?:in\s+detail|deep\s+dive|thoroughly)\b/i.test(stripped)) {
    patch.responseLength = "detailed";
    patch.answerDepth = "deep";
    stripped = stripped.replace(/\b(?:in\s+detail|deep\s+dive|thoroughly)\b[:\s-]*/gi, " ");
  }
  if (/\bstep[\s-]+by[\s-]+step\b/i.test(stripped)) {
    patch.explanationStyle = "step-by-step";
    stripped = stripped.replace(/\bstep[\s-]+by[\s-]+step\b[:\s-]*/gi, " ");
  }
  if (/\b(?:with\s+examples|examples?\s+first)\b/i.test(stripped)) {
    patch.explanationStyle = "examples-first";
    stripped = stripped.replace(/\b(?:with\s+examples|examples?\s+first)\b[:\s-]*/gi, " ");
  }

  const hasPatch = Object.keys(patch).length > 0;
  stripped = cleanText(stripped, 400);
  if (hasPatch && stripped.length >= 2) {
    return {
      matched: true,
      pure: false,
      patch,
      summary: Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(", "),
      strippedQuery: stripped
    };
  }

  return { matched: false, pure: false, patch: null, summary: "", strippedQuery: clean };
}

function extractLastTopicFromHistory(history = []) {
  if (!Array.isArray(history)) return { lastUserQuery: "", lastAssistantReply: "" };
  let lastUserQuery = "";
  let lastAssistantReply = "";
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const item = history[i];
    if (!item || typeof item.content !== "string") continue;
    const text = cleanText(item.content, 300);
    if (!text) continue;
    if (!lastAssistantReply && item.role === "assistant") {
      lastAssistantReply = text;
    } else if (!lastUserQuery && item.role === "user") {
      lastUserQuery = text;
    }
    if (lastUserQuery && lastAssistantReply) break;
  }
  return { lastUserQuery, lastAssistantReply };
}

export function createAdaptiveConversationContext({ maxTurns = 12 } = {}) {
  const state = {
    lastTopic: "",
    lastUserQuery: "",
    lastAssistantReply: "",
    lastAction: "",
    pendingClarification: null,
    turns: []
  };

  function recordTurn({ role, text, topic = "", action = "" }) {
    const clean = cleanText(text, 600);
    if (!clean) return;
    if (role === "user") {
      state.lastUserQuery = clean;
      if (topic) state.lastTopic = cleanText(topic, 160);
      else if (!BARE_PRONOUN_FOLLOW_UP.test(clean)) {
        state.lastTopic = clean.slice(0, 160);
      }
      if (action) state.lastAction = cleanText(action, 160);
    } else if (role === "assistant") {
      state.lastAssistantReply = clean;
    }
    state.turns.push({ role, text: clean });
    if (state.turns.length > maxTurns * 2) {
      state.turns.splice(0, state.turns.length - maxTurns * 2);
    }
  }

  function resolveTurn(input, { history = [] } = {}) {
    const raw = cleanText(input, 800);
    if (!raw) {
      return { kind: "empty", resolvedInput: "", styleAdjustment: null, clarificationPrompt: "", followUpResolved: false };
    }

    // 1. Complete any pending clarification immediately when user replies
    if (state.pendingClarification) {
      const intent = state.pendingClarification;
      state.pendingClarification = null;
      const combined = intent === "open" ? `open ${raw}`
        : intent === "find" ? `search files ${raw}`
        : `${intent} ${raw}`;
      recordTurn({ role: "user", text: combined, topic: raw });
      return {
        kind: "clarification-completed",
        resolvedInput: combined,
        styleAdjustment: null,
        clarificationPrompt: "",
        followUpResolved: true
      };
    }

    // 2. Check inline or pure depth/style adjustment
    const style = detectStyleAdjustment(raw);
    if (style.matched && style.pure) {
      return {
        kind: "style-update",
        resolvedInput: raw,
        styleAdjustment: style,
        clarificationPrompt: "",
        followUpResolved: false
      };
    }

    const queryText = style.matched ? style.strippedQuery : raw;
    const fromHistory = extractLastTopicFromHistory(history);
    const activeTopic = state.lastTopic || fromHistory.lastUserQuery;
    const activeReply = state.lastAssistantReply || fromHistory.lastAssistantReply;

    // 3. Check underspecified bare action
    for (const item of AMBIGUOUS_NO_CONTEXT_ACTIONS) {
      if (item.regex.test(queryText)) {
        state.pendingClarification = item.pendingIntent;
        return {
          kind: "clarification",
          resolvedInput: queryText,
          styleAdjustment: style.matched ? style : null,
          clarificationPrompt: item.prompt,
          followUpResolved: false
        };
      }
    }

    // 4. Repeat/do-it-again command continuity
    if (/^(?:repeat\s+(?:that|it)|do\s+(?:it|that)\s+again)$/i.test(queryText)) {
      if (state.lastAction) {
        return {
          kind: "repeat-action",
          resolvedInput: state.lastAction,
          styleAdjustment: style.matched ? style : null,
          clarificationPrompt: "",
          followUpResolved: true
        };
      }
      if (activeReply) {
        return {
          kind: "repeat-reply",
          resolvedInput: activeReply,
          styleAdjustment: style.matched ? style : null,
          clarificationPrompt: "",
          followUpResolved: true
        };
      }
    }

    // 5. Bare pronoun follow-up without prior context -> clarify honestly
    if (BARE_PRONOUN_FOLLOW_UP.test(queryText) && !activeTopic && !activeReply) {
      return {
        kind: "clarification",
        resolvedInput: queryText,
        styleAdjustment: style.matched ? style : null,
        clarificationPrompt: "What would you like me to clarify or expand on? Share a topic, note, or question.",
        followUpResolved: false
      };
    }

    // 6. Resolve follow-up reference against active session topic
    if (FOLLOW_UP_PATTERN.test(queryText) && (activeTopic || activeReply)) {
      const anchor = activeTopic || activeReply;
      const resolvedInput = `${queryText} (regarding: ${anchor})`;
      recordTurn({ role: "user", text: queryText, topic: anchor });
      return {
        kind: "follow-up",
        resolvedInput,
        anchorTopic: anchor,
        styleAdjustment: style.matched ? style : null,
        clarificationPrompt: "",
        followUpResolved: true
      };
    }

    recordTurn({ role: "user", text: queryText, topic: queryText });
    return {
      kind: "direct",
      resolvedInput: queryText,
      styleAdjustment: style.matched ? style : null,
      clarificationPrompt: "",
      followUpResolved: false
    };
  }

  function snapshot() {
    return Object.freeze({
      lastTopic: state.lastTopic,
      lastUserQuery: state.lastUserQuery,
      lastAssistantReply: state.lastAssistantReply,
      lastAction: state.lastAction,
      pendingClarification: state.pendingClarification,
      turnCount: state.turns.length
    });
  }

  return Object.freeze({
    resolveTurn,
    recordTurn,
    snapshot,
    clear: () => {
      state.lastTopic = "";
      state.lastUserQuery = "";
      state.lastAssistantReply = "";
      state.lastAction = "";
      state.pendingClarification = null;
      state.turns.length = 0;
    }
  });
}
