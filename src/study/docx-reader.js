const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const MAX_XML_CHARS = 20 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 10000;

function localName(node) {
  return node?.localName || String(node?.nodeName || "").split(":").pop();
}

function parseXml(xml, DOMParserImpl, label) {
  if (typeof xml !== "string" || !xml.trim()) throw new TypeError(label + " XML is empty.");
  if (xml.length > MAX_XML_CHARS) throw new RangeError(label + " XML exceeds the 20 MB safety limit.");
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new TypeError(label + " XML declarations are not supported.");
  if (typeof DOMParserImpl !== "function") throw new Error("An XML parser is unavailable in this browser.");
  const errors = [];
  let parsed;
  try {
    const parser = new DOMParserImpl({
      onError: (level, message) => {
        if (level === "error" || level === "fatalError") errors.push(String(message));
      },
      errorHandler: {
        warning: () => {},
        error: message => errors.push(String(message)),
        fatalError: message => errors.push(String(message))
      }
    });
    parsed = parser.parseFromString(xml, "application/xml");
  } catch {
    throw new TypeError(label + " XML is malformed.");
  }
  const parserErrors = parsed?.getElementsByTagName?.("parsererror");
  if (!parsed?.documentElement || errors.length || parserErrors?.length || localName(parsed.documentElement) === "parsererror") {
    throw new TypeError(label + " XML is malformed.");
  }
  return parsed;
}

function nodeText(node) {
  const name = localName(node);
  if (name === "t") return node.textContent || "";
  if (name === "tab") return "\t";
  if (name === "br" || name === "cr") return "\n";
  let value = "";
  for (const child of Array.from(node.childNodes || [])) {
    if (child.nodeType === 1) value += nodeText(child);
  }
  return value;
}

function entrySize(entry) {
  const size = Number(entry?._data?.uncompressedSize);
  if (!Number.isSafeInteger(size) || size < 0) throw new TypeError("The DOCX archive contains an unreadable XML entry.");
  return size;
}

export function extractDocxText(xml, { DOMParserImpl = globalThis.DOMParser } = {}) {
  const parsed = parseXml(xml, DOMParserImpl, "DOCX document");
  if (localName(parsed.documentElement) !== "document") {
    throw new TypeError("This file does not contain a valid Word document.");
  }
  const body = parsed.getElementsByTagNameNS?.(WORD_NS, "body")?.[0];
  if (!body) throw new TypeError("The DOCX document body is missing.");
  const paragraphs = Array.from(body.getElementsByTagNameNS(WORD_NS, "p"));
  return paragraphs.map(nodeText).filter(Boolean).join("\n").trim();
}

export async function readDocxArchive(archive, { DOMParserImpl = globalThis.DOMParser, maxXmlBytes = MAX_XML_CHARS } = {}) {
  if (!archive?.files || typeof archive.file !== "function") throw new TypeError("A readable DOCX archive is required.");
  const entries = Object.keys(archive.files);
  if (entries.length > MAX_ARCHIVE_ENTRIES) throw new RangeError("The DOCX archive contains too many entries.");
  const documentEntry = archive.file("word/document.xml");
  if (!documentEntry) throw new TypeError("The DOCX file has no main document.xml part.");
  const size = entrySize(documentEntry);
  if (size > maxXmlBytes || size > MAX_XML_CHARS) throw new RangeError("The Word document text part exceeds the 20 MB safety limit.");
  const xml = await documentEntry.async("string");
  const text = extractDocxText(xml, { DOMParserImpl });
  if (text.length > 5 * 1024 * 1024) throw new RangeError("Extracted DOCX text exceeds the 5 MB local limit.");
  if (!text) throw new TypeError("No readable paragraphs were found in this DOCX file.");
  return Object.freeze({ text, characterCount: text.length, sectionCount: 1 });
}
