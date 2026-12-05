import { parseOfficeXml } from "./office-xml.js";

const DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const MAX_ARCHIVE_ENTRIES = 10000;
const MAX_SLIDES = 300;
const MAX_SLIDE_XML_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_XML_BYTES = 50 * 1024 * 1024;
const MAX_TEXT_CHARS = 5 * 1024 * 1024;

function localName(node) {
  return node?.localName || String(node?.nodeName || "").split(":").pop();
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

export function extractPptxSlideText(xml, slideNumber, { DOMParserImpl = globalThis.DOMParser } = {}) {
  const parsed = parseOfficeXml(xml, DOMParserImpl, "PPTX slide");
  if (localName(parsed.documentElement) !== "sld") throw new TypeError("This file does not contain a valid PowerPoint slide.");
  const paragraphs = Array.from(parsed.getElementsByTagNameNS(DRAWING_NS, "p"));
  const text = paragraphs.map(nodeText).filter(Boolean).join("\n").trim();
  return Object.freeze({ slideNumber: Number(slideNumber), text });
}

export async function readPptxArchive(archive, {
  DOMParserImpl = globalThis.DOMParser,
  maxSlides = MAX_SLIDES,
  maxSlideXmlBytes = MAX_SLIDE_XML_BYTES,
  maxTotalXmlBytes = MAX_TOTAL_XML_BYTES,
  maxTextChars = MAX_TEXT_CHARS
} = {}) {
  if (!archive?.files || typeof archive.file !== "function") throw new TypeError("A readable PPTX archive is required.");
  if (Object.keys(archive.files).length > MAX_ARCHIVE_ENTRIES) throw new RangeError("The PPTX archive contains too many entries.");
  const slideLimit = Math.max(1, Math.min(MAX_SLIDES, Math.floor(Number(maxSlides) || MAX_SLIDES)));
  const textLimit = Math.max(1, Math.min(MAX_TEXT_CHARS, Math.floor(Number(maxTextChars) || MAX_TEXT_CHARS)));
  const slides = Object.keys(archive.files)
    .map(path => {
      const match = path.match(/^ppt\/slides\/slide([0-9]+)\.xml$/);
      return match ? { path, number: Number(match[1]) } : null;
    })
    .filter(item => item && Number.isSafeInteger(item.number) && item.number > 0)
    .sort((a, b) => a.number - b.number);
  if (!slides.length) throw new TypeError("The PPTX file contains no readable slides.");
  if (slides.length > slideLimit) throw new RangeError("The presentation exceeds the " + slideLimit + " slide safety limit.");

  const result = [];
  let totalXmlBytes = 0;
  let textChars = 0;
  let truncated = false;
  for (const item of slides) {
    const entry = archive.file(item.path);
    if (!entry) continue;
    const size = Number(entry._data?.uncompressedSize);
    if (!Number.isSafeInteger(size) || size < 0) throw new TypeError("A slide XML entry is unreadable.");
    if (size > maxSlideXmlBytes) throw new RangeError("Slide " + item.number + " exceeds the XML safety limit.");
    totalXmlBytes += size;
    if (totalXmlBytes > maxTotalXmlBytes) throw new RangeError("The presentation exceeds the total XML safety limit.");
    const xml = await entry.async("string");
    const slide = extractPptxSlideText(xml, item.number, { DOMParserImpl });
    const remaining = Math.max(0, textLimit - textChars);
    const text = slide.text.slice(0, remaining);
    textChars += text.length;
    result.push(Object.freeze({ slideNumber: item.number, text }));
    if (text.length < slide.text.length) { truncated = true; break; }
  }
  if (!result.length) throw new TypeError("No readable slide content was found.");
  return Object.freeze({
    slides: Object.freeze(result),
    slideCount: slides.at(-1).number,
    slidesFound: slides.length,
    slidesExtracted: result.length,
    textChars,
    truncated,
    text: result.map(item => "[Slide " + item.slideNumber + "]\n" + item.text).join("\n\n")
  });
}
