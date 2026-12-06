const TOKEN_PATTERN = /[a-z0-9\u00c0-\u024f]+|[\u0900-\u097f]+/giu;
const STOP_WORDS = new Set((
  "a an and are as at be been being but by can could did do does for from had has have he her here his how i if in into is it its may might more most not of on or our out over she should so some such than that the their them then there these they this those to up us was we were what when where which while who why will with would you your " +
  "also about after again against all am any because before below between both during each few further just only other own same very now new one two three " +
  "है हैं था थी थे और का के की को में से पर यह वह कि एक नहीं भी तो हो कर लिए साथ या तक बहुत कुछ जो वे हम आप मैं अपने इस उस"
).split(/\s+/).filter(Boolean));

function tokenize(text) {
  const counts = new Map();
  for (const raw of String(text ?? "").match(TOKEN_PATTERN) || []) {
    const token = raw.toLowerCase();
    if (token.length <= 1 || STOP_WORDS.has(token)) continue;
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  return counts;
}

function unitFor(fileType) {
  if (fileType === "pptx") return "slide";
  if (["docx", "txt", "md"].includes(fileType)) return "section";
  return "p.";
}

function extractSections(doc) {
  if (!doc || typeof doc !== "object") throw new TypeError("Two saved documents are required for comparison.");
  const name = String(doc.name || doc.id || "Document").trim();
  const unit = unitFor(doc.fileType);
  const rawPages = Array.isArray(doc.pages) && doc.pages.length
    ? doc.pages
    : (String(doc.text || "").trim() ? [{ pageNumber: 1, text: String(doc.text) }] : []);

  const sections = rawPages
    .filter(page => String(page?.text || "").trim().length > 0)
    .slice(0, 150)
    .map((page, index) => {
      const num = Number(page.pageNumber) || index + 1;
      const text = String(page.text).trim();
      return {
        label: `${name} (${unit} ${num})`,
        shortLabel: `${unit} ${num}`,
        text,
        preview: text.replace(/\s+/g, " ").slice(0, 120),
        tokens: tokenize(text)
      };
    });
  if (!sections.length) throw new TypeError(`Document "${name}" has no text to compare.`);
  return { id: doc.id || name, name, sections };
}

function jaccardAndShared(tokensA, tokensB) {
  const keysA = new Set(tokensA.keys());
  const keysB = new Set(tokensB.keys());
  const shared = [];
  for (const key of keysA) {
    if (keysB.has(key)) shared.push(key);
  }
  const unionSize = keysA.size + keysB.size - shared.length;
  const similarity = unionSize > 0 ? Math.round((shared.length / unionSize) * 100) : 0;
  shared.sort((a, b) => (tokensA.get(b) + tokensB.get(b)) - (tokensA.get(a) + tokensB.get(a)) || a.localeCompare(b));
  return { similarity, shared };
}

function topDistinct(primary, other, limit = 8) {
  return [...primary.entries()]
    .filter(([key]) => !other.has(key))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key]) => key);
}

/**
 * Compare two saved Study Hub documents section-by-section using local
 * lexical overlap. Never modifies documents and never calls an AI model.
 */
export function compareDocuments(docA, docB, { maxPairs = 5 } = {}) {
  const parsedA = extractSections(docA);
  const parsedB = extractSections(docB);
  if (docA?.id && docB?.id && docA.id === docB.id) {
    throw new TypeError("Choose two different documents to compare.");
  }

  const vocabA = tokenize(parsedA.sections.map(s => s.text).join("\n"));
  const vocabB = tokenize(parsedB.sections.map(s => s.text).join("\n"));
  const overall = jaccardAndShared(vocabA, vocabB);

  const sectionMatches = [];
  const matchedB = new Set();
  const unmatchedInA = [];

  for (const secA of parsedA.sections) {
    let best = null;
    for (const secB of parsedB.sections) {
      const score = jaccardAndShared(secA.tokens, secB.tokens);
      if (!best || score.similarity > best.similarity || (score.similarity === best.similarity && score.shared.length > best.shared.length)) {
        best = { secB, ...score };
      }
    }
    if (best && best.shared.length > 0 && best.similarity >= 5) {
      matchedB.add(best.secB.shortLabel);
      sectionMatches.push(Object.freeze({
        labelA: secA.label,
        labelB: best.secB.label,
        similarity: best.similarity,
        sharedTerms: Object.freeze(best.shared.slice(0, 6)),
        previewA: secA.preview,
        previewB: best.secB.preview
      }));
    } else {
      unmatchedInA.push(secA.shortLabel);
    }
  }

  sectionMatches.sort((a, b) => b.similarity - a.similarity);
  const pairLimit = Math.max(1, Math.min(20, Number(maxPairs) || 5));
  const unmatchedInB = parsedB.sections
    .filter(secB => !matchedB.has(secB.shortLabel))
    .map(secB => secB.shortLabel);

  return Object.freeze({
    docAName: parsedA.name,
    docBName: parsedB.name,
    overlapScore: overall.similarity,
    sharedTerms: Object.freeze(overall.shared.slice(0, 10)),
    onlyInA: Object.freeze(topDistinct(vocabA, vocabB)),
    onlyInB: Object.freeze(topDistinct(vocabB, vocabA)),
    sectionMatches: Object.freeze(sectionMatches.slice(0, pairLimit)),
    unmatchedInA: Object.freeze(unmatchedInA),
    unmatchedInB: Object.freeze(unmatchedInB)
  });
}
