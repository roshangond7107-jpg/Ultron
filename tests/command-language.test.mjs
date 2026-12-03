import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const page=await readFile(new URL("../index.html",import.meta.url),"utf8");
const app=await readFile(new URL("../src/app/main.js",import.meta.url),"utf8");
const language=await readFile(new URL("../src/app/command-language.js",import.meta.url),"utf8");
const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");
const dashboard=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
const runtime=await readFile(new URL("../src/runtime/boot.js",import.meta.url),"utf8");
test("Hindi and Hinglish command aliases are included in the command normalizer",()=>{
 for(const phrase of ["नोट","टास्क","टाइमर","मुझे याद दिलाना","note likho","tasks dikhao","timer lagao"])assert.ok(language.includes(phrase),"missing alias: "+phrase);
 assert.match(app,/normalizeCommandLanguage/);
});
test("study workspace is exposed, cached and visible in the dashboard",()=>{
 assert.match(worker,/oracle-v[0-9]+/);
 assert.match(worker,/src\/study\/study-workspace\.js/);assert.match(worker,/src\/app\/main\.js/);
 assert.match(dashboard,/Study Hub/);
 assert.match(dashboard,/api\.tasks\.add/);
});

test("speech and contextual follow-up controls are present",()=>{assert.match(page,/id="stopSpeaking"/);assert.match(page,/id="speechRate"/);assert.match(app,/delete that/);assert.match(app,/change it to/);});

test("study hub exposes planner, revision and flashcard review controls",()=>{assert.match(dashboard,/CREATE EXAM STUDY PLAN/);assert.match(dashboard,/SCHEDULE 1 \/ 3 \/ 7 DAY REVISION/);assert.match(dashboard,/REVIEW NEXT FLASHCARD/);});

test("stay-offline mode control and network lookup guard are present",()=>{assert.match(runtime,/setNetworkMode/);assert.match(runtime,/oracle_stay_offline/);assert.match(app,/Stay offline is enabled/);});

test("Study Hub exposes task completion, note, exam, mistake, lesson and local PDF controls",()=>{for(const label of ["ADD NOTE","ADD EXAM DATE","ADD MISTAKE","CREATE LESSON","PDF LIBRARY","SAVE PAGE BOOKMARK"])assert.ok(dashboard.includes(label),label+" missing");assert.match(dashboard,/api\.tasks\.complete/);});

test("Study Hub includes guided reminder and timetable flows",()=>{assert.match(dashboard,/ADD REMINDER/);assert.match(dashboard,/ADD CLASS/);assert.match(dashboard,/pollStudyReminders/);});

test("privacy screen and focus timer pause/resume are available",()=>{assert.match(dashboard,/PRIVACY & PERMISSIONS/);assert.match(dashboard,/privacyMount/);assert.match(dashboard,/focusRemaining/);});

test("Study Hub exposes edit controls for tasks, notes, reminders and timetable",()=>{assert.match(dashboard,/EDIT NEXT CLASS/);assert.match(dashboard,/api\.notes\.update/);assert.match(dashboard,/api\.reminders\.update/);assert.match(dashboard,/api\.tasks\.update/);});

test("Study Hub exposes lesson editing and mistake review controls",()=>{assert.match(dashboard,/api\.lessons\.update/);assert.match(dashboard,/api\.mistakes\.markReviewed/);});

test("service worker persists and enforces Stay Offline for same-origin cached assets",async()=>{const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");assert.match(worker,/ORACLE_NETWORK_MODE/);assert.match(worker,/oracle-settings/);assert.match(worker,/Offline mode: this resource is not cached/);});

test("PDF viewer provides local pasted-text search and speech controls",()=>{for(const label of ["SEARCH PDF TEXT","READ PASTED TEXT ALOUD","STOP PDF SPEECH"])assert.ok(dashboard.includes(label),label+" missing");});

test("PDF.js loads locally and extraction is chunked without a page ceiling",async()=>{assert.ok(dashboard.includes("../../vendor/pdfjs/pdf.min.mjs"));assert.ok(!dashboard.includes("cdnjs.cloudflare.com"));assert.ok(dashboard.includes("extractPdfTextInChunks"));assert.ok(dashboard.includes("batchSize:3"));const helper=await readFile(new URL("../src/study/pdf-extraction.js",import.meta.url),"utf8");assert.ok(helper.includes("pagesExtracted"));assert.ok(!dashboard.includes("Math.min(currentPdfDoc.numPages,500"));});

test("runtime and package versions are aligned",async()=>{const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));const boot=await readFile(new URL("../src/runtime/boot.js",import.meta.url),"utf8");assert.equal(pkg.version,"0.8.0");assert.match(boot,/version: "0.8.0"/);});
