/**
 * Local bilingual personal-assistant reply engine for ORACLE / ULTRON.
 * Handles everyday greetings, identity/capabilities, day/study planning,
 * local recall across real stored data, and honest conversational fallbacks
 * without inventing data or claiming cloud access.
 */

const HINGLISH_RE = /\b(kaise|kaisa|kaisi|mera|meri|mere|din|padhai|kya|tum|kaun|batao|namaste|karo|karna|aaj|kal|mujhe|bhi|haan|nahi|shuru|sakte|sakti)\b/i;
const GREETING_RE = /^(hi|hello|hey|yo|hii+|namaste|hola|good\s+(morning|afternoon|evening|night)|kaise\s+ho|how\s+are\s+you|kya\s+haal|what'?s\s+up)(\s+(kaise\s+ho|how\s+are\s+you|oracle|ultron|bhai|yaar|ji))?[!.\s?]*$/i;
const IDENTITY_RE = /\b(who\s+are\s+you|what\s+can\s+you\s+do|your\s+features|capabilities|tum\s+kaun\s+ho|aap\s+kaun\s+ho|kya\s+kar\s+sakt[ei]\s+ho|help\s+me\s+understand)\b/i;
const PLAN_RE = /\b(plan\s+my\s+day|mera\s+din\s+plan|daily\s+plan|day\s+plan|what\s+should\s+i\s+(do|study)|padhai\s+ka\s+plan|study\s+plan|my\s+summary|briefing|summarize\s+my\s+day|today'?s\s+plan)\b/i;

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "what", "when", "where", "which",
  "about", "your", "mine", "tell", "show", "find", "give", "please", "mera", "meri", "mere",
  "kya", "hai", "hain", "ko", "ki", "ka", "ke", "mein", "par", "aur", "bhi", "se", "karo", "batao",
  "can", "you", "are", "how", "does", "did", "was", "were", "will", "would", "could", "should"
]);

function detectLang(text, preferred = "auto") {
  const pref = String(preferred || "auto").toLowerCase();
  if (pref === "hinglish" || pref === "hi") return "hinglish";
  if (pref === "en") return "en";
  return HINGLISH_RE.test(String(text || "")) ? "hinglish" : "en";
}

function asTaskText(item) {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object") return String(item.title || item.text || "").trim();
  return "";
}

function asNoteEntry(item) {
  if (typeof item === "string") return { title: item.trim().slice(0, 60), body: item.trim() };
  if (item && typeof item === "object") {
    const title = String(item.title || item.heading || "").trim();
    const body = String(item.body || item.content || item.text || "").trim();
    return { title: title || body.slice(0, 50), body };
  }
  return { title: "", body: "" };
}

function asFactText(item) {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object") {
    return [item.topic, item.text || item.value || item.note].filter(Boolean).join(": ").trim();
  }
  return "";
}

function asProjectText(item) {
  if (typeof item === "string") return item.trim();
  if (item && typeof item === "object") {
    return [item.name || item.title, item.summary || item.goal].filter(Boolean).join(" — ").trim();
  }
  return "";
}

function formatTime(ms) {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "Scheduled";
  }
}

function timeGreeting(hour, isHinglish) {
  const h = Number.isFinite(hour) ? hour : 12;
  if (isHinglish) {
    if (h >= 5 && h < 12) return "Good morning";
    if (h >= 12 && h < 17) return "Good afternoon";
    if (h >= 17 && h < 22) return "Good evening";
    return "Hello";
  }
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  if (h >= 17 && h < 22) return "Good evening";
  return "Hello";
}

function searchLocalRecords(query, { tasks, notes, memoryFacts, projects }) {
  const terms = String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  if (!terms.length) return [];

  const hits = [];
  const matches = text => terms.some(t => text.toLowerCase().includes(t));

  for (const raw of tasks) {
    const label = asTaskText(raw);
    if (label && matches(label)) hits.push({ kind: "Task", text: label });
  }
  for (const raw of notes) {
    const note = asNoteEntry(raw);
    const combined = `${note.title} ${note.body}`.trim();
    if (combined && matches(combined)) {
      hits.push({ kind: "Note", text: note.title || note.body.slice(0, 72) });
    }
  }
  for (const raw of memoryFacts) {
    const text = asFactText(raw);
    if (text && matches(text)) hits.push({ kind: "Memory", text: text.slice(0, 90) });
  }
  for (const raw of projects) {
    const text = asProjectText(raw);
    if (text && matches(text)) hits.push({ kind: "Project", text: text.slice(0, 90) });
  }
  return hits.slice(0, 5);
}

/** Builds a grounded, friendly local assistant reply from real on-device state. */
export function buildLocalAssistantReply(input, context = {}) {
  const clean = String(input || "").trim();
  const isUltron = String(context.mode || "oracle").toLowerCase() === "ultron";
  const lang = detectLang(clean, context.language);
  const isHinglish = lang === "hinglish";
  const now = context.now instanceof Date ? context.now : new Date();

  const tasks = (Array.isArray(context.tasks) ? context.tasks : []).map(asTaskText).filter(Boolean);
  const events = (Array.isArray(context.events) ? context.events : [])
    .filter(e => e && typeof e === "object")
    .map(e => ({ msg: String(e.msg || "Reminder").trim(), at: Number.isFinite(e.at) ? e.at : null }))
    .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  const notes = Array.isArray(context.notes) ? context.notes : [];
  const quizCount = Number.isFinite(Number(context.quizCount)) ? Math.max(0, Number(context.quizCount)) : 0;
  const memoryFacts = Array.isArray(context.memoryFacts) ? context.memoryFacts : [];
  const projects = Array.isArray(context.projects) ? context.projects : [];
  const online = Boolean(context.online);
  const helperConnected = Boolean(context.helperConnected);
  const chatgptUrl = typeof context.chatgptUrl === "string" && context.chatgptUrl.startsWith("https://")
    ? context.chatgptUrl
    : null;

  // 1. Greeting / check-in
  if (GREETING_RE.test(clean)) {
    const greet = timeGreeting(now.getHours(), isHinglish);
    const statusLine = isHinglish
      ? `Abhi aapke paas **${tasks.length} tasks** aur **${events.length} reminders** pending hain.`
      : `You currently have **${tasks.length} task${tasks.length === 1 ? "" : "s"}** and **${events.length} reminder${events.length === 1 ? "" : "s"}** pending.`;
    const text = isUltron
      ? isHinglish
        ? `**ULTRON online.** ${statusLine} Command batayein.`
        : `**ULTRON online.** ${statusLine} State your directive.`
      : isHinglish
        ? `**${greet}!** Main ready hoon. ${statusLine}\nAaj kis cheez se shuru karein — **plan my day**, **my tasks**, ya **start quiz**?`
        : `**${greet}!** Ready when you are. ${statusLine}\nTry **plan my day**, **my tasks**, or **start quiz**.`;
    return {
      text,
      url: null,
      suggestions: ["Plan my day", "My tasks", "Start quiz", "Help"]
    };
  }

  // 2. Identity & capabilities
  if (IDENTITY_RE.test(clean)) {
    const netLabel = online ? "Online (temporary)" : "Offline (local-first)";
    const helperLabel = helperConnected ? "Connected" : "Not connected";
    const text = isHinglish
      ? [
          isUltron ? "**ULTRON — Local Directive Engine**" : "**ORACLE — Aapka Local-First Personal AI Companion**",
          "• **Study Hub:** Tasks, notes, timetable, exam planner, flashcards & quiz.",
          "• **Memory & Recall:** Local notes, facts aur projects mein instant search.",
          "• **Voice:** English, Hindi aur Hinglish speech input/output.",
          `• **Status:** Network **${netLabel}** · Windows helper **${helperLabel}**.`,
          "• Open-ended AI answers ke liye **PANELS → Live Systems** mein optional provider/local model on kar sakte hain."
        ].join("\n")
      : [
          isUltron ? "**ULTRON — Local Directive Engine**" : "**ORACLE — Your Local-First Personal AI Companion**",
          "• **Study Hub:** Tasks, notes, timetable, exam planner, flashcards, and quizzes.",
          "• **Memory & Recall:** Instant search across saved notes, facts, and projects.",
          "• **Voice:** Bilingual English, Hindi, and Hinglish commands & replies.",
          `• **Status:** Network **${netLabel}** · Windows helper **${helperLabel}**.`,
          "• Enable an optional AI provider or local model in **PANELS → Live Systems** for open-ended reasoning."
        ].join("\n");
    return {
      text,
      url: null,
      suggestions: ["Plan my day", "My tasks", "Read notes", "Start quiz"]
    };
  }

  // 3. Day / Study Plan & Briefing
  if (PLAN_RE.test(clean)) {
    const lines = [
      isUltron
        ? (isHinglish ? "**ULTRON — Aaj ka Action Brief**" : "**ULTRON — Operational Brief**")
        : (isHinglish ? "**Aaj ka Focused Plan**" : "**Your Focused Day Plan**")
    ];
    if (events.length) {
      lines.push(isHinglish ? "\n**Upcoming Reminders:**" : "\n**Upcoming Reminders:**");
      for (const ev of events.slice(0, 3)) {
        lines.push(`• ${ev.msg} (${ev.at ? formatTime(ev.at) : "Scheduled"})`);
      }
    }
    if (tasks.length) {
      lines.push(isHinglish ? "\n**Priority Tasks:**" : "\n**Priority Tasks:**");
      for (const t of tasks.slice(0, 4)) lines.push(`• ${t}`);
    } else {
      lines.push(
        isHinglish
          ? "\n• Abhi koi task saved nahi hai — try: **add task revise organic chemistry**"
          : "\n• No saved tasks yet — try: **add task revise organic chemistry**"
      );
    }
    if (notes.length || quizCount) {
      lines.push(
        isHinglish
          ? `\n**Study Snapshot:** **${notes.length} notes** aur **${quizCount} quiz questions** ready hain. Ek quick **start quiz** session se momentum ban sakta hai.`
          : `\n**Study Snapshot:** **${notes.length} notes** and **${quizCount} quiz questions** ready. Kick off with **start quiz** or **read notes**.`
      );
    }
    if (projects.length) {
      lines.push(isHinglish ? `\n**Active Projects:** ${projects.slice(0, 2).map(asProjectText).filter(Boolean).join(", ")}` : `\n**Active Projects:** ${projects.slice(0, 2).map(asProjectText).filter(Boolean).join(", ")}`);
    }
    return {
      text: lines.join("\n"),
      url: null,
      suggestions: ["My tasks", "Start quiz", "Read notes", "Timetable today"]
    };
  }

  // 4. Local Recall across saved notes, tasks, memory facts & projects
  const hits = searchLocalRecords(clean, { tasks, notes, memoryFacts, projects });
  if (hits.length) {
    const header = isHinglish
      ? `Aapke local data mein **${hits.length} relevant item${hits.length === 1 ? "" : "s"}** mile:`
      : `Found **${hits.length} matching item${hits.length === 1 ? "" : "s"}** in your local workspace:`;
    const body = hits.map(h => `• **${h.kind}:** ${h.text}`).join("\n");
    return {
      text: `${header}\n${body}`,
      url: null,
      suggestions: ["Plan my day", "My tasks", "Read notes", "Help"]
    };
  }

  // 5. Friendly, honest conversational fallback (never robotic "not one of my commands")
  const text = isUltron
    ? isHinglish
      ? `Abhi koi AI model connected nahi hai, isliye main **"${clean.slice(0, 60)}"** ko locally synthesize nahi kar sakta.\n• **PANELS → Live Systems** mein optional AI/local model enable karein, ya **Tap to open** se ChatGPT par continue karein.`
      : `No AI model is currently connected to reason over **"${clean.slice(0, 60)}"**.\n• Enable an optional provider/local model in **PANELS → Live Systems**, or continue via **Tap to open**.`
    : isHinglish
      ? `Abhi koi external ya local AI model on nahi hai, isliye **"${clean.slice(0, 60)}"** par deep answer dene ke liye aap **PANELS → Live Systems** mein optional AI provider (ya local Ollama) enable kar sakte hain.\nTab tak main aapke **tasks**, **notes**, **day plan**, aur **quiz** manage kar sakti hoon — ya **Tap to open** se is sawaal ko ChatGPT par bhej sakte hain.`
      : `No AI model is enabled right now, so I can't generate an open-ended answer for **"${clean.slice(0, 60)}"** yet.\n• Enable an optional provider or local Ollama in **PANELS → Live Systems**, or continue in ChatGPT via **Tap to open**.\n• Meanwhile, ask me to **plan my day**, check **my tasks**, **read notes**, or **start quiz**.`;

  return {
    text,
    url: chatgptUrl,
    suggestions: ["Plan my day", "My tasks", "Start quiz", "Help"]
  };
}
