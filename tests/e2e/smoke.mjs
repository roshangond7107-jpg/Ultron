import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium } from "playwright";
import JSZip from "jszip";

const baseUrl = process.env.ORACLE_BASE_URL || "http://127.0.0.1:3000";
const launchOptions = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
  : {};
const browser = await chromium.launch({ headless: true, ...launchOptions });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
let probeRequests = 0;
const probeServer = createServer((_request, response) => {
  probeRequests += 1;
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.end("local probe reached");
});
await new Promise(resolve => probeServer.listen(0, "127.0.0.1", resolve));
const probeUrl = `http://127.0.0.1:${probeServer.address().port}/should-be-gated`;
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

  const response = await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 30000 });
  assert.equal(response?.status(), 200, "home page should return HTTP 200");
  console.log("SMOKE: app shell loaded");
  assert.match(await page.title(), /Assistant/i, "page title should identify the assistant");
  await page.locator("#modeToggle").waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await page.locator("#identity").textContent(), "ORACLE");
  const oracleStyle = await page.evaluate(() => {
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const msgBtnRadius = getComputedStyle(document.querySelector("#f .btn")).borderRadius;
    const identityColor = getComputedStyle(document.querySelector("#identity")).color;
    return { bodyBg, msgBtnRadius, identityColor, posture: document.querySelector("#modePosture")?.textContent };
  });
  assert.match(oracleStyle.posture || "", /ORACLE/i);

  await page.locator("#modeToggle").click();
  await page.waitForFunction(() => document.querySelector("#identity")?.textContent === "ULTRON");
  assert.match(await page.locator("#modeToggle").textContent(), /ULTRON/);
  const ultronStyle = await page.evaluate(() => {
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const msgBtnRadius = getComputedStyle(document.querySelector("#f .btn")).borderRadius;
    const identityColor = getComputedStyle(document.querySelector("#identity")).color;
    return { bodyBg, msgBtnRadius, identityColor, posture: document.querySelector("#modePosture")?.textContent };
  });
  assert.match(ultronStyle.posture || "", /ULTRON/i);
  assert.notEqual(ultronStyle.identityColor, oracleStyle.identityColor, "ULTRON identity color must differ from ORACLE");
  assert.notEqual(ultronStyle.msgBtnRadius, oracleStyle.msgBtnRadius, "ULTRON button geometry must differ from ORACLE");

  await page.locator("#compactStageToggle").click();
  const compactMetrics = await page.evaluate(() => ({
    micWidth: document.querySelector("#mic").getBoundingClientRect().width,
    statusHeight: document.querySelector("#status").getBoundingClientRect().height
  }));
  assert.ok(compactMetrics.micWidth <= 50, "Compact HUD should shrink the reactor orb");
  assert.ok(compactMetrics.statusHeight <= 42, "Compact HUD should keep status pill single-line without crushing it");
  await page.locator("#compactStageToggle").click();

  assert.equal(await page.evaluate(() => document.querySelector("#dashboardDrawer")?.inert), true, "closed workspace drawer must be inert to prevent background focus");
  assert.ok((await page.locator('meta[name="description"]').getAttribute("content") || "").length > 10, "page should declare meta description");

  assert.equal(await page.locator("#speechPitch").isVisible(), false, "advanced voice controls stay collapsed by default");
  await page.locator("#voiceOptionsToggle").click();
  assert.equal(await page.locator("#speechPitch").isVisible(), true, "Voice options toggle expands advanced voice controls");
  await page.locator("#voiceOptionsToggle").click();
  assert.equal(await page.locator("#speechPitch").isVisible(), false, "Voice options toggle collapses advanced voice controls");

  await page.locator("#modeToggle").click();
  await page.waitForFunction(() => document.querySelector("#identity")?.textContent === "ORACLE");

  console.log("SMOKE: modes, compact HUD, and voice controls passed");
  await page.locator("#mic").click();
  await page.getByText(/Microphone (access )?is blocked/i).waitFor({ state: "visible", timeout: 5000 });
  assert.equal(await page.locator("#hands").isChecked(), false, "denied microphone should leave hands-free mode off");

  await page.locator("#dashboardToggle").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#dashboardToggle").click();
  assert.equal(await page.locator("#dashboardDrawer").getAttribute("aria-hidden"), "false");
  assert.equal(await page.evaluate(() => document.querySelector("#dashboardDrawer")?.inert), false, "open workspace drawer should not be inert");
  assert.equal(await page.locator('#memoryMount [data-memory-toggle]').count(), 1, "OPEN MEMORY button should live inside Memory tab");
  assert.equal(await page.locator('#systemsMount [data-memory-toggle]').count(), 0, "OPEN MEMORY button must not be stranded in Live Systems tab");
  await page.locator('[data-tab="memory"]').click();
  await page.locator('#memoryMount [data-memory-toggle]').click();
  await page.locator("#ultron-memory-dashboard").waitFor({ state: "visible", timeout: 5000 });
  await page.locator('[data-tab="systems"]').click();
  await page.locator("[data-approval-center]").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("[data-device-local-status]").waitFor({ state: "visible", timeout: 5000 });
  assert.match(await page.locator("[data-device-local-status]").textContent(), /ACTIVE LOCAL SESSION/);
  assert.match(await page.locator("[data-device-remote-status]").textContent(), /NOT PAIRED/);
  await page.locator('[aria-label="Permission for runtime.capabilities"]').waitFor({ state: "visible", timeout: 5000 });
  const capabilityPermission = page.locator('[aria-label="Permission for runtime.capabilities"]');
  await capabilityPermission.selectOption("blocked");
  assert.equal(await page.evaluate(() => window.ULTRON.security.permissions.get("runtime.capabilities")), "blocked");
  assert.equal(await page.evaluate(() => window.ULTRON.security.permissions.set("bank.transfer", "allowed")), "blocked",
    "sensitive actions must remain blocked even if the UI/API requests allow");
  assert.equal(await page.evaluate(() => window.ULTRON.security.permissions.get("unknown.future-command")), "ask-first");
  console.log("SMOKE: dashboard, memory, and system controls passed");
  await page.locator('[data-tab="study"]').click();
  await page.locator('#studyMount input[aria-label="New study task"]').waitFor({ state: "visible", timeout: 10000 });
  const taskName = "Playwright smoke task " + Date.now();
  await page.locator('#studyMount input[aria-label="New study task"]').fill(taskName);
  await page.locator('#studyMount select[aria-label="Task priority"]').selectOption("high");
  await page.locator('#studyMount button').filter({ hasText: "ADD TASK" }).click();
  await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  assert.equal(await page.evaluate(name => window.ULTRON.study.tasks.list().find(task => task.title === name)?.priority, taskName), "high");

  console.log("SMOKE: study task persistence passed");
  // Import a local CSV and exercise real browser CSV/XLSX downloads.
  await page.locator("#studyMount summary").filter({ hasText: "DOCUMENT TABLES" }).click();
  const tableInput = page.locator('#studyMount input[aria-label="Import CSV or TSV table"]');
  await tableInput.setInputFiles({
    name: "oracle-export-smoke.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('Topic,Fact\nCell,Membrane\nFormula,=1+1\n')
  });
  await page.getByText(/Imported oracle-export-smoke\.csv locally/i).waitFor({ timeout: 5000 });
  const csvDownloadPromise = page.waitForEvent("download");
  await page.locator('#studyMount button').filter({ hasText: /^CSV$/ }).last().click();
  const csvDownload = await csvDownloadPromise;
  assert.match(csvDownload.suggestedFilename(), /oracle-export-smoke.*\.csv$/i);
  const csvStream = await csvDownload.createReadStream();
  let csvContent = "";
  for await (const chunk of csvStream) csvContent += chunk.toString("utf8");
  assert.ok(csvContent.includes("\"\x27=1+1\""), "CSV export must neutralize formula cells: " + JSON.stringify(csvContent));
  const xlsxDownloadPromise = page.waitForEvent("download");
  await page.locator('#studyMount button').filter({ hasText: /^XLSX$/ }).last().click();
  const xlsxDownload = await xlsxDownloadPromise;
  assert.match(xlsxDownload.suggestedFilename(), /oracle-export-smoke.*\.xlsx$/i);
  const xlsxStream = await xlsxDownload.createReadStream();
  const xlsxChunks = [];
  for await (const chunk of xlsxStream) xlsxChunks.push(chunk);
  const xlsxBytes = Buffer.concat(xlsxChunks);
  assert.deepEqual(Array.from(xlsxBytes.subarray(0, 4)), [0x50, 0x4b, 0x03, 0x04], "XLSX download must be a real ZIP workbook");
  assert.equal(await page.locator('#studyMount button').filter({ hasText: /^DELETE$/ }).last().count(), 1);
  const workbookZip = new JSZip();
  const workbookMain = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const workbookRel = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const packageRel = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
  workbookZip.file("xl/workbook.xml", '<workbook ' + workbookMain + ' ' + workbookRel + '><sheets><sheet name="Biology" sheetId="1" r:id="rId1"/><sheet name="Chemistry" sheetId="2" r:id="rId2"/></sheets></workbook>');
  workbookZip.file("xl/_rels/workbook.xml.rels", '<Relationships ' + packageRel + '><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
  workbookZip.file("xl/worksheets/sheet1.xml", '<worksheet ' + workbookMain + '><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Cell</t></is></c></row><row r="2"><c r="A2"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>');
  workbookZip.file("xl/worksheets/sheet2.xml", '<worksheet ' + workbookMain + '><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ionic bond</t></is></c></row></sheetData></worksheet>');
  const workbookBytes = await workbookZip.generateAsync({ type: "nodebuffer" });
  await page.locator('#studyMount input[aria-label="Import XLSX workbook"]').setInputFiles({
    name: "oracle-workbook-smoke.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbookBytes
  });
  await page.getByText(/Imported 2 sheet\(s\) from oracle-workbook-smoke\.xlsx locally/i).waitFor({ timeout: 10000 });
  const workbookTables = await page.evaluate(() => JSON.parse(localStorage.getItem("oracle_study_document_tables_v1") || "[]")
    .filter(item => item.name.startsWith("oracle-workbook-smoke.xlsx")));
  assert.equal(workbookTables.length, 2, "both XLSX worksheets should be stored locally");
  assert.equal(workbookTables[0].rows[1][0], "2", "browser import should preserve cached formula values without evaluating formulas");
  assert.match(await page.locator("#studyMount").textContent(), /cached values only/);


  console.log("SMOKE: CSV and XLSX import/export passed");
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

  console.log("SMOKE: settings and composer passed");
  console.log("SMOKE: reload persistence - starting");
  await page.reload({ waitUntil: "networkidle", timeout: 30000 });
  console.log("SMOKE: reload persistence - page reloaded");
  try {
    await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  } catch (error) {
    const state = await page.evaluate(() => ({
      runtimeReady: Boolean(window.ULTRON),
      storedTasks: localStorage.getItem("oracle_study_tasks"),
      taskCount: window.ULTRON?.study?.tasks?.list?.().length ?? null
    })).catch(() => ({ runtimeReady: false, diagnostic: "page evaluation failed" }));
    throw new Error("Study task did not survive reload: " + JSON.stringify(state) + " / " + error.message);
  }
  assert.equal(await page.evaluate(name => window.ULTRON.study.tasks.list().find(task => task.title === name)?.priority, taskName), "high");
  assert.equal(await page.evaluate(() => window.ULTRON.security.permissions.get("runtime.capabilities")), "blocked", "per-command permission must persist after reload");
  assert.equal(await page.evaluate(() => window.ULTRON.security.permissions.get("bank.transfer")), "blocked", "sensitive command must remain blocked after reload");
  console.log("SMOKE: service worker control - starting");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("service worker did not control the fresh profile")), 10000);
        navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(timer); resolve(); }, { once: true });
      });
    }
  });
  console.log("SMOKE: service worker control - ready");
  await page.waitForFunction(() => typeof window.ULTRON?.isOnline === "function", null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.ULTRON.isOnline()), false, "fresh profile must start offline");
  await page.locator("#t").fill("go online");
  await page.locator("#f button").click();
  console.log("SMOKE: online command submitted");
  try {
    await page.waitForFunction(() => Array.from(document.querySelectorAll("#log .m:not(.me)")).some(node => /Online access/.test(node.textContent)), null, { timeout: 10000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      runtimeOnline: window.ULTRON?.isOnline?.() ?? null,
      inputValue: document.querySelector("#t")?.value ?? null,
      messages: Array.from(document.querySelectorAll("#log .m")).slice(-6).map(node => node.textContent)
    })).catch(() => ({}));
    throw new Error("Online command did not produce a response: " + JSON.stringify({ diagnostics, pageErrors, consoleErrors, cause: error.message }));
  }
  const onlineReply = await page.locator("#log .m:not(.me)").last().textContent();
  assert.equal(await page.evaluate(() => window.ULTRON?.isOnline?.() === true), true, "go online command failed: " + onlineReply);
  await page.waitForTimeout(100);
  console.log("SMOKE: online mode enabled; checking allowed probe");
  const allowedProbe = await page.evaluate(async url => {
    const response = await fetch(url);
    return { status: response.status, text: await response.text() };
  }, probeUrl);
  assert.equal(allowedProbe.status, 200, "the explicit online command should temporarily permit cross-origin requests");
  assert.equal(probeRequests, 1);
  console.log("SMOKE: allowed probe passed; requesting offline mode");
  await page.locator("#t").fill("go offline");
  await page.locator("#f button").click();
  await page.waitForFunction(() => !window.ULTRON.isOnline());
  await page.waitForTimeout(100);
  console.log("SMOKE: offline mode enabled; checking blocked probe");
  const blockedProbe = await page.evaluate(async url => {
    try { await fetch(url); return true; } catch { return false; }
  }, probeUrl);
  const workerState = await page.evaluate(async () => {
    const cache = await caches.open("oracle-settings");
    const mode = await cache.match(new URL("__oracle_network_mode__", navigator.serviceWorker.controller?.scriptURL || location.href));
    return { controlled: !!navigator.serviceWorker.controller, mode: mode ? await mode.text() : null };
  });
  assert.equal(blockedProbe, false, "go offline should stop cross-origin fetches; worker=" + JSON.stringify(workerState));
  assert.equal(probeRequests, 1, "blocked cross-origin request must not reach even the local probe server");
  console.log("SMOKE: network gate passed; switching browser offline");
  await context.setOffline(true);
  console.log("SMOKE: offline browser state set; reloading cached app");
  const offlineResponse = await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  assert.ok(offlineResponse?.ok(), "offline reload should serve the cached app shell");
  await page.locator("#modeToggle").waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction(name => window.ULTRON?.study?.tasks?.list?.().some(task => task.title === name), taskName);
  await context.setOffline(false);
  console.log("SMOKE: offline reload and network gating passed");
  await page.locator("#dashboardToggle").click();
  await page.locator('[data-tab="systems"]').click();
  const emergencyLock = page.locator("[data-emergency-lock]");
  await emergencyLock.waitFor({ state: "visible", timeout: 10000 });
  page.once("dialog", dialog => dialog.accept());
  await emergencyLock.click();
  await page.waitForFunction(() => window.ULTRON?.isEmergencyLocked?.() === true);
  assert.match(await page.locator("[data-emergency-lock-status]").textContent(), /\d+ active session\(s\) revoked/);
  assert.equal(await page.locator("#emergencyBanner").isVisible(), true, "emergency banner should surface in main HUD");

  assert.equal(pageErrors.length, 0, "page should not emit uncaught JavaScript errors: " + pageErrors.join("; "));
  assert.equal(consoleErrors.length, 0, "page should not emit console errors: " + consoleErrors.join("; "));
  console.log("SMOKE: emergency lock passed");
  const mobileContext = await browser.newContext({
    viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
  });
  try {
    const mobilePage = await mobileContext.newPage();
    const mobileResponse = await mobilePage.goto(baseUrl, { waitUntil: "networkidle", timeout: 30000 });
    assert.equal(mobileResponse?.status(), 200, "mobile app shell should load");
    assert.equal(await mobilePage.evaluate(() => window.ULTRON.deviceProfile().platform), "android");
    assert.equal(await mobilePage.evaluate(() => window.ULTRON.deviceProfile().formFactor), "mobile");
    await mobilePage.locator("#dashboardToggle").click();
    assert.equal(await mobilePage.locator("#dashboardDrawer").getAttribute("aria-hidden"), "false");
    for (const width of [360, 390, 414]) {
      await mobilePage.setViewportSize({ width, height: width === 360 ? 640 : 844 });
      const mobileOverflow = await mobilePage.evaluate(() => ({
        document: document.documentElement.scrollWidth, body: document.body.scrollWidth, viewport: window.innerWidth,
        logTop: document.querySelector("#log")?.getBoundingClientRect().top ?? 0,
        formTop: document.querySelector("#f")?.getBoundingClientRect().top ?? 0
      }));
      assert.ok(mobileOverflow.document <= mobileOverflow.viewport && mobileOverflow.body <= mobileOverflow.viewport,
        width + "px mobile viewport must not overflow: " + JSON.stringify(mobileOverflow));
      assert.ok(mobileOverflow.logTop < mobileOverflow.formTop - 40,
        width + "px mobile #log must remain visible above the composer: " + JSON.stringify(mobileOverflow));
    }
  } finally {
    await mobileContext.close();
  }

  console.log("SMOKE: mobile viewport and Android checks passed");
  const consentContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  try {
    const providerCalls = [];
    let healthRequests = 0;
    await consentContext.route("**/api/health", route => { healthRequests++; return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, aiConfigured: true }) }); });
    await consentContext.route("**/api/providers", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      providers: [{ id: "openai", kind: "openai", model: "gpt-test", tasks: ["general", "reasoning"] }],
      routing: { defaultProvider: "openai", taskRoutes: {} }
    }) }));
    await consentContext.route("**/api/chat", async route => {
      providerCalls.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "consent test response" }) });
    });
    const consentPage = await consentContext.newPage();
    await consentPage.goto(baseUrl, { waitUntil: "networkidle", timeout: 30000 });
    await consentPage.locator("#dashboardToggle").click();
    await consentPage.locator('[data-tab="systems"]').click();
    await consentPage.locator("[data-provider-consent-list]").waitFor({ state: "attached", timeout: 10000 });
    assert.equal(await consentPage.evaluate(() => window.ULTRON.goOnline("go online")), true);
    await consentPage.waitForFunction(() => window.ULTRON?.isOnline());
    await consentPage.waitForFunction(() => document.querySelector("[data-provider-consent-list]")?.children.length > 0, null, { timeout: 10000 });
    assert.ok(healthRequests > 0, "online mode should query the same-origin AI health endpoint");
    const consentToggle = consentPage.locator('[aria-label="Enable openai provider"]');
    await consentToggle.waitFor({ state: "visible", timeout: 10000 });
    const deniedBeforeOptIn = await consentPage.evaluate(() => window.ULTRON.ai.ask("Explain gravity"));
    assert.equal(deniedBeforeOptIn.code, "provider-not-configured", "configured provider must remain disabled until explicit consent");
    assert.equal(providerCalls.length, 0, "no provider request may be sent before consent");
    await consentToggle.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await consentToggle.check();
    await consentPage.waitForFunction(() => window.ULTRON?.ai?.status?.().configured === true);
    const allowedAfterOptIn = await consentPage.evaluate(() => window.ULTRON.ai.ask("Explain gravity"));
    assert.equal(allowedAfterOptIn.text, "consent test response");
    assert.equal(providerCalls.length, 1, "explicitly consented provider should receive the request");
    await consentToggle.uncheck();
    await consentPage.waitForFunction(() => window.ULTRON?.ai?.status?.().configured === false);
    const deniedAfterRevoke = await consentPage.evaluate(() => window.ULTRON.ai.ask("Explain gravity"));
    assert.equal(deniedAfterRevoke.code, "provider-not-configured", "revoking consent must disable the provider");
    assert.equal(providerCalls.length, 1, "revoked provider must receive no further requests");
  } finally { await consentContext.close(); }

  console.log("SMOKE: provider consent and revocation passed");
  process.stdout.write("Playwright behavior passed: modes, microphone-denial fallback, Study Hub persistence, settings, 360/390/414px layouts, Android emulation, offline reload, network gate, emergency lock, and explicit AI provider consent/revocation.\n");
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolve => probeServer.close(resolve));
}
