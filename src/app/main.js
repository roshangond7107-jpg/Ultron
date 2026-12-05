import { createLegacyStore, LEGACY_KEYS } from "./legacy-store.js";
import { createModeManager } from "./mode-manager.js";
import { safeCalculate } from "./safe-calculator.js";
import { createSpeechTranscriptAccumulator } from "./speech-results.js";
import { parseChatGPTCommand } from "./chatgpt-command.js";

const $ = id => document.getElementById(id);
const store = createLegacyStore();
const KEYS = LEGACY_KEYS;
const modeManager = createModeManager({ identity: $("identity"), button: $("modeToggle") });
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
const voiceLanguage = (() => {
  let value = "en-IN";
  try {
    const saved = localStorage.getItem("oracle_voice_language");
    if (saved === "hi-IN" || saved === "en-IN") value = saved;
  } catch {}
  const control = $("voiceLanguage");
  if (control) {
    control.value = value;
    control.addEventListener("change", () => {
      value = control.value === "hi-IN" ? "hi-IN" : "en-IN";
      try { localStorage.setItem("oracle_voice_language", value); } catch {}
    });
  }
  return { get: () => value };
})();

let activeReplyLanguage = "en";
const responseLanguage = (() => {
  let value = "auto";
  try {
    const saved = localStorage.getItem("oracle_response_language");
    if (["auto", "hinglish", "hi", "en"].includes(saved)) value = saved;
  } catch {}
  const control = $("responseLanguage");
  if (control) {
    control.value = value;
    control.addEventListener("change", () => {
      value = ["auto", "hinglish", "hi", "en"].includes(control.value) ? control.value : "auto";
      try { localStorage.setItem("oracle_response_language", value); } catch {}
    });
  }
  function detect(input) {
    const value = String(input || "");
    if (/[\u0900-\u097F]/.test(value)) return "hi";
    if (/\b(kya|kaise|hai|hain|mujhe|mera|meri|kr|karo|karna|btao|batao|nahi|nahin|haan|achha|theek|kyu|kyun|tum|aap|abhi|kuch|kro|ka|ki|ko|se|mein|mai)\b/i.test(value)) return "hinglish";
    return "en";
  }
  return {
    get: () => value,
    resolve: input => value === "auto" ? detect(input) : value,
    setActiveFromInput: input => { activeReplyLanguage = value === "auto" ? detect(input) : value; },
    current: () => activeReplyLanguage
  };
})();
function localizeReply(value) {
  if (typeof value !== "string" || activeReplyLanguage === "en") return value;
  const phrases = {
    "That is not one of my commands. You can ask ChatGPT, or say help.": activeReplyLanguage === "hi" ? "यह कमांड अभी समझ नहीं आई। 'Help' बोलें या लिखें।" : "Yeh command abhi mujhe samajh nahi aayi. 'Help' bolo ya likho.",
    "Note saved.": activeReplyLanguage === "hi" ? "नोट सेव हो गया है।" : "Note save ho gaya.",
    "Task added.": activeReplyLanguage === "hi" ? "टास्क जोड़ दिया गया है।" : "Task add ho gaya.",
    "Question saved.": activeReplyLanguage === "hi" ? "सवाल सेव हो गया है।" : "Question save ho gaya.",
    "No notes yet.": activeReplyLanguage === "hi" ? "अभी कोई नोट्स सेव नहीं हैं।" : "Abhi koi notes saved nahi hain.",
    "No tasks yet.": activeReplyLanguage === "hi" ? "अभी कोई टास्क नहीं है।" : "Abhi koi tasks nahi hain.",
    "I could not read that sum. Check the expression and try again.": activeReplyLanguage === "hi" ? "गणना समझ नहीं आई। एक्सप्रेशन जाँचकर फिर कोशिश करें।" : "Calculation samajh nahi aayi. Expression check karke dobara try karo.",
    "The AI request could not be completed.": activeReplyLanguage === "hi" ? "AI अनुरोध पूरा नहीं हो पाया। फिर कोशिश करें।" : "AI request complete nahi ho paayi. Dobara try karo."
  };
  return Object.entries(phrases).reduce((output, [english, translated]) => output.replaceAll(english, translated), value);
}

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
  copyBtn.className = 'msg-copy';
  copyBtn.textContent = 'Copy';
  copyBtn.setAttribute('aria-label', 'Copy message');
  copyBtn.addEventListener('click', () => {
    navigator.clipboard?.writeText(String(text || '')).then(() => {
      copyBtn.textContent = 'Copied';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1200);
    }).catch(() => {});
  });
  meta.append(speaker, copyBtn);

  const d = document.createElement('div');
  d.className = 'm' + (mine ? ' me' : '');
  d.textContent = text;
  if (url){ try { const target = new URL(url, location.href); if (['https:','http:','tel:','sms:','mailto:'].includes(target.protocol) && (!['https:','http:'].includes(target.protocol) || window.ULTRON?.isOnline?.())){ const a = document.createElement('a'); a.href=target.href; a.target='_blank'; a.rel='noopener'; a.textContent='Tap to open'; a.addEventListener('click', event => { if (!window.ULTRON?.isOnline?.() && ['https:','http:'].includes(target.protocol)){ event.preventDefault(); say("Network access is off. Say ‘go online’ to allow it temporarily, or keep working offline."); } }); d.appendChild(a); } } catch {} }
  row.append(meta, d);
  $('log').appendChild(row);
  $('log').scrollTop = $('log').scrollHeight;
  return row;
}
function say(text, url){
  text = localizeReply(text);
  $('mic').dataset.state = 'speaking';
  if (capture){ capture.push(text); if (url) add(text, false, url); return; }
  add(text, false, url);
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voiceLanguage.get();
  const rateControl = $("speechRate");
  u.rate = rateControl ? Math.max(0.7, Math.min(1.3, Number(rateControl.value) || 1)) : 1;
  speaking = true;
  const stopBtn = $("stopSpeaking");
  if (stopBtn) stopBtn.hidden = false;
  u.onend = u.onerror = () => {
    speaking = false;
    $('mic').dataset.state = listening ? 'listening' : 'idle';
    if (stopBtn) stopBtn.hidden = true;
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function openUrl(msg, url){
  try { const target = new URL(url, location.href); if (!['https:','http:','tel:','sms:','mailto:'].includes(target.protocol)) return say('That link type is not allowed.'); if (['https:','http:'].includes(target.protocol) && !window.ULTRON?.isOnline?.()) return say("Network access is off. Say ‘go online’ to allow it temporarily, or keep working offline."); say(msg, target.href); }
  catch { say('That link could not be opened safely.'); }
}
const days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const clockText = d => d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
const dateText = d => d.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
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
    say(x.title + ', from Wikipedia:\n' + x.extract, x.fullurl);
  } catch (e) { say('I cannot fetch it from this copy of Oracle or this connection. Open Wikipedia instead.', page); }
}
let follow = null;
function askFor(question, next){ follow = next; say(question); }
function natural(c){
  let t = String(c || '').trim().replace(/^((please|can you|could you|would you|will you|i want you to|i need you to|kindly)[,\s]+)+/i,'').replace(/^what's\b/i,'what is').replace(/[,\s]+please$/i,'');
  if (/^(go online|go offline)$/i.test(t)) return t.toLowerCase();
  const aliases = [
    [/^नोट (?:बनाओ|लिखो)\s+(.+)$/u,'note $1'],
    [/^(?:मेरे )?नोट्स (?:दिखाओ|पढ़ो)$/u,'read notes'],
    [/^(?:मेरे )?टास्क (?:दिखाओ|बताओ)$/u,'my tasks'],
    [/^टास्क जोड़ो\s+(.+)$/u,'add task $1'],
    [/^टाइमर (?:लगाओ|चलाओ)\s+(.+)$/u,'set a timer for $1'],
    [/^मुझे याद दिलाना\s+(.+)$/u,'remind me $1'],
    [/^(?:मदद|सहायता)$/u,'help'],
    [/^(?:ऑरैकल|ओरेकल) मोड$/u,'oracle mode'],
    [/^अल्ट्रॉन मोड$/u,'ultron mode'],
    [/^(?:note likho|note banao)\s+(.+)$/i,'note $1'],
    [/^(?:notes dikhao|mere notes dikhao)$/i,'read notes'],
    [/^(?:tasks dikhao|mere tasks dikhao)$/i,'my tasks'],
    [/^(?:task add karo|mera task add karo)\s+(.+)$/i,'add task $1'],
    [/^(?:timer lagao|timer chalao)\s+(.+)$/i,'set a timer for $1'],
    [/^mujhe yaad dilana\s+(.+)$/i,'remind me $1'],
    [/^(?:madad|help karo)$/i,'help'],
    [/^oracle mode$/i,'oracle mode'],
    [/^ultron mode$/i,'ultron mode']
  ];
  for (const [pattern,replacement] of aliases) if(pattern.test(t)) return t.replace(pattern,replacement).trim();
  const rules = [
    [/^(?:add|put) (.+?) (?:to|on|in) (?:my )?(?:tasks?|to.?do)(?: list)?$/i, 'add task $1'],
    [/^(?:i (?:have|need) to) (.+)$/i, 'add task $1'],
    [/^(?:make a note|write down|remember)(?: that| of)? (.+)$/i, 'note $1'],
    [/^(?:what are my tasks|what do i (?:have|need) to do(?: today)?|show(?: me)? my tasks)$/i, 'my tasks'],
    [/^(?:what are my notes|show me my notes)$/i, 'read notes'],
    [/^wake me(?: up)? at (.+)$/i, 'set an alarm for $1'],
    [/^(?:start|put) (?:a )?timer (?:for|of) (.+)$/i, 'set a timer for $1'],
    [/^(?:what is my schedule|what classes do i have)(?: for| on)? ?(today|tomorrow|\w+day)?$/i, 'timetable $1'],
    [/^(?:test me|quiz me)$/i, 'start quiz'],
    [/^(?:launch|go to) (.+)$/i, 'open $1'],
    [/^look up (.+)$/i, 'search for $1']
  ];
  for (const [r, to] of rules) if (r.test(t)) return t.replace(r, to).trim();
  return t;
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

  if (l === 'stop listening'){ $('hands').checked = false; if (voice && listening) voice.stop(); return say('Okay, I have stopped listening.'); }
  if (follow){
    const next = follow; follow = null;
    if (/^(stop|cancel|never ?mind)$/.test(l)) return say('Okay, cancelled.');
    return next(c);
  }
  if (l === 'stop' || l === 'stop quiz'){
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (quiz){ quiz = null; return say('Quiz stopped.'); }
    return add('Okay.');
  }
  if (quiz) return answer(c);
  c = natural(c); l = c.toLowerCase();
  if (followUp(c)) return;
  if (l === 'help') return add(HELP);
  if (/^(hi|hello|hey)$/.test(l)) return say('Hello! How can I help?');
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
    const j = ['Why did the student eat his homework? The teacher said it was a piece of cake.','Why was the maths book sad? It had too many problems.','Parallel lines have so much in common. It is a shame they will never meet.'];
    return say(j[Math.floor(Math.random()*j.length)]);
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
  const assistantRuntime = window.ULTRON;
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
    assistantRuntime.windows.submit(windowsAction[0], windowsAction[1]).then(result => {
      if (!result.ok) return say(result.message || "Windows action could not be submitted.");
      if (result.code === "APPROVAL_REQUIRED") {
        say("Approval required: " + (result.data?.readBack || "Review the pending Windows action in LIVE SYSTEMS."));
      } else {
        say(result.message || "Windows action completed.");
      }
    }).catch(() => say("Windows action could not be completed."));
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
    assistantRuntime.ai.ask(c, {
      history,
      context: assistantRuntime.memoryContext.retrieve(c),
      language: responseLanguage.current(),
      preferences: (()=>{try{return JSON.parse(localStorage.getItem("oracle_reply_preferences")||"{}")}catch{return{}}})()
    }).then(result => {
      if (result.ok) say(result.text);
      else say(result.text || "The AI request could not be completed.");
    }).catch(() => say("The AI request could not be completed. Please try again."));
    return;
  }
  say('That is not one of my commands. You can ask ChatGPT, or say help.', chatgpt(c));
}
const chatgpt = q => 'https://chatgpt.com/?q=' + encodeURIComponent(q);
function handle(text){ add(text, true); responseLanguage.setActiveFromInput(text); run(text); }
$('f').onsubmit = e => { e.preventDefault(); const v = $('t').value; $('t').value=''; if (v.trim()) handle(v); };
$('modeToggle').onclick = () => {
  const next = modeManager.toggle();
  say(next + ' mode activated. Your conversation, saved data and commands remain shared.');
};
modeManager.render();
$("stopSpeaking")?.addEventListener("click",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();speaking=false;const stopBtn=$("stopSpeaking");if(stopBtn)stopBtn.hidden=true;$("mic").dataset.state=listening?"listening":"idle";status("Speech stopped.");});

const status = t => $('status').textContent = t;
const lit = on => { $('mic').classList.toggle('on', on); $('mic').dataset.state = on ? 'listening' : 'idle'; status(on ? 'Listening…' : 'Tap the core to speak'); };
function heard(text){
  text = text.trim();
  if (!text || ($('hands').checked && speaking)) return false;
  handle(text);
  return true;
}
const blocked = 'Microphone is blocked. Allow it for this page, then tap the core again. Typing still works.';
let voice = null, listening = false;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function browserVoice(){
  if (!SR) return null;
  let rec;
  const v = {
    start(){
      rec = new SR(); rec.lang = voiceLanguage.get();
      const transcriptAccumulator = createSpeechTranscriptAccumulator();
      rec.onresult = e => {
        const transcript = transcriptAccumulator.push(e.results);
        if (transcript) heard(transcript);
        else {
          const interim = Array.from(e.results || [])
            .filter(result => !result.isFinal)
            .map(result => result[0]?.transcript || "")
            .join(" ").trim();
          if (interim) status(interim);
        }
      };
      rec.onerror = e => {        if (e.error === 'no-speech' || e.error === 'aborted') return;
        $('hands').checked = false;
        say(e.error === 'not-allowed' ? blocked : 'Microphone problem: ' + e.error);
      };
      rec.onend = () => { listening = false; lit(false); if ($('hands').checked) setTimeout(function again(){ if (speaking) return setTimeout(again, 400); if (!listening && $('hands').checked) v.start(); }, 400); };
      try { rec.start(); listening = true; lit(true); } catch(e){}
    },
    stop(){ $('hands').checked = false; if (rec) rec.abort(); }
  };
  return v;
}
function claudeVoice(d){
  d.onPartial(({text}) => { if (text) status(text); });
  d.onFinal(({text}) => { if (heard(text) && !$('hands').checked) d.stop().catch(() => {}); });
  d.onState(({state, reason}) => {
    listening = state !== 'idle'; lit(state === 'listening');
    if (state === 'idle'){
      $('hands').checked = false;
      if (reason === 'not_granted') say(blocked);
      else if (reason && !['stopped','viewer_stopped','hidden','dismissed'].includes(reason)) status('Voice stopped (' + reason + '). Tap to retry or type.');
    }
  });
  return { start(){ d.start().catch(() => {}); }, stop(){ d.stop().catch(() => {}); } };
}
function noVoice(){ say('Voice is not available here. Open this page in Chrome, or type your command.'); }
if (window.claude && window.claude.use){
  status('Connecting voice…');
  window.claude.use('dictation').then(d => { voice = d ? claudeVoice(d) : null; status(d ? 'Tap the core to speak' : 'Voice not available here. Type below.'); });
} else voice = browserVoice();
$('mic').onclick = () => { if (!voice) return noVoice(); listening ? voice.stop() : voice.start(); };
$('hands').onchange = () => {
  if (!voice){ $('hands').checked = false; return noVoice(); }
  if ($('hands').checked){ if (!listening) voice.start(); } else if (listening) voice.stop();
};
const tick = () => $('clock').textContent = new Date().toLocaleTimeString('en-IN');
if (typeof setInterval === 'function' && !window.noTick) setInterval(tick, 1000);
tick();
for (const [label, c] of [['Good morning','good morning'],['My tasks','my tasks'],['Timetable','timetable today'],['Start quiz','start quiz'],['Read notes','read notes'],['Help','help']]){
  const b = document.createElement('button'); b.type='button'; b.textContent=label; b.onclick=()=>handle(c); $('chips').appendChild(b);
}
setInterval(due, 1000);
add(greeting());

document.documentElement.dataset.oracleMainReady = "true";
window.dispatchEvent(new Event("oracle:main-ready"));

// Attach the modular local conversation store after its module bridge is ready.
// The existing command engine and visual UI remain the source of interaction.
window.addEventListener("ultron:ready", () => {
  const api = window.ULTRON?.conversation;
  if (!api) return;
  const history = api.list();
  if (history.length) {
    $("log").replaceChildren();
    for (const item of history) add(item.content, item.role === "user");
  }
  const originalAdd = add;
  add = function(text, mine, url) {
    const node = originalAdd(text, mine, url);
    if (typeof text === "string" && text.trim()) {
      api.append(mine ? "user" : "assistant", text);
    }
    return node;
  };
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
      $("log").replaceChildren();
      add("Conversation history cleared.", false);
    });
    panel.appendChild(clear);
  }
}, { once: true });