import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1280,height:900}});
const pageErrors=[];
page.on("pageerror",error=>pageErrors.push(error.message));
try{
 const response=await page.goto("http://127.0.0.1:3000",{waitUntil:"networkidle",timeout:30000});
 assert.equal(response?.status(),200,"home page should return HTTP 200");
 assert.match(await page.title(),/Assistant/i,"page title should identify the assistant");
 await page.locator("#modeToggle").waitFor({state:"visible",timeout:10000});
 assert.equal(await page.locator("#identity").textContent(),"ORACLE");
 await page.locator("#modeToggle").click();
 await page.waitForFunction(()=>document.querySelector("#identity")?.textContent==="ULTRON");
 assert.match(await page.locator("#modeToggle").textContent(),/ULTRON/);
 await page.locator("#modeToggle").click();
 await page.waitForFunction(()=>document.querySelector("#identity")?.textContent==="ORACLE");
 await page.locator("#dashboardToggle").waitFor({state:"visible",timeout:10000});
 await page.locator("#dashboardToggle").click();
 assert.equal(await page.locator("#dashboardDrawer").getAttribute("aria-hidden"),"false");
 await page.locator('[data-tab="study"]').click();
 const taskTitle="Playwright study task";
 await page.locator('#studyMount input[aria-label="New study task"]').fill(taskTitle);
 await page.locator('#studyMount select[aria-label="Task priority"]').selectOption("high");
 await page.locator('#studyMount button').filter({hasText:"ADD TASK"}).click();
 await page.waitForFunction(title=>window.ULTRON?.study?.tasks?.list?.().some(task=>task.title===title&&!task.done),taskTitle);
 await page.locator("#studyMount li").filter({hasText:taskTitle}).getByRole("button",{name:"DONE"}).click();
 await page.waitForFunction(title=>window.ULTRON?.study?.tasks?.list?.().some(task=>task.title===title&&task.done),taskTitle);

 await page.locator("#dashboardDrawer .drawer-close").click();
 assert.equal(await page.locator("#dashboardDrawer").getAttribute("aria-hidden"),"true");
 await page.locator("#t").fill("help");
 await page.locator("#f button[type=submit], #f button").click();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll("#log .m.me")).some(node=>node.textContent.trim()==="help"));
 assert.equal(pageErrors.length,0,"page should not emit uncaught JavaScript errors: "+pageErrors.join("; "));
 process.stdout.write("Playwright smoke passed: load, mode toggle, panels, typed command and no uncaught page errors.\n");
}finally{
 await browser.close();
}
