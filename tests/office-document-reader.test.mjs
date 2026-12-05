import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { extractDocxText, readDocxArchive } from "../src/study/docx-reader.js";
import { extractPptxSlideText, readPptxArchive } from "../src/study/pptx-reader.js";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const slide = text => '<p:sld ' + P + '><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>' + text + '</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
const entry = (xml, size = xml.length) => ({ _data: { uncompressedSize: size }, async: async () => xml });
const archive = files => ({ files: Object.fromEntries(Object.keys(files).map(path => [path, {}])), file: path => files[path] || null });

test("DOCX extracts formatted paragraphs, tables, tabs and line breaks", () => {
  const xml = '<w:document ' + W + '><w:body><w:p><w:r><w:t>ORACLE </w:t></w:r><w:r><w:b/><w:t>Study Hub</w:t></w:r></w:p><w:p><w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Table value</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
  assert.equal(extractDocxText(xml, { DOMParserImpl: DOMParser }), "ORACLE Study Hub\nA\tB\nC\nTable value");
});

test("DOCX archive validates the required main part and compressed-bomb metadata", async () => {
  await assert.rejects(() => readDocxArchive(archive({}), { DOMParserImpl: DOMParser }), /no main document/);
  const big = entry('<w:document/>', 21 * 1024 * 1024);
  await assert.rejects(() => readDocxArchive(archive({ "word/document.xml": big }), { DOMParserImpl: DOMParser }), /20 MB/);
  const good = entry('<w:document ' + W + '><w:body><w:p><w:r><w:t>Local text</w:t></w:r></w:p></w:body></w:document>');
  const result = await readDocxArchive(archive({ "word/document.xml": good }), { DOMParserImpl: DOMParser });
  assert.equal(result.text, "Local text");
});

test("DOCX rejects parser errors, DOCTYPE declarations, non-Word XML and missing parsers", () => {
  const malformedParser = class { parseFromString() { return { documentElement: { localName: "parsererror" }, getElementsByTagName: () => [{}] }; } };
  assert.throws(() => extractDocxText("<broken>", { DOMParserImpl: malformedParser }), /malformed/);
  assert.throws(() => extractDocxText("<!DOCTYPE x><document/>", { DOMParserImpl: DOMParser }), /declarations/);
  assert.throws(() => extractDocxText("<root/>", { DOMParserImpl: DOMParser }), /valid Word/);
  assert.throws(() => extractDocxText("<x/>", { DOMParserImpl: null }), /parser is unavailable/);
});

test("PPTX extracts slide text and preserves numeric slide order", async () => {
  const parsed = extractPptxSlideText(slide("ORACLE Overview"), 4, { DOMParserImpl: DOMParser });
  assert.equal(parsed.slideNumber, 4);
  const result = await readPptxArchive(archive({
    "ppt/slides/slide10.xml": entry(slide("Ten")),
    "ppt/slides/slide2.xml": entry(slide("Two"))
  }), { DOMParserImpl: DOMParser });
  assert.deepEqual(result.slides.map(item => item.slideNumber), [2, 10]);
  assert.ok(result.text.indexOf("[Slide 2]") < result.text.indexOf("[Slide 10]"));
});

test("PPTX enforces slide, per-slide, aggregate XML and text limits", async () => {
  const tooMany = {};
  for (let i = 1; i <= 3; i++) tooMany["ppt/slides/slide" + i + ".xml"] = entry(slide("x"));
  await assert.rejects(() => readPptxArchive(archive(tooMany), { DOMParserImpl: DOMParser, maxSlides: 2 }), /slide safety/);
  const tooBig = archive({ "ppt/slides/slide1.xml": entry(slide("x"), 21 * 1024 * 1024) });
  await assert.rejects(() => readPptxArchive(tooBig, { DOMParserImpl: DOMParser }), /XML safety/);
  const text = "x".repeat(200);
  const result = await readPptxArchive(archive({ "ppt/slides/slide1.xml": entry(slide(text)) }), { DOMParserImpl: DOMParser, maxTextChars: 50 });
  assert.equal(result.truncated, true);
  assert.equal(result.textChars, 50);
});

test("PPTX rejects parser errors, non-slide XML and reports missing parser", () => {
  const malformedParser = class { parseFromString() { return { documentElement: { localName: "parsererror" }, getElementsByTagName: () => [{}] }; } };
  assert.throws(() => extractPptxSlideText("<bad>", 1, { DOMParserImpl: malformedParser }), /malformed/);
  assert.throws(() => extractPptxSlideText("<root/>", 1, { DOMParserImpl: DOMParser }), /valid PowerPoint/);
  assert.throws(() => extractPptxSlideText("<p:sld/>", 1, { DOMParserImpl: null }), /parser is unavailable/);
});
