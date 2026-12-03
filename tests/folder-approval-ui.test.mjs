import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Study Hub imports the document comparison and approved-folder modules it calls",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/import \{ compareDocumentsBySection \} from "\.\.\/study\/document-compare\.js"/);
 assert.match(source,/import \{ createFolderAccessStore \} from "\.\.\/study\/folder-access-store\.js"/);
 assert.match(source,/import \{ searchApprovedFolders \} from "\.\.\/study\/folder-search\.js"/);
});
test("folder approval and removal are explicit user actions",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 assert.match(source,/showDirectoryPicker\(\{mode:"read"\}\)/);
 assert.match(source,/APPROVE A FOLDER/);
 assert.match(source,/RE-APPROVE READ ACCESS/);
 assert.match(source,/REMOVE APPROVAL/);
 assert.match(source,/folderAccessStore\.remove\(item\.id\)/);
 assert.match(source,/browser-level site permission may still be managed in browser site settings/);
});
test("folder search is a separate action and does not request permissions",async()=>{
 const source=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
 const search=source.slice(source.indexOf('makeButton("SEARCH APPROVED FOLDERS"'));
 assert.ok(search.length>0);
 assert.doesNotMatch(search,/requestPermission/);
 assert.match(search,/searchApprovedFolders\(records,query\)/);
});
