/**
 * Safe fenced code block parser and DOM builder for ULTRON × ChatGPT Astra UI.
 * Renders ```lang ... ``` blocks with a crisp monochrome header and Copy button.
 * Uses textContent only (zero innerHTML).
 */

export function splitFencedCodeBlocks(text) {
  const input = String(text ?? "");
  if (!input.includes("```")) {
    return [{ type: "text", value: input }];
  }
  const segments = [];
  const regex = /```([a-zA-Z0-9_+#.-]*)[ \t]*\r?\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: input.slice(lastIndex, match.index) });
    }
    const lang = String(match[1] || "").trim().toLowerCase() || "code";
    const code = String(match[2] ?? "").replace(/\r?\n$/, "");
    segments.push({ type: "code", lang, code });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < input.length) {
    segments.push({ type: "text", value: input.slice(lastIndex) });
  }
  return segments.length ? segments : [{ type: "text", value: input }];
}

export function createCodeBlockElement({
  lang = "code",
  code = "",
  documentRef = globalThis.document,
  navigatorRef = globalThis.navigator,
  setTimeoutFn = globalThis.setTimeout
} = {}) {
  const doc = documentRef;
  const wrap = doc.createElement("div");
  wrap.className = "msg-code-block";

  const header = doc.createElement("div");
  header.className = "msg-code-header";

  const langLabel = doc.createElement("span");
  langLabel.className = "msg-code-lang";
  langLabel.textContent = String(lang || "code").trim() || "code";

  const copyBtn = doc.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "msg-code-copy";
  copyBtn.textContent = "Copy code";
  copyBtn.setAttribute("aria-label", "Copy code block");

  let resetTimer = null;
  copyBtn.addEventListener("click", () => {
    const payload = String(code ?? "");
    const write = navigatorRef?.clipboard?.writeText;
    if (typeof write !== "function") return;
    Promise.resolve(write.call(navigatorRef.clipboard, payload))
      .then(() => {
        copyBtn.textContent = "Copied";
        copyBtn.dataset.copied = "true";
        if (resetTimer && typeof clearTimeout === "function") clearTimeout(resetTimer);
        resetTimer = setTimeoutFn?.(() => {
          copyBtn.textContent = "Copy code";
          delete copyBtn.dataset.copied;
          resetTimer = null;
        }, 1400);
      })
      .catch(() => {});
  });

  header.append(langLabel, copyBtn);

  const pre = doc.createElement("pre");
  pre.className = "msg-code-pre";
  const codeEl = doc.createElement("code");
  codeEl.textContent = String(code ?? "");
  pre.appendChild(codeEl);

  wrap.append(header, pre);
  return wrap;
}
