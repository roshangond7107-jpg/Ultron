import { readNotificationPreferences, writeNotificationPreferences } from "./notification-preferences.js";
import { createSettingsBackup, validateSettingsBackup, applySettingsBackup } from "./settings-backup.js";
import { createDisplayPreferences } from "./display-preferences.js";
import { createOnboarding } from "./onboarding.js";
import { getNetworkStatus } from "./network-status.js";
import { filterAuditEntries, toAuditCsv } from "./activity-history.js";
import { extractPdfTextInChunks } from "../study/pdf-extraction.js";
import { createDocumentStore } from "../study/document-store.js";
import { formatDocumentCitations } from "../study/document-citations.js";
import { extractDocxText } from "../study/docx-reader.js";
import { readPptxArchive } from "../study/pptx-reader.js";
import { parseCsvTable, readXlsxArchive } from "../study/spreadsheet-reader.js";
import { readTextDocument } from "../study/text-reader.js";
import { createLocalOcrWorker } from "../study/ocr-reader.js";
import { assessOcrQuality, normalizeOcrProgress } from "../study/ocr-quality.js";
import { explainParagraphSimply } from "../study/simple-explainer.js";
import { summarizeDocument } from "../study/document-summary.js";
const pdfDocumentStore=createDocumentStore();
const $ = id => document.getElementById(id);
function makeButton(label, cls, action){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.addEventListener("click",action);return b;}
const backdrop=document.createElement("div");backdrop.id="drawerBackdrop";
const drawer=document.createElement("aside");drawer.id="dashboardDrawer";drawer.setAttribute("aria-label","ORACLE workspace panels");drawer.setAttribute("aria-hidden","true");drawer.setAttribute("role","dialog");drawer.setAttribute("aria-modal","true");drawer.inert=true;
drawer.innerHTML='<div class="drawer-head"><span class="drawer-title">ORACLE WORKSPACE</span><button class="drawer-close" type="button" aria-label="Close panel">✕</button></div><div class="drawer-tabs" role="tablist"><button class="drawer-tab" data-tab="systems" aria-selected="true">Live Systems</button><button class="drawer-tab" data-tab="study" aria-selected="false">Study Hub</button><button class="drawer-tab" data-tab="memory" aria-selected="false">Memory</button><button class="drawer-tab" data-tab="activity" aria-selected="false">Activity</button><button class="drawer-tab" data-tab="settings" aria-selected="false">Settings</button><button class="drawer-tab" data-tab="diagnostics" aria-selected="false">Diagnostics</button><button class="drawer-tab" data-tab="privacy" aria-selected="false">Privacy</button></div><section class="drawer-section active" data-section="systems"><div class="drawer-card"><h3>LIVE SYSTEMS</h3><p>Local device and runtime status. No AI API required.</p><div id="systemsMount"></div></div></section><section class="drawer-section" data-section="study"><div class="drawer-card"><h3>STUDY HUB</h3><p>Local study workspace: priority tasks, revision, exams, flashcards, analytics and PDF progress.</p><div id="studyMount"></div></div></section><section class="drawer-section" data-section="memory"><div class="drawer-card"><h3>LOCAL MEMORY</h3><p>Your notes, tasks, timetable, lessons and study progress stay on this device.</p><div id="memoryMount"></div><button class="drawer-action" data-command="back up my data">Back up data</button><button class="drawer-action" data-command="restore backup">Restore backup</button></div></section><section class="drawer-section" data-section="activity"><div class="drawer-card"><h3>ACTIVITY HISTORY</h3><p>Read-only local audit events. Only entries available from this device are shown.</p><div id="activityMount"></div></div></section><section class="drawer-section" data-section="settings"><div class="drawer-card"><h3>VOICE & DISPLAY</h3><p>Voice language and reply language controls.</p><div id="settingsMount"></div><button class="drawer-action" data-command="enable notifications">Enable notifications</button><button class="drawer-action" data-command="keep screen on">Keep screen on</button><button class="drawer-action" data-command="allow screen off">Allow screen off</button></div></section><section class="drawer-section" data-section="diagnostics"><div class="drawer-card"><h3>DIAGNOSTICS</h3><p>Read-only browser capability report.</p><div id="diagnosticsMount"></div><button class="drawer-action" id="runDiagnostics">Run diagnostics</button></div></section><section class="drawer-section" data-section="privacy"><div class="drawer-card"><h3>PRIVACY & PERMISSIONS</h3><p>Study data is stored in this browser on this device. No cloud sync is enabled. Permissions are requested only after an explicit action.</p><div id="privacyMount"></div><div id="permissionCenterMount"></div><button class="drawer-action" id="refreshPermissions">Refresh remembered permissions</button><button class="drawer-action" id="clearAllPermissions">Clear all remembered decisions</button><button class="drawer-action" data-command="enable notifications">Request notification permission</button><button class="drawer-action" data-command="back up my data">Export legacy assistant data</button></div></section>';

drawer.querySelector(".drawer-title").id="workspaceDrawerTitle";drawer.setAttribute("aria-labelledby","workspaceDrawerTitle");backdrop.setAttribute("aria-hidden","true");document.body.append(backdrop,drawer);
const networkBanner = document.createElement("div");
networkBanner.id = "networkStatusBanner";
networkBanner.className = "network-status-banner";
networkBanner.setAttribute("role", "status");
networkBanner.setAttribute("aria-live", "polite");
const pageHeader = document.querySelector("header");
if (pageHeader) pageHeader.insertAdjacentElement("afterend", networkBanner);
else document.body.prepend(networkBanner);
function refreshNetworkBanner() {
  const runtime = window.ULTRON;
  let networkMode = "unknown";
  try { if (typeof runtime?.getNetworkMode === "function") networkMode = runtime.getNetworkMode(); } catch {}
  const state = getNetworkStatus({ isOnline: navigator.onLine !== false, networkMode });
  networkBanner.dataset.state = state.state;
  networkBanner.textContent = state.label + " · " + state.message;
}
window.addEventListener("online", refreshNetworkBanner);
window.addEventListener("offline", refreshNetworkBanner);
window.addEventListener("ultron:ready", refreshNetworkBanner);
window.addEventListener("ultron:network-mode-change", refreshNetworkBanner);
document.addEventListener("visibilitychange", refreshNetworkBanner);
refreshNetworkBanner();

const toggle=makeButton("PANELS","dashboard-toggle",()=>setOpen(true));
toggle.id="dashboardToggle";
toggle.setAttribute("aria-expanded","false");
toggle.setAttribute("aria-controls","dashboardDrawer");
$("modeToggle").insertAdjacentElement("beforebegin",toggle);

const tabs=Array.from(drawer.querySelectorAll("[data-tab]"));
function activateTab(tab, focus=false){
  for(const item of tabs){
    const active=item===tab;
    item.setAttribute("role","tab");
    item.setAttribute("aria-selected",String(active));
    item.setAttribute("tabindex",active?"0":"-1");
    const panel=drawer.querySelector('[data-section="'+item.dataset.tab+'"]');
    if(panel){
      panel.id="workspace-panel-"+item.dataset.tab;
      item.id="workspace-tab-"+item.dataset.tab;
      item.setAttribute("aria-controls",panel.id);
      panel.setAttribute("role","tabpanel");
      panel.setAttribute("aria-labelledby",item.id);
      panel.setAttribute("aria-hidden",String(!active));
      panel.inert=!active;
      panel.classList.toggle("active",active);
    }
  }
  if(focus)tab.focus();
}
tabs.forEach((tab,index)=>{
  tab.addEventListener("click",()=>activateTab(tab));
  tab.addEventListener("keydown",event=>{
    let next=index;
    if(event.key==="ArrowRight"||event.key==="ArrowDown")next=(index+1)%tabs.length;
    else if(event.key==="ArrowLeft"||event.key==="ArrowUp")next=(index-1+tabs.length)%tabs.length;
    else if(event.key==="Home")next=0;
    else if(event.key==="End")next=tabs.length-1;
    else return;
    event.preventDefault();
    activateTab(tabs[next],true);
  });
});
activateTab(tabs.find(tab=>tab.getAttribute("aria-selected")==="true")||tabs[0]);

function setOpen(open){
  drawer.classList.toggle("open",open);
  backdrop.classList.toggle("open",open);
  drawer.setAttribute("aria-hidden",String(!open));
  drawer.inert=!open;
  toggle.setAttribute("aria-expanded",String(open));
  if(open)drawer.querySelector(".drawer-close").focus();
  else toggle.focus();
}
drawer.querySelector(".drawer-close").addEventListener("click",()=>setOpen(false));
backdrop.addEventListener("click",()=>setOpen(false));
document.addEventListener("keydown",event=>{
  if(!drawer.classList.contains("open"))return;
  if(event.key==="Escape"){setOpen(false);return;}
  if(event.key!=="Tab")return;
  const focusable=Array.from(drawer.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'))
    .filter(node=>node.getClientRects().length>0&&!node.closest("[aria-hidden=\"true\"]"));
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
});
function mountExisting(){const telemetry=$("ultron-telemetry");if(telemetry&&!$("systemsMount").contains(telemetry))$("systemsMount").append(telemetry);const memory=document.querySelector(".memory-dashboard");if(memory&&!$("memoryMount").contains(memory))$("memoryMount").append(memory);const controls=telemetry?.querySelector(".telemetry-controls");if(controls){const diagnostics=controls.querySelector("button:last-of-type");if(diagnostics&&!$("diagnosticsMount").contains(diagnostics))$("diagnosticsMount").append(diagnostics);const provider=controls.querySelector("[data-ai-provider-status]");if(provider&&!$("systemsMount").contains(provider))$("systemsMount").append(provider);const memoryButton=controls.querySelector("button");if(memoryButton&&!$("memoryMount").contains(memoryButton))$("memoryMount").append(memoryButton);}}
new MutationObserver(mountExisting).observe(document.body,{childList:true,subtree:true});mountExisting();
const voice=$("voiceLanguage"),response=$("responseLanguage");if(voice)$("settingsMount").append(voice.parentElement);if(response)$("settingsMount").append(response.parentElement);
const rate=$("speechRate"),stopSpeech=$("stopSpeaking");if(rate)$("settingsMount").append(rate.parentElement);if(stopSpeech)$("settingsMount").append(stopSpeech);
const prefsKey="oracle_reply_preferences";let prefs={humour:"off",responseLength:"balanced"};try{prefs={...prefs,...JSON.parse(localStorage.getItem(prefsKey)||"{}")}}catch{}
const prefWrap=document.createElement("div");prefWrap.style.cssText="display:grid;gap:8px;margin-top:10px";
function prefSelect(label,key,options){const l=document.createElement("label");l.textContent=label;const s=document.createElement("select");s.setAttribute("aria-label",label);s.style.cssText="display:block;width:100%;padding:8px;margin-top:4px;background:#170d0f;color:#fff;border:1px solid #713039;border-radius:8px";for(const [v,t] of options){const o=document.createElement("option");o.value=v;o.textContent=t;s.append(o)}s.value=prefs[key];s.addEventListener("change",()=>{prefs[key]=s.value;try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{}});l.append(s);prefWrap.append(l)}
prefSelect("Humour level","humour",[["off","Off"],["low","Low"],["high","High"]]);prefSelect("Reply length","responseLength",[["short","Short"],["balanced","Balanced"],["detailed","Detailed"]]);
$("settingsMount").append(prefWrap);
const displayWrap=document.createElement("div");
displayWrap.className="display-preferences";
const themeLabel=document.createElement("label");
themeLabel.textContent="Display theme";
const themeSelect=document.createElement("select");
themeSelect.setAttribute("aria-label","Display theme");
for(const [value,label] of [["classic","Classic red"],["blue","Blue"],["high-contrast","High contrast"]]){
  const option=document.createElement("option");option.value=value;option.textContent=label;themeSelect.append(option);
}
themeLabel.append(themeSelect);
const sizeLabel=document.createElement("label");
sizeLabel.textContent="Text size";
const sizeSelect=document.createElement("select");
sizeSelect.setAttribute("aria-label","Text size");
for(const [value,label] of [["small","Small"],["normal","Normal"],["large","Large"]]){
  const option=document.createElement("option");option.value=value;option.textContent=label;sizeSelect.append(option);
}
sizeLabel.append(sizeSelect);
displayWrap.append(themeLabel,sizeLabel);
$("settingsMount").append(displayWrap);

const displayPreferences=createDisplayPreferences({themeControl:themeSelect,fontControl:sizeSelect});
const settingsBackupWrap=document.createElement("div");
settingsBackupWrap.className="settings-backup";
const settingsBackupHelp=document.createElement("p");
settingsBackupHelp.textContent="Export or import mode, voice, language and display preferences only. Study data and secrets are excluded.";
const settingsBackupStatus=document.createElement("p");
settingsBackupStatus.className="activity-status";
settingsBackupStatus.setAttribute("role","status");
settingsBackupStatus.setAttribute("aria-live","polite");
const exportSettingsButton=makeButton("EXPORT SETTINGS","drawer-action",()=>{
  try{
    const backup=createSettingsBackup(localStorage);
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url;link.download="oracle-settings-"+new Date().toISOString().slice(0,10)+".json";link.hidden=true;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    settingsBackupStatus.textContent="Settings backup exported. Study data was not included.";
  }catch(error){settingsBackupStatus.textContent=error?.message||"Settings could not be exported.";}
});
const importSettingsButton=makeButton("IMPORT SETTINGS","drawer-action",()=>settingsFile.click());
const settingsFile=document.createElement("input");
settingsFile.type="file";settingsFile.accept=".json,application/json";settingsFile.hidden=true;
settingsFile.setAttribute("aria-label","Choose an ORACLE settings backup file");
settingsFile.addEventListener("change",async()=>{
  const file=settingsFile.files?.[0];settingsFile.value="";
  if(!file)return;
  if(file.size>65536){settingsBackupStatus.textContent="Settings file is too large (maximum 64 KB).";return;}
  try{
    const payload=JSON.parse(await file.text());
    const checked=validateSettingsBackup(payload);
    if(!checked.ok){settingsBackupStatus.textContent=checked.error;return;}
    const keys=Object.keys(checked.settings);
    if(!window.confirm("Import "+keys.length+" settings? This changes preferences only; Study Hub data and saved notes are not replaced. The app will reload to apply them."))return;
    const result=applySettingsBackup(localStorage,payload);
    if(!result.ok){settingsBackupStatus.textContent=result.error;return;}
    settingsBackupStatus.textContent="Settings imported. Reloading to apply preferences…";
    location.reload();
  }catch(error){settingsBackupStatus.textContent=error?.message||"That settings backup could not be read.";}
});
settingsBackupWrap.append(settingsBackupHelp,exportSettingsButton,importSettingsButton,settingsFile,settingsBackupStatus);
$("settingsMount").append(settingsBackupWrap);


const networkButton=makeButton("NETWORK MODE: "+(window.ULTRON?.getNetworkMode?.()||"auto").toUpperCase(),"drawer-action",()=>{const next=window.ULTRON.getNetworkMode()==="offline"?"auto":"offline";window.ULTRON.setNetworkMode(next);networkButton.textContent="NETWORK MODE: "+next.toUpperCase();refreshNetworkBanner();});$("settingsMount").append(networkButton);

const notificationWrap=document.createElement("div");
notificationWrap.className="notification-preferences";
const notificationHeading=document.createElement("h4");
notificationHeading.textContent="NOTIFICATION PREFERENCES";
const notificationHelp=document.createElement("p");
notificationHelp.textContent="These switches control reminder alerts only. They do not request browser permission.";
notificationWrap.append(notificationHeading,notificationHelp);
const notificationPrefs=readNotificationPreferences();
function notificationToggle(label,key){
  const row=document.createElement("label");
  row.className="notification-preference-row";
  const text=document.createElement("span");text.textContent=label;
  const input=document.createElement("input");input.type="checkbox";input.checked=notificationPrefs[key];input.setAttribute("aria-label",label);
  input.addEventListener("change",()=>writeNotificationPreferences({[key]:input.checked}));
  row.append(text,input);notificationWrap.append(row);
}
notificationToggle("Show browser notifications for reminders","reminders");
notificationToggle("Use device vibration for reminder alerts","vibration");
$("settingsMount").append(notificationWrap);



function command(value){const input=$("t"),form=$("f");if(!input||!form)return;input.value=value;form.requestSubmit();setOpen(false);}
drawer.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>command(b.dataset.command)));
$("runDiagnostics").addEventListener("click",()=>{const api=window.ULTRON;const data=api?.diagnostics?.()||{runtime:"not ready"};$("diagnosticsMount").querySelector("pre")?.remove();const pre=document.createElement("pre");pre.textContent=Object.entries(data).map(([k,v])=>k+": "+v).join("\n");pre.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;color:#f4dfe0;font-size:11px";$("diagnosticsMount").append(pre);});

function setupActivityHistory() {
  const mount = $("activityMount");
  if (!mount) return;
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Filter by action, tool or details";
  search.setAttribute("aria-label", "Filter activity history");
  search.className = "activity-search";
  const outcome = document.createElement("select");
  outcome.setAttribute("aria-label", "Filter activity outcome");
  for (const [value, label] of [["all","All outcomes"],["allowed","Allowed"],["blocked","Blocked"],["error","Errors"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    outcome.append(option);
  }
  const status = document.createElement("p");
  status.className = "activity-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = "Load activity to view the local audit history.";
  const list = document.createElement("div");
  list.className = "activity-list";
  list.setAttribute("aria-label", "Activity entries");
  const controls = document.createElement("div");
  controls.className = "activity-controls";
  const load = makeButton("LOAD / REFRESH", "drawer-action", async () => {
    load.disabled = true;
    status.textContent = "Loading local activity…";
    try {
      const response = await fetch("/api/audit", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) throw new Error(response.status === 403 ? "This history is available only from the local device." : "Activity history is unavailable (HTTP " + response.status + ").");
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.entries)) throw new Error("The audit response was not in the expected format.");
      state.entries = payload.entries.slice(0, 5000);
      render();
      status.textContent = state.entries.length ? state.entries.length + " local events loaded." : "No audit events are available yet.";
    } catch (error) {
      state.entries = [];
      list.replaceChildren();
      status.textContent = error?.message || "Could not load local activity. Start the local ORACLE server and try again.";
      exportButton.disabled = true;
    } finally {
      load.disabled = false;
    }
  });
  const exportButton = makeButton("EXPORT FILTERED CSV", "drawer-action", () => {
    const filtered = filterAuditEntries(state.entries, { query: search.value, result: outcome.value });
    if (!filtered.length) { status.textContent = "There are no matching events to export."; return; }
    const blob = new Blob([toAuditCsv(filtered)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "oracle-activity-" + new Date().toISOString().slice(0, 10) + ".csv";
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = filtered.length + " events exported.";
  });
  exportButton.disabled = true;
  controls.append(load, exportButton);
  const filters = document.createElement("div");
  filters.className = "activity-filters";
  filters.append(search, outcome);
  mount.append(filters, controls, status, list);
  const state = { entries: [] };

  function render() {
    const filtered = filterAuditEntries(state.entries, { query: search.value, result: outcome.value });
    exportButton.disabled = filtered.length === 0;
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "activity-empty";
      empty.textContent = state.entries.length ? "No events match these filters." : "No activity entries to show.";
      list.append(empty);
      return;
    }
    for (const entry of filtered.slice(0, 100)) {
      const item = document.createElement("article");
      item.className = "activity-item";
      const heading = document.createElement("div");
      heading.className = "activity-item-heading";
      const tool = document.createElement("strong");
      tool.textContent = String(entry.tool || entry.action || "Unknown action");
      const result = document.createElement("span");
      result.className = "activity-result activity-result-" + String(entry.result || "unknown").toLowerCase().replace(/[^a-z0-9-]/g, "");
      result.textContent = String(entry.result || "unknown");
      heading.append(tool, result);
      const details = document.createElement("p");
      details.textContent = [entry.actor, entry.argsSummary].filter(Boolean).map(String).join(" · ") || "No details recorded";
      const time = document.createElement("time");
      const parsed = Date.parse(entry.time || "");
      time.dateTime = Number.isFinite(parsed) ? new Date(parsed).toISOString() : "";
      time.textContent = Number.isFinite(parsed) ? new Date(parsed).toLocaleString() : String(entry.time || "Time unavailable");
      item.append(heading, details, time);
      list.append(item);
    }
    if (filtered.length > 100) {
      const more = document.createElement("p");
      more.className = "activity-status";
      more.textContent = "Showing 100 of " + filtered.length + " matching events. CSV export includes all matches.";
      list.append(more);
    }
  }
  search.addEventListener("input", render);
  outcome.addEventListener("change", render);
}
setupActivityHistory();

const quick=[["Tasks","my tasks"],["Reminders","my reminders"],["Lessons","my lessons"],["Study","study summary"],["Calendar","calendar today"]];
const chips=$("chips");chips.replaceChildren();for(const [label,cmd] of quick){const b=makeButton(label,"",()=>command(cmd));chips.append(b);}
const mic=$("mic");if(mic){const observer=new MutationObserver(()=>{const state=mic.classList.contains("on")?"LISTENING":"IDLE";mic.dataset.state=state;});observer.observe(mic,{attributes:true,attributeFilter:["class"]});}
window.addEventListener("ultron:ready",mountExisting);

function renderPermissionCenter(){
  const mount=$("permissionCenterMount");
  if(!mount)return;
  mount.replaceChildren();
  const api=window.ORACLE_PERMISSION_PROMPT;
  if(!api||typeof api.list!=="function"){
    const unavailable=document.createElement("p");
    unavailable.className="permission-center-empty";
    unavailable.textContent="Remembered permission controls are unavailable in this runtime.";
    mount.append(unavailable);return;
  }
  const entries=api.list();
  if(!entries.length){
    const empty=document.createElement("p");
    empty.className="permission-center-empty";
    empty.textContent="No remembered decisions. You can choose to remember a decision when a permission prompt appears.";
    mount.append(empty);return;
  }
  for(const entry of entries){
    const card=document.createElement("article");
    card.className="permission-center-item";
    const title=document.createElement("strong");
    title.textContent=entry.tool;
    const detail=document.createElement("p");
    detail.textContent=(entry.decision==="approve"?"Allowed":"Denied")+" · "+(entry.rememberScope==="session"?"This session":"Future visits")+" · Scope: "+entry.scope;
    if(entry.updatedAt){
      const time=document.createElement("time");
      time.dateTime=new Date(entry.updatedAt).toISOString();
      time.textContent=new Date(entry.updatedAt).toLocaleString();
      card.append(title,detail,time);
    }else card.append(title,detail);
    const revoke=makeButton("REVOKE","drawer-action",()=>{
      api.revoke(entry.tool,entry.scope);
      renderPermissionCenter();
    });
    revoke.setAttribute("aria-label","Revoke "+entry.rememberScope+" decision for "+entry.tool+" in "+entry.scope);
    card.append(revoke);
    mount.append(card);
  }
}
$("refreshPermissions").addEventListener("click",renderPermissionCenter);
$("clearAllPermissions").addEventListener("click",()=>{
  if(!window.confirm("Clear all remembered permission decisions for this browser?"))return;
  window.ORACLE_PERMISSION_PROMPT?.clear?.();
  renderPermissionCenter();
});
renderPermissionCenter();

createOnboarding().showIfNeeded();

let focusTimerId=null,focusDeadline=0,focusPhase="focus",focusRemaining=25*60000;
function renderFocusTimer(node){const left=Math.max(0,Math.ceil((focusDeadline-Date.now())/1000));node.textContent=(focusPhase==="focus"?"FOCUS ":"BREAK ")+String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");if(left===0&&focusTimerId){if(focusPhase==="focus"){focusPhase="break";focusRemaining=5*60000;focusDeadline=Date.now()+focusRemaining;node.textContent="BREAK 05:00";}else{clearInterval(focusTimerId);focusTimerId=null;node.textContent="SESSION COMPLETE";}}}
let pdfJsPromise=null;
async function loadPdfJs(){if(!pdfJsPromise)pdfJsPromise=import("../../vendor/pdfjs/pdf.min.mjs").then(pdfjs=>{pdfjs.GlobalWorkerOptions.workerSrc=new URL("../../vendor/pdfjs/pdf.worker.min.mjs",import.meta.url).href;return pdfjs;});return pdfJsPromise;}
let jsZipPromise=null;
async function loadJsZip(){if(window.JSZip)return window.JSZip;if(!jsZipPromise)jsZipPromise=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=new URL("../../vendor/jszip/jszip.min.js",import.meta.url).href;script.onload=()=>window.JSZip?resolve(window.JSZip):reject(new Error("Local JSZip could not be initialized. Run npm install."));script.onerror=()=>{jsZipPromise=null;reject(new Error("Local DOCX reader assets are missing. Run npm install."));};document.head.append(script);});return jsZipPromise;}
let tesseractPromise=null;
async function loadTesseract(){if(window.Tesseract)return window.Tesseract;if(!tesseractPromise)tesseractPromise=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=new URL("../../vendor/tesseract/tesseract.min.js",import.meta.url).href;script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error("Local Tesseract could not be initialized."));script.onerror=()=>{tesseractPromise=null;reject(new Error("Local OCR assets are missing. Run npm install."));};document.head.append(script);});return tesseractPromise;}
function mountPrivacy(){
 const node=$("privacyMount");if(!node)return;node.replaceChildren();
 const rows=[["Storage","Local browser storage"],["Cloud sync","Disabled"],["Notifications",("Notification" in window?Notification.permission:"unsupported")],["Camera","Not requested automatically"],["Network mode",window.ULTRON?.getNetworkMode?.()||"auto"]];
 for(const [k,v] of rows){const p=document.createElement("p");p.textContent=k+": "+v;node.append(p);}
 const clearNote=document.createElement("p");clearNote.textContent="To remove saved data, use the app's own clear commands or browser site-data settings. Export a backup before restoring or clearing.";node.append(clearNote);
}
function mountStudyHub(){
 const mount=$("studyMount"),api=window.ULTRON?.study;if(!mount||!api||mount.dataset.ready)return;mount.dataset.ready="true";
 const summary=api.dailySummary(),week=api.weeklyAnalytics(),p=document.createElement("p");p.textContent="Today: "+summary.completedTasks+" completed tasks · "+summary.studyMinutes+" study min · "+summary.quizCount+" quizzes. Week: "+week.studyMinutes+" min across "+week.sessions+" sessions.";mount.append(p);
 const input=document.createElement("input");input.placeholder="Add a study task";input.setAttribute("aria-label","New study task");input.style.cssText="width:100%;min-height:40px;margin:6px 0;padding:8px;background:#100b0c;color:#fff;border:1px solid #713039;border-radius:8px";
 const dueInput=document.createElement("input");dueInput.type="date";dueInput.setAttribute("aria-label","Task due date");dueInput.style.cssText=input.style.cssText;mount.append(dueInput);
 const priority=document.createElement("select");priority.setAttribute("aria-label","Task priority");priority.innerHTML='<option value="medium">Medium priority</option><option value="high">High priority</option><option value="low">Low priority</option>';priority.style.cssText=input.style.cssText;mount.append(input,priority);
 const add=makeButton("ADD TASK","drawer-action",()=>{if(!input.value.trim())return;api.tasks.add(input.value,{priority:priority.value,dueAt:dueInput.value?new Date(dueInput.value+"T23:59:00").getTime():null});mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(add);
 const stats=makeButton("WEEKLY ANALYTICS","drawer-action",()=>alert(JSON.stringify(api.weeklyAnalytics(),null,2)));mount.append(stats);
 const topicChart=document.createElement("section");topicChart.className="study-topic-chart";topicChart.setAttribute("aria-label","Weak topic performance chart");
 const topicHeading=document.createElement("h4");topicHeading.textContent="WEAK TOPIC REVIEW";topicChart.append(topicHeading);
 const topicRows=api.weakTopicSummary();
 if(!topicRows.length){const empty=document.createElement("p");empty.textContent="Complete quizzes or add mistakes/flashcards to see topic-level review signals.";topicChart.append(empty);}
 topicRows.forEach(item=>{
  const row=document.createElement("div");row.className="study-topic-row";
  const label=document.createElement("div");label.className="study-topic-label";label.textContent=item.topic+" · "+(item.averagePercent===null?"No quiz score":item.averagePercent+"%")+" · "+item.mistakeCount+" mistakes · "+item.dueFlashcards+" due cards";
  row.append(label);
  if(item.averagePercent!==null){const track=document.createElement("div");track.className="study-topic-track";track.setAttribute("role","progressbar");track.setAttribute("aria-label",item.topic+" quiz average");track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax","100");track.setAttribute("aria-valuenow",String(item.averagePercent));const fill=document.createElement("div");fill.className="study-topic-fill";fill.style.width=item.averagePercent+"%";track.append(fill);row.append(track);}
  topicChart.append(row);
 });
 mount.append(topicChart);
 const plannerBtn=makeButton("CREATE EXAM STUDY PLAN","drawer-action",()=>{const exams=api.exams.list();if(!exams.length){alert("Add an exam first using the Study Workspace API.");return;}const exam=exams[0];const raw=prompt("Topics to distribute before "+exam.title+" (comma separated):");if(!raw)return;try{const created=api.planner.create(exam.id,raw.split(",").map(x=>x.trim()).filter(Boolean));alert("Created "+created.length+" planned revision tasks.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();}catch(e){alert(e.message||"Could not create plan.");}});mount.append(plannerBtn);
 const revisionBtn=makeButton("SCHEDULE 1 / 3 / 7 DAY REVISION","drawer-action",()=>{const topic=prompt("Topic or chapter to revise:");if(!topic)return;api.revision.schedule(topic);alert("Revision tasks scheduled for 1, 3 and 7 days.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(revisionBtn);
 const flashBtn=makeButton("ADD FLASHCARD","drawer-action",()=>{const front=prompt("Question / front of card:");if(!front)return;const back=prompt("Answer / back of card:");if(!back)return;const topic=prompt("Topic (optional):")||"General";api.flashcards.add(front,back,topic);alert("Flashcard saved.");});mount.append(flashBtn);
 const noteChoices=api.notes.list();
 const noteForCards=document.createElement("select");noteForCards.setAttribute("aria-label","Select a saved note to make flashcards from");
 const chooseNote=document.createElement("option");chooseNote.value="";chooseNote.textContent="Choose a saved note";noteForCards.append(chooseNote);
 noteChoices.forEach(note=>{const option=document.createElement("option");option.value=note.id;option.textContent=note.title;noteForCards.append(option);});
 noteForCards.style.cssText=input.style.cssText;mount.append(noteForCards);
 const fromNoteBtn=makeButton("MAKE FLASHCARDS FROM SELECTED NOTE","drawer-action",()=>{if(!noteForCards.value)return;const created=api.flashcards.fromNote(noteForCards.value);alert(created.length?"Created "+created.length+" flashcards from the selected note.":"No usable question/answer lines or sufficiently long statements were found in that note.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});fromNoteBtn.disabled=noteChoices.length===0;mount.append(fromNoteBtn);
 const quizFromNoteBtn=makeButton("GENERATE QUIZ FROM SELECTED NOTE","drawer-action",()=>{
  if(!noteForCards.value)return;
  const questions=api.quiz.generateFromNote(noteForCards.value);
  if(!questions.length){alert("No quiz-ready content found in that note. Add Q/A, term-definition lines or factual statements first.");return;}
  let score=0,asked=0;
  for(const item of questions){
   const answer=prompt(item.question+"\\n\\nType your answer, then press OK to reveal the reference answer.");
   if(answer===null)break;
   asked++;
   alert("Reference answer: "+item.answer);
   if(confirm("Mark this answer correct?"))score++;
  }
  if(asked){api.quiz.record(questions[0].topic,score,asked);alert("Quiz saved: "+score+"/"+asked+" ("+Math.round(score/asked*100)+"%).");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();}
 });quizFromNoteBtn.disabled=noteChoices.length===0;mount.append(quizFromNoteBtn);
 const dueCards=api.flashcards.due();const dueLabel=document.createElement("p");dueLabel.textContent="FLASHCARDS DUE: "+dueCards.length;mount.append(dueLabel);
 if(dueCards.length){const card=dueCards[0];const review=makeButton("REVIEW NEXT FLASHCARD","drawer-action",()=>{const reveal=confirm(card.front+"\\n\\nShow answer?");if(reveal){alert(card.back);const q=Number(prompt("How well did you recall it? Enter 0–5:", "4"));if(Number.isFinite(q))api.flashcards.review(card.id,q);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();}});mount.append(review);}
 const exams=api.exams.list();if(exams.length){const examList=document.createElement("p");examList.textContent="EXAMS: "+exams.map(e=>e.title+" · "+api.exams.countdown(e.id)+" days").join(" | ");mount.append(examList);}
 const mistakes=api.mistakes.list();const mistakeInfo=document.createElement("p");mistakeInfo.textContent="MISTAKE NOTEBOOK: "+mistakes.length+" saved · "+mistakes.filter(x=>!x.reviewed).length+" pending review";mount.append(mistakeInfo);
 const noteSearch=document.createElement("input");noteSearch.placeholder="Search saved notes";noteSearch.setAttribute("aria-label","Search notes");noteSearch.style.cssText=input.style.cssText;mount.append(noteSearch);
 const searchNotes=makeButton("SEARCH NOTES","drawer-action",()=>{const found=api.notes.list().filter(n=>(n.title+" "+n.body+" "+(n.tags||[]).join(" ")).toLowerCase().includes(noteSearch.value.toLowerCase()));alert(found.length?found.map(n=>n.title+" ["+(n.tags||[]).join(", ")+"]\\n"+n.body).join("\\n\\n"):"No matching notes.");});mount.append(searchNotes);
 api.notes.list().slice(-5).forEach(n=>{const row=document.createElement("p");row.textContent=n.title+" · "+(n.tags||[]).join(", ");const edit=makeButton("EDIT","drawer-action",()=>{const title=prompt("Note title:",n.title);if(title===null)return;const body=prompt("Note content:",n.body)||"";const tags=(prompt("Tags, comma separated:",(n.tags||[]).join(", "))||"").split(",").map(x=>x.trim()).filter(Boolean);api.notes.update(n.id,{title,body,tags});alert("Note updated.");});const remove=makeButton("DELETE","drawer-action",()=>{if(!confirm("Delete note "+n.title+"?"))return;api.notes.remove(n.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});row.append(" ",edit,remove);mount.append(row);});

 const nextClass=api.timetable.next();const classInfo=document.createElement("p");classInfo.textContent="NEXT CLASS: "+(nextClass?nextClass.title+" · "+new Date(nextClass.startsAt).toLocaleString():"Not scheduled");mount.append(classInfo);
 if(nextClass){const editClass=makeButton("EDIT NEXT CLASS","drawer-action",()=>{const title=prompt("Class title:",nextClass.title);if(title===null)return;const when=prompt("New date/time (YYYY-MM-DD HH:MM):",new Date(nextClass.startsAt).toISOString().slice(0,16).replace("T"," "));if(!when)return;const date=new Date(when.replace(" ","T"));if(Number.isNaN(date.getTime()))return alert("Invalid date/time.");api.timetable.update(nextClass.id,{title,startsAt:date.getTime()});mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(editClass);}
 const classBtn=makeButton("ADD CLASS","drawer-action",()=>{const name=prompt("Class / subject:");if(!name)return;const when=prompt("Date and time (YYYY-MM-DD HH:MM):");if(!when)return;const date=new Date(when.replace(" ","T"));if(Number.isNaN(date.getTime()))return alert("Invalid date/time.");api.timetable.add(name,date.getTime());alert("Class added.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(classBtn);
 const reminderBtn=makeButton("ADD REMINDER","drawer-action",()=>{const title=prompt("Reminder:");if(!title)return;const when=prompt("Date and time (YYYY-MM-DD HH:MM):");if(!when)return;const date=new Date(when.replace(" ","T"));if(Number.isNaN(date.getTime()))return alert("Invalid date/time.");const repeat=prompt("Repeat: none, daily or weekly","none")||"none";api.reminders.add(title,date.getTime(),repeat);alert("Reminder saved. Keep ORACLE open for in-app alerts.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(reminderBtn);
 const reminderList=api.reminders.list();reminderList.slice(-5).forEach(r=>{const line=document.createElement("p");line.textContent=r.title+" · "+new Date(r.at).toLocaleString()+" · "+r.repeat;const snooze=makeButton("SNOOZE 10M","drawer-action",()=>{api.reminders.snooze(r.id,10);line.textContent=r.title+" · snoozed 10 minutes";});const edit=makeButton("EDIT","drawer-action",()=>{const title=prompt("Reminder title:",r.title);if(title===null)return;const when=prompt("New date/time (YYYY-MM-DD HH:MM):",new Date(r.at).toISOString().slice(0,16).replace("T"," "));if(!when)return;const date=new Date(when.replace(" ","T"));if(Number.isNaN(date.getTime()))return alert("Invalid date/time.");const repeat=prompt("Repeat: none, daily or weekly",r.repeat)||r.repeat;api.reminders.update(r.id,{title,at:date.getTime(),repeat});mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});const remove=makeButton("DELETE","drawer-action",()=>{if(!confirm("Delete reminder "+r.title+"?"))return;api.reminders.remove(r.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});line.append(" ",snooze,edit,remove);mount.append(line);});
 const quizBtn=makeButton("QUIZ SCORE HISTORY","drawer-action",()=>{const h=api.quiz.history();alert(h.length?h.map(x=>x.topic+": "+x.score+"/"+x.total+" ("+x.percent+"%)").join("\\n"):"No quiz results yet.");});mount.append(quizBtn);
 const globalSearch=document.createElement("input");globalSearch.placeholder="Search all study data";globalSearch.setAttribute("aria-label","Search all study data");globalSearch.style.cssText=input.style.cssText;mount.append(globalSearch);
 const globalSearchBtn=makeButton("SEARCH STUDY DATA","drawer-action",()=>{const results=api.search(globalSearch.value);alert(results.length?results.map(x=>x.collection+": "+(x.item.title||x.item.name||x.item.question||x.item.front||"Saved item")).join("\\n"):"No matches found.");});mount.append(globalSearchBtn);


 const focusDisplay=document.createElement("p");focusDisplay.setAttribute("aria-live","polite");focusDisplay.textContent="FOCUS 25:00";mount.append(focusDisplay);
 const focusButton=makeButton("START 25 / 5 FOCUS","drawer-action",()=>{if(focusTimerId){focusRemaining=Math.max(0,focusDeadline-Date.now());clearInterval(focusTimerId);focusTimerId=null;focusDisplay.textContent="TIMER PAUSED";focusButton.textContent="RESUME 25 / 5 FOCUS";return;}if(focusButton.textContent.startsWith("RESUME"))focusDeadline=Date.now()+focusRemaining;else{focusPhase="focus";focusRemaining=25*60000;focusDeadline=Date.now()+focusRemaining;}focusButton.textContent="PAUSE FOCUS";renderFocusTimer(focusDisplay);focusTimerId=setInterval(()=>renderFocusTimer(focusDisplay),1000);});mount.append(focusButton);
 const privacy=document.createElement("p");privacy.textContent="PRIVACY: "+(api.dataStatus().localOnly?"LOCAL-ONLY STORAGE · NO CLOUD SYNC":"Storage status unavailable");mount.append(privacy);
 const backupBtn=makeButton(api.backupReminderDue()?"BACKUP REMINDER · EXPORT NOW":"EXPORT STUDY BACKUP","drawer-action",()=>{const blob=new Blob([api.backup()],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="oracle-study-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);api.markBackupDone();backupBtn.textContent="BACKUP EXPORTED";});mount.append(backupBtn);const reportExportStatus=document.createElement("p");reportExportStatus.setAttribute("role","status");reportExportStatus.setAttribute("aria-live","polite");reportExportStatus.textContent="Export notes, lessons, mistakes and study overview locally.";const buildStudyReport=()=>{const summary=api.dailySummary(),week=api.weeklyAnalytics(),notes=api.notes.list(),lessons=api.lessons.list(),mistakes=api.mistakes.list(),tasks=api.tasks.list();return{title:"ORACLE Study Report",generatedAt:new Date().toLocaleString(),sections:[{heading:"Study overview",paragraphs:["Today: "+summary.completedTasks+" completed tasks · "+summary.studyMinutes+" study minutes · "+summary.quizCount+" quizzes.","This week: "+week.studyMinutes+" study minutes across "+week.sessions+" sessions."]},{heading:"Notes",items:notes.map(item=>({title:item.title,body:item.body||"",tags:item.tags||[],createdAt:item.createdAt}))},{heading:"Lessons",items:lessons.map(item=>({title:item.title,body:item.content||""}))},{heading:"Mistake notebook",items:mistakes.map(item=>({title:item.question,body:item.correctAnswer||"",tags:[item.topic||"General",item.reviewed?"Reviewed":"Pending"]}))},{heading:"Study tasks",items:tasks.map(item=>({title:item.title,body:"Priority: "+item.priority+(item.dueAt?" · Due: "+new Date(item.dueAt).toLocaleDateString():""),tags:[item.done?"Completed":"Open"]}))}]};};const exportReportDocx=makeButton("EXPORT STUDY REPORT AS DOCX","drawer-action",async()=>{reportExportStatus.textContent="Preparing DOCX report…";try{const JSZip=await loadJsZip(),blob=await exportReportToDocx(buildStudyReport(),{JSZipImpl:JSZip});downloadExport(blob,"oracle-study-report-"+new Date().toISOString().slice(0,10)+".docx");reportExportStatus.textContent="DOCX report prepared locally.";}catch(error){reportExportStatus.textContent=error.message||"Could not export DOCX.";}});const exportReportXlsx=makeButton("EXPORT STUDY REPORT AS XLSX","drawer-action",async()=>{reportExportStatus.textContent="Preparing XLSX report…";try{const JSZip=await loadJsZip(),blob=await exportReportToXlsx(buildStudyReport(),{JSZipImpl:JSZip});downloadExport(blob,"oracle-study-report-"+new Date().toISOString().slice(0,10)+".xlsx");reportExportStatus.textContent="XLSX report prepared locally.";}catch(error){reportExportStatus.textContent=error.message||"Could not export XLSX.";}});const printReport=makeButton("PRINT / SAVE STUDY REPORT AS PDF","drawer-action",()=>{try{const printWindow=window.open("about:blank","_blank");if(!printWindow){reportExportStatus.textContent="The browser blocked the print window. Allow pop-ups for this app and try again.";return;}printWindow.document.open();printWindow.document.write(renderReportHtml(buildStudyReport()));printWindow.document.close();reportExportStatus.textContent="Print view opened. Choose Save as PDF in the browser print dialog.";setTimeout(()=>{try{printWindow.focus();printWindow.print();}catch(error){reportExportStatus.textContent=error.message||"Use the print command in the opened report tab."; }},300);}catch(error){reportExportStatus.textContent=error.message||"Could not open the print view.";}});mount.append(exportReportDocx,exportReportXlsx,printReport,reportExportStatus);
 const restoreInput=document.createElement("input");restoreInput.type="file";restoreInput.accept=".json,application/json";restoreInput.setAttribute("aria-label","Restore study backup");restoreInput.style.cssText="width:100%;margin:8px 0;color:#ddd";restoreInput.addEventListener("change",async()=>{const file=restoreInput.files?.[0];if(!file)return;if(!confirm("Replace the Study Hub data with this backup?"))return;try{api.restore(await file.text());alert("Study backup restored.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();}catch{alert("This backup file could not be restored.");}});mount.append(restoreInput);
 const list=document.createElement("ul");list.style.cssText="padding-left:20px;color:#f5e7e8;font-size:12px";api.tasks.list().filter(x=>!x.done).slice(-8).forEach(x=>{const li=document.createElement("li");li.textContent=x.title+" · "+x.priority+(x.dueAt?" · "+new Date(x.dueAt).toLocaleDateString():"");const edit=makeButton("EDIT","drawer-action",()=>{const title=prompt("Task title:",x.title);if(title===null)return;const priority=prompt("Priority: low, medium or high",x.priority)||x.priority;api.tasks.update(x.id,{title,priority});mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});const done=makeButton("DONE","drawer-action",()=>{api.tasks.complete(x.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});li.append(" ",edit,done);list.append(li)});mount.append(list);
 const notesBtn=makeButton("ADD NOTE","drawer-action",()=>{const title=prompt("Note title:");if(!title)return;const body=prompt("Note content (optional):")||"";const tags=(prompt("Tags separated by commas (optional):")||"").split(",").map(x=>x.trim()).filter(Boolean);api.notes.add(title,body,tags);alert("Note saved.");});mount.append(notesBtn);
 const examBtn=makeButton("ADD EXAM DATE","drawer-action",()=>{const title=prompt("Exam name:");if(!title)return;const date=prompt("Exam date (YYYY-MM-DD):");if(!date)return;const parsed=new Date(date+"T09:00:00");if(Number.isNaN(parsed.getTime()))return alert("Invalid date.");api.exams.add(title,parsed.getTime());alert("Exam saved.");mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});mount.append(examBtn);
 const mistakeBtn=makeButton("ADD MISTAKE","drawer-action",()=>{const question=prompt("Question or mistake:");if(!question)return;const answer=prompt("Correct concept / answer:")||"";const topic=prompt("Topic (optional):")||"General";api.mistakes.add(question,answer,topic);alert("Mistake saved.");});mount.append(mistakeBtn);
 const lessonBtn=makeButton("CREATE LESSON","drawer-action",()=>{const title=prompt("Lesson title:");if(!title)return;const content=prompt("Lesson notes (optional):")||"";api.lessons.add(title,content);alert("Lesson created.");});mount.append(lessonBtn);
 api.lessons.list().slice(-5).forEach(lesson=>{const row=document.createElement("p");row.textContent="LESSON: "+lesson.title;const edit=makeButton("EDIT","drawer-action",()=>{const title=prompt("Lesson title:",lesson.title);if(title===null)return;const content=prompt("Lesson notes:",lesson.content||"")||"";api.lessons.update(lesson.id,{title,content});mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});const remove=makeButton("DELETE","drawer-action",()=>{if(!confirm("Delete lesson "+lesson.title+"?"))return;api.lessons.remove(lesson.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});row.append(" ",edit,remove);mount.append(row);});
 mistakes.slice(-5).forEach(m=>{
  const row=document.createElement("div");row.className="study-mistake-row";
  const label=document.createElement("p");label.textContent="MISTAKE: "+m.question+" · "+m.topic+" · "+(m.reviewed?"reviewed":"pending");row.append(label);
  const related=api.mistakes.relatedFlashcards(m.id);
  const linked=makeButton("TOPIC FLASHCARDS ("+related.length+")","drawer-action",()=>alert(related.length?related.map(card=>card.front+" → "+card.back).join("\\n\\n"):"No flashcards linked to this topic yet."));
  row.append(linked);
  if(!related.some(card=>card.sourceMistakeId===m.id)&&m.correctAnswer){
   const create=makeButton("MAKE FLASHCARD","drawer-action",()=>{api.mistakes.createFlashcard(m.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});
   row.append(create);
  }
  if(!m.reviewed){const review=makeButton("MARK REVIEWED","drawer-action",()=>{api.mistakes.markReviewed(m.id);mount.dataset.ready="";mount.replaceChildren();mountStudyHub();});row.append(review);}
  mount.append(row);
 });

 const pdfLabel=document.createElement("p");pdfLabel.textContent="PDF LIBRARY · choose a PDF to open it in the browser viewer (file stays local)";mount.append(pdfLabel);
 const pdfInput=document.createElement("input");pdfInput.type="file";pdfInput.accept="application/pdf,.pdf";pdfInput.setAttribute("aria-label","Choose a PDF file");pdfInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(pdfInput);
 const pdfText=document.createElement("textarea");pdfText.placeholder="For text search/read-aloud: copy selectable text from the browser PDF viewer and paste it here. The PDF file itself stays local.";pdfText.setAttribute("aria-label","Pasted PDF text for search and read aloud");pdfText.rows=5;pdfText.style.cssText="width:100%;margin:8px 0;padding:8px;background:#100b0c;color:#fff;border:1px solid #713039;border-radius:8px";mount.append(pdfText);
 const explainStatus=document.createElement("p");explainStatus.setAttribute("role","status");explainStatus.setAttribute("aria-live","polite");explainStatus.textContent="Select a paragraph in the text area, then ask for a simpler explanation.";const explainOutput=document.createElement("pre");explainOutput.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;padding:10px;background:#100b0c;color:#f5e7e8;border:1px solid #713039;border-radius:8px;font:12px/1.6 system-ui,sans-serif;max-height:320px;overflow:auto";const explainButton=makeButton("EXPLAIN SELECTED PARAGRAPH","drawer-action",()=>{try{const value=pdfText.value||"",start=pdfText.selectionStart||0,end=pdfText.selectionEnd||0;let selected;if(end>start)selected=value.slice(start,end);else{const before=value.lastIndexOf("\n\n",Math.max(0,start-1))+2,after=value.indexOf("\n\n",start);selected=value.slice(before,after<0?value.length:after);}const result=explainParagraphSimply(selected);const lines=[result.simpleVersion,"","KEY POINTS",...result.keyPoints.map((item,index)=>(index+1)+". "+item),"","KEY TERMS",...(result.terms.length?result.terms.map(item=>item.term+": "+item.meaning):["No glossary terms were detected."]),"",result.notice];explainOutput.textContent=lines.join("\n");explainStatus.textContent="Local explanation ready. Review the original paragraph for technical precision.";}catch(error){explainStatus.textContent=error.message||"Could not explain this paragraph.";explainOutput.textContent="";}});mount.append(explainButton,explainStatus,explainOutput);
 const summaryStatus=document.createElement("p");summaryStatus.setAttribute("role","status");summaryStatus.setAttribute("aria-live","polite");summaryStatus.textContent="Summarize the full saved document or select a section in the text area.";const summaryOutput=document.createElement("pre");summaryOutput.style.cssText=explainOutput.style.cssText;const summaryButton=makeButton("SUMMARIZE DOCUMENT / SECTION","drawer-action",async()=>{try{const value=pdfText.value||"",start=pdfText.selectionStart||0,end=pdfText.selectionEnd||0,selected=end>start?value.slice(start,end):value;if(!selected.trim())throw new Error("Load a document or select a section first.");const summary=summarizeDocument(selected),id=savedPdfSelect.value,documentRecord=id?await pdfDocumentStore.get(id):null,sourceMatches=!!documentRecord&&value===documentRecord.text;const bullets=summary.bullets.map((item,index)=>{let citation="";if(sourceMatches&&documentRecord.fileType==="pdf"&&item.pageNumber){const refs=formatDocumentCitations([{documentId:id,pageNumbers:[item.pageNumber],chunkIndex:index}],new Map([[id,documentRecord]]));citation=refs[0]?.label||"";}else if(sourceMatches&&item.slideNumber)citation="[Slide "+item.slideNumber+"]";else if(sourceMatches&&item.sectionName)citation="[Sheet: "+item.sectionName+"]";return(index+1)+". "+item.text+(citation?" "+citation:"");});const terms=summary.keyTerms.length?summary.keyTerms.map(item=>item.term+" ("+item.count+")").join(", "):"No repeated key terms detected.";summaryOutput.textContent=["EXTRACTIVE SUMMARY",...bullets,"","KEY TERMS",terms,"",""+summary.notice].join("\n");summaryStatus.textContent="Summary ready from "+summary.sentenceCount+" source sentences. Selected source references are shown only when the saved document matches the text area.";}catch(error){summaryStatus.textContent=error.message||"Could not summarize this document.";summaryOutput.textContent="";}});mount.append(summaryButton,summaryStatus,summaryOutput);
 const docxLabel=document.createElement("p");docxLabel.textContent="DOCX READER · open a Word document locally; macros and embedded content are not executed.";mount.append(docxLabel);const docxInput=document.createElement("input");docxInput.type="file";docxInput.accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";docxInput.setAttribute("aria-label","Choose a DOCX file");docxInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(docxInput);const docxStatus=document.createElement("p");docxStatus.setAttribute("role","status");docxStatus.setAttribute("aria-live","polite");docxStatus.textContent="DOCX files are parsed on this device and saved in IndexedDB.";mount.append(docxStatus);docxInput.addEventListener("change",async()=>{const file=docxInput.files?.[0];if(!file)return;if(file.size>25*1024*1024){docxStatus.textContent="DOCX files must be 25 MB or smaller.";return;}docxStatus.textContent="Reading Word document locally…";try{const JSZip=await loadJsZip(),archive=await JSZip.loadAsync(await file.arrayBuffer()),xmlEntry=archive.file("word/document.xml");if(!xmlEntry)throw new Error("The DOCX file has no main document.xml part.");const xmlSize=Number(xmlEntry._data?.uncompressedSize)||0;if(xmlSize>20*1024*1024)throw new Error("The Word document text part is too large for safe local parsing (20 MB limit).");const xml=await xmlEntry.async("string"),text=extractDocxText(xml);if(!text.trim())throw new Error("No readable paragraphs were found in this DOCX file.");const id="docx-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);const saved=await pdfDocumentStore.save({id,name:file.name,fileType:"docx",text,pageCount:0,pagesExtracted:0,complete:true});pdfText.value=text;await refreshSavedPdfList();savedPdfSelect.value=id;docxStatus.textContent="Extracted "+text.length.toLocaleString()+" characters from "+file.name+" and saved locally in IndexedDB.";}catch(error){docxStatus.textContent=error.message||"Could not read this DOCX file.";}});
 const pptxLabel=document.createElement("p");pptxLabel.textContent="PPTX READER · extract slide text locally; embedded media and external links are not executed.";mount.append(pptxLabel);const pptxInput=document.createElement("input");pptxInput.type="file";pptxInput.accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation";pptxInput.setAttribute("aria-label","Choose a PPTX file");pptxInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(pptxInput);const pptxStatus=document.createElement("p");pptxStatus.setAttribute("role","status");pptxStatus.setAttribute("aria-live","polite");pptxStatus.textContent="PowerPoint slide text is extracted on this device and saved in IndexedDB.";mount.append(pptxStatus);pptxInput.addEventListener("change",async()=>{const file=pptxInput.files?.[0];if(!file)return;if(file.size>25*1024*1024){pptxStatus.textContent="PPTX files must be 25 MB or smaller.";return;}pptxStatus.textContent="Reading presentation slides locally…";try{const JSZip=await loadJsZip(),archive=await JSZip.loadAsync(await file.arrayBuffer()),result=await readPptxArchive(archive);const id="pptx-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);await pdfDocumentStore.save({id,name:file.name,fileType:"pptx",text:result.text,pageCount:0,pagesExtracted:0,complete:true});pdfText.value=result.text;await refreshSavedPdfList();savedPdfSelect.value=id;pptxStatus.textContent="Extracted text from "+result.slideCount+" slides in "+file.name+" and saved locally in IndexedDB.";}catch(error){pptxStatus.textContent=error.message||"Could not read this PPTX file.";}});
 const spreadsheetLabel=document.createElement("p");spreadsheetLabel.textContent="XLSX / CSV READER · extract workbook sheets and tables locally.";mount.append(spreadsheetLabel);const spreadsheetInput=document.createElement("input");spreadsheetInput.type="file";spreadsheetInput.accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";spreadsheetInput.setAttribute("aria-label","Choose an XLSX or CSV file");spreadsheetInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(spreadsheetInput);const spreadsheetStatus=document.createElement("p");spreadsheetStatus.setAttribute("role","status");spreadsheetStatus.setAttribute("aria-live","polite");spreadsheetStatus.textContent="Spreadsheet rows are extracted locally and saved as structured tables in IndexedDB.";mount.append(spreadsheetStatus);spreadsheetInput.addEventListener("change",async()=>{const file=spreadsheetInput.files?.[0];if(!file)return;if(file.size>25*1024*1024){spreadsheetStatus.textContent="Spreadsheet files must be 25 MB or smaller.";return;}spreadsheetStatus.textContent="Reading spreadsheet locally…";try{const isCsv=file.name.toLowerCase().endsWith(".csv");let result,fileType;if(isCsv){result=parseCsvTable(await file.text());fileType="csv";}else{const JSZip=await loadJsZip(),archive=await JSZip.loadAsync(await file.arrayBuffer());result=await readXlsxArchive(archive);fileType="xlsx";}const rowCount=result.rowCount??result.tables.reduce((sum,table)=>sum+table.rowCount,0);if(!result.tables.length||!rowCount)throw new Error("No readable table rows were found.");const id=fileType+"-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);await pdfDocumentStore.save({id,name:file.name,fileType,text:result.text,tables:result.tables,pageCount:0,pagesExtracted:0,complete:true});pdfText.value=result.text;await refreshSavedPdfList();savedPdfSelect.value=id;spreadsheetStatus.textContent="Extracted "+result.tables.length+" table(s) and "+rowCount+" row(s) from "+file.name+" and saved them locally in IndexedDB.";}catch(error){spreadsheetStatus.textContent=error.message||"Could not read this spreadsheet.";}});
 const textReaderLabel=document.createElement("p");textReaderLabel.textContent="TXT / MARKDOWN READER · read plain text and Markdown without rendering embedded HTML.";mount.append(textReaderLabel);const textReaderInput=document.createElement("input");textReaderInput.type="file";textReaderInput.accept=".txt,.md,.markdown,text/plain,text/markdown";textReaderInput.setAttribute("aria-label","Choose a TXT or Markdown file");textReaderInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(textReaderInput);const textReaderStatus=document.createElement("p");textReaderStatus.setAttribute("role","status");textReaderStatus.setAttribute("aria-live","polite");textReaderStatus.textContent="Text and Markdown files are read locally and saved in IndexedDB.";mount.append(textReaderStatus);textReaderInput.addEventListener("change",async()=>{const file=textReaderInput.files?.[0];if(!file)return;textReaderStatus.textContent="Reading text file locally…";try{const result=await readTextDocument(file),id=result.fileType+"-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);await pdfDocumentStore.save({id,name:result.name,fileType:result.fileType,text:result.text,pageCount:0,pagesExtracted:0,complete:true});pdfText.value=result.text;await refreshSavedPdfList();savedPdfSelect.value=id;textReaderStatus.textContent="Loaded "+result.characterCount.toLocaleString()+" characters across "+result.lineCount+" lines from "+result.name+" and saved locally in IndexedDB.";}catch(error){textReaderStatus.textContent=error.message||"Could not read this text file.";}});
 const ocrLabel=document.createElement("p");ocrLabel.textContent="LOCAL OCR · recognize text in images and scanned PDF pages (English / Hindi).";mount.append(ocrLabel);const ocrLanguage=document.createElement("select");ocrLanguage.setAttribute("aria-label","OCR language");ocrLanguage.style.cssText=input.style.cssText;[["eng+hin","English + Hindi"],["eng","English"],["hin","Hindi"]].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;ocrLanguage.append(option);});mount.append(ocrLanguage);const ocrImageInput=document.createElement("input");ocrImageInput.type="file";ocrImageInput.accept="image/*";ocrImageInput.setAttribute("aria-label","Choose an image for OCR");ocrImageInput.style.cssText="width:100%;margin:8px 0;color:#ddd";mount.append(ocrImageInput);const ocrStatus=document.createElement("p");ocrStatus.setAttribute("role","status");ocrStatus.setAttribute("aria-live","polite");ocrStatus.textContent="OCR runs on this device. First use loads the bundled worker, WASM core and selected language data from local app files.";mount.append(ocrStatus);const ocrProgress=document.createElement("progress");ocrProgress.max=100;ocrProgress.value=0;ocrProgress.setAttribute("aria-label","OCR progress");ocrProgress.style.cssText="width:100%;height:10px";mount.append(ocrProgress);let activeOcrWorker=null,ocrCancelled=false;const cancelOcr=makeButton("CANCEL OCR","drawer-action",()=>{ocrCancelled=true;ocrStatus.textContent="Cancellation requested…";if(activeOcrWorker)activeOcrWorker.terminate().catch(()=>{});});cancelOcr.disabled=true;mount.append(cancelOcr);const runLocalOcr=async(input,{sourceName,pageNumber=null}={})=>{ocrCancelled=false;ocrProgress.value=0;cancelOcr.disabled=false;ocrStatus.textContent="Starting local OCR…";let worker=null;try{const Tesseract=await loadTesseract();worker=await createLocalOcrWorker({TesseractImpl:Tesseract,language:ocrLanguage.value,onProgress:message=>{const progress=normalizeOcrProgress(message);ocrProgress.value=progress.percent;ocrStatus.textContent="OCR "+progress.status+" · "+progress.percent+"%";}});activeOcrWorker=worker;if(ocrCancelled){await worker.terminate();return;}const result=await worker.recognize(input);if(ocrCancelled)return;if(!result.text)throw new Error("No readable text was detected. Try a clearer image or another language setting.");const quality=assessOcrQuality(result),qualityLabel=quality.score===null?quality.label:quality.score+"/100 ("+quality.label+")",qualityDetails="Quality "+qualityLabel+" · "+quality.characterCount+" characters · "+quality.wordCount+" words"+(quality.warnings.length?" · "+quality.warnings.join(" "):"");ocrProgress.value=100;if(pageNumber!==null){await pdfDocumentStore.appendOcrPage(currentPdfRecordId,pageNumber,result.text,result.confidence,quality);const saved=await pdfDocumentStore.get(currentPdfRecordId);pdfText.value=saved.text;await refreshSavedPdfList();savedPdfSelect.value=currentPdfRecordId;ocrStatus.textContent="OCR added page "+pageNumber+" from "+sourceName+". "+qualityDetails;}else{const id="ocr-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);await pdfDocumentStore.save({id,name:sourceName,fileType:"ocr-image",text:result.text,ocrQuality:quality,pageCount:0,pagesExtracted:0,complete:true});pdfText.value=result.text;await refreshSavedPdfList();savedPdfSelect.value=id;ocrStatus.textContent="OCR saved "+sourceName+". "+qualityDetails;}}catch(error){if(!ocrCancelled)ocrStatus.textContent=error.message||"OCR could not complete.";}finally{if(worker)await worker.terminate().catch(()=>{});if(activeOcrWorker===worker)activeOcrWorker=null;cancelOcr.disabled=true;}};ocrImageInput.addEventListener("change",async()=>{const file=ocrImageInput.files?.[0];if(!file)return;if(file.size>10*1024*1024){ocrStatus.textContent="Images must be 10 MB or smaller for local OCR.";return;}await runLocalOcr(file,{sourceName:file.name});});
 const savedPdfSelect=document.createElement("select");savedPdfSelect.setAttribute("aria-label","Saved extracted document text");savedPdfSelect.style.cssText=input.style.cssText;const savedPdfStatus=document.createElement("p");savedPdfStatus.setAttribute("role","status");savedPdfStatus.setAttribute("aria-live","polite");savedPdfStatus.textContent="Extracted text is saved locally in IndexedDB when available.";const compareDocA=document.createElement("select");compareDocA.setAttribute("aria-label","First document to compare");compareDocA.style.cssText=input.style.cssText;const compareDocB=document.createElement("select");compareDocB.setAttribute("aria-label","Second document to compare");compareDocB.style.cssText=input.style.cssText;const refreshCompareOptions=async()=>{const docs=await pdfDocumentStore.list(),populate=(select,label)=>{const current=select.value;select.replaceChildren();const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent=label;select.append(placeholder);docs.forEach(item=>{const option=document.createElement("option");option.value=item.id;option.textContent=(item.fileType||"pdf").toUpperCase()+" · "+item.name;select.append(option);});if(docs.some(item=>item.id===current))select.value=current;};populate(compareDocA,"Choose first document");populate(compareDocB,"Choose second document");};const refreshSavedPdfList=async()=>{try{const saved=await pdfDocumentStore.list();savedPdfSelect.replaceChildren();const option=document.createElement("option");option.value="";option.textContent=saved.length?"Choose saved document text":"No saved extracted documents";savedPdfSelect.append(option);saved.forEach(item=>{const entry=document.createElement("option");entry.value=item.id;const type=(item.fileType||"pdf").toUpperCase();entry.textContent=type+" · "+item.name+(type==="PDF"?" · "+item.pagesExtracted+"/"+item.pageCount+" pages · "+(item.chunkCount||0)+" chunks · p. "+(item.readingPosition?.page||1)+" · "+(item.bookmarkCount||0)+" bookmarks":(item.tableCount?" · "+item.tableCount+" tables":"")+" · "+(item.characterCount||0).toLocaleString()+" chars")+(item.complete?"":" · partial");savedPdfSelect.append(entry);});await refreshCompareOptions();}catch(error){savedPdfStatus.textContent=error.message||"Local document storage is unavailable.";}};const loadSavedPdfText=makeButton("LOAD SAVED EXTRACTED TEXT","drawer-action",async()=>{if(!savedPdfSelect.value)return;savedPdfStatus.textContent="Loading saved text…";try{const saved=await pdfDocumentStore.get(savedPdfSelect.value);if(!saved){savedPdfStatus.textContent="Saved text not found.";return;}pdfText.value=saved.text;const detail=saved.fileType==="pdf"?" · "+saved.pagesExtracted+"/"+saved.pageCount+" pages · reading position "+(saved.readingPosition?.page||1)+" · "+(saved.bookmarks||[]).filter(x=>!x.deletedAt).length+" bookmarks":(saved.tableCount?" · "+saved.tableCount+" tables":"")+" · "+(saved.characterCount||0).toLocaleString()+" chars";savedPdfStatus.textContent="Loaded "+saved.name+" ("+(saved.fileType||"pdf").toUpperCase()+")"+detail+".";
}catch(error){savedPdfStatus.textContent=error.message||"Could not load saved text.";}});const showSavedPdfCitations=makeButton("SHOW PAGE CITATIONS","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id)return;savedPdfStatus.textContent="Building source/page citations…";try{const [documentRecord,chunks]=await Promise.all([pdfDocumentStore.get(id),pdfDocumentStore.getChunks(id)]);if(documentRecord?.fileType!=="pdf"){savedPdfStatus.textContent="PDF page citations are available only for PDF documents.";return;}const citations=formatDocumentCitations(chunks,new Map([[id,documentRecord]]));savedPdfStatus.textContent=citations.length?"Citations: "+citations.map(item=>item.label).join(" "):"No page-referenced chunks are available for this document yet."; }catch(error){savedPdfStatus.textContent=error.message||"Could not build citations.";}});const showSavedPdfBookmarks=makeButton("SHOW SAVED BOOKMARKS","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id)return;try{const documentRecord=await pdfDocumentStore.get(id);if(documentRecord?.fileType!=="pdf"){savedPdfStatus.textContent="Page bookmarks are available only for PDF documents.";return;}const bookmarks=await pdfDocumentStore.getBookmarks(id);savedPdfStatus.textContent=bookmarks.length?"Bookmarks: "+bookmarks.map(item=>"p. "+item.page+" — "+item.label).join(" · "):"No saved bookmarks for this document."; }catch(error){savedPdfStatus.textContent=error.message||"Could not load bookmarks.";}});const deleteSavedPdfText=makeButton("DELETE SAVED EXTRACTED TEXT","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id||!confirm("Delete this locally saved extracted text?"))return;try{await pdfDocumentStore.remove(id);api.pdf.remove(id);await refreshSavedPdfList();savedPdfStatus.textContent="Saved extracted text deleted from this device.";}catch(error){savedPdfStatus.textContent=error.message||"Could not delete saved text.";}});const showSavedTables=makeButton("SHOW EXTRACTED TABLES","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id)return;try{const tables=await pdfDocumentStore.getTables(id);if(!tables.length){savedPdfStatus.textContent="No structured tables are saved for this document.";return;}pdfText.value=tables.map(table=>"[Table: "+table.sheetName+"]\n"+table.rows.map(row=>row.join("\t")).join("\n")).join("\n\n");savedPdfStatus.textContent="Loaded "+tables.length+" table(s) into the text area for review."; }catch(error){savedPdfStatus.textContent=error.message||"Could not load tables.";}});const tableSheetSelect=document.createElement("select");tableSheetSelect.setAttribute("aria-label","Select a table sheet to export as CSV");tableSheetSelect.style.cssText=input.style.cssText;const refreshTableSheetOptions=async()=>{tableSheetSelect.replaceChildren();const id=savedPdfSelect.value;let tables=[];try{if(id)tables=await pdfDocumentStore.getTables(id);}catch{}if(!tables.length){const option=document.createElement("option");option.value="";option.textContent="No saved tables";tableSheetSelect.append(option);return;}tables.forEach((table,index)=>{const option=document.createElement("option");option.value=String(index);option.textContent=table.sheetName;tableSheetSelect.append(option);});};savedPdfSelect.addEventListener("change",refreshTableSheetOptions);const safeExportName=value=>String(value||"ORACLE-export").replace(/[^a-z0-9._-]+/gi,"_").replace(/^[_.]+|[_.]+$/g,"").slice(0,80)||"ORACLE-export";const downloadExport=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=name;link.style.display="none";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};const exportCsvButton=makeButton("EXPORT SELECTED SHEET AS CSV","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id)return;savedPdfStatus.textContent="Preparing CSV export…";try{const [record,tables]=await Promise.all([pdfDocumentStore.get(id),pdfDocumentStore.getTables(id)]),table=tables[Number(tableSheetSelect.value)];if(!table)throw new Error("Select a saved spreadsheet table first.");const csv=exportTableToCsv(table),blob=new Blob([csv],{type:"text/csv;charset=utf-8"});downloadExport(blob,safeExportName(record?.name||table.sheetName)+"-"+safeExportName(table.sheetName)+".csv");savedPdfStatus.textContent="CSV export prepared for "+table.sheetName+".";}catch(error){savedPdfStatus.textContent=error.message||"Could not export CSV.";}});const exportXlsxButton=makeButton("EXPORT ALL TABLES AS XLSX","drawer-action",async()=>{const id=savedPdfSelect.value;if(!id)return;savedPdfStatus.textContent="Preparing XLSX workbook…";try{const [record,tables,JSZip]=await Promise.all([pdfDocumentStore.get(id),pdfDocumentStore.getTables(id),loadJsZip()]);if(!tables.length)throw new Error("No saved tables are available to export.");const blob=await exportTablesToXlsx(tables,{JSZipImpl:JSZip});downloadExport(blob,safeExportName(record?.name||"ORACLE-workbook")+".xlsx");savedPdfStatus.textContent="XLSX workbook exported with "+tables.length+" sheet(s).";}catch(error){savedPdfStatus.textContent=error.message||"Could not export XLSX.";}});const compareStatus=document.createElement("p");compareStatus.setAttribute("role","status");compareStatus.setAttribute("aria-live","polite");compareStatus.textContent="Choose two saved documents to compare their sections.";const compareOutput=document.createElement("pre");compareOutput.style.cssText=explainOutput.style.cssText;const compareButton=makeButton("COMPARE DOCUMENTS BY SECTION","drawer-action",async()=>{const firstId=compareDocA.value,secondId=compareDocB.value;if(!firstId||!secondId){compareStatus.textContent="Choose two saved documents first.";return;}if(firstId===secondId){compareStatus.textContent="Choose two different documents.";return;}compareStatus.textContent="Comparing sections locally…";try{const [first,second]=await Promise.all([pdfDocumentStore.get(firstId),pdfDocumentStore.get(secondId)]);if(!first||!second)throw new Error("One of the saved documents could not be found.");const result=compareDocumentsBySection(first.text,second.text),lines=["DOCUMENT A: "+first.name,"DOCUMENT B: "+second.name,"","MATCHED SECTIONS"];result.matched.forEach(item=>{lines.push(item.sectionA+" ↔ "+item.sectionB+" · "+item.similarity+"% · "+item.label);lines.push("Shared terms: "+(item.commonTerms.join(", ")||"none"));lines.push("Only A: "+(item.onlyInA.join(", ")||"none"));lines.push("Only B: "+(item.onlyInB.join(", ")||"none"));lines.push("");});lines.push("REMOVED FROM B");lines.push(...(result.removed.length?result.removed.map(item=>item.name):["None"]));lines.push("ADDED IN B");lines.push(...(result.added.length?result.added.map(item=>item.name):["None"]));lines.push("",result.notice);compareOutput.textContent=lines.join("\n");compareStatus.textContent="Compared "+result.sectionCountA+" section(s) with "+result.sectionCountB+" section(s).";}catch(error){compareOutput.textContent="";compareStatus.textContent=error.message||"Could not compare documents.";}});mount.append(compareDocA,compareDocB,compareButton,compareStatus,compareOutput);
 const folderAccessStore=createFolderAccessStore();const folderApprovalLabel=document.createElement("p");folderApprovalLabel.textContent="FOLDER ACCESS · approve one specific folder for read-only search.";mount.append(folderApprovalLabel);const folderApprovalStatus=document.createElement("p");folderApprovalStatus.setAttribute("role","status");folderApprovalStatus.setAttribute("aria-live","polite");folderApprovalStatus.textContent="No folder is accessed until you select it in the browser picker.";const folderList=document.createElement("div");const renderApprovedFolders=async()=>{folderList.replaceChildren();try{const folders=await folderAccessStore.list();if(!folders.length){const empty=document.createElement("p");empty.textContent="No approved folders.";folderList.append(empty);return;}for(const item of folders){const record=await folderAccessStore.get(item.id),handle=record?.handle;let permission="unknown";try{if(handle?.queryPermission)permission=await handle.queryPermission({mode:"read"});}catch{}const row=document.createElement("div");row.style.cssText="padding:8px;margin:6px 0;border:1px solid #713039;border-radius:8px";const title=document.createElement("strong");title.textContent=item.name;const detail=document.createElement("p");detail.textContent="Read permission: "+permission+" · Approved "+new Date(item.approvedAt).toLocaleString();row.append(title,detail);if(permission!=="granted"&&typeof handle?.requestPermission==="function"){const reapprove=makeButton("RE-APPROVE READ ACCESS","drawer-action",async()=>{try{const result=await handle.requestPermission({mode:"read"});folderApprovalStatus.textContent=result==="granted"?"Read access granted for "+item.name+".":"Read access was not granted.";await renderApprovedFolders();}catch(error){folderApprovalStatus.textContent=error.message||"Could not request folder permission.";}});row.append(reapprove);}const remove=makeButton("REMOVE APPROVAL","drawer-action",async()=>{if(!confirm("Remove ORACLE’s saved access handle for "+item.name+"?"))return;await folderAccessStore.remove(item.id);folderApprovalStatus.textContent="ORACLE removed its saved handle. Any browser-level site permission may still be managed in browser site settings.";await renderApprovedFolders();});row.append(remove);folderList.append(row);}}catch(error){folderApprovalStatus.textContent=error.message||"Could not load approved folders.";}};const approveFolderButton=makeButton("APPROVE A FOLDER","drawer-action",async()=>{if(!window.isSecureContext){folderApprovalStatus.textContent="Folder selection requires a secure context such as HTTPS or localhost.";return;}if(typeof window.showDirectoryPicker!=="function"){folderApprovalStatus.textContent="This browser does not support the File System Access directory picker.";return;}try{const handle=await window.showDirectoryPicker({mode:"read"});const saved=await folderAccessStore.save(handle);folderApprovalStatus.textContent="Approved "+saved.name+" for read-only search.";await renderApprovedFolders();}catch(error){folderApprovalStatus.textContent=error.name==="AbortError"?"Folder selection cancelled.":error.message||"Could not approve this folder.";}});mount.append(approveFolderButton,folderApprovalStatus,folderList);renderApprovedFolders();const folderSearchLabel=document.createElement("p");folderSearchLabel.textContent="APPROVED FOLDER SEARCH · search only folders you have explicitly approved.";mount.append(folderSearchLabel);const folderSearchQuery=document.createElement("input");folderSearchQuery.placeholder="Search approved folder filenames and text files";folderSearchQuery.setAttribute("aria-label","Search approved folders");folderSearchQuery.style.cssText=input.style.cssText;mount.append(folderSearchQuery);const folderSearchStatus=document.createElement("p");folderSearchStatus.setAttribute("role","status");folderSearchStatus.setAttribute("aria-live","polite");folderSearchStatus.textContent="Approve a folder above before searching. Searches never request access automatically.";mount.append(folderSearchStatus);const folderSearchOutput=document.createElement("pre");folderSearchOutput.style.cssText=explainOutput.style.cssText;const folderSearchButton=makeButton("SEARCH APPROVED FOLDERS","drawer-action",async()=>{const query=folderSearchQuery.value.trim();if(query.length<2){folderSearchStatus.textContent="Enter at least two characters.";return;}folderSearchStatus.textContent="Searching approved folders locally…";try{const metadata=await folderAccessStore.list();if(!metadata.length){folderSearchStatus.textContent="No folders have been approved yet. Use the Folder Access controls to approve a specific folder.";folderSearchOutput.textContent="";return;}const records=await Promise.all(metadata.map(async item=>({...item,handle:(await folderAccessStore.get(item.id))?.handle}))),result=await searchApprovedFolders(records,query);const lines=result.results.map(item=>item.folderName+"/"+item.path+" · "+item.matchedIn+" · "+item.size+" bytes");if(result.errors.length)lines.push("FOLDER PERMISSION ISSUES",...result.errors.map(item=>item.folderName+": "+item.message));if(result.truncated)lines.push("Search limit reached; narrow the query or folder scope.");folderSearchOutput.textContent=lines.length?lines.join("\n"):"No matching files found.";folderSearchStatus.textContent="Scanned "+result.scannedFiles+" files; found "+result.results.length+" match(es). Text content scanned: "+result.totalTextBytes.toLocaleString()+" bytes.";}catch(error){folderSearchStatus.textContent=error.message||"Approved folder search failed.";folderSearchOutput.textContent="";}});mount.append(folderSearchButton,folderSearchOutput);const knowledgeStore=createKnowledgeStore();const knowledgeLabel=document.createElement("p");knowledgeLabel.textContent="PERSONAL KNOWLEDGE · import saved notes, documents and study records into a local source library.";mount.append(knowledgeLabel);const knowledgeStatus=document.createElement("p");knowledgeStatus.setAttribute("role","status");knowledgeStatus.setAttribute("aria-live","polite");knowledgeStatus.textContent="Knowledge records are stored locally. Imports remain unknown until explicitly verified.";mount.append(knowledgeStatus);const knowledgeOutput=document.createElement("pre");knowledgeOutput.style.cssText=explainOutput.style.cssText;const refreshKnowledgeSummary=async()=>{const [sources,items,chunks,embeddings]=await Promise.all([knowledgeStore.listSources(),knowledgeStore.listItems(),knowledgeStore.listChunks(),knowledgeStore.listEmbeddings()]);const counts={verified:0,inferred:0,unknown:0};items.forEach(item=>counts[item.truthState]=(counts[item.truthState]||0)+1);knowledgeStatus.textContent="Knowledge library: "+sources.length+" source(s) · "+items.length+" item(s) · "+chunks.length+" chunks · "+embeddings.length+" embeddings · Verified "+counts.verified+" · Inferred "+counts.inferred+" · Unknown "+counts.unknown+". No embedding model is installed by default.";knowledgeOutput.textContent=sources.slice(0,20).map(item=>item.sourceType.toUpperCase()+" · "+item.title+" · "+item.origin).join("\n")||"No knowledge sources imported yet.";};const importKnowledgeButton=makeButton("IMPORT SAVED STUDY DATA","drawer-action",async()=>{knowledgeStatus.textContent="Importing local study data…";try{const [docMeta,notes,lessons,mistakes,tasks]=await Promise.all([pdfDocumentStore.list(),api.notes.list(),api.lessons.list(),api.mistakes.list(),api.tasks.list()]),documents=await Promise.all(docMeta.map(item=>pdfDocumentStore.get(item.id)));let documentSources=0,documentChunks=0;for(const doc of documents){if(doc){const imported=await ingestSavedDocument(knowledgeStore,doc);documentSources++;documentChunks+=imported.chunksAdded;}}const study=await ingestStudyRecords(knowledgeStore,{notes,lessons,mistakes,tasks});lastKnowledgeRetrieval=null;await refreshKnowledgeSummary();knowledgeStatus.textContent="Imported "+documentSources+" document(s) and "+study.sourcesAdded+" study record(s), creating "+(documentChunks+study.chunksAdded)+" local chunks. All imported claims remain Unknown until verified.";}catch(error){knowledgeStatus.textContent=error.message||"Could not import study data.";}});const knowledgeUrl=document.createElement("input");knowledgeUrl.type="url";knowledgeUrl.placeholder="https://example.org/resource";knowledgeUrl.setAttribute("aria-label","Knowledge source URL");knowledgeUrl.style.cssText=input.style.cssText;const knowledgeLinkTitle=document.createElement("input");knowledgeLinkTitle.placeholder="Link title (optional)";knowledgeLinkTitle.setAttribute("aria-label","Knowledge link title");knowledgeLinkTitle.style.cssText=input.style.cssText;const addKnowledgeLink=makeButton("SAVE LINK AS SOURCE","drawer-action",async()=>{try{const result=await ingestLink(knowledgeStore,{url:knowledgeUrl.value,title:knowledgeLinkTitle.value});lastKnowledgeRetrieval=null;knowledgeUrl.value="";knowledgeLinkTitle.value="";await refreshKnowledgeSummary();knowledgeStatus.textContent="Saved "+result.source.title+" as an Unknown link source. The page was not fetched.";}catch(error){knowledgeStatus.textContent=error.message||"Could not save this link.";}});mount.append(importKnowledgeButton,knowledgeUrl,knowledgeLinkTitle,addKnowledgeLink,knowledgeOutput);const knowledgeSearchInput=document.createElement("input");knowledgeSearchInput.placeholder="Search your saved knowledge";knowledgeSearchInput.setAttribute("aria-label","Search personal knowledge");knowledgeSearchInput.style.cssText=input.style.cssText;const knowledgeSearchStatus=document.createElement("p");knowledgeSearchStatus.setAttribute("role","status");knowledgeSearchStatus.setAttribute("aria-live","polite");knowledgeSearchStatus.textContent="Local keyword retrieval is ready. No semantic model is loaded.";const knowledgeSearchOutput=document.createElement("pre");knowledgeSearchOutput.style.cssText=explainOutput.style.cssText;let lastKnowledgeRetrieval=null,lastKnowledgeSources=[],lastKnowledgeQuery="";const knowledgeSearchButton=makeButton("SEARCH PERSONAL KNOWLEDGE","drawer-action",async()=>{knowledgeSearchStatus.textContent="Searching local knowledge chunks…";try{const result=await retrieveFromKnowledgeStore(knowledgeStore,knowledgeSearchInput.value,{limit:10}),sources=await knowledgeStore.listSources(),sourceMap=new Map(sources.map(item=>[item.id,item]));lastKnowledgeRetrieval=result;lastKnowledgeSources=sources;lastKnowledgeQuery=knowledgeSearchInput.value.trim();const lines=result.results.map((item,index)=>{const source=sourceMap.get(item.sourceId),locator=item.pageNumber?"p. "+item.pageNumber:item.slideNumber?"Slide "+item.slideNumber:item.sectionName||"",citation=(source?.title||item.sourceId)+(locator?" · "+locator:"");return(index+1)+". "+citation+" · score "+item.score.toFixed(3)+"\n"+item.text+"\nMatched: "+(item.matchedTerms.join(", ")||"semantic overlap only");});knowledgeSearchOutput.textContent=lines.length?lines.join("\n\n"):"No matching saved chunks found. Import a document or study record first.";knowledgeSearchStatus.textContent="Retrieved "+result.results.length+" result(s) from "+result.totalChunks+" chunks using "+result.method+" search. No model was loaded.";}catch(error){lastKnowledgeRetrieval=null;knowledgeSearchStatus.textContent=error.message||"Knowledge search failed.";knowledgeSearchOutput.textContent="";}});const knowledgeAnswerStatus=document.createElement("p");knowledgeAnswerStatus.setAttribute("role","status");knowledgeAnswerStatus.setAttribute("aria-live","polite");knowledgeAnswerStatus.textContent="Answers will contain only excerpts from saved sources.";const knowledgeAnswerOutput=document.createElement("pre");knowledgeAnswerOutput.style.cssText=explainOutput.style.cssText;const knowledgeAnswerButton=makeButton("BUILD ANSWER FROM SAVED SOURCES","drawer-action",async()=>{try{if(!lastKnowledgeRetrieval)throw new Error("Search your saved knowledge first.");if(knowledgeSearchInput.value.trim()!==lastKnowledgeQuery)throw new Error("The query changed. Search again before building an answer.");const [sources,items]=await Promise.all([knowledgeStore.listSources(),knowledgeStore.listItems()]);lastKnowledgeSources=sources;const answer=buildGroundedAnswer(lastKnowledgeQuery,lastKnowledgeRetrieval,{sources,items}),lines=[answer.answer,...answer.statements.map((item,index)=>{const confidence=Number.isFinite(item.confidence)?" · "+Math.round(item.confidence*100)+"%":"",verification=item.truthState==="verified"&&item.verification?" · verified via "+item.verification.method+(item.verification.verifiedAt?" on "+new Date(item.verification.verifiedAt).toLocaleDateString():""):"";return(index+1)+". ["+item.truthState.toUpperCase()+confidence+"] "+item.citation.label+verification+"\n"+item.text+(item.matchedTerms.length?"\nMatched terms: "+item.matchedTerms.join(", "):"");}),"",answer.notice];knowledgeAnswerOutput.textContent=lines.join("\n\n");knowledgeAnswerStatus.textContent=answer.status==="grounded"?"Built "+answer.statements.length+" sourced passage(s) with recorded truth-state labels.":"No supported answer found; no uncited content was generated.";}catch(error){knowledgeAnswerStatus.textContent=error.message||"Could not build a source-grounded answer.";knowledgeAnswerOutput.textContent="";}});mount.append(knowledgeSearchInput,knowledgeSearchButton,knowledgeSearchStatus,knowledgeSearchOutput,knowledgeAnswerButton,knowledgeAnswerStatus,knowledgeAnswerOutput);refreshKnowledgeSummary();mount.append(savedPdfSelect,loadSavedPdfText,showSavedPdfCitations,showSavedPdfBookmarks,showSavedTables,tableSheetSelect,exportCsvButton,exportXlsxButton,deleteSavedPdfText,savedPdfStatus);
 const pdfQuery=document.createElement("input");pdfQuery.placeholder="Find text in pasted PDF text";pdfQuery.setAttribute("aria-label","Search PDF text");pdfQuery.style.cssText=input.style.cssText;mount.append(pdfQuery);
 const pdfSearch=makeButton("SEARCH PDF TEXT","drawer-action",()=>{const text=pdfText.value,term=pdfQuery.value.trim();if(!term)return alert("Enter a search term.");const at=text.toLowerCase().indexOf(term.toLowerCase());alert(at<0?"No match in pasted text.":text.slice(Math.max(0,at-180),Math.min(text.length,at+term.length+260)));});mount.append(pdfSearch);
 const pdfRead=makeButton("READ PASTED TEXT ALOUD","drawer-action",()=>{if(!pdfText.value.trim())return alert("Paste selectable PDF text first.");if(!("speechSynthesis" in window))return alert("Speech is not supported in this browser.");speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(pdfText.value.slice(0,20000));utterance.lang=document.getElementById("voiceLanguage")?.value||"en-IN";utterance.rate=Number(document.getElementById("speechRate")?.value)||1;speechSynthesis.speak(utterance);});mount.append(pdfRead);
 const pdfStop=makeButton("STOP PDF SPEECH","drawer-action",()=>{if("speechSynthesis" in window)speechSynthesis.cancel();});mount.append(pdfStop);
 let currentPdfUrl=null,currentPdfDoc=null,currentPdfRecordId=null,currentPdfName="";
 let extractionCancelled=false;const extractProgress=document.createElement("progress");extractProgress.max=100;extractProgress.value=0;extractProgress.setAttribute("aria-label","PDF text extraction progress");extractProgress.style.cssText="width:100%;height:10px";const extractStatus=document.createElement("p");extractStatus.setAttribute("role","status");extractStatus.setAttribute("aria-live","polite");extractStatus.textContent="Extraction runs in small batches and can be cancelled.";const cancelExtract=makeButton("CANCEL EXTRACTION","drawer-action",()=>{extractionCancelled=true;cancelExtract.disabled=true;extractStatus.textContent="Cancelling after the current page…";});cancelExtract.disabled=true;const extractPdf=makeButton("EXTRACT PDF TEXT","drawer-action",async()=>{if(!currentPdfDoc){extractStatus.textContent="Select a PDF first. Run npm install to prepare the local PDF reader.";return;}extractionCancelled=false;extractPdf.disabled=true;cancelExtract.disabled=false;extractProgress.value=0;extractPdf.textContent="EXTRACTING…";try{const sourceDoc=currentPdfDoc,sourceId=currentPdfRecordId,sourceName=currentPdfName;const result=await extractPdfTextInChunks(sourceDoc,{batchSize:3,shouldCancel:()=>extractionCancelled,onProgress:({pagesExtracted,totalPages,percent})=>{extractProgress.value=percent;extractStatus.textContent="Extracted "+pagesExtracted+" of "+totalPages+" pages ("+percent+"%).";}});if(currentPdfRecordId===sourceId){pdfText.value=result.text;try{await pdfDocumentStore.save({id:sourceId,name:sourceName,text:result.text,pages:result.pages,pageCount:result.totalPages,pagesExtracted:result.pagesExtracted,complete:!result.cancelled});await refreshSavedPdfList();extractStatus.textContent=(result.cancelled?"Extraction cancelled after ":"Extracted all ")+result.pagesExtracted+" of "+result.totalPages+" pages. Saved "+(await pdfDocumentStore.getChunks(sourceId)).length+" page-referenced chunks in IndexedDB.";}catch(storageError){extractStatus.textContent=(result.cancelled?"Partial extraction complete. ":"Extraction complete. ")+(storageError.message||"Text could not be saved to local IndexedDB.")+" The text remains in the editor for this session.";}}}catch(error){extractStatus.textContent=error.message||"Could not extract PDF text.";}finally{extractPdf.disabled=false;cancelExtract.disabled=true;extractPdf.textContent="EXTRACT PDF TEXT";}});mount.append(extractPdf,cancelExtract,extractProgress,extractStatus);
 const goPage=makeButton("GO TO PDF PAGE","drawer-action",()=>{const n=Math.max(1,Number(document.querySelector('[aria-label="PDF page number"]')?.value)||1);if(currentPdfUrl){const frame=mount.querySelector('iframe[title="Local PDF preview"]');if(frame)frame.src=currentPdfUrl+"#page="+n;}});mount.append(goPage);
 pdfInput.addEventListener("change",async()=>{const file=pdfInput.files?.[0];if(!file)return;extractionCancelled=true;currentPdfDoc=null;if(currentPdfUrl)URL.revokeObjectURL(currentPdfUrl);currentPdfUrl=URL.createObjectURL(file);const record=api.pdf.add(file.name,0);currentPdfRecordId=record.id;currentPdfName=file.name;try{await pdfDocumentStore.ensure({id:record.id,name:file.name});}catch{}try{const pdfjs=await loadPdfJs();pdfjs.GlobalWorkerOptions.workerSrc=new URL("../../vendor/pdfjs/pdf.worker.min.mjs",import.meta.url).href;currentPdfDoc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;try{await pdfDocumentStore.save({id:record.id,name:file.name,text:"",pageCount:currentPdfDoc.numPages,pagesExtracted:0,complete:false});}catch{}pdfText.placeholder="PDF loaded: "+currentPdfDoc.numPages+" pages. Select Extract PDF Text to search/read it aloud.";}catch{pdfText.placeholder="PDF viewer is open. PDF.js text extraction could not load; copy selectable text from the browser PDF viewer and paste here."; }const frame=document.createElement("iframe");frame.title="Local PDF preview";frame.src=currentPdfUrl;frame.style.cssText="width:100%;height:360px;border:1px solid #713039;border-radius:8px";mount.append(frame);const page=document.createElement("input");page.type="number";page.min="1";page.max=String(currentPdfDoc?.numPages||record.pageCount||1);page.value=String(record.lastPage||1);page.setAttribute("aria-label","PDF page number");page.style.cssText=input.style.cssText;try{const savedPosition=await pdfDocumentStore.getReadingPosition(record.id);if(savedPosition?.page)page.value=String(savedPosition.page);}catch{}mount.append(page);const bookmark=makeButton("SAVE PAGE BOOKMARK","drawer-action",async()=>{const n=Math.max(1,Number(page.value)||1);api.pdf.setPage(record.id,n);api.pdf.bookmark(record.id,n);try{await pdfDocumentStore.setReadingPosition(record.id,n);await pdfDocumentStore.addBookmark(record.id,n,"Page "+n);savedPdfStatus.textContent="Reading position and bookmark saved for page "+n+".";alert("Page bookmark saved.");}catch(error){alert("The legacy page bookmark was saved, but the IndexedDB reading position could not be saved: "+(error.message||"Storage unavailable."));}});mount.append(bookmark);const ocrPdfPage=makeButton("OCR CURRENT PDF PAGE","drawer-action",async()=>{if(!currentPdfDoc||!currentPdfRecordId){ocrStatus.textContent="Select a PDF first.";return;}const pageNumber=Math.max(1,Math.floor(Number(page.value)||1));if(pageNumber>currentPdfDoc.numPages){ocrStatus.textContent="Enter a page between 1 and "+currentPdfDoc.numPages+".";return;}let canvas=null;try{ocrStatus.textContent="Rendering PDF page "+pageNumber+" for OCR…";const pdfPage=await currentPdfDoc.getPage(pageNumber),baseViewport=pdfPage.getViewport({scale:1}),scale=Math.min(1.5,Math.sqrt(8000000/(baseViewport.width*baseViewport.height))),viewport=pdfPage.getViewport({scale});canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const context=canvas.getContext("2d",{willReadFrequently:true});await pdfPage.render({canvasContext:context,viewport}).promise;await runLocalOcr(canvas,{sourceName:currentPdfName,pageNumber});}catch(error){ocrStatus.textContent=error.message||"Could not render the selected PDF page for OCR.";}finally{if(canvas){canvas.width=0;canvas.height=0;}}});mount.append(ocrPdfPage);});
 refreshSavedPdfList();

}
function pollStudyReminders(){const api=window.ULTRON?.study;if(!api)return;for(const reminder of api.reminders.due()){api.reminders.markNotified(reminder.id);if("Notification" in window&&Notification.permission==="granted"){try{new Notification("ORACLE reminder",{body:reminder.title})}catch{}}if(typeof window.say==="function")window.say("Reminder: "+reminder.title);}}
if(!window.__oracleReminderPoll)window.__oracleReminderPoll=setInterval(pollStudyReminders,15000);
window.addEventListener("ultron:ready",()=>{mountStudyHub();mountPrivacy();});setTimeout(()=>{mountStudyHub();mountPrivacy();},0);
