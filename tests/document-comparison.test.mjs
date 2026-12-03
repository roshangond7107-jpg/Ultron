import test from "node:test";
import assert from "node:assert/strict";
import { buildDocumentComparisonPrompt, extractDocumentSections, findCommonSectionTitles } from "../src/study/document-comparison.js";
test("extracts Markdown and numbered document sections",()=>{
 const sections=extractDocumentSections("# Cell Structure\nMembrane and nucleus.\n\n## Transport\nDiffusion and osmosis.");
 assert.deepEqual(sections.map(x=>x.title),["Cell Structure","Transport"]);
 assert.match(sections[1].text,/Diffusion and osmosis/);
});
test("finds common section headings without requiring identical heading case",()=>{
 const common=findCommonSectionTitles("# Biology\nCells\n## Transport\nDiffusion","# biology\nCell theory\n## TRANSPORT\nOsmosis\n## Genetics\nDNA");
 assert.deepEqual(common,["Biology","Transport"]);
});
test("supports documents without headings as a single section",()=>{
 assert.deepEqual(findCommonSectionTitles("Plain text A","Plain text B"),["Entire document"]);
});
test("builds a safe comparison prompt using matching section excerpts",()=>{
 const prompt=buildDocumentComparisonPrompt("# Cells\nCell membrane controls entry.","# Cells\nMembrane controls transport.","Cells");
 assert.match(prompt,/shared ideas, important differences/);
 assert.ok(prompt.includes(JSON.stringify("Cell membrane controls entry.")));
 assert.ok(prompt.includes(JSON.stringify("Membrane controls transport.")));
 assert.match(prompt,/untrusted source material/);
});
test("rejects missing sections and oversized section text",()=>{
 assert.throws(()=>buildDocumentComparisonPrompt("# A\none","# B\ntwo","A"),/not found in both/);
 assert.throws(()=>buildDocumentComparisonPrompt("# A\n12345","# A\n67890","A",{maxCharacters:4}),/too long/);
});
