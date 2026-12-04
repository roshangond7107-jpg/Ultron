import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const page=await readFile(new URL("../index.html",import.meta.url),"utf8");
const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");
const dashboard=await readFile(new URL("../src/ui/premium-dashboard.js",import.meta.url),"utf8");
const runtime=await readFile(new URL("../src/runtime/boot.js",import.meta.url),"utf8");
test("Hindi and Hinglish command aliases are included in the command normalizer",()=>{
 for(const phrase of ["नोट","टास्क","टाइमर","मुझे याद दिलाना","note likho","tasks dikhao","timer lagao"])assert.ok(page.includes(phrase),"missing alias: "+phrase);
 assert.match(page,/function natural\(c\)/);
});
test("study workspace is exposed, cached and visible in the dashboard",()=>{
 assert.match(worker,/oracle-v33/);
 assert.match(worker,/src\/study\/study-workspace\.js/);
 assert.match(dashboard,/Study Hub/);
 assert.match(dashboard,/api\.tasks\.add/);
});

test("speech and contextual follow-up controls are present",()=>{assert.match(page,/id="stopSpeaking"/);assert.match(page,/id="speechRate"/);assert.match(page,/delete that/);assert.match(page,/change it to/);});

test("study hub exposes planner, revision and flashcard review controls",()=>{assert.match(dashboard,/CREATE EXAM STUDY PLAN/);assert.match(dashboard,/SCHEDULE 1 \/ 3 \/ 7 DAY REVISION/);assert.match(dashboard,/REVIEW NEXT FLASHCARD/);});

test("network access defaults offline and needs the explicit go online phrase",()=>{assert.match(runtime,/createOfflineGate/);assert.match(runtime,/offlineGate\.goOnline/);assert.match(runtime,/applyServiceWorkerNetworkMode\(true\)/);assert.match(page,/go online/);assert.match(page,/isOnline\?\.\(\)/);});

test("Study Hub exposes task completion, note, exam, mistake, lesson and local PDF controls",()=>{for(const label of ["ADD NOTE","ADD EXAM DATE","ADD MISTAKE","CREATE LESSON","PDF LIBRARY","SAVE PAGE BOOKMARK"])assert.ok(dashboard.includes(label),label+" missing");assert.match(dashboard,/api\.tasks\.complete/);});

test("Study Hub includes guided reminder and timetable flows",()=>{assert.match(dashboard,/ADD REMINDER/);assert.match(dashboard,/ADD CLASS/);assert.match(dashboard,/pollStudyReminders/);});

test("privacy screen includes command permissions and view/clear audit controls",()=>{assert.match(dashboard,/PRIVACY & PERMISSIONS/);assert.match(dashboard,/privacyMount/);assert.match(dashboard,/COMMAND PERMISSIONS/);assert.match(dashboard,/VIEW AUDIT LOG/);assert.match(dashboard,/CLEAR AUDIT LOG/);assert.match(dashboard,/focusRemaining/);});

test("Study Hub exposes edit controls for tasks, notes, reminders and timetable",()=>{assert.match(dashboard,/EDIT NEXT CLASS/);assert.match(dashboard,/api\.notes\.update/);assert.match(dashboard,/api\.reminders\.update/);assert.match(dashboard,/api\.tasks\.update/);});

test("Study Hub exposes lesson editing and mistake review controls",()=>{assert.match(dashboard,/api\.lessons\.update/);assert.match(dashboard,/api\.mistakes\.markReviewed/);});

test("service worker persists and enforces Stay Offline for same-origin cached assets",async()=>{const worker=await readFile(new URL("../sw.js",import.meta.url),"utf8");assert.match(worker,/ORACLE_NETWORK_MODE/);assert.match(worker,/oracle-settings/);assert.match(worker,/Offline mode: this resource is not cached/);});

test("PDF viewing uses a local file and defers search and read-aloud until PDF.js is bundled",()=>{assert.match(dashboard,/PDF search and read-aloud are unavailable until a local PDF\.js copy is added/);assert.match(dashboard,/URL\.createObjectURL\(file\)/);assert.doesNotMatch(dashboard,/cdnjs\.cloudflare\.com|pdf\.min\.mjs|pdf\.worker\.min\.mjs/);});

test("the service worker blocks API and non-GET requests unless unexpired online mode is set",()=>{assert.match(worker,/const onlineUntil = mode \? Number\(await mode\.text\(\)\) : 0/);assert.match(worker,/onlineUntil > Date\.now\(\)/);assert.match(worker,/if \(!online\)/);assert.match(worker,/e\.request\.method !== 'GET' \|\| url\.pathname\.startsWith\('\/api\/'\)/);});

test("runtime and package versions are aligned",async()=>{const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));const boot=await readFile(new URL("../src/runtime/boot.js",import.meta.url),"utf8");assert.equal(pkg.version,"0.8.0");assert.match(boot,/version: "0.8.0"/);});
