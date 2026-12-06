const MAX_INPUT_CHARS = 2_000_000;
const MAX_SENTENCES = 4000;
const MAX_SELECTION_CHARS = 4000;
const SENTENCE_MIN_CHARS = 24;
const SENTENCE_MIN_WORDS = 4;

const TOKEN_PATTERN = /[a-z0-9\u00c0-\u024f]+|[\u0900-\u097f]+/giu;

const STOP_WORDS = new Set((
  "a an and are as at be been being but by can could did do does for from had has have he her here his how i if in into is it its may might more most not of on or our out over she should so some such than that the their them then there these they this those to up us was we were what when where which while who why will with would you your " +
  "also about after again against all am any because before below between both during each few further just only other own same very now new one two three " +
  "है हैं था थी थे और का के की को में से पर यह वह कि एक नहीं भी तो हो कर लिए साथ या तक बहुत कुछ जो वे हम आप मैं अपने इस उस"
).split(/\s+/).filter(Boolean));

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenize(value) {
  const matches = String(value ?? "").match(TOKEN_PATTERN) || [];
  return matches
    .map(token => token.toLowerCase())
    .filter(token => token.length > 1 && !STOP_WORDS.has(token));
}

function countWords(value) {
  return (String(value ?? "").match(TOKEN_PATTERN) || []).length;
}

function normalizePages(value) {
  let raw;
  if (Array.isArray(value)) {
    raw = value;
  } else if (value && typeof value === "object") {
    raw = [value.pageStart, value.pageEnd ?? value.pageStart];
    const start = Number(value.pageStart);
    const end = Number(value.pageEnd ?? value.pageStart);
    if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 1 && end >= start && end - start <= 299) {
      raw = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    } else {
      raw = [];
    }
  } else {
    raw = [];
  }
  const pages = [...new Set(raw.map(Number).filter(page => Number.isSafeInteger(page) && page > 0))]
    .sort((a, b) => a - b);
  return pages.length <= 300 ? pages : [];
}

function pageLabel(pages, fileType = "pdf") {
  if (!pages.length) return "";
  const unit = fileType === "pptx" ? "slide" : ["docx", "txt", "md"].includes(fileType) ? "section" : "p.";
  if (pages.length === 1) return unit + " " + pages[0];
  const contiguous = pages.every((page, index) => index === 0 || page === pages[index - 1] + 1);
  if (!contiguous) {
    const plural = ["docx", "txt", "md"].includes(fileType) ? "sections" : unit === "slide" ? "slides" : "pp.";
    return plural + " " + pages.join(", ");
  }
  const plural = unit === "slide" ? "slides" : ["docx", "txt", "md"].includes(fileType) ? "sections" : "pp.";
  return plural + " " + pages[0] + "-" + pages[pages.length - 1];
}

/**
 * Split prose into sentences. Handles English/European punctuation and the
 * Devanagari danda. Single line breaks become spaces (PDF extraction wraps
 * lines); blank lines start a new block.
 */
export function splitSentences(text) {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  const sentences = [];
  for (const paragraph of normalized.split(/\n{2,}/)) {
    const flat = paragraph.replace(/\s*\n\s*/g, " ").trim();
    if (!flat) continue;
    for (const part of flat.split(/(?<=[.!?\u0964])\s+/u)) {
      const sentence = part.trim();
      if (sentence) sentences.push(sentence);
    }
  }
  return sentences;
}

function sentencesFromChunks(chunks) {
  if (!Array.isArray(chunks)) throw new TypeError("Document chunks must be an array.");
  const sentences = [];
  let characters = 0;
  let truncated = false;

  for (const chunk of chunks) {
    const text = normalizeText(chunk?.text);
    if (!text) continue;
    const pages = normalizePages(chunk?.pageNumbers ?? { pageStart: chunk?.pageStart, pageEnd: chunk?.pageEnd });
    const parts = splitSentences(text);
    for (let index = 0; index < parts.length; index += 1) {
      characters += parts[index].length + 1;
      if (characters > MAX_INPUT_CHARS || sentences.length >= MAX_SENTENCES) {
        truncated = true;
        break;
      }
      sentences.push({
        text: parts[index],
        pages,
        order: sentences.length,
        firstInChunk: index === 0
      });
    }
    if (truncated) break;
  }

  return { sentences, truncated };
}

/**
 * Produce a deterministic extractive summary. Sentences are scored by the
 * document-relative weight of their content words, then returned in document
 * order with page attribution. No model or network call is involved.
 */
export function summarizeDocument(chunks, { maxSentences = 5, fileType = "pdf" } = {}) {
  const limit = Number(maxSentences);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) {
    throw new RangeError("maxSentences must be an integer between 1 and 20.");
  }

  const { sentences, truncated } = sentencesFromChunks(chunks);
  const candidates = sentences.filter(sentence =>
    sentence.text.length >= SENTENCE_MIN_CHARS && countWords(sentence.text) >= SENTENCE_MIN_WORDS
  );

  const documentFrequency = new Map();
  for (const sentence of candidates) {
    for (const token of new Set(tokenize(sentence.text))) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  const scored = candidates.map(sentence => {
    const uniqueTokens = [...new Set(tokenize(sentence.text))];
    const words = Math.max(1, countWords(sentence.text));
    let weight = 0;
    for (const token of uniqueTokens) {
      const frequency = documentFrequency.get(token) || 1;
      weight += Math.log(1 + candidates.length / (1 + frequency));
    }
    const positionBonus = (sentence.firstInChunk ? 0.12 : 0) + (sentence.order < 3 ? 0.08 : 0);
    return { sentence, score: weight / Math.sqrt(words) + positionBonus };
  });

  scored.sort((a, b) => b.score - a.score || a.sentence.order - b.sentence.order);

  const selected = [];
  const seen = new Set();
  for (const item of scored) {
    const fingerprint = item.sentence.text.toLowerCase();
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    selected.push(item.sentence);
    if (selected.length >= limit) break;
  }

  selected.sort((a, b) => a.order - b.order);

  return Object.freeze({
    sentences: Object.freeze(selected.map(sentence => Object.freeze({
      text: sentence.text,
      pages: sentence.pages,
      label: pageLabel(sentence.pages, fileType)
    }))),
    sentenceCount: sentences.length,
    candidateCount: candidates.length,
    wordCount: sentences.reduce((total, sentence) => total + countWords(sentence.text), 0),
    characterCount: sentences.reduce((total, sentence) => total + sentence.text.length, 0),
    truncated
  });
}

function surfaceForms(selection) {
  const surface = new Map();
  for (const token of selection.match(TOKEN_PATTERN) || []) {
    const key = token.toLowerCase();
    if (!surface.has(key) && !STOP_WORDS.has(key) && key.length > 1) surface.set(key, token);
  }
  return surface;
}

function definitionPattern(term) {
  return new RegExp(
    "(^|[^\\p{L}\\p{N}])" + escapeRegExp(term) +
    "\\s+(is|are|was|were|means|refers to|is called|is known as|denotes|involves|describes)\\b",
    "iu"
  );
}

/**
 * Build a local, honest explanation of a selected passage: key terms, any
 * definition-like sentences for those terms elsewhere in the same document,
 * and related sentences that share two or more key terms. It never invents
 * text and never calls a model.
 */
export function explainSelection(chunks, selectedText, {
  maxKeyTerms = 6,
  maxDefinitions = 3,
  maxRelated = 3,
  fileType = "pdf"
} = {}) {
  const selection = normalizeText(selectedText);
  if (selection.length < 20) {
    throw new TypeError("Select at least 20 characters to explain.");
  }

  const { sentences, truncated } = sentencesFromChunks(chunks);
  const selectionText = selection.slice(0, MAX_SELECTION_CHARS);
  const selectionTruncated = selection.length > MAX_SELECTION_CHARS;
  const selectedSentences = splitSentences(selectionText).slice(0, 5);
  const selectedKeys = new Set(selectedSentences.map(sentence => sentence.toLowerCase()));

  const counts = new Map();
  for (const token of tokenize(selectionText)) counts.set(token, (counts.get(token) || 0) + 1);
  const surface = surfaceForms(selectionText);
  const keyTerms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    .slice(0, Math.max(1, Math.min(12, Number(maxKeyTerms) || 6)))
    .map(([term]) => ({ term, surface: surface.get(term) || term }));

  const normalizedSelection = selectionText.toLowerCase();
  const foundInDocument = sentences.some(sentence =>
    sentence.text.toLowerCase().includes(normalizedSelection) ||
    normalizedSelection.includes(sentence.text.toLowerCase())
  );

  const definitions = [];
  const definedTerms = new Set();
  const definitionKeys = new Set();
  for (const { term, surface: label } of keyTerms) {
    if (definitions.length >= maxDefinitions) break;
    if (definedTerms.has(term)) continue;
    const pattern = definitionPattern(term);
    const match = sentences.find(sentence =>
      !selectedKeys.has(sentence.text.toLowerCase()) && pattern.test(sentence.text)
    );
    if (!match) continue;
    const key = match.text.toLowerCase();
    if (definitionKeys.has(key)) continue;
    definitionKeys.add(key);
    definedTerms.add(term);
    definitions.push(Object.freeze({
      term: label,
      text: match.text,
      pages: match.pages,
      label: pageLabel(match.pages, fileType)
    }));
  }

  const relatedScored = [];
  for (const sentence of sentences) {
    const key = sentence.text.toLowerCase();
    if (selectedKeys.has(key) || definitionKeys.has(key)) continue;
    const sentenceTokens = new Set(tokenize(sentence.text));
    let shared = 0;
    for (const { term } of keyTerms) if (sentenceTokens.has(term)) shared += 1;
    if (shared >= 2) relatedScored.push({ sentence, shared });
  }
  relatedScored.sort((a, b) =>
    b.shared - a.shared ||
    Math.abs(a.sentence.order - (sentences[0]?.order ?? 0)) - Math.abs(b.sentence.order - (sentences[0]?.order ?? 0)) ||
    a.sentence.order - b.sentence.order
  );

  const related = relatedScored.slice(0, Math.max(0, Math.min(6, Number(maxRelated) || 3))).map(item => Object.freeze({
    text: item.sentence.text,
    pages: item.sentence.pages,
    label: pageLabel(item.sentence.pages, fileType),
    sharedTerms: item.shared
  }));

  const missingTerms = keyTerms
    .filter(({ term }) => !definedTerms.has(term))
    .map(({ surface: label }) => label);

  return Object.freeze({
    keyTerms,
    definitions: Object.freeze(definitions),
    related: Object.freeze(related),
    selectedSentences,
    missingTerms,
    foundInDocument,
    selectionTruncated,
    documentSentenceCount: sentences.length,
    truncated
  });
}
