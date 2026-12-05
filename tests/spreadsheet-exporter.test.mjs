import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { exportTableToCsv, exportTablesToXlsx } from "../src/study/spreadsheet-exporter.js";
import { readXlsxArchive } from "../src/study/spreadsheet-reader.js";
import { DOMParser } from "@xmldom/xmldom";
test("exports CSV with BOM, quotes, commas, newlines and escaped quotes",()=>{const csv=exportTableToCsv({rows:[["Name","Notes"],["Cell, biology",'He said "study"\nnow']]});assert.ok(csv.startsWith("\uFEFF"));assert.match(csv,/"Cell, biology"/);assert.match(csv,/"He said ""study""\nnow"/);});
test("exports XLSX with multiple sheets and round-trips table values",async()=>{const tables=[{sheetName:"Biology",rows:[["Topic","Definition"],["ATP","Energy molecule"]]},{sheetName:"Physics",rows:[["Unit","Value"],["Newton","Force"]]}];const blob=await exportTablesToXlsx(tables,{JSZipImpl:JSZip});const archive=await JSZip.loadAsync(await blob.arrayBuffer());const result=await readXlsxArchive(archive,{DOMParserImpl:DOMParser});assert.deepEqual(result.tables.map(x=>x.sheetName),["Biology","Physics"]);assert.deepEqual(result.tables[0].rows,tables[0].rows);assert.deepEqual(result.tables[1].rows,tables[1].rows);});
test("sanitizes duplicate sheet names and prevents formula injection",async()=>{const tables=[{sheetName:"Bad/Name",rows:[["=1+1","<tag>&"]]},{sheetName:"Bad/Name",rows:[["safe"]]}];const blob=await exportTablesToXlsx(tables,{JSZipImpl:JSZip});const archive=await JSZip.loadAsync(await blob.arrayBuffer());const workbook=await archive.file("xl/workbook.xml").async("string");assert.match(workbook,/Bad Name/);assert.match(workbook,/Bad Name \(2\)/);const sheet=await archive.file("xl/worksheets/sheet1.xml").async("string");assert.match(sheet,/t="inlineStr"/);assert.ok(!sheet.includes("<f>"));assert.match(sheet,/&lt;tag&gt;&amp;/);});
test("rejects empty workbooks and tables over safety limits",async()=>{await assert.rejects(()=>exportTablesToXlsx([],{JSZipImpl:JSZip}),/At least one table/);await assert.rejects(()=>exportTablesToXlsx([{rows:[Array(501).fill("x")]}],{JSZipImpl:JSZip}),/column safety/);assert.throws(()=>exportTableToCsv({rows:[Array(501).fill("x")]}),/safety limits/);});
test("rejects missing table inputs and requires local JSZip",async()=>{assert.throws(()=>exportTableToCsv(null),/table with rows/);await assert.rejects(()=>exportTablesToXlsx([{rows:[]}],{JSZipImpl:null}),/Run npm install/);});

test("neutralizes CSV formula prefixes including leading control whitespace",()=>{
 const values=["=1+1","+SUM(A1:A2)","-1+2","@SUM(A1:A2)","\t=1+1","\r=1+1","\n=1+1"," \t@command","\u0001+1","\uFEFF=1+1"];
 const csv=exportTableToCsv({rows:values.map(value=>[value])},{bom:false});
 for(const value of values)assert.ok(csv.includes("'" + value), "expected text marker before " + JSON.stringify(value));
});
