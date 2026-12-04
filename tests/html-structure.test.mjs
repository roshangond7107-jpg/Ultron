import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("app document has one final closing html tag",async()=>{
 const page=await readFile(new URL("../index.html",import.meta.url),"utf8");
 const normalized=page.toLowerCase();
 assert.equal(normalized.split("</html>").length-1,1);
 assert.ok(page.trimEnd().toLowerCase().endsWith("</html>"));
 assert.equal(page.slice(normalized.lastIndexOf("</html>")+7).trim(),"");
});
