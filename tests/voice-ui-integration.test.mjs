import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";

const page = () => readFile(new URL("../index.html", import.meta.url), "utf8");
const mainSource = () => readFile(new URL("../src/app/main.js", import.meta.url), "utf8");
const workerSource = () => readFile(new URL("../sw.js", import.meta.url), "utf8");

test("voice UI exposes every control the app binds", async () => {
  const html = await page();
  const required = [
    "mic", "hands", "status", "responseLanguage", "voiceLanguage", "speechRate",
    "speechPitch", "speechVolume", "voicePicker", "voiceProfileStatus",
    "muteReplies", "previewVoice", "bargeIn", "cancelVoice", "stopSpeaking",
    "wakePhraseEnabled", "wakePhraseText", "voicePreview", "voicePreviewText",
    "voicePreviewRun", "voicePreviewCancel", "voiceHelpButton", "voiceHelpDialog",
    "voiceHelpClose"
  ];
  for (const id of required) assert.match(html, new RegExp(`id="${id}"`), `missing voice control: #${id}`);
  assert.match(html, /English, Hindi and Hinglish are understood/);
  assert.match(html, /speak in Hindi/);
});

test("every element id read by main.js exists in the page", async () => {
  const [html, source] = await Promise.all([page(), mainSource()]);
  const used = new Set([...source.matchAll(/\$\((["'])([^"']+)\1\)/g)].map(match => match[2]));
  const present = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const missing = [...used].filter(id => !present.has(id));
  assert.deepEqual(missing, [], `main.js reads missing ids: ${missing.join(", ")}`);
});

test("main.js uses the shared voice session, speech output and command controls", async () => {
  const source = await mainSource();
  for (const module of [
    "voice-session.js", "speech-output.js", "voice-commands.js",
    "voice-replies.js", "voice-settings.js", "voice-profile.js", "reply-language.js",
    "wake-phrase.js", "wake-trigger.js", "voice-preview.js", "voice-fallback.js", "command-language.js",
    "voice-localization.js"
  ]) {
    assert.match(source, new RegExp(`from "\\./${module.replace(".", "\\.")}"`), `missing import: ${module}`);
  }
  assert.match(source, /createVoiceSession\(/);
  assert.match(source, /createSpeechOutput\(/);
  assert.match(source, /parseVoiceControl\(/);
  assert.match(source, /canInterruptWhileSpeaking\(/);
  assert.match(source, /isLikelyEcho\(/);
  assert.match(source, /applyVoiceControl\(/);
  assert.match(source, /extractWakePhraseCommand\(/);
  assert.match(source, /triggerWakeFallback\(/);
  assert.match(source, /showVoicePreview\(/);
  assert.doesNotMatch(source, /kya\|kaise\|hai\|hain\|mujhe/, "duplicate Hinglish detector must stay removed");
});

test("service worker precaches the whole voice layer", async () => {
  const worker = await workerSource();
  const files = (await readdir(new URL("../src/app/", import.meta.url)))
    .filter(name => /^(voice-|speech-|command-language|reply-language|wake-)/.test(name) && name.endsWith(".js"));
  assert.ok(files.length >= 12);
  for (const file of files) assert.ok(worker.includes(`src/app/${file}`), `missing offline voice asset: ${file}`);
});

test("voice controls are grouped accessibly and the help dialog is labelled", async () => {
  const html = await page();
  assert.match(html, /<fieldset class="voice-settings">\s*<legend>VOICE<\/legend>/);
  assert.match(html, /<dialog id="voiceHelpDialog" aria-labelledby="voiceHelpTitle">/);
  assert.match(html, /id="status" role="status" aria-live="polite"/);
  assert.match(html, /id="voiceProfileStatus"[^>]*role="status"/);
  assert.match(html, /id="mic" aria-label="Start or stop listening"/);
});

test("mode changes refresh the voice profile", async () => {
  const source = await readFile(new URL("../src/app/mode-manager.js", import.meta.url), "utf8");
  assert.match(source, /onChange = \(\) => \{\}/);
  assert.match(source, /onChange\(active\)/);
  const main = await mainSource();
  assert.match(main, /onChange: mode => \{[\s\S]*?adaptiveListenLanguage = "";[\s\S]*?voiceProfiles\?\.apply\(mode\);[\s\S]*?refreshVoicePicker\(\);[\s\S]*?voice\?\.setLanguage\?\.\(recognitionLanguage\(\)\);[\s\S]*?\}/);
});

test("the dashboard leaves voice controls in the main panel and ids stay unique", async () => {
  const dashboard = await readFile(new URL("../src/ui/premium-dashboard.js", import.meta.url), "utf8");
  assert.doesNotMatch(dashboard, /append\(voice\.parentElement\)/);
  assert.doesNotMatch(dashboard, /append\(response\.parentElement\)/);
  assert.doesNotMatch(dashboard, /append\(rate\.parentElement\)/);
  const html = await page();
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.filter((id, index) => ids.indexOf(id) !== index).join(", ")}`);
});
