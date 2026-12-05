import test from "node:test";
import assert from "node:assert/strict";
import { createDocumentTableStore, parseDelimitedText } from "../src/study/document-table-store.js";

const memory = () => { const data = new Map(); return { getItem:k=>data.get(k)??null, setItem:(k,v)=>data.set(k,String(v)) }; };

test("CSV parser handles quoted commas, escaped quotes and multiline cells", () => {
  assert.deepEqual(parseDelimitedText('Name,Note\r\nCell,"A, ""selective""\nbarrier"'), [
    ["Name","Note"],["Cell",'A, "selective"\nbarrier']
  ]);
});
test("CSV parser rejects malformed quotes and oversized inputs", () => {
  assert.throws(() => parseDelimitedText('a,"unfinished'), /unfinished quoted/);
  assert.throws(() => parseDelimitedText("x".repeat(5*1024*1024+1)), /5 MB/);
});
test("document table store persists locally, clones results and removes by id", () => {
  const storage=memory(), store=createDocumentTableStore({storage});
  const item=store.add("Biology.csv",[["Topic","Fact"],["Cell","Membrane"]]);
  const returned=store.list(); returned[0].rows[0][0]="tampered";
  assert.equal(store.list()[0].rows[0][0],"Topic");
  assert.equal(store.remove(item.id),true);
  assert.equal(store.list().length,0);
});
test("document table store enforces size and table-count limits", () => {
  const store=createDocumentTableStore({storage:memory()});
  assert.throws(()=>store.add("empty",[]),/no table rows/);
  assert.throws(()=>store.add("wide",[Array(257).fill("x")]),/limits/);
});
