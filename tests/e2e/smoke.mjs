import assert from "node:assert/strict";
import { chromium } from "playwright";

const launchOptions = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
  : {};
const browser = await chromium.launch({ headless: true, ...launchOptions });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("console", message => {
  if (message.type() === "error") consoleErrors.push(message.text());
});

try {
  // Make microphone denial deterministic without opening a real device prompt.
  await page.addInitScript(() => {
    window.SpeechRecognition = class DeniedSpeechRecognition {
      start() { this.onerror?.({ error: "not-allowed" }); }
      abort() {}
    };
  });

  const response = await page.goto("http://127.0.0.1:3000", { waitUntil: "networkidle", timeout: 30000 });
  assert.equal(response?.status(), 200, "home page should return HTTP 200");
  assert.match(await page.title(), /Assistant/i, "page title should identify the assistant");
  await page.locator("#modeToggle").waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await page.locator("#identity").textContent(), "ORACLE");
  await page.locator("#modeToggle").click();
  await page.waitForFunction(() => document.querySelector("#identity")?.textContent === "ULTRON");
  assert.match(await page.locator("#modeToggle").textContent(), /ULTRON/);
  await page.locator("#modeToggle").click();
  await page.waitForFunction(() => document.querySelector("#identity")?.textContent === "ORACLE");

  await page.locator("#mic").click();
  await page.getByText(/Microphone is blocked/i).waitFor({ state: "visible", timeout: 5000 });
  assert.equal(await page.locator("#hands").isChecked(), false, "denied microphone should leave hands-free mode off");

  await page.locator("#dashboardToggle").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#dashboardToggle").click();
  assert.equal(await page.locator("#dashboardDrawer").getAttribute("aria-hidden"), "false");
  await page.locator('[data-tab="study"]').click();
  await page.locator('#studyMount input[aria-label="New study task"]').waitFor({ state: "visible", timeout: 10000 });
  const taskName = "Playwright smoke task " + Date.now();
  await page.locator('#studyMount input[aria-label="New study task"]').fill(taskName);
  await page.locator('#studyMount select[aria-label="Task priority"]').selectOption("high");
  await page.locator('#studyMount button').filter({ hasText: "ADD TASK" }).click();
  await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  assert.equal(await page.evaluate(name => window.ULTRON.study.tasks.list().find(task => task.title === name)?.priority, taskName), "high");

  await page.locator('[data-tab="settings"]').click();
  await page.locator("#responseLanguage").selectOption("hinglish");
  await page.locator("#voiceLanguage").selectOption("hi-IN");
  assert.equal(await page.locator("#responseLanguage").inputValue(), "hinglish");
  assert.equal(await page.locator("#voiceLanguage").inputValue(), "hi-IN");
  await page.locator(".drawer-close").click();
  assert.equal(await page.locator("#dashboardDrawer").getAttribute("aria-hidden"), "true");

  await page.locator("#t").fill("help");
  await page.locator("#f button").click();
  await page.waitForFunction(() => Array.from(document.querySelectorAll("#log .m.me")).some(node => node.textContent.trim() === "help"));
  await page.waitForFunction(() => Array.from(document.querySelectorAll("#log .m:not(.me)")).length > 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: window.innerWidth }));
  assert.ok(overflow.document <= overflow.viewport && overflow.body <= overflow.viewport, "390px viewport must not overflow horizontally: " + JSON.stringify(overflow));

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  assert.equal(await page.evaluate(name => window.ULTRON.study.tasks.list().find(task => task.title === name)?.priority, taskName), "high");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("service worker did not control the fresh profile")), 10000);
        navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(timer); resolve(); }, { once: true });
      });
    }
  });
  await context.setOffline(true);
  const offlineResponse = await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  assert.ok(offlineResponse?.ok(), "offline reload should serve the cached app shell");
  await page.locator("#modeToggle").waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  await context.setOffline(false);

  await page.locator("#dashboardToggle").click();
  await page.locator('[data-tab="systems"]').click();
  const emergencyLock = page.locator("[data-emergency-lock]");
  await emergencyLock.waitFor({ state: "visible", timeout: 10000 });
  page.once("dialog", dialog => dialog.accept());
  await emergencyLock.click();
  await page.waitForFunction(() => window.ULTRON?.isEmergencyLocked?.() === true);
  assert.match(await page.locator("[data-emergency-lock-status]").textContent(), /\d+ active session\(s\) revoked/);

  assert.equal(pageErrors.length, 0, "page should not emit uncaught JavaScript errors: " + pageErrors.join("; "));
  assert.equal(consoleErrors.length, 0, "page should not emit console errors: " + consoleErrors.join("; "));
  process.stdout.write("Playwright behavior passed: mode, denied microphone, Study Hub persistence, settings, 390px layout, offline reload, and emergency lock.\n");
} finally {
  await context.close();
  await browser.close();
}
