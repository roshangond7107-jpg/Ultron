import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Study Hub wires folder approval to an explicit user-selected directory",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/showDirectoryPicker\(\{mode:"read"\}\)/);
 assert.match(source,/CHOOSE FOLDER/);
 assert.match(source,/GRANT READ ACCESS/);
 assert.match(source,/requestPermission\(\{mode:"read"\}\)/);
 assert.match(source,/folderAccessStore\.save\(handle\)/);
});
test("folder approval can remove a saved handle only after confirmation",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/REMOVE SAVED FOLDER ACCESS/);
 assert.match(source,/confirm\("Remove ORACLE.s saved access/);
 assert.match(source,/folderAccessStore\.remove\(id\)/);
 assert.match(source,/Browser-level permission may remain/);
});
test("folder search dependencies are explicitly imported by the dashboard",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/import \{ createFolderAccessStore \} from "\.\.\/study\/folder-access-store\.js"/);
 assert.match(source,/import \{ searchApprovedFolders \} from "\.\.\/study\/folder-search\.js"/);
 assert.match(source,/import \{ compareDocumentsBySection \} from "\.\.\/study\/document-compare\.js"/);
});
test("folder picker is not invoked automatically at dashboard startup",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 const picker=source.indexOf("window.showDirectoryPicker({mode:\"read\"})");
 const handler=source.lastIndexOf("makeButton(\"CHOOSE FOLDER\"");
 assert.ok(handler>=0&&picker>handler);
});
