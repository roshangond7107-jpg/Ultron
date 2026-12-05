export function normalizeTextContent(value) {
  if (typeof value !== "string") throw new TypeError("Text document content must be a string.");
  if (value.includes("\0")) throw new TypeError("This file appears to contain binary data, not plain text.");
  return value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

export async function readTextDocument(file, { maxBytes = 5 * 1024 * 1024 } = {}) {
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.name !== "string") {
    throw new TypeError("Choose a TXT or Markdown file.");
  }
  const name = file.name.trim();
  const extension = name.toLowerCase().split(".").pop();
  if (!["txt", "md", "markdown"].includes(extension)) {
    throw new TypeError("Only .txt and Markdown files are supported.");
  }
  const limit = Number(maxBytes);
  if (!Number.isSafeInteger(limit) || limit < 1) throw new TypeError("The text-file size limit is invalid.");
  const declaredSize = Number(file.size);
  if (!Number.isSafeInteger(declaredSize) || declaredSize < 0 || declaredSize > limit) {
    throw new RangeError("Text files must be 5 MB or smaller.");
  }
  const bytes = await file.arrayBuffer();
  if (!(bytes instanceof ArrayBuffer) || bytes.byteLength > limit) {
    throw new RangeError("Text files must be 5 MB or smaller.");
  }
  let decoded;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new TypeError("Text files must use valid UTF-8 encoding.");
  }
  const text = normalizeTextContent(decoded);
  if (!text.trim()) throw new TypeError("The text file is empty.");
  const fileType = extension === "markdown" ? "md" : extension;
  return Object.freeze({
    name,
    fileType,
    text,
    characterCount: text.length,
    lineCount: text.split("\n").length
  });
}
