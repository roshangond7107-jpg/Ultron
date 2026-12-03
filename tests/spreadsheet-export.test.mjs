import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { buildXlsxBlob, createCsvExports } from "../src/study/spreadsheet-export.js";
test("exports multiple CSV tables with UTF-8 BOM, quoted cells and escaped quotes",()=>{
 const files=createCsvExports([{sheetName:"Biology",rows:[["Term","Meaning"],["Cell, membrane",'A "selective" barrier']]}]);
 assert.equal(files.length,1);
 assert.ok(files[0].content.startsWith("\uFEFF"));
 assert.ok(files[0].content.includes('"Cell, membrane"'));
 assert.ok(files[0].content.includes('"A ""selective"" barrier"'));
});
test("protects CSV formula-like values and creates one file per table",()=>{
 const files=createCsvExports([{sheetName:"One",rows:[["=1+1","+cmd","-4","@SUM(A1)"]]},{sheetName:"Two",rows:[["safe"]]}]);
 assert.equal(files.length,2);
 assert.ok(files[0].content.includes("\"'=1+1\""));
 assert.ok(files[0].content.includes("\"'+cmd\""));
});
test("creates a valid multi-sheet XLSX archive with literal text cells",async()=>{
 const blob=await buildXlsxBlob([{sheetName:"Biology",rows:[["Topic","Notes"],["Cell","<script>not code</script>"]]},{sheetName:"Physics",rows:[["Formula"],["=1+1"]]}],JSZip);
 const zip=await JSZip.loadAsync(await blob.arrayBuffer());
 const workbook=await zip.file("xl/workbook.xml").async("string");
 const sheet=await zip.file("xl/worksheets/sheet1.xml").async("string");
 assert.match(workbook,/name="Biology"/);
 assert.match(workbook,/name="Physics"/);
 assert.match(sheet,/&lt;script&gt;not code&lt;\/script&gt;/);
 assert.match(sheet,/t="inlineStr"/);
 assert.equal(zip.file("xl/worksheets/sheet2.xml")!==null,true);
});
test("sanitizes duplicate worksheet names and validates empty or oversized input",async()=>{
 const blob=await buildXlsxBlob([{sheetName:"Same",rows:[["A"]]},{sheetName:"Same",rows:[["B"]]}],JSZip);
 const zip=await JSZip.loadAsync(await blob.arrayBuffer());
 const workbook=await zip.file("xl/workbook.xml").async("string");
 assert.match(workbook,/name="Same 2"/);
 assert.throws(()=>createCsvExports([]),/Choose a saved document/);
 assert.throws(()=>createCsvExports([{rows:Array.from({length:50001},()=>["x"])}]),/row export limit/);
});