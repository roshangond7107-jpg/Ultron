import test from "node:test";import assert from "node:assert/strict";import{readFile}from"node:fs/promises";
const workflow=await readFile(new URL("../.github/workflows/pages.yml",import.meta.url),"utf8");
test("GitHub Pages deployment workflow uploads the static app on main",()=>{assert.match(workflow,/branches: \["main"\]/);assert.match(workflow,/actions\/upload-pages-artifact@v3/);assert.match(workflow,/actions\/deploy-pages@v4/);assert.match(workflow,/pages: write/);});
