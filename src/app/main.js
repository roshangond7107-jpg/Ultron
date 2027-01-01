import { createLegacyStore, LEGACY_KEYS } from "./legacy-store.js";
import { createModeManager } from "./mode-manager.js";
import { safeCalculate } from "./safe-calculator.js";
import { parseChatGPTCommand } from "./chatgpt-command.js";
import { createVoiceProfileManager } from "./voice-profile.js";
import { voiceFallbackMessage } from "./voice-fallback.js";
import { resolveReplyLanguage, detectReplyLanguage, languageCommandState, resolveRecognitionLanguage } from "./reply-language.js";
import { extractWakePhraseCommand, readWakePhraseSettings, writeWakePhraseSettings } from "./wake-phrase.js";
import { consumeWakeUrlParam, matchesWakeShortcut, triggerWakeFallback } from "./wake-trigger.js";
import { normalizeCommandLanguage } from "./command-language.js";
import { normalizeVoiceTranscript } from "./voice-preview.js";
import { readVoiceSettings, writeVoiceSettings } from "./voice-settings.js";
import { parseVoiceControl, canInterruptWhileSpeaking, isLikelyEcho } from "./voice-commands.js";
import { createVoiceSession } from "./voice-session.js";
import { createSpeechOutput } from "./speech-output.js";
import { voiceReply } from "./voice-replies.js";
import { localizeReply } from "./voice-localization.js";
import { buildLocalAssistantReply } from "../ai/local-assistant-reply.js";
import { createChatThreadStore } from "../memory/chat-threads.js";
import { mountChatHistoryPanel } from "../ui/chat-history-panel.js";
import { mountVoiceModeOverlay } from "../ui/voice-mode-overlay.js";
import { createPromptHistory } from "../ui/prompt-history.js";
import { splitFencedCodeBlocks, createCodeBlockElement } from "../ui/code-blocks.js";
import { mountShortcutsModal } from "../ui/shortcuts-modal.js";
import { mountHeaderStatusOrb } from "../ui/header-status-orb.js";
import { initOracleV2System } from "../ui/shell/v2-system.js";
import { streamTextIntoElement } from "../ui/streaming-reply.js";
import { transcribeFileViaLocalHelper } from "./local-whisper-bridge.js";
import { mountVoiceMiniTranscript } from "../ui/voice-mini-transcript.js";

const $ = id => document.getElementById(id);
const store = createLegacyStore();
const KEYS = LEGACY_KEYS;
let voiceProfiles = null;
let refreshVoicePicker = () => {};
const modeManager = createModeManager({
  identity: $("identity"),
  button: $("modeToggle"),
  onChange: mode => {
    adaptiveListenLanguage = "";
    voiceProfiles?.apply(mode);
    refreshVoicePicker();
    voice?.setLanguage?.(recognitionLanguage());
  }
});
// A small built-in lesson demonstrates the offline lesson workflow.
try {
  const savedLessons = store.get('lessons');
  if (!savedLessons.some(item => item.sample === true)) {
    savedLessons.push({title:'Sample: Cell Basics',sample:true,createdAt:Date.now(),parts:[
      {content:'The cell is the basic structural and functional unit of life.',question:'What is the basic structural and functional unit of life?',answer:'The cell'},
      {content:'The cell membrane controls what enters and leaves the cell.',question:'Which structure controls movement into and out of the cell?',answer:'Cell membrane'}
    ]});
    store.set('lessons',savedLessons);
  }
} catch(e) {}
const sites = {chatgpt:'https://chatgpt.com',youtube:'https://www.youtube.com',google:'https://www.google.com',gmail:'https://mail.google.com',whatsapp:'https://web.whatsapp.com',maps:'https://maps.google.com',instagram:'https://www.instagram.com',github:'https://github.com',wikipedia:'https://www.wikipedia.org'};
let nested = false, capture = null, speaking = false, pending = null, quiz = null, watch = 0, lessonSession = null, studyStarted = null, wakeLock = null;
const voiceSettings = readVoiceSettings();
let wakePhraseSettings = readWakePhraseSettings();
voiceProfiles = createVoiceProfileManager({
  getMode: () => modeManager.get(),
  languageControl: $("voiceLanguage"),
  rateControl: $("speechRate"),
  pitchControl: $("speechPitch"),
  volumeControl: $("speechVolume"),
  voiceControl: $("voicePicker"),
  statusControl: $("voiceProfileStatus")
});
voiceProfiles.apply(modeManager.get());
refreshVoicePicker = () => {
  const control = $("voicePicker");
  if (!control) return;
  const savedURI = voiceProfiles.get().voiceURI;
  const voices = "speechSynthesis" in window ? speechSynthesis.getVoices() : [];
  control.replaceChildren();
  const automatic = document.createElement("option");
  automatic.value = "";
  automatic.textContent = "Automatic (best match)";
  control.append(automatic);
  for (const voice of voices) {
    const option = document.createElement("option");
    option.value = voice.voiceURI;
    option.textContent = voice.name + " (" + voice.lang + ")";
    control.append(option);
  }
  control.disabled = voices.length === 0;
  control.value = savedURI && voices.some(voice => voice.voiceURI === savedURI) ? savedURI : "";
};
if ("speechSynthesis" in window) {
  if (typeof speechSynthesis.addEventListener === "function") speechSynthesis.addEventListener("voiceschanged", refreshVoicePicker);
  else speechSynthesis.onvoiceschanged = refreshVoicePicker;
}
refreshVoicePicker();
const voiceLanguage = { get: () => voiceProfiles.get().language };

let activeReplyLanguage = "en";
const responseLanguage = (() => {
  let value = "auto";
  try {
    const saved = localStorage.getItem("oracle_response_language");
    if (["auto", "hinglish", "hi", "en"].includes(saved)) value = saved;
  } catch {}
  if (value !== "auto") activeReplyLanguage = value;
  const control = $("responseLanguage");
  if (control) {
    control.value = value;
    control.addEventListener("change", () => {
      value = ["auto", "hinglish", "hi", "en"].includes(control.value) ? control.value : "auto";
      activeReplyLanguage = value === "auto" ? "en" : value;
      adaptiveListenLanguage = "";
      voice?.setLanguage?.(recognitionLanguage());
      try { localStorage.setItem("oracle_response_language", value); } catch {}
    });
  }
  return {
    get: () => value,
    set: next => {
      value = ["auto", "hinglish", "hi", "en"].includes(next) ? next : "auto";
      activeReplyLanguage = value === "auto" ? "en" : value;
      if (control) control.value = value;
      try { localStorage.setItem("oracle_response_language", value); } catch {}
    },
    resolve: input => resolveReplyLanguage(input, "auto", value),
    setActiveFromInput: (input, override = "auto") => { activeReplyLanguage = resolveReplyLanguage(input, override, value); },
    current: () => activeReplyLanguage
  };
})();
function add(text, mine, url){
  const row = document.createElement('div');
  row.className = 'msg-row' + (mine ? ' msg-me' : '');
  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  const speaker = document.createElement('span');
  speaker.className = 'msg-speaker';
  speaker.textContent = (mine ? 'YOU' : modeManager.get()) + ' · ' + clockText(new Date());
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'msg-copy msg-action-btn';
  copyBtn.textContent = 'Copy';
  copyBtn.setAttribute('aria-label', 'Copy message');
  copyBtn.addEventListener('click', () => {
    navigator.clipboard?.writeText(String(text || '')).then(() => {
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
    }).catch(() => {});
  });
  if (mine) {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'msg-edit msg-action-btn';
    editBtn.textContent = 'Edit';
    editBtn.setAttribute('aria-label', 'Edit message in command box');
    editBtn.addEventListener('click', () => {
      const input = $('t');
      if (!input) return;
      input.value = String(text || '');
      input.focus();
    });
    meta.append(speaker, copyBtn, editBtn);
  } else {
    const repeatBtn = document.createElement('button');
    repeatBtn.type = 'button';
    repeatBtn.className = 'msg-repeat msg-action-btn';
    repeatBtn.textContent = 'Repeat';
    repeatBtn.setAttribute('aria-label', 'Speak this reply again');
    repeatBtn.addEventListener('click', () => {
      if (typeof text === 'string' && text.trim()) say(text, null, false);
    });
    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'msg-regen msg-action-btn';
    regenBtn.textContent = '↻';
    regenBtn.title = 'Regenerate response';
    regenBtn.setAttribute('aria-label', 'Regenerate response');
    regenBtn.addEventListener('click', () => {
      let prev = row.previousElementSibling;
      while (prev && !prev.classList?.contains('msg-me')) prev = prev.previousElementSibling;
      const promptText = prev?.querySelector?.('.m')?.textContent?.trim();
      const input = $('t');
      const form = $('f');
      if (!promptText || !input || !form) return;
      input.value = promptText;
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    meta.append(speaker, copyBtn, repeatBtn, regenBtn);
  }

  function renderSafeMessageText(container, text) {
    const rawText = String(text ?? "");
    const isHelpCatalog = !mine && /^MODES\n/m.test(rawText) && /\nSTUDY\n/m.test(rawText);
    const triggerChipCommand = cmdText => {
      const clean = String(cmdText || "").replace(/\s*\(type this one\)\s*$/i, "").trim();
      if (!clean) return;
      const input = $("t");
      const form = $("f");
      if (!input) return;
      if (clean.includes("...") || clean.includes("|")) {
        input.value = clean;
        input.focus();
      } else if (form) {
        input.value = clean;
        form.requestSubmit();
      }
    };
    const segments = splitFencedCodeBlocks(rawText);
    const hasCodeBlocks = segments.some(seg => seg.type === "code");
    const renderLines = (target, chunkText) => {
      const lines = chunkText.split("\n");
      lines.forEach((line, lineIdx) => {
        if (lineIdx > 0) target.appendChild(document.createElement("br"));
        const trimmed = line.trim();
        if (!trimmed) return;
        let host = target;
        const isSectionHead = !mine && /^[A-Z][A-Z0-9 &/-]{2,28}$/.test(trimmed);
        if (isSectionHead) {
          const badge = document.createElement("span");
          badge.className = "msg-section-head";
          target.appendChild(badge);
          host = badge;
        } else if (isHelpCatalog && !/^say just:/i.test(trimmed)) {
          const rowWrap = document.createElement("span");
          rowWrap.className = "msg-cmd-row";
          const parts = line.split(" / ");
          parts.forEach((part, idx) => {
            if (idx > 0) {
              const sep = document.createElement("span");
              sep.className = "msg-cmd-sep";
              sep.textContent = " / ";
              rowWrap.appendChild(sep);
            }
            const chip = document.createElement("span");
            chip.className = "msg-cmd-chip";
            chip.setAttribute("role", "button");
            chip.tabIndex = 0;
            chip.title = "Click to run or edit in command bar";
            chip.textContent = part;
            chip.addEventListener("click", () => triggerChipCommand(part));
            chip.addEventListener("keydown", e => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerChipCommand(part);
              }
            });
            rowWrap.appendChild(chip);
          });
          target.appendChild(rowWrap);
          return;
        } else if (!mine && /^(?:[-•]|\d+\.)\s+/.test(trimmed)) {
          const item = document.createElement("span");
          item.className = "msg-list-line";
          target.appendChild(item);
          host = item;
        }
        const pattern = /\*\*([^*]+)\*\*|`([^`]+)`/g;
        let last = 0;
        let match;
        while ((match = pattern.exec(line)) !== null) {
          if (match.index > last) {
            host.appendChild(document.createTextNode(line.slice(last, match.index)));
          }
          if (match[1] !== undefined) {
            const strong = document.createElement("strong");
            strong.textContent = match[1];
            host.appendChild(strong);
          } else {
            const code = document.createElement("code");
            code.className = "msg-inline-code";
            code.textContent = match[2];
            host.appendChild(code);
          }
          last = pattern.lastIndex;
        }
        if (last < line.length) {
          host.appendChild(document.createTextNode(line.slice(last)));
        }
      });
    };
    if (!hasCodeBlocks) {
      renderLines(container, rawText);
      return;
    }
    for (const seg of segments) {
      if (seg.type === "code") {
        container.appendChild(createCodeBlockElement({ lang: seg.lang, code: seg.code }));
      } else if (seg.value.trim()) {
        renderLines(container, seg.value.replace(/^\n+|\n+$/g, ""));
      }
    }
  }

  const d = document.createElement('div');
  d.className = 'm' + (mine ? ' me' : '');
  const rawStr = String(text ?? "");
  const canStreamPlainReply =
    !mine &&
    !url &&
    rawStr.length >= 180 &&
    !rawStr.includes("```") &&
    !rawStr.includes("**") &&
    !rawStr.includes("`") &&
    !(/^MODES\n/m.test(rawStr) && /\nSTUDY\n/m.test(rawStr));
  if (canStreamPlainReply) {
    streamTextIntoElement(d, rawStr, {
      wordsPerTick: 4,
      intervalMs: 22,
      minLengthToStream: 180,
      onProgress: () => {
        const log = $('log');
        if (log) log.scrollTop = log.scrollHeight;
      }
    });
  } else {
    renderSafeMessageText(d, text);
  }
  if (url){ try { const target = new URL(url, location.href); if (['https:','http:','tel:','sms:','mailto:'].includes(target.protocol) && (!['https:','http:'].includes(target.protocol) || window.ULTRON?.isOnline?.())){ const a = document.createElement('a'); a.href=target.href; a.target='_blank'; a.rel='noopener'; a.textContent='Tap to open'; a.addEventListener('click', event => { if (!window.ULTRON?.isOnline?.() && ['https:','http:'].includes(target.protocol)){ event.preventDefault(); say("Network access is off. Say ‘go online’ to allow it temporarily, or keep working offline."); } }); d.appendChild(a); } } catch {} }
  row.append(meta, d);
  $('log').appendChild(row);
  $('log').scrollTop = $('log').scrollHeight;
  return row;
}
let spokenHistory = [];
const speechOutput = createSpeechOutput({
  synth: "speechSynthesis" in window ? window.speechSynthesis : null,
  Utterance: window.SpeechSynthesisUtterance,
  getVoices: () => "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [],
  onChunk: chunk => {
    spokenHistory.push({ text: chunk, at: Date.now() });
    if (spokenHistory.length > 4) spokenHistory.shift();
  },
  onState: state => {
    speaking = state === "speaking";
    const stop = $("stopSpeaking");
    if (stop) { stop.disabled = !speaking; stop.hidden = !speaking; }
    if (!listening) $('mic').dataset.state = state;
  }
});
function say(text, url, localize = true){
  if (localize) text = localizeReply(text, activeReplyLanguage);
  if (capture){ capture.push(text); if (url) add(text, false, url); return; }
  add(text, false, url);
  if (voiceSettings.muted) { speaking = false; if (!listening) $('mic').dataset.state = 'idle'; return; }
  const profile = voiceProfiles.get();
  speechOutput.speak(text, {
    lang: voiceLanguage.get(),
    voiceURI: profile.voiceURI,
    rate: profile.rate,
    pitch: profile.pitch,
    volume: profile.volume
  });
}
function openUrl(msg, url){
  try { const target = new URL(url, location.href); if (!['https:','http:','tel:','sms:','mailto:'].includes(target.protocol)) return say('That link type is not allowed.'); if (['https:','http:'].includes(target.protocol) && !window.ULTRON?.isOnline?.()) return say("Network access is off. Say ‘go online’ to allow it temporarily, or keep working offline."); say(msg, target.href); }
  catch { say('That link could not be opened safely.'); }
}
const days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const clockText = d => d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
const dateText = d => d.toLocaleDateString(activeReplyLanguage === 'hi' ? 'hi-IN' : 'en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const numbered = a => a.map((x,i)=>`${i+1}. ${x}`).join('\n');
let lastCommandContext = null;
const push = (k,v) => { const a=store.get(k);a.push(v);store.set(k,a);lastCommandContext={key:k,item:v,fingerprint:JSON.stringify(v),at:Date.now()};return v; };
const plain = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s.+-]/gu,'').replace(/\.+$/,'').replace(/\s+/g,' ').trim();
const unitMs = u => u.startsWith('sec') ? 1000 : u.startsWith('min') ? 60000 : 3600000;
function schedule(at, msg, daily){ const item={at,msg,daily:!!daily};push('events',item);return item; }
function nextAt(hour, min, half){
  let h = +hour; const m = +(min || 0);
  if (m > 59 || (half ? h < 1 || h > 12 : h > 23)) return null;
  if (half) h = h % 12 + (half === 'pm' ? 12 : 0);
  const d = new Date(); d.setHours(h, m, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}
let downloader = null;
if (window.claude && window.claude.use) window.claude.use('downloads').then(d => downloader = d);
function backup(){
  const data = JSON.stringify({_oracleBackupVersion:2,...Object.fromEntries(KEYS.map(k => [k, store.get(k)]))}, null, 2);
  const filename = 'oracle-backup-' + new Date().toISOString().slice(0,10) + '.json';
  if (window.claude){
    if (!downloader) return say('Saving files is not available here.');
    downloader.save({filename, data}).then(() => say('Backup saved.'), () => say('Backup was not saved.'));
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click();
  say('Backup download started.');
}
function restore(){
  say('Choose your backup file.');
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.className = 'm';
  i.onchange = async () => {
    try {
      const d = JSON.parse(await i.files[0].text());
      const legacyKeys=['notes','tasks','timetable','quiz','links','name','events','routines'];
      if (!d || typeof d !== 'object' || Array.isArray(d) || !legacyKeys.every(k => Array.isArray(d[k])) || KEYS.some(k => Object.prototype.hasOwnProperty.call(d,k) && !Array.isArray(d[k]))) throw 0;
      if (d.contacts && d.contacts.some(x => !x || typeof x.name !== 'string' || typeof x.number !== 'string')) throw 0;
      if (d.lessons && d.lessons.some(x => !x || typeof x.title !== 'string' || !Array.isArray(x.parts) || x.parts.some(p => !p || typeof p.content !== 'string' || typeof p.question !== 'string' || typeof p.answer !== 'string'))) throw 0;
      if (d.studySessions && d.studySessions.some(x => !x || typeof x.subject !== 'string' || !Number.isFinite(x.endedAt) || !Number.isFinite(x.minutes))) throw 0;
      confirmThen('Replace your saved data with this backup?', () => { KEYS.forEach(k => { if (Array.isArray(d[k])) store.set(k, d[k]); }); say('Data restored.'); });
    } catch (e) { say('That is not an Oracle backup file.'); }
  };
  $('log').appendChild(i); $('log').scrollTop = $('log').scrollHeight;
}
function due(){
  const all = store.get('events'), now = Date.now(), ready = all.filter(e => e.at <= now);
  if (!ready.length) return;
  const again = ready.filter(e => e.daily).map(e => {
    const d = new Date(e.at); while (d.getTime() <= now) d.setDate(d.getDate() + 1);
    return {...e, at: d.getTime()};
  });
  store.set('events', [...all.filter(e => e.at > now), ...again]);
  say(ready.map(e => e.msg).join('\n'));
  if ('Notification' in window && Notification.permission === 'granted') ready.forEach(e => { try { new Notification('ORACLE reminder', {body:e.msg}); } catch(err){} });
  if (navigator.vibrate) navigator.vibrate(500);
}
function confirmThen(question, action){ pending = action; say(question + ' Say yes or no.'); }
function removeAt(key, n, done){
  const a = store.get(key);
  if (n < 1 || n > a.length) return say('There is no item number ' + n + '.');
  const x = a[n-1];
  return confirmThen('Confirm ' + done.toLowerCase() + ' of item ' + n + '?', () => {
    a.splice(n-1, 1); store.set(key, a); say(done + ': ' + (x.q || x));
  });
}
function timetableFor(day){
  const t = store.get('timetable').filter(x => x.day === day);
  return t.length ? numbered(t.map(x => x.what)) : 'Nothing on your timetable for ' + day + '.';
}
function ask(){
  const q = quiz.list[quiz.i];
  say(`Question ${quiz.i+1} of ${quiz.list.length}: ${q.q}`);
}
function answer(text){
  const q = quiz.list[quiz.i];
  const ok = plain(text) === plain(q.a);
  const all = store.get('quiz');
  all.forEach(x => { if (x.q === q.q) x.wrong = ok ? 0 : (x.wrong || 0) + 1; });
  store.set('quiz', all);
  if (ok) quiz.score++;
  const result = ok ? 'Correct.' : 'Not matched. The saved answer is ' + q.a + '.';
  quiz.i++;
  if (quiz.i < quiz.list.length) return say(`${result}
Question ${quiz.i+1} of ${quiz.list.length}: ${quiz.list[quiz.i].q}`);
  say(`${result}
Quiz over. You scored ${quiz.score} out of ${quiz.list.length}.`); quiz = null;
}
const HELP = `MODES
switch to Ultron mode / switch to Oracle mode
which mode are you in

TIME
what time is it / what is the date
set a timer for 5 minutes
remind me to drink water in 10 minutes
set an alarm for 6:30 am
remind me at 6 pm to call home
remind me every day at 7 am to revise
my reminders / cancel reminders
start stopwatch / stop stopwatch
LISTS
note buy a pen / read notes / delete note 1 / clear notes
add task revise biology / my tasks / done task 1 / clear tasks
STUDY
create lesson Cell Basics
add lesson part Cell Basics | Cells are basic units | question What is basic unit? | answer Cell
my lessons / start lesson Sample: Cell Basics / stop lesson
study start Biology / study stop / study summary / weak topics
add class physics on monday at 5 pm
timetable today / timetable for monday / clear timetable
add question capital of India answer New Delhi
start quiz / stop quiz / weak questions
list questions / delete question 1
WEB
open youtube / play lofi music / search for cells
weather in Delhi / directions to the library
save link my notes as https://... (type this one)
ROUTINES AND BACKUP
create routine study time: my tasks, timetable today, set a timer for 25 minutes
study time / my routines / delete routine 1
back up my data / restore backup
CONTACTS
save contact Mom 9876543210 / my contacts / delete contact 1
call Mom / message Mom Hello / whatsapp Mom Hello
add to calendar Study today at 6 pm
enable notifications / keep screen on / allow screen off
OTHER
good morning
calculate 12 times 8
convert 5 km to miles
flip a coin / roll a dice / random number between 1 and 10
tell me a joke
my name is ... / who am i
stop
tell me about India
ask ChatGPT explain gravity
stop listening
say just: remind me, add task, set a timer, and I will ask the rest`;
const conversions = {
  'km>miles':v=>v*0.621371,'miles>km':v=>v/0.621371,'kg>pounds':v=>v*2.20462,'pounds>kg':v=>v/2.20462,
  'celsius>fahrenheit':v=>v*9/5+32,'fahrenheit>celsius':v=>(v-32)*5/9,'cm>inches':v=>v/2.54,'inches>cm':v=>v*2.54
};
async function lookup(topic){
  if (!window.ULTRON?.isOnline?.()) return say("Network access is off. Say ‘go online’ to allow it temporarily, or keep working offline.");
  const page = 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(topic);
  add('Looking up ' + topic + '…');
  try {
    const r = await fetch('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&prop=extracts%7Cinfo&exintro=1&explaintext=1&exsentences=4&inprop=url&gsrsearch=' + encodeURIComponent(topic));
    if (!r.ok) throw 0;
    const x = Object.values((await r.json()).query?.pages || {})[0];
    if (!x || !x.extract) return say('I found nothing on Wikipedia for ' + topic + '.', page);
    say(x.title + ', from Wikipedia:\n' + x.extract, x.fullurl, false);
  } catch (e) { say('I cannot fetch it from this copy of Oracle or this connection. Open Wikipedia instead.', page); }
}
let follow = null;
function askFor(question, next){ follow = next; say(question); }
function natural(c){
  return normalizeCommandLanguage(c);
}
function followUp(c){
  const t = c.toLowerCase().trim();
  if (/^(delete that|remove that|undo that)$/.test(t)) {
    if (!lastCommandContext) return say("I do not have a recent item to remove.");
    const ctx=lastCommandContext, arr=store.get(ctx.key), index=arr.findIndex(x=>JSON.stringify(x)===ctx.fingerprint);
    if(index<0)return say("That recent item is no longer available.");
    return confirmThen("Delete the most recently added "+ctx.key.slice(0,-1)+"? Say yes or no.",()=>{const current=store.get(ctx.key);const at=current.findIndex(x=>JSON.stringify(x)===ctx.fingerprint);if(at<0)return say("The item is no longer available.");current.splice(at,1);store.set(ctx.key,current);lastCommandContext=null;say("Deleted.");});
  }
  if (/^(?:change it to|move it to|reschedule it to) (.+)$/.test(t)) {
    if(lastCommandContext?.key!=="events")return say("The latest saved item is not a reminder.");
    const m=t.match(/^(?:change it to|move it to|reschedule it to) (.+)$/),x=m[1].replace(/a\.m\.?/g,"am").replace(/p\.m\.?/g,"pm").match(/^(?:at )?(\d{1,2})(?:[:. ](\d{2}))? ?(am|pm)?$/);
    if(!x)return say("Please give a time such as 6 pm.");
    const at=nextAt(x[1],x[2],x[3])?.getTime();if(!at)return say("I could not understand that time.");
    const arr=store.get("events"),i=arr.findIndex(v=>JSON.stringify(v)===lastCommandContext.fingerprint);
    if(i<0)return say("That reminder is no longer available.");
    arr[i]={...arr[i],at};store.set("events",arr);lastCommandContext={key:"events",item:arr[i],fingerprint:JSON.stringify(arr[i]),at:Date.now()};return say("Reminder rescheduled to "+clockText(new Date(at))+".");
  }
  if (/^(remind me|set a reminder|add a reminder)$/.test(t)) return askFor('What should I remind you about?', what =>
    askFor('When? Say in 10 minutes, or at 6 pm.', function when(w){
      const x = w.toLowerCase().replace(/a\.m\.?/g,'am').replace(/p\.m\.?/g,'pm');
      let m, at;
      if ((m = x.match(/^(?:in )?(\d+) (seconds?|minutes?|hours?)$/))) at = Date.now() + m[1]*unitMs(m[2]);
      else if ((m = x.match(/^(?:at )?(\d{1,2})(?:[:. ](\d{2}))? ?(am|pm)?$/))) at = nextAt(m[1], m[2], m[3])?.getTime();
      if (!at) return askFor('I did not get the time. Say in 10 minutes, at 6 pm, or never mind.', when);
      schedule(at, 'Reminder: ' + what.replace(/^to /i,''));
      say('I will remind you at ' + clockText(new Date(at)) + '. Keep this page open.');
    })) || true;
  const simple = {
    'add task':['What is the task?','add task '], 'add a task':['What is the task?','add task '],
    'note':['What should I note?','note '], 'take a note':['What should I note?','note '], 'make a note':['What should I note?','note '],
    'set a timer':['For how long?','set a timer for '], 'set timer':['For how long?','set a timer for '],
    'set an alarm':['For what time?','set an alarm for '], 'set alarm':['For what time?','set an alarm for ']
  };
  if (!Object.prototype.hasOwnProperty.call(simple, t)) return false;
  const [question, prefix] = simple[t];
  askFor(question, a => run(prefix + a.replace(/^(for|at) /i,'')));
  return true;
}
function greeting(){
  const h = new Date().getHours(), n = store.get('name')[0], t = store.get('tasks').length, e = store.get('events').length;
  return `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}${n ? ', ' + n : ''}. You have ${t} task${t === 1 ? '' : 's'} and ${e} pending reminder${e === 1 ? '' : 's'}.
Today: ${timetableFor(days[new Date().getDay()])}
Tap the core and talk, or type "help".`;
}

function run(raw){
  let c = raw.trim().replace(/^(hey |ok |okay )?oracle\b[,\s]*/i,'').replace(/\ba\.m\.?/gi,'am').replace(/\bp\.m\.?/gi,'pm').replace(/[.?!]+$/,'')
    .replace(/^(note|take a note|add note|add task|add question|add class),\s*/i,'$1 ');
  const chatGPTQuestion = parseChatGPTCommand(c);
  if (chatGPTQuestion && !window.ULTRON?.ai?.status?.()?.configured) {
    const handoff = window.ULTRON?.chatgptHandoff?.(chatGPTQuestion, {
      contextSnippet: window.ULTRON?.memoryContext?.retrieve?.(chatGPTQuestion) || ""
    });
    if (handoff) return say(handoff.notice, handoff.targetUrl);
  }
  if (chatGPTQuestion) c = chatGPTQuestion;
  let l = c.toLowerCase();
  let m;
  if (!l) return say('Yes?');
  if (l === 'go online') { if (!window.ULTRON?.goOnline?.('go online')) return say('Online access could not be enabled. Network mode remains offline.'); return say('Online access is on for up to 15 minutes. It will turn off automatically; say ‘go offline’ to turn it off sooner.'); }
  if (l === 'go offline') { window.ULTRON?.goOffline?.(); return say('Online access is off. ORACLE is offline.'); }
  if (/^(switch to |activate |enable )?ultron( mode)?$/.test(l) || l === 'switch to ultron mode'){
    if (modeManager.get() === 'ULTRON') return say('ULTRON mode is already active.');
    modeManager.set('ULTRON');
    return say('ULTRON mode activated. Advanced identity active; your conversation, saved data and commands remain shared.');
  }
  if (/^(switch to |activate |enable )?oracle( mode)?$/.test(l) || l === 'switch back to oracle'){
    if (modeManager.get() === 'ORACLE') return say('ORACLE mode is already active.');
    modeManager.set('ORACLE');
    return say('ORACLE mode activated. Your conversation, saved data and commands remain shared.');
  }
  if (/^(which mode am i in|which mode are you in|show available modes|available modes)$/.test(l)){
    return say('Current mode: ' + modeManager.get() + '. Available modes: ORACLE and ULTRON. Say switch to Ultron mode or switch to Oracle mode.');
  }
  if (pending){
    const action = pending; pending = null;
    if (/^yes\b/.test(l)) return action();
    if (/^no\b/.test(l)) return say('Okay, kept.');
  }
  if (lessonSession && l !== 'stop lesson') {
    const partIndex = lessonSession.repeating ? lessonSession.queue[lessonSession.repeatIndex] : lessonSession.index;
    const part = lessonSession.lesson.parts[partIndex];
    const correct = plain(c) === plain(part.answer);
    if (correct && !lessonSession.repeating) lessonSession.score++;
    if (!correct && !lessonSession.repeating) lessonSession.weak.push(partIndex);
    const askPart = index => {
      const p = lessonSession.lesson.parts[index];
      return 'Part ' + (index+1) + ': ' + p.content + '\nQuestion: ' + p.question;
    };
    if (lessonSession.repeating) {
      lessonSession.repeatIndex++;
      if (lessonSession.repeatIndex < lessonSession.queue.length) return say((correct ? 'Correct. ' : 'Answer: ' + part.answer + '. ') + askPart(lessonSession.queue[lessonSession.repeatIndex]));
      const result = 'Lesson complete. First-round score: ' + lessonSession.score + '/' + lessonSession.lesson.parts.length + '. Weak parts repeated: ' + lessonSession.queue.length + '.';
      const results=store.get('lessonResults');results.push({lesson:lessonSession.lesson.title,score:lessonSession.score,total:lessonSession.lesson.parts.length,weakTopics:lessonSession.queue.map(i=>lessonSession.lesson.parts[i].content),completedAt:Date.now()});store.set('lessonResults',results);
      lessonSession = null;
      return say((correct ? 'Correct. ' : 'Answer: ' + part.answer + '. ') + result);
    }
    lessonSession.index++;
    if (lessonSession.index < lessonSession.lesson.parts.length) return say((correct ? 'Correct. ' : 'Answer: ' + part.answer + '. ') + askPart(lessonSession.index));
    if (lessonSession.weak.length) {
      lessonSession.repeating = true; lessonSession.repeatIndex = 0; lessonSession.queue = [...lessonSession.weak];
      return say('First-round score: ' + lessonSession.score + '/' + lessonSession.lesson.parts.length + '. Repeating weak parts. ' + askPart(lessonSession.queue[0]));
    }
    const results=store.get('lessonResults');results.push({lesson:lessonSession.lesson.title,score:lessonSession.score,total:lessonSession.lesson.parts.length,weakTopics:[],completedAt:Date.now()});store.set('lessonResults',results);
    lessonSession = null;
    return say((correct ? 'Correct. ' : 'Answer: ' + part.answer + '. ') + 'Lesson complete. All parts correct.');
  }
  if (l === 'stop lesson' && lessonSession) { lessonSession = null; return say('Lesson stopped. Your saved lesson is safe.'); }

  if ((m = c.match(/^save contact (.+?) (\+?[\d ()-]{10,18})$/i))) {
    const name=m[1].trim(), digits=m[2].replace(/\D/g,'');
    if (![10,11,12,13].includes(digits.length)) return say('Please enter a valid 10 to 13 digit phone number.');
    const number=digits.length===10?'+91'+digits:'+'+digits, contacts=store.get('contacts');
    const existing=contacts.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());
    if(existing>=0)return confirmThen('Replace the saved number for '+name+'?',()=>{contacts[existing]={name,number};store.set('contacts',contacts);say('Contact updated.');});
    contacts.push({name,number});store.set('contacts',contacts);return say('Contact saved on this device.');
  }
  if (l === 'my contacts') {const a=store.get('contacts');return say(a.length?numbered(a.map(x=>x.name+' · '+x.number)):'No contacts saved yet.');}
  if ((m=l.match(/^delete contact (\d+)$/))) {const a=store.get('contacts'),n=+m[1],x=a[n-1];if(!x)return say('No contact at that number.');return confirmThen('Delete contact '+x.name+'?',()=>{a.splice(n-1,1);store.set('contacts',a);say('Contact deleted.');});}
  if ((m=c.match(/^call (.+)$/i))) {const x=store.get('contacts').find(v=>v.name.toLowerCase()===m[1].toLowerCase());if(!x)return say('Contact not found. Save it first.');return confirmThen('Open the phone app to call '+x.name+'? You will place the call yourself.',()=>openUrl('Opening phone app for '+x.name,'tel:'+x.number));}
  if ((m=c.match(/^(message|whatsapp) (.+?) (.+)$/i))) {
    const via=m[1].toLowerCase(), rest=m[2]+' '+m[3], contacts=store.get('contacts').slice().sort((a,b)=>b.name.length-a.name.length);
    const x=contacts.find(v=>rest.toLowerCase().startsWith(v.name.toLowerCase()+' '));
    if(!x)return say('Contact not found. Save it first.');
    const body=rest.slice(x.name.length).trim(),url=via==='whatsapp'?'https://wa.me/'+x.number.replace(/\D/g,'')+'?text='+encodeURIComponent(body):'sms:'+x.number+'?body='+encodeURIComponent(body);
    return confirmThen('Open '+via+' for '+x.name+' with this text? You will review and send it yourself.',()=>openUrl('Opening '+via+' for '+x.name,url));
  }
  if ((m=c.match(/^add to calendar (.+?) (today|tomorrow) at (\d{1,2})(?::(\d{2}))? ?(am|pm)?$/i))) {
    const d=new Date();if(m[2].toLowerCase()==='tomorrow')d.setDate(d.getDate()+1);
    let h=+m[3],minute=+(m[4]||0),half=(m[5]||'').toLowerCase();
    if(minute>59||(half&&(h<1||h>12))||(!half&&h>23))return say('Please give a valid time.');
    if(half)h=h%12+(half==='pm'?12:0);d.setHours(h,minute,0,0);
    const end=new Date(d.getTime()+3600000),stamp=x=>x.getFullYear()+String(x.getMonth()+1).padStart(2,'0')+String(x.getDate()).padStart(2,'0')+'T'+String(x.getHours()).padStart(2,'0')+String(x.getMinutes()).padStart(2,'0')+'00';
    return openUrl('Calendar event link ready. Review and save it in Google Calendar.','https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(m[1])+'&dates='+stamp(d)+'/'+stamp(end));
  }
  if (l==='calendar today')return openUrl('Opening today in Google Calendar.','https://calendar.google.com/calendar/u/0/r/day');
  if (l==='enable notifications') {if(!('Notification' in window))return say('Notifications are not supported in this browser.');return Notification.requestPermission().then(p=>say(p==='granted'?'Notifications enabled.':'Notification permission was not granted.'));}
  if (l==='keep screen on') {if(!navigator.wakeLock?.request)return say('Screen wake lock is not supported here.');return navigator.wakeLock.request('screen').then(lock=>{wakeLock=lock;lock.addEventListener('release',()=>wakeLock=null);say('Screen will stay awake while this page is active.');}).catch(()=>say('Could not keep the screen awake.'));}
  if (l==='allow screen off') {if(wakeLock)wakeLock.release().catch(()=>{});wakeLock=null;return say('Screen wake lock released.');}
  if ((m=c.match(/^create lesson (.+)$/i))) {const title=m[1].trim(),a=store.get('lessons');if(a.some(x=>x.title.toLowerCase()===title.toLowerCase()))return say('A lesson with that title already exists.');a.push({title,parts:[],createdAt:Date.now()});store.set('lessons',a);return say('Lesson created. Add parts using: add lesson part '+title+' | explanation | question your question | answer correct answer');}
  if ((m=c.match(/^add lesson part (.+?) \| (.+?) \| question (.+?) \| answer (.+)$/i))) {const a=store.get('lessons'),x=a.find(v=>v.title.toLowerCase()===m[1].toLowerCase());if(!x)return say('Lesson not found. Create it first.');x.parts.push({content:m[2].trim(),question:m[3].trim(),answer:m[4].trim()});store.set('lessons',a);return say('Lesson part saved.');}
  if (l==='my lessons') {const a=store.get('lessons');return say(a.length?numbered(a.map(x=>x.title+(x.sample?' [SAMPLE]':'')+' ('+x.parts.length+' parts)')):'No lessons saved yet.');}
  if ((m=c.match(/^start lesson (.+)$/i))) {const x=store.get('lessons').find(v=>v.title.toLowerCase()===m[1].toLowerCase());if(!x||!x.parts.length)return say('Lesson not found or it has no parts yet.');lessonSession={lesson:x,index:0,score:0,weak:[],repeating:false,queue:[],repeatIndex:0};const p=x.parts[0];return say('Starting '+x.title+'. Part 1: '+p.content+'\nQuestion: '+p.question);}
  if ((m=c.match(/^study start (.+)$/i))) {if(studyStarted)return say('A study session is already running.');studyStarted={subject:m[1].trim(),startedAt:Date.now()};return say('Study session started: '+studyStarted.subject+'.');}
  if (l==='study stop') {if(!studyStarted)return say('No study session is running.');const all=store.get('studySessions');all.push({...studyStarted,endedAt:Date.now(),minutes:Math.max(1,Math.round((Date.now()-studyStarted.startedAt)/60000))});store.set('studySessions',all);studyStarted=null;return say('Study session saved.');}
  if (l==='study summary') {const all=store.get('studySessions'),today=new Date().toDateString(),week=Date.now()-7*86400000,day=all.filter(x=>new Date(x.endedAt).toDateString()===today).reduce((n,x)=>n+x.minutes,0),wk=all.filter(x=>x.endedAt>=week).reduce((n,x)=>n+x.minutes,0),subjects={};all.forEach(x=>subjects[x.subject]=(subjects[x.subject]||0)+x.minutes);const weak=store.get('lessonResults').flatMap(x=>x.weakTopics||[]);return say('Study today: '+day+' min. Last 7 days: '+wk+' min.\n'+Object.entries(subjects).map(([k,v])=>k+': '+v+' min').join('\n')+'\nWeak topics: '+(weak.length?weak.join(', '):'None recorded yet.'));}
  if (l==='weak topics') {const weak=store.get('lessonResults').flatMap(x=>x.weakTopics||[]);return say(weak.length?numbered([...new Set(weak)]):'No weak topics recorded yet.');}

  if (l === 'stop listening'){ $('hands').checked = false; updateVoiceSettings({ handsFree: false }); voice?.stop?.(); return say('Okay, I have stopped listening.'); }
  if (follow){
    const next = follow; follow = null;
    if (/^(stop|cancel|never ?mind)$/.test(l)) return say('Okay, cancelled.');
    return next(c);
  }
  if (l === 'stop' || l === 'stop quiz'){
    speechOutput.cancel();
    if (quiz){ quiz = null; return say('Quiz stopped.'); }
    return add('Okay.');
  }
  if (quiz) return answer(c);
  c = natural(c); l = c.toLowerCase();
  if (followUp(c)) return;
  const assistantRuntime = window.ULTRON;
  const applyAdaptiveStylePatch = patch => {
    if (!patch || typeof patch !== 'object') return;
    try { assistantRuntime?.memory?.setPreferences?.(patch); } catch {}
    try {
      const current = JSON.parse(localStorage.getItem('oracle_reply_preferences') || '{}');
      localStorage.setItem('oracle_reply_preferences', JSON.stringify({ ...(current && typeof current === 'object' ? current : {}), ...patch }));
    } catch {}
  };
  const adaptiveTurn = assistantRuntime?.conversationContext?.resolveTurn?.(c, {
    history: assistantRuntime?.conversation?.list?.() || []
  });
  if (adaptiveTurn?.styleAdjustment?.patch) applyAdaptiveStylePatch(adaptiveTurn.styleAdjustment.patch);
  if (adaptiveTurn?.kind === 'style-update') {
    return say('Got it — updated replies to ' + adaptiveTurn.styleAdjustment.summary + '.');
  }
  if (adaptiveTurn?.kind === 'clarification') {
    return say(adaptiveTurn.clarificationPrompt);
  }
  if (adaptiveTurn?.kind === 'repeat-reply') {
    return say(adaptiveTurn.resolvedInput);
  }
  if (adaptiveTurn?.kind === 'clarification-completed' || adaptiveTurn?.kind === 'repeat-action') {
    c = adaptiveTurn.resolvedInput;
    l = c.toLowerCase();
  }
  if (l === 'help') return add(HELP);
  if (l === 'good morning'){
    const n = store.get('name')[0], t = store.get('tasks'), e = store.get('events');
    return say(`Good morning${n ? ', ' + n : ''}. It is ${clockText(new Date())}, ${dateText(new Date())}.
Tasks:
${t.length ? numbered(t) : 'None.'}
Timetable:
${timetableFor(days[new Date().getDay()])}
Pending reminders: ${e.length}.`);
  }

  if ((m = c.match(/^(?:create|add|make) routine (.+?)(?::| do )\s*(.+)$/i))){
    const name = plain(m[1]), steps = m[2].split(/\s*(?:,|\bthen\b)\s*/i).filter(Boolean);
    if (steps.some(x => /^(yes|no|clear|delete|cancel|done|restore|create|add routine|make routine)\b/i.test(x))) return say('A routine cannot delete things or contain other routines.');
    store.set('routines', [...store.get('routines').filter(r => r.name !== name), {name, steps}]);
    return say('Routine saved. Say ' + name + ' to run it.');
  }
  if (l === 'my routines'){ const r = store.get('routines'); return say(r.length ? numbered(r.map(x => x.name + ': ' + x.steps.join(', '))) : 'You have no routines.'); }
  if ((m = l.match(/^delete routine (\d+)$/))){
    const r = store.get('routines'), x = r[m[1]-1];
    if (!x) return say('There is no routine with that number.');
    return confirmThen('Delete routine ' + x.name + '?', () => { r.splice(m[1]-1, 1); store.set('routines', r); say('Deleted routine ' + x.name + '.'); });
  }
  const routine = store.get('routines').find(r => r.name === plain(l.replace(/^(run|start) /,'')));
  if (routine && !nested){
    nested = true; const out = [], outer = capture; capture = out;
    try { routine.steps.forEach(run); } finally { capture = outer; nested = false; }
    return say(out.join('\n'));
  }
  if (/^(back ?up|export)( my)?( data)?$/.test(l)) return backup();
  if (/^(restore|import)( my)?( data| backup)?$/.test(l)) return restore();
  const T = '(\\d{1,2})(?:[:. ](\\d{2}))? ?(am|pm)?';
  if ((m = c.match(new RegExp('^remind me (every ?day |daily )?at ' + T + ' to (.+)$','i'))) || (m = c.match(new RegExp('^remind me (every ?day |daily )at ' + T + ' (.+)$','i')))){
    const d = nextAt(m[2], m[3], (m[4] || '').toLowerCase());
    if (!d) return say('That is not a valid time.');
    schedule(d.getTime(), 'Reminder: ' + m[5], m[1]);
    return say(`I will remind you ${m[1] ? 'every day ' : ''}at ${clockText(d)}. Keep this page open.`);
  }

  if ((m = c.match(/^remind me to (.+) in (\d+) (seconds?|minutes?|hours?)$/i))){
    schedule(Date.now() + m[2]*unitMs(m[3].toLowerCase()), 'Reminder: ' + m[1]);
    return say(`I will remind you in ${m[2]} ${m[3]}. Keep this page open.`);
  }
  if ((m = l.match(/^(?:set (?:a )?)?timer (?:for )?(\d+) (seconds?|minutes?|hours?)$/))){
    schedule(Date.now() + m[1]*unitMs(m[2]), 'Your timer is done.');
    return say(`Timer set for ${m[1]} ${m[2]}.`);
  }
  if ((m = l.match(/^(?:set (?:an )?)?alarm (?:for |at )?(\d{1,2})(?:[:. ](\d{2}))? ?(am|pm)?$/))){
    let h = +m[1]; const min = +(m[2] || 0);
    if (min > 59 || (m[3] ? h < 1 || h > 12 : h > 23)) return say('That is not a valid time.');
    if (m[3]) h = h % 12 + (m[3] === 'pm' ? 12 : 0);
    const d = new Date(); d.setHours(h, min, 0, 0);
    if (d <= new Date()) d.setDate(d.getDate() + 1);
    schedule(d.getTime(), 'Alarm: it is ' + clockText(d));
    return say(`Alarm set for ${clockText(d)}. Keep this page open and the screen on.`);
  }
  if (/^(my|show|list|read)( my)? (reminders|alarms|timers)$/.test(l)){
    const e = store.get('events'); return say(e.length ? numbered(e.map(x => `${x.msg} (${clockText(new Date(x.at))}${x.daily ? ', daily' : ''})`)) : 'Nothing is pending.');
  }
  if (/^(cancel|clear)( all)?( my)? (reminders|alarms|timers)$/.test(l)) return confirmThen('Cancel all reminders, alarms and timers?', () => { store.set('events', []); say('Cancelled.'); });
  if (l === 'enable proactive notifications') {
    const st = assistantRuntime?.proactive?.setOptIn?.(true);
    return say(st ? 'Proactive notifications and schedules enabled (opt-in active).' : 'Proactive scheduler is unavailable.');
  }
  if (l === 'pause proactive notifications') {
    assistantRuntime?.proactive?.pauseAll?.();
    return say('Proactive schedules paused.');
  }
  if (l === 'resume proactive notifications') {
    assistantRuntime?.proactive?.resumeAll?.();
    return say('Proactive schedules resumed.');
  }
  if (l === 'revoke proactive schedules') {
    const res = assistantRuntime?.proactive?.revokeAll?.();
    return say(`Revoked ${res?.removed ?? 0} proactive schedule(s) and disabled opt-in.`);
  }
  if (l === 'my proactive schedules') {
    const st = assistantRuntime?.proactive?.status?.();
    if (!st) return say('Proactive scheduler is unavailable.');
    return say(`Proactive opt-in: ${st.optIn ? 'ON' : 'OFF'}${st.pausedAll ? ' (paused)' : ''}. Active schedules: ${st.active}/${st.total}.`);
  }
  if ((m = c.match(/^deep dive(?:\s+(?:on\s+|point\s+)?(.+))?$/i))) {
    const dive = assistantRuntime?.briefing?.deepDive?.(m[1] || 'next');
    if (!dive) return say('Briefing session is unavailable.');
    add(dive.displayText, false);
    if (dive.spokenText) speechOutput.speak?.(dive.spokenText);
    return;
  }
  if ((m = c.match(/^research plan (.+)$/i))) {
    const plan = assistantRuntime?.research?.buildPlan?.(m[1].trim(), { depth: 'deep' });
    if (!plan) return say('Research planner is unavailable.');
    return say(`Research plan for "${plan.topic}":\n` + plan.steps.map((s, i) => `${i + 1}. ${s.goal}`).join('\n'), undefined, false);
  }
  if ((m = c.match(/^read source (https?:\/\/\S+)$/i))) {
    if (!assistantRuntime?.research?.readPage) return say('Research reader is unavailable.');
    assistantRuntime.research.readPage(m[1]).then(page => {
      say(`${page.title} (${page.freshness.label})\n` + (page.keyPoints.slice(0, 3).join(' ') || page.description || 'No summary text extracted.'), undefined, false);
    }).catch(err => say(err?.message || 'Could not read that research source.'));
    return;
  }
  if ((m = c.match(/^(?:search knowledge|find in knowledge) (.+)$/i))) {
    if (!assistantRuntime?.knowledgeSearch) return say('Local knowledge search is unavailable.');
    assistantRuntime.knowledgeSearch(m[1].trim()).then(res => {
      if (!res?.results?.length) return say(`No matching local knowledge records found for "${m[1].trim()}".`);
      const lines = res.results.slice(0, 5).map((hit, idx) => `${idx + 1}. [${hit.provenance.citation}] ${hit.excerpt.slice(0, 140)}`);
      say(`Local knowledge matches for "${res.query}":\n` + lines.join('\n'), undefined, false);
    }).catch(() => say('Could not search local knowledge records.'));
    return;
  }
  if ((m = c.match(/^schedule research (.+?) every (\d+) (minutes?|hours?)$/i))) {
    const intervalMs = Number(m[2]) * unitMs(m[3].toLowerCase());
    const added = assistantRuntime?.proactive?.addSchedule?.({ kind: 'research', title: m[1].trim(), intervalMs });
    if (!added?.ok) return say(added?.message || 'Could not add proactive schedule.');
    return say(`Scheduled opt-in research for "${added.schedule.title}" every ${m[2]} ${m[3]}.`);
  }
  if (l === 'start stopwatch'){ watch = Date.now(); return say('Stopwatch started.'); }
  if (l === 'stop stopwatch'){
    if (!watch) return say('The stopwatch is not running.');
    const s = Math.round((Date.now() - watch)/1000); watch = 0; return say(`${Math.floor(s/60)} minutes ${s%60} seconds.`);
  }

  if ((m = c.match(/^(?:take a note|add note|note) (.+)$/i))){ push('notes', m[1]); return say('Noted.'); }
  if (/^(read|show)( my)? notes$/.test(l)){ const n = store.get('notes'); return say(n.length ? numbered(n) : 'You have no notes.'); }
  if ((m = l.match(/^delete note (\d+)$/))) return removeAt('notes', +m[1], 'Deleted');
  if (/^(clear|delete)( all)?( my)? notes$/.test(l)) return confirmThen('Delete all notes?', () => { store.set('notes', []); say('Notes deleted.'); });
  if ((m = c.match(/^add task (.+)$/i))){ push('tasks', m[1]); return say('Task added.'); }
  if (/^(my|show|read|list)( my)? (tasks|to.?do list)$/.test(l)){ const t = store.get('tasks'); return say(t.length ? numbered(t) : 'You have no tasks.'); }
  if ((m = l.match(/^(?:done|complete|finish|delete) task (\d+)$/))) return removeAt('tasks', +m[1], 'Removed');
  if (/^clear( all)?( my)? tasks$/.test(l)) return confirmThen('Delete all tasks?', () => { store.set('tasks', []); say('Tasks deleted.'); });

  if ((m = l.match(/^add class (.+) on (sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?: at (.+))?$/))){
    push('timetable', {day: m[2], what: m[1] + (m[3] ? ' at ' + m[3] : '')}); return say('Added to your timetable.');
  }
  if ((m = l.match(/^(?:show )?(?:my )?timetable(?: for| on)? ?(today|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday)?$/))){
    const w = m[1] || 'today';
    return say(timetableFor(w === 'today' ? days[new Date().getDay()] : w === 'tomorrow' ? days[(new Date().getDay()+1)%7] : w));
  }
  if (l === 'clear timetable') return confirmThen('Delete your whole timetable?', () => { store.set('timetable', []); say('Timetable deleted.'); });

  if ((m = c.match(/^add question (.+?)[,.?]? answer[,:]? (.+)$/i))){ push('quiz', {q: m[1], a: m[2], wrong: 0}); return say('Question saved.'); }
  if (l === 'start quiz'){
    const list = store.get('quiz').slice().sort((a,b) => (b.wrong||0) - (a.wrong||0));
    if (!list.length) return say('Add a question first. Say: add question capital of India answer New Delhi');
    quiz = {list, i: 0, score: 0}; return ask();
  }
  if (l === 'weak questions'){ const w = store.get('quiz').filter(x => x.wrong); return say(w.length ? numbered(w.map(x => x.q)) : 'No weak questions yet.'); }
  if (l === 'list questions'){ const q = store.get('quiz'); return say(q.length ? numbered(q.map(x => x.q)) : 'No questions yet.'); }
  if ((m = l.match(/^delete question (\d+)$/))) return removeAt('quiz', +m[1], 'Deleted');

  if (/^(what|tell)\b.*\btime\b( is it| now)?$/.test(l)) return say('It is ' + clockText(new Date()));
  if (/^(what|tell)( is|'s| me)?( the| today's)? (date|day)( today| is it)?( today)?$/.test(l)) return say('Today is ' + dateText(new Date()));
  if ((m = l.match(/^convert (-?[\d.]+) (?:degrees? )?(\w+) (?:to|into) (?:degrees? )?(\w+)$/))){
    const f = conversions[m[2] + '>' + m[3]];
    return say(f ? `${m[1]} ${m[2]} is ${+f(+m[1]).toFixed(2)} ${m[3]}.` : 'I can convert km and miles, kg and pounds, cm and inches, celsius and fahrenheit.');
  }
  if ((m = l.match(/^(?:calculate|what is) (.+)$/))){
    const e = m[1].replace(/plus/g,'+').replace(/minus/g,'-').replace(/times|multiplied by|into|x|×/g,'*').replace(/divided by|÷/g,'/');
    if (/\d/.test(e) && /^[\d\s.+\-*/()]+$/.test(e) && !e.includes('**')){
      try {
        const r = safeCalculate(e);
        return say('The answer is ' + +r.toFixed(6));
      } catch(err) { return say('I could not read that sum. Check the expression and try again.'); }
    }
  }
  if (l === 'flip a coin') return say(Math.random() < .5 ? 'Heads.' : 'Tails.');
  if (/^roll (a )?(dice|die)$/.test(l)) return say('You rolled ' + (1 + Math.floor(Math.random()*6)) + '.');
  if ((m = l.match(/^random number (?:between|from) (\d+) (?:and|to) (\d+)$/))){
    const a = Math.min(+m[1], +m[2]), b = Math.max(+m[1], +m[2]); return say(String(a + Math.floor(Math.random()*(b-a+1))));
  }
  if (l === 'tell me a joke'){
    const language = responseLanguage.current();
    const jokes = language === 'hi' ? [
      'छात्र ने होमवर्क क्यों खाया? शिक्षक ने कहा था कि यह केक का टुकड़ा है।',
      'गणित की किताब उदास क्यों थी? उसमें बहुत सारी समस्याएँ थीं।',
      'समांतर रेखाओं में बहुत समानता है। अफ़सोस, वे कभी नहीं मिलेंगी।'
    ] : language === 'hinglish' ? [
      'Student ne homework kyun khaya? Teacher ne kaha tha ki yeh piece of cake hai.',
      'Maths book udaas kyun thi? Usme bahut saare problems the.',
      'Parallel lines mein bahut similarity hai. Afsos, woh kabhi milengi nahi.'
    ] : [
      'Why did the student eat his homework? The teacher said it was a piece of cake.',
      'Why was the maths book sad? It had too many problems.',
      'Parallel lines have so much in common. It is a shame they will never meet.'
    ];
    return say(jokes[Math.floor(Math.random()*jokes.length)]);
  }
  if ((m = c.match(/^my name is (.+)$/i))){ store.set('name', [m[1]]); return say('Nice to meet you, ' + m[1] + '.'); }
  if (l === 'who am i'){ const n = store.get('name')[0]; return say(n ? 'You are ' + n + '.' : 'Tell me by saying: my name is, then your name.'); }

  if ((m = c.match(/^save link (.+) as (https:\/\/\S+)$/i))){ push('links', {name: m[1].toLowerCase(), url: m[2]}); return say('Saved. Say open ' + m[1]); }
  if ((m = l.match(/^open (.+)$/))){
    const own = store.get('links').filter(x => x.name === m[1]).pop();
    if (own) return openUrl('Opening ' + m[1], own.url);
    const s = m[1].replace(/\s/g,'');
    if (Object.prototype.hasOwnProperty.call(sites, s)) return openUrl('Opening ' + m[1], sites[s]);
    return say('I do not know how to open ' + m[1] + ' yet.');
  }
  if ((m = c.match(/^(?:ask )?(?:chat ?gpt)[,:]? (.+)$/i))) return openUrl('Opening ChatGPT with your question.', chatgpt(m[1]));
  if ((m = c.match(/^(?:(?:get|find|give)(?: me)? (?:some )?(?:information|info) (?:related to|about|on)|tell me about|information about) (.+?)(?: from (?:chat ?gpt|wikipedia))?$/i))) return lookup(m[1]);
  if ((m = c.match(/^play (.+)$/i))) return openUrl('Finding ' + m[1] + ' on YouTube', 'https://www.youtube.com/results?search_query=' + encodeURIComponent(m[1]));
  if ((m = c.match(/^(?:search for|search|google) (.+)$/i))) return openUrl('Searching for ' + m[1], 'https://www.google.com/search?q=' + encodeURIComponent(m[1]));
  if ((m = c.match(/^(?:what is the )?weather(?: in| at)? ?(.*)$/i))) return openUrl('Here is the weather search.', 'https://www.google.com/search?q=' + encodeURIComponent('weather ' + m[1]));
  if ((m = c.match(/^(?:directions|navigate) to (.+)$/i))) return openUrl('Directions to ' + m[1], 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(m[1]));
  const appCommand = c.match(/^(?:open|launch|start)\s+(notepad|calculator)$/i);
  const folderListCommand = c.match(/^list (?:files|contents) in (.+)$/i);
  const fileOpenCommand = c.match(/^open file (.+)$/i);
  const folderOpenCommand = c.match(/^open folder (.+)$/i);
  const windowsAction = appCommand
    ? ["openApp", { id: appCommand[1].toLowerCase() }]
    : folderListCommand ? ["listFolder", { path: folderListCommand[1].trim() }]
    : fileOpenCommand ? ["openFile", { path: fileOpenCommand[1].trim() }]
    : folderOpenCommand ? ["openFolder", { path: folderOpenCommand[1].trim() }]
    : null;
  if (windowsAction) {
    if (!assistantRuntime?.windows?.status?.().connected) {
      return say("Windows helper is not connected. Open LIVE SYSTEMS, connect the local helper, then repeat this command.");
    }
    $('mic').dataset.state = 'thinking';
    assistantRuntime.windows.submit(windowsAction[0], windowsAction[1]).then(result => {
      if (!result.ok) return say(result.message || "Windows action could not be submitted.");
      if (result.code === "APPROVAL_REQUIRED") {
        say("Approval required: " + (result.data?.readBack || "Review the pending Windows action in LIVE SYSTEMS."));
      } else {
        say(result.message || "Windows action completed.");
      }
    }).catch(() => say("Windows action could not be completed."))
      .finally(() => { if (!listening && !speaking) $('mic').dataset.state = 'idle'; });
    return;
  }
  if (assistantRuntime?.ai?.status().configured) {
    add('Thinking with ' + modeManager.get() + '…');
    $('mic').dataset.state = 'thinking';
    const history = assistantRuntime.conversation.list();
    // The current user message was just persisted by handle(); don't send it twice.
    // handle() persisted the raw user input immediately before run(); remove that
    // current turn regardless of harmless command normalization (prefix/punctuation).
    if (history.length && history[history.length - 1].role === "user") history.pop();
    const aiInput = adaptiveTurn?.resolvedInput || c;
    const savedPrefs = (() => {
      const fromMemory = assistantRuntime?.memory?.preferences?.() || {};
      try {
        const legacy = JSON.parse(localStorage.getItem("oracle_reply_preferences") || "{}");
        return { ...fromMemory, ...(legacy && typeof legacy === "object" ? legacy : {}) };
      } catch {
        return fromMemory;
      }
    })();
    assistantRuntime.ai.ask(aiInput, {
      history,
      context: assistantRuntime.memoryContext.retrieve(aiInput),
      language: responseLanguage.current(),
      preferences: savedPrefs
    }).then(result => {
      if (result.ok) {
        assistantRuntime?.conversationContext?.recordTurn?.({ role: "assistant", text: result.text });
        say(result.text, undefined, false);
      } else if (result.text) say(result.text, undefined, false);
      else say("The AI request could not be completed.");
    }).catch(() => say("The AI request could not be completed. Please try again."));
    return;
  }
  if (adaptiveTurn?.kind === 'follow-up') {
    const localContext = assistantRuntime?.memoryContext?.retrieve?.(adaptiveTurn.anchorTopic || c);
    if (localContext) {
      return say("From your local memory for " + (adaptiveTurn.anchorTopic || "that topic") + ":\n" + localContext);
    }
    return say("I'm continuing from " + (adaptiveTurn.anchorTopic || "your last topic") + ". Connect a local or optional AI provider to expand on it, or ask a specific Study Hub / file command.");
  }
  const localReply = buildLocalAssistantReply(c, {
    mode: modeManager.get(),
    language: responseLanguage.current(),
    tasks: store.get('tasks'),
    events: store.get('events'),
    notes: store.get('notes'),
    quizCount: (store.get('quiz') || []).length,
    memoryFacts: (() => { try { return assistantRuntime?.memory?.facts?.() || []; } catch { return []; } })(),
    projects: (() => { try { return assistantRuntime?.memory?.projects?.() || []; } catch { return []; } })(),
    online: Boolean(assistantRuntime?.isOnline?.()),
    helperConnected: Boolean(assistantRuntime?.windows?.status?.()?.connected),
    chatgptUrl: chatgpt(c)
  });
  say(localReply.text, localReply.url);
}
const chatgpt = q => 'https://chatgpt.com/?q=' + encodeURIComponent(q);
function handle(text){
  const clean = String(text || "").trim();
  if (!clean) return;
  if (voicePreviewPending) hideVoicePreview();
  add(clean, true);
  responseLanguage.setActiveFromInput(clean);
  const action = parseVoiceControl(clean);
  if (action) return applyVoiceControl(action);
  run(clean);
}
$('f').onsubmit = e => { e.preventDefault(); const v = $('t').value; $('t').value=''; if (v.trim()) handle(v); };
$('modeToggle').onclick = () => {
  const next = modeManager.toggle();
  say(next + ' mode activated. Your conversation, saved data and commands remain shared.');
};
modeManager.render();

const status = t => $('status').textContent = t;
const lit = on => {
  $('mic').classList.toggle('on', on);
  $('mic').dataset.state = on ? 'listening' : 'idle';
  $('mic').setAttribute('aria-pressed', String(on));
  const cancel = $("cancelVoice");
  if (cancel) cancel.disabled = !on;
  status(on ? 'Listening…' : 'Tap the core to speak');
};
function heard(text){
  text = String(text || '').trim();
  if (!text) return false;
  handle(text);
  return true;
}
function recognitionLanguage(){
  return resolveRecognitionLanguage(voiceProfiles.get().language, adaptiveListenLanguage, responseLanguage.get());
}
let voice = null;
let listening = false;
let adaptiveListenLanguage = "";
let voicePreviewPending = false;

function voiceMessage(key) {
  return voiceReply(key, activeReplyLanguage);
}
function syncVoiceSettings(){
  const pairs = [["muteReplies", "muted"], ["previewVoice", "previewBeforeRun"], ["bargeIn", "bargeIn"], ["hands", "handsFree"]];
  for (const [id, key] of pairs) { const el = $(id); if (el) el.checked = Boolean(voiceSettings[key]); }
  if ($("wakePhraseEnabled")) $("wakePhraseEnabled").checked = wakePhraseSettings.enabled;
  if ($("wakePhraseText")) $("wakePhraseText").value = wakePhraseSettings.phrase;
}
function updateVoiceSettings(patch){
  Object.assign(voiceSettings, writeVoiceSettings(patch));
  syncVoiceSettings();
}
function hideVoicePreview(){
  const panel = $("voicePreview");
  voicePreviewPending = false;
  if (panel) { panel.hidden = true; panel.dataset.command = ""; }
}
function showVoicePreview(text){
  const panel = $("voicePreview");
  if (!panel || !$("voicePreviewText")) return heard(text);
  voicePreviewPending = true;
  $("voicePreviewText").textContent = text;
  panel.dataset.command = text;
  panel.hidden = false;
  status("Review the transcript, then run or cancel.");
  $("voicePreviewRun")?.focus();
}
function applyVoiceControl(action){
  const languageState = languageCommandState(action);
  if (languageState) {
    adaptiveListenLanguage = languageState.adaptive;
    voiceProfiles.setProfile(modeManager.get(), { language: languageState.profile });
    responseLanguage.set(languageState.reply);
    voice?.setLanguage?.(languageState.listen || recognitionLanguage());
    say(voiceReply(languageState.message, languageState.voice));
    return true;
  }
  switch (action) {
    case "stop-listening":
      $("hands").checked = false;
      updateVoiceSettings({ handsFree: false });
      voice?.stop?.();
      status(voiceMessage("stopped"));
      return true;
    case "cancel-listening":
      $("hands").checked = false;
      updateVoiceSettings({ handsFree: false });
      voice?.cancel?.();
      status(voiceMessage("cancelled"));
      return true;
    case "stop-speaking":
      speechOutput.cancel();
      status("Speech stopped.");
      return true;
    case "mute":
      updateVoiceSettings({ muted: true });
      speechOutput.cancel();
      add(voiceMessage("muted"));
      return true;
    case "unmute":
      updateVoiceSettings({ muted: false });
      say(voiceMessage("unmuted"));
      return true;
    case "voice-help":
      $("voiceHelpButton")?.click();
      return true;
    case "hands-free-on":
      $("hands").checked = true;
      updateVoiceSettings({ handsFree: true });
      startVoice(true);
      say(voiceMessage("handsFreeOn"));
      return true;
    case "hands-free-off":
      $("hands").checked = false;
      updateVoiceSettings({ handsFree: false });
      voice?.stop?.();
      say(voiceMessage("handsFreeOff"));
      return true;
    case "preview-on":
      updateVoiceSettings({ previewBeforeRun: true });
      say(voiceMessage("previewOn"));
      return true;
    case "preview-off":
      updateVoiceSettings({ previewBeforeRun: false });
      hideVoicePreview();
      say(voiceMessage("previewOff"));
      return true;
    case "barge-in-on":
      updateVoiceSettings({ bargeIn: true });
      say(voiceMessage("bargeInOn"));
      return true;
    case "barge-in-off":
      updateVoiceSettings({ bargeIn: false });
      say(voiceMessage("bargeInOff"));
      return true;
    default:
      return false;
  }
}
function processVoiceInput(raw){
  const text = normalizeVoiceTranscript(raw);
  if (!text) return false;
  const command = extractWakePhraseCommand(text, wakePhraseSettings);
  if (command === null) {
    status('Say "' + wakePhraseSettings.phrase + '" before a command.');
    return false;
  }
  if (!command) {
    say(voiceMessage("listening"));
    return true;
  }
  if (isLikelyEcho(command, spokenHistory)) return false;
  const action = parseVoiceControl(command);
  if (!action && voiceProfiles.get().language === "auto") {
    const next = detectReplyLanguage(command) === "hi" ? "hi-IN" : "en-IN";
    if (next !== adaptiveListenLanguage) {
      adaptiveListenLanguage = next;
      if ($("hands").checked) voice?.setLanguage?.(next);
    }
  }
  const speakingNow = speechOutput.isSpeaking();
  if (!canInterruptWhileSpeaking({
    speaking: speakingNow,
    bargeIn: voiceSettings.bargeIn,
    action,
    wakePhraseEnabled: wakePhraseSettings.enabled,
    command
  })) return false;
  if (speakingNow) speechOutput.cancel();
  if (action) return applyVoiceControl(action);
  if (voicePreviewPending) return false;
  if (voiceSettings.previewBeforeRun) { showVoicePreview(command); return true; }
  return heard(command);
}
function noVoice(){ say(voiceReply("unsupported", activeReplyLanguage)); }

function startVoice(continuous = $("hands").checked){
  if (!voice) return noVoice();
  if (speechOutput.isSpeaking()) speechOutput.cancel();
  return voice.start({ lang: recognitionLanguage(), continuous });
}
function claudeVoice(d){
  d.onPartial(({text}) => { if (text) status(text); });
  d.onFinal(({text}) => {
    const handled = processVoiceInput(text);
    if (handled && !$("hands").checked) d.stop().catch(() => {});
  });
  d.onState(({state, reason}) => {
    listening = state !== "idle";
    lit(state === "listening");
    if (state === "idle"){
      $("hands").checked = false;
      updateVoiceSettings({ handsFree: false });
      if (reason === "not_granted") say(voiceReply("micDenied", activeReplyLanguage));
      else if (reason && !["stopped","viewer_stopped","hidden","dismissed"].includes(reason)) status("Voice stopped (" + reason + "). Tap to retry or type.");
    }
  });
  return {
    start(){ d.start().catch(() => {}); },
    stop(){ d.stop().catch(() => {}); },
    cancel(){ d.stop().catch(() => {}); },
    setLanguage(){},
    isActive(){ return listening; }
  };
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceSession = createVoiceSession({
  lang: recognitionLanguage(),
  onState: state => {
    listening = state === "listening" || state === "requesting" || state === "restarting";
    if (state === "listening") lit(true);
    else if (state === "requesting") {
      status("Allow microphone access in the browser prompt…");
      const cancel = $("cancelVoice");
      if (cancel) cancel.disabled = false;
    }
    else if (state === "restarting") {
      status("Reconnecting microphone…");
      const cancel = $("cancelVoice");
      if (cancel) cancel.disabled = false;
    }
    else {
      $("mic").classList.remove("on");
      $("mic").dataset.state = "idle";
      $("mic").setAttribute("aria-pressed", "false");
      const cancel = $("cancelVoice");
      if (cancel) cancel.disabled = true;
      if ($("hands").checked) {
        $("hands").checked = false;
        updateVoiceSettings({ handsFree: false });
      }
      if (!$("hands").checked) status("Tap the core to speak");
    }
  },
  onInterim: text => { if (text) status(text); },
  onFinal: text => {
    processVoiceInput(text);
    if (!$("hands").checked) voiceSession.stop();
  },
  onError: ({ reason, fatal }) => {
    if (reason === "no-speech" || reason === "aborted") return;
    if (fatal) {
      $("hands").checked = false;
      updateVoiceSettings({ handsFree: false });
    }
    if (reason === "not-allowed" || reason === "service-not-allowed" || reason === "audio-capture") {
      say(voiceReply("micDenied", activeReplyLanguage));
    } else if (reason === "mic-timeout") {
      say(voiceReply("micTimeout", activeReplyLanguage));
    } else if (reason === "unsupported") {
      noVoice();
    } else {
      say(voiceFallbackMessage(reason));
    }
  }
});
if (SR) {
  voice = voiceSession;
} else if (window.claude && window.claude.use) {
  status("Connecting voice…");
  window.claude.use("dictation").then(d => {
    voice = d ? claudeVoice(d) : null;
    status(d ? "Tap the core to speak" : "Voice not available here. Type below.");
  });
} else {
  voice = voiceSession;
}
$("mic").onclick = () => {
  if (!voice) return noVoice();
  if (voice.isActive?.()) voice.stop();
  else startVoice($("hands").checked);
};
$("hands").onchange = () => {
  updateVoiceSettings({ handsFree: $("hands").checked });
  if (!voice){ $("hands").checked = false; return noVoice(); }
  if ($("hands").checked) startVoice(true);
  else voice.stop();
};
$("cancelVoice")?.addEventListener("click", () => {
  voice?.cancel?.();
  $("hands").checked = false;
  updateVoiceSettings({ handsFree: false });
  status(voiceMessage("cancelled"));
});
$("stopSpeaking")?.addEventListener("click", () => {
  speechOutput.cancel();
  const stopBtn = $("stopSpeaking");
  if (stopBtn) stopBtn.hidden = true;
  status("Speech stopped.");
});
for (const [id, key] of [["muteReplies", "muted"], ["previewVoice", "previewBeforeRun"], ["bargeIn", "bargeIn"]]) {
  const el = $(id);
  if (!el) continue;
  el.checked = Boolean(voiceSettings[key]);
  el.addEventListener("change", () => {
    updateVoiceSettings({ [key]: el.checked });
    if (key === "muted" && el.checked) speechOutput.cancel();
  });
}
$("wakePhraseEnabled")?.addEventListener("change", event => {
  wakePhraseSettings = writeWakePhraseSettings({ enabled: event.target.checked });
  syncVoiceSettings();
});
$("wakePhraseText")?.addEventListener("change", event => {
  wakePhraseSettings = writeWakePhraseSettings({ phrase: event.target.value });
  syncVoiceSettings();
});
$("voiceLanguage")?.addEventListener("change", () => {
  adaptiveListenLanguage = "";
  voice?.setLanguage?.(recognitionLanguage());
});
$("voiceHelpButton")?.addEventListener("click", () => {
  const dialog = $("voiceHelpDialog");
  if (!dialog || dialog.open) return;
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
});
$("voiceHelpClose")?.addEventListener("click", () => {
  const dialog = $("voiceHelpDialog");
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
});
$("voicePreviewRun")?.addEventListener("click", () => {
  const text = $("voicePreview")?.dataset.command || "";
  hideVoicePreview();
  if (text) heard(text);
});
$("voicePreviewCancel")?.addEventListener("click", () => {
  hideVoicePreview();
  status(voiceMessage("cancelled"));
});
syncVoiceSettings();
// A fresh page cannot keep a microphone session alive without a user gesture,
// so do not show Conversation mode as enabled after a reload.
if (voiceSettings.handsFree) updateVoiceSettings({ handsFree: false });
const tick = () => $('clock').textContent = new Date().toLocaleTimeString('en-IN');
if (typeof setInterval === 'function' && !window.noTick) setInterval(tick, 1000);
tick();
for (const [label, c] of [['Good morning','good morning'],['My tasks','my tasks'],['Timetable','timetable today'],['Start quiz','start quiz'],['Read notes','read notes'],['Help','help']]){
  const b = document.createElement('button'); b.type='button'; b.textContent=label; b.onclick=()=>handle(c); $('chips').appendChild(b);
}
setInterval(due, 1000);
add(greeting());

window.addEventListener("oracle:reminder-due", event => {
  const title = String(event?.detail?.title || "").trim();
  if (title) say("Reminder: " + title);
});

const activateWakeFallback = source => triggerWakeFallback({
  source,
  speechOutput,
  startVoice,
  voice,
  commandInput: $("t"),
  status
});

const initialWakeSource = consumeWakeUrlParam(window.location, window.history);
if (initialWakeSource) {
  activateWakeFallback(initialWakeSource);
}

document.addEventListener("keydown", event => {
  if (!matchesWakeShortcut(event)) return;
  event.preventDefault?.();
  activateWakeFallback("shortcut");
});

// Attach the modular local conversation store after its module bridge is ready.
// The existing command engine and visual UI remain the source of interaction.
window.addEventListener("ultron:ready", () => {
  const api = window.ULTRON?.conversation;
  if (!api) return;
  const chatThreads = createChatThreadStore();
  const originalAdd = add;

  function renderThreadMessages(messages) {
    const log = $("log");
    if (!log) return;
    log.replaceChildren();
    if (!Array.isArray(messages) || !messages.length) return;
    const RECENT_LIMIT = 10;
    if (messages.length > RECENT_LIMIT) {
      const olderCount = messages.length - RECENT_LIMIT;
      const olderWrap = document.createElement("div");
      olderWrap.id = "conversationEarlierWrap";
      olderWrap.hidden = true;
      const expandBtn = document.createElement("button");
      expandBtn.type = "button";
      expandBtn.id = "expandHistoryBtn";
      expandBtn.className = "msg-action-btn";
      expandBtn.textContent = `Show earlier ${olderCount} message(s)`;
      expandBtn.setAttribute("aria-expanded", "false");
      expandBtn.addEventListener("click", () => {
        olderWrap.hidden = !olderWrap.hidden;
        expandBtn.setAttribute("aria-expanded", String(!olderWrap.hidden));
        expandBtn.textContent = olderWrap.hidden ? `Show earlier ${olderCount} message(s)` : "Hide earlier history";
      });
      log.append(expandBtn, olderWrap);
      for (const item of messages.slice(0, olderCount)) {
        const node = originalAdd(item.content, item.role === "user");
        olderWrap.appendChild(node);
      }
      for (const item of messages.slice(olderCount)) {
        originalAdd(item.content, item.role === "user");
      }
    } else {
      for (const item of messages) originalAdd(item.content, item.role === "user");
    }
  }

  const activeThread = chatThreads.getActive();
  if (activeThread.messages.length) {
    renderThreadMessages(activeThread.messages);
  }

  let chatPanel = null;
  add = function(text, mine, url) {
    const node = originalAdd(text, mine, url);
    if (typeof text === "string" && text.trim()) {
      api.append(mine ? "user" : "assistant", text);
      chatThreads.appendMessage(mine ? "user" : "assistant", text);
      chatPanel?.render?.();
    }
    return node;
  };

  chatPanel = mountChatHistoryPanel({
    store: chatThreads,
    onSelectThread: thread => {
      renderThreadMessages(thread?.messages || []);
    },
    onNewThread: () => {
      $("log")?.replaceChildren();
    }
  });

  const voiceModeUI = mountVoiceModeOverlay({
    onToggleMic: () => $("mic")?.click?.(),
    onStopSpeaking: () => speechOutput?.cancel?.(),
    onTranscribeWhisper: async () => {
      const filePath = window.prompt?.("Path to audio file inside an approved folder (WAV/MP3):");
      if (!filePath || !String(filePath).trim()) return { cancelled: true };
      const res = await transcribeFileViaLocalHelper({ filePath: String(filePath).trim() });
      if (res?.ok && res?.text) {
        const input = $("t");
        if (input) {
          input.value = String(res.text).trim();
          input.focus?.();
        }
      }
      return res;
    }
  });
  // Dock #mic and #voiceModeLaunchBtn side-by-side inside the right corner of #f (ChatGPT style)
  const composerEl = $("f");
  const sendBtnEl = composerEl?.querySelector?.("button.btn") || null;
  const dockMicEl = $("mic");
  const dockLaunchEl = document.getElementById("voiceModeLaunchBtn");
  if (composerEl && (dockMicEl || dockLaunchEl) && !document.getElementById("composerVoiceDock")) {
    const dock = document.createElement("div");
    dock.id = "composerVoiceDock";
    dock.className = "composer-voice-dock";
    if (dockMicEl) {
      dockMicEl.classList.add("composer-mic-btn");
      dockMicEl.title = "Voice input (tap to speak)";
      dock.append(dockMicEl);
    }
    if (dockLaunchEl) {
      dockLaunchEl.classList.add("composer-live-voice-btn");
      dockLaunchEl.textContent = "◉";
      dockLaunchEl.title = "Live voice mode";
      dockLaunchEl.setAttribute("aria-label", "Open Live voice mode");
      dock.append(dockLaunchEl);
    }
    if (sendBtnEl && typeof composerEl.insertBefore === "function") {
      composerEl.insertBefore(dock, sendBtnEl);
    } else {
      composerEl.append(dock);
    }
    const oldStageActions = document.querySelector(".chat-pane .stage > .voice-actions");
    if (oldStageActions && oldStageActions.children.length === 0) {
      oldStageActions.classList.add("is-docked-empty");
    }
  }
  const headerOrb = mountHeaderStatusOrb({
    onClick: () => {
      $("mic")?.click?.();
    }
  });
  const voiceMiniBar = mountVoiceMiniTranscript();
  const ov2System = initOracleV2System();
  const brandClusterEl = document.querySelector?.("header .brand-cluster");
  const statusBadgeEl = $("status");
  if (brandClusterEl && statusBadgeEl && !brandClusterEl.contains(statusBadgeEl)) {
    statusBadgeEl.classList.add("header-status-text");
    brandClusterEl.append(statusBadgeEl);
  }
  let orbPulseTimer = null;
  const pulseHeaderOrb = (tempState, durationMs = 1300) => {
    if (!headerOrb && !ov2System) return;
    if (orbPulseTimer) clearTimeout(orbPulseTimer);
    headerOrb?.setState?.(tempState);
    ov2System?.setState?.(tempState);
    orbPulseTimer = setTimeout(() => {
      orbPulseTimer = null;
      const micState = $("mic")?.dataset?.state || "idle";
      headerOrb?.setState?.(micState);
      ov2System?.setState?.(micState);
    }, durationMs);
  };
  if (typeof MutationObserver === "function" && (voiceModeUI || headerOrb)) {
    const micEl = $("mic");
    const statusEl = $("status");
    const chatLogEl = $("log");
    const syncVoiceOverlay = () => {
      const state = micEl?.dataset?.state || "idle";
      const mapped = state === "listening" || state === "speaking" || state === "restarting" ? state : "idle";
      voiceModeUI?.setState?.(mapped, statusEl?.textContent || "");
      headerOrb?.setState?.(state);
    };
    if (micEl) new MutationObserver(syncVoiceOverlay).observe(micEl, { attributes: true, attributeFilter: ["data-state"] });
    if (statusEl) new MutationObserver(syncVoiceOverlay).observe(statusEl, { childList: true, characterData: true, subtree: true });
    if (chatLogEl && (headerOrb || voiceMiniBar)) {
      new MutationObserver(mutations => {
        for (const m of mutations) {
          for (const node of m.addedNodes || []) {
            if (!node?.classList?.contains?.("msg-row")) continue;
            const isUser = node.classList.contains("msg-me");
            const micState = $("mic")?.dataset?.state || "idle";
            const voiceActive = micState === "listening" || micState === "speaking" || Boolean($("hands")?.checked);
            if (voiceActive && voiceMiniBar) {
              const txt = node.querySelector?.(".m")?.textContent?.trim();
              if (txt && !/Microphone (access )?is blocked/i.test(txt)) {
                voiceMiniBar.recordTurn(isUser ? "user" : "assistant", txt);
              }
            }
            if (!isUser) {
              pulseHeaderOrb("speaking", 1500);
              return;
            }
          }
        }
      }).observe(chatLogEl, { childList: true });
    }
    syncVoiceOverlay();
  }

  // ChatGPT-style floating "Scroll to bottom" pill
  const logEl = $("log");
  if (logEl && !document.getElementById("scrollToBottomBtn")) {
    const scrollBtn = document.createElement("button");
    scrollBtn.id = "scrollToBottomBtn";
    scrollBtn.type = "button";
    scrollBtn.className = "scroll-to-bottom-btn";
    scrollBtn.textContent = "↓";
    scrollBtn.title = "Scroll to latest message";
    scrollBtn.setAttribute("aria-label", "Scroll to latest message");
    scrollBtn.hidden = true;
    const updateScrollBtn = () => {
      const distance = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight;
      scrollBtn.hidden = distance < 140;
    };
    scrollBtn.addEventListener("click", () => {
      logEl.scrollTo?.({ top: logEl.scrollHeight, behavior: "smooth" });
      if (typeof logEl.scrollTo !== "function") logEl.scrollTop = logEl.scrollHeight;
      scrollBtn.hidden = true;
    });
    logEl.addEventListener("scroll", updateScrollBtn, { passive: true });
    document.body.append(scrollBtn);
  }

  const promptHistory = createPromptHistory({ limit: 50 });
  for (const item of activeThread.messages) {
    if (item.role === "user") promptHistory.record(item.content);
  }
  const composerInput = $("t");
  const composerForm = $("f");
  if (composerInput) {
    composerInput.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowUp") {
        const prev = promptHistory.prev(composerInput.value);
        if (prev !== null) {
          event.preventDefault();
          composerInput.value = prev;
        }
      } else if (event.key === "ArrowDown") {
        const next = promptHistory.next();
        if (next !== null) {
          event.preventDefault();
          composerInput.value = next;
        }
      }
    });
  }
  if (composerForm && composerInput) {
    composerForm.addEventListener("submit", () => {
      promptHistory.record(composerInput.value);
    });
  }

  const shortcutsModal = mountShortcutsModal();

  // ChatGPT-style global keyboard shortcuts:
  // Ctrl+Shift+O -> New chat, Esc -> close Chats / Live voice / Shortcuts, / -> focus composer, ? -> Shortcuts
  document.addEventListener("keydown", event => {
    const tag = String(event.target?.tagName || "").toUpperCase();
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable;
    if (event.ctrlKey && event.shiftKey && String(event.key).toLowerCase() === "o") {
      event.preventDefault();
      chatPanel?.startNewChat?.();
      $("t")?.focus?.();
      return;
    }
    if (event.key === "Escape") {
      if (shortcutsModal?.isOpen?.()) shortcutsModal.setOpen(false);
      voiceMiniBar?.setOpen?.(false);
      chatPanel?.setOpen?.(false);
      if (voiceModeUI?.isOpen?.()) voiceModeUI.setOpen(false);
      return;
    }
    if (event.key === "?" && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      shortcutsModal?.toggle?.();
      return;
    }
    if (event.key === "/" && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const input = $("t");
      if (input) {
        event.preventDefault();
        input.focus();
      }
    }
  });

  const panel = document.getElementById("ultron-telemetry");
  if (panel && !document.getElementById("ultron-history-clear")) {
    const clear = document.createElement("button");
    clear.id = "ultron-history-clear";
    clear.type = "button";
    clear.textContent = "CLEAR CHAT HISTORY";
    clear.className = "telemetry-action";
    clear.addEventListener("click", () => {
      if (!window.confirm("Clear saved conversation history on this device?")) return;
      api.clear();
      chatThreads.clearAll();
      chatPanel?.render?.();
      $("log").replaceChildren();
      originalAdd("Conversation history cleared.", false);
    });
    panel.appendChild(clear);
  }
}, { once: true });
