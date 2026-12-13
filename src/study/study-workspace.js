/** Local-first structured study workspace. No sync or background network activity. */
import { createDocumentStore } from "./document-store.js";
import { parseDelimitedText } from "./document-table-store.js";
import { createCsvExports } from "./spreadsheet-export.js";
const BACKUP_VERSION=2;
const KEYS=["tasks","notes","timetable","reminders","exams","flashcards","mistakes","lessons","quizResults","studySessions","pdfLibrary"];
const TIMETABLE_CSV_LIMIT=200;
const copy=x=>JSON.parse(JSON.stringify(x)), makeId=()=>"sw-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
const clean=x=>typeof x==="string"?x.trim().slice(0,2000):"";
const time=x=>{if(x===null||x===undefined||x==="")return null;const n=x instanceof Date?x.getTime():new Date(x).getTime();return Number.isFinite(n)?n:null;};
export function createStudyWorkspace({storage=globalThis.localStorage,now=()=>Date.now(),prefix="oracle_study_",documentStore=createDocumentStore()}={}){
 if(!documentStore||typeof documentStore.save!=="function"||typeof documentStore.get!=="function"||typeof documentStore.list!=="function"||typeof documentStore.remove!=="function"||typeof documentStore.getChunks!=="function")throw TypeError("A compatible local document store is required.");
 const read=k=>{try{const x=JSON.parse(storage?.getItem(prefix+k)||"[]");return Array.isArray(x)?x:[]}catch{return[]}};
 const write=(k,v)=>{try{storage?.setItem(prefix+k,JSON.stringify(v));return true}catch{return false}};
 const list=k=>copy(read(k));
 const add=(k,v)=>{const x={id:makeId(),createdAt:now(),...v},a=read(k);a.push(x);if(!write(k,a))throw Error("Local storage unavailable or full.");return copy(x)};
 const update=(k,id,p)=>{const a=read(k),i=a.findIndex(x=>x.id===id);if(i<0)return null;a[i]={...a[i],...p,id,updatedAt:now()};write(k,a);return copy(a[i])};
 const remove=(k,id)=>{const a=read(k),b=a.filter(x=>x.id!==id);return b.length===a.length?false:write(k,b)};
 const title=x=>{const v=clean(x);if(!v)throw TypeError("A title is required.");return v};
 const tasks=Object.freeze({list:()=>list("tasks"),add:(t,o={})=>add("tasks",{title:title(t),priority:["low","medium","high"].includes(o.priority)?o.priority:"medium",dueAt:o.dueAt?time(o.dueAt):null,done:false}),update:(id,p={})=>update("tasks",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.priority?{priority:p.priority}:{}),...(p.dueAt!==undefined?{dueAt:p.dueAt?time(p.dueAt):null}:{}),...(p.done!==undefined?{done:!!p.done}: {})}),complete:id=>update("tasks",id,{done:true,completedAt:now()}),remove:id=>remove("tasks",id)});
 const notes=Object.freeze({list:()=>list("notes"),add:(t,b="",tags=[])=>add("notes",{title:title(t),body:clean(b),tags:Array.isArray(tags)?tags.map(clean).filter(Boolean).slice(0,20):[]}),update:(id,p={})=>update("notes",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.body!==undefined?{body:clean(p.body)}:{}),...(p.tags!==undefined?{tags:Array.isArray(p.tags)?p.tags.map(clean).filter(Boolean).slice(0,20):[]}: {})}),remove:id=>remove("notes",id)});
 const timetable=Object.freeze({list:()=>list("timetable"),add:(t,start,end=null)=>{const at=time(start);if(at===null)throw TypeError("Valid class time required.");return add("timetable",{title:title(t),startsAt:at,endsAt:time(end)});},update:(id,p={})=>update("timetable",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.startsAt!==undefined?{startsAt:time(p.startsAt)}:{}),...(p.endsAt!==undefined?{endsAt:time(p.endsAt)}:{})}),remove:id=>remove("timetable",id),next:()=>list("timetable").filter(x=>x.startsAt>=now()).sort((a,b)=>a.startsAt-b.startsAt)[0]||null});
 const normalizeQuietHours=q=>{const start=Math.max(0,Math.min(23,Math.floor(Number(q?.startHour??22)||0)));const end=Math.max(0,Math.min(23,Math.floor(Number(q?.endHour??7)||0)));return{enabled:Boolean(q?.enabled),startHour:Number.isFinite(start)?start:22,endHour:Number.isFinite(end)?end:7}};
 const getQuietHours=()=>normalizeQuietHours(settings.get().quietHours);
 const isQuietTime=(at=now())=>{const q=getQuietHours();if(!q.enabled||q.startHour===q.endHour)return false;const hour=new Date(at).getHours();return q.startHour<q.endHour?hour>=q.startHour&&hour<q.endHour:hour>=q.startHour||hour<q.endHour};
 const reminders=Object.freeze({list:()=>list("reminders"),add:(t,at,repeat="none")=>{const n=time(at);if(n===null)throw TypeError("Valid reminder time required.");return add("reminders",{title:title(t),at:n,repeat:["daily","weekly"].includes(repeat)?repeat:"none",snoozedUntil:null});},update:(id,p={})=>update("reminders",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.at!==undefined?{at:time(p.at),notifiedAt:null,snoozedUntil:null}:{}),...(p.repeat?{repeat:["daily","weekly"].includes(p.repeat)?p.repeat:"none",notifiedAt:null}:{})}),snooze:(id,m=10)=>update("reminders",id,{notifiedAt:null,snoozedUntil:now()+Math.max(1,Math.min(1440,Number(m)||10))*60000}),getQuietHours,setQuietHours:(q={})=>settings.set({quietHours:normalizeQuietHours({...getQuietHours(),...q})}).quietHours,isQuietTime,due:({ignoreQuietHours=false}={})=>!ignoreQuietHours&&isQuietTime(now())?[]:list("reminders").filter(x=>!x.notifiedAt&&(x.snoozedUntil||x.at)<=now()),markNotified:id=>{const x=list("reminders").find(v=>v.id===id);if(!x)return null;const interval=x.repeat==="daily"?86400000:x.repeat==="weekly"?7*86400000:0;return update("reminders",id,{notifiedAt:interval?null:now(),snoozedUntil:null,...(interval?{at:Math.max(now(),x.at)+interval}:{})});},remove:id=>remove("reminders",id)});
 const exams=Object.freeze({list:()=>list("exams"),add:(t,d)=>{const n=time(d);if(n===null)throw TypeError("Valid exam date required.");return add("exams",{title:title(t),date:n});},countdown:id=>{const x=list("exams").find(v=>v.id===id);return x?Math.ceil((x.date-now())/86400000):null},remove:id=>remove("exams",id)});
 const flashcards=Object.freeze({list:()=>list("flashcards"),add:(f,b,topic="General")=>add("flashcards",{front:title(f),back:title(b),topic:clean(topic)||"General",dueAt:now(),intervalDays:0,reviews:0}),review:(id,q)=>{const x=list("flashcards").find(v=>v.id===id);if(!x)return null;const n=Math.max(0,Math.min(5,Number(q)||0)),d=n<3?1:x.intervalDays===0?1:x.intervalDays===1?3:x.intervalDays*2;return update("flashcards",id,{intervalDays:d,dueAt:now()+d*86400000,reviews:x.reviews+1,lastQuality:n})},due:()=>list("flashcards").filter(x=>x.dueAt<=now()),remove:id=>remove("flashcards",id)});
 const mistakes=Object.freeze({list:()=>list("mistakes"),add:(q,a,topic="General")=>add("mistakes",{question:title(q),correctAnswer:clean(a),topic:clean(topic)||"General",reviewed:false}),markReviewed:id=>update("mistakes",id,{reviewed:true,lastReviewedAt:now()}),remove:id=>remove("mistakes",id)});
 const lessons=Object.freeze({list:()=>list("lessons"),add:(t,c="")=>add("lessons",{title:title(t),content:clean(c),parts:[]}),update:(id,p={})=>update("lessons",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.content!==undefined?{content:clean(p.content)}:{})}),remove:id=>remove("lessons",id)});
 const quiz=Object.freeze({record:(topic,score,total)=>{const s=Number(score),n=Number(total);if(!Number.isFinite(s)||!Number.isFinite(n)||n<=0||s<0||s>n)throw TypeError("Invalid quiz score.");return add("quizResults",{topic:title(topic),score:s,total:n,percent:Math.round(s/n*100)})},history:()=>list("quizResults")});
 const sessions=Object.freeze({start:(subject,at=now())=>add("studySessions",{subject:title(subject),startedAt:time(at),endedAt:null}),stop:id=>{const x=list("studySessions").find(v=>v.id===id);return x?update("studySessions",id,{endedAt:now(),durationMinutes:Math.max(0,Math.round((now()-x.startedAt)/60000))}):null},list:()=>list("studySessions")});
 const pdf=Object.freeze({list:()=>list("pdfLibrary"),add:(name,pages=0,source={})=>{const fileSize=Math.max(0,Math.floor(Number(source.fileSize)||0)),lastModified=Math.max(0,Math.floor(Number(source.lastModified)||0)),fileName=title(name).toLowerCase();const existing=fileSize>0&&lastModified>0?list("pdfLibrary").find(item=>item.fileName===fileName&&item.fileSize===fileSize&&item.lastModified===lastModified):null;if(existing)return existing;return add("pdfLibrary",{name:title(name),pageCount:Math.max(0,Math.floor(Number(pages)||0)),lastPage:1,bookmarks:[],fileName,fileSize,lastModified,storageMode:"local-file-required"});},resume:id=>{const x=list("pdfLibrary").find(v=>v.id===id);return x?update("pdfLibrary",id,{lastOpenedAt:now()}):null},setPage:(id,p)=>{const x=list("pdfLibrary").find(v=>v.id===id);return x?update("pdfLibrary",id,{lastPage:Math.max(1,Math.min(x.pageCount||Infinity,Math.floor(Number(p)||1)))}):null},bookmark:(id,p)=>{const x=list("pdfLibrary").find(v=>v.id===id);if(!x)return null;return update("pdfLibrary",id,{bookmarks:[...new Set([...x.bookmarks,Math.max(1,Math.floor(Number(p)||1))])].sort((a,b)=>a-b)})},remove:id=>remove("pdfLibrary",id)});
 const settings=Object.freeze({get:()=>{try{return JSON.parse(storage?.getItem(prefix+"settings")||"{}")}catch{return{}}},set:p=>{const x={...settings.get(),...p};write("settings",x);return copy(x)}});
 const search=q=>{const s=clean(q).toLowerCase();return s?KEYS.flatMap(k=>list(k).filter(x=>JSON.stringify(x).toLowerCase().includes(s)).map(item=>({collection:k,item}))).slice(0,100):[]};
 const dailySummary=(day=new Date(now()).toISOString().slice(0,10))=>{const a=time(day+"T00:00:00"),b=a+86400000,done=tasks.list().filter(x=>x.done&&x.completedAt>=a&&x.completedAt<b).length,ss=sessions.list().filter(x=>x.startedAt>=a&&x.startedAt<b),mins=ss.reduce((n,x)=>n+(x.durationMinutes||0),0),qs=quiz.history().filter(x=>x.createdAt>=a&&x.createdAt<b);return{day,completedTasks:done,studyMinutes:mins,quizCount:qs.length,averageQuizPercent:qs.length?Math.round(qs.reduce((n,x)=>n+x.percent,0)/qs.length):null}};
 const weeklyAnalytics=()=>{const since=now()-7*86400000,ss=sessions.list().filter(x=>x.startedAt>=since),bySubject={};ss.forEach(x=>bySubject[x.subject]=(bySubject[x.subject]||0)+(x.durationMinutes||0));const qs=quiz.history().filter(x=>x.createdAt>=since);return{studyMinutes:Object.values(bySubject).reduce((a,b)=>a+b,0),sessions:ss.length,bySubject,quizCount:qs.length,weakTopics:qs.filter(x=>x.percent<60).map(x=>x.topic)}};
 const planner=Object.freeze({
  create:(examId,topics)=>{const exam=list("exams").find(x=>x.id===examId);if(!exam)throw TypeError("Exam not found.");if(!Array.isArray(topics)||!topics.length)throw TypeError("Add at least one topic.");const cleanTopics=topics.map(title);const days=Math.max(1,Math.ceil((exam.date-now())/86400000));const planId=makeId();return cleanTopics.map((topic,i)=>{const dueAt=now()+Math.min(days-1,Math.floor(i*days/cleanTopics.length))*86400000;return add("tasks",{title:"Revise: "+topic,priority:"high",dueAt,done:false,planId,examId});});},
  list:()=>list("tasks").filter(x=>x.planId)
 });
 const revision=Object.freeze({
  schedule:(topic,start=now())=>{const base=time(start);if(base===null)throw TypeError("Valid revision start date required.");return [1,3,7].map(day=>add("tasks",{title:"Revision "+day+" day: "+title(topic),priority:"medium",dueAt:base+day*86400000,done:false,revisionDay:day}));}
 });
 const studyStreak=()=>{
  const dayStart=ms=>Math.floor(ms/86400000)*86400000;
  const days=new Set();
  for(const t of list("tasks"))if(t.done&&Number.isFinite(t.completedAt))days.add(dayStart(t.completedAt));
  for(const s of list("studySessions"))if(Number.isFinite(s.startedAt))days.add(dayStart(s.startedAt));
  for(const q of list("quizResults"))if(Number.isFinite(q.createdAt))days.add(dayStart(q.createdAt));
  const sorted=[...days].sort((a,b)=>a-b);
  let longest=0,run=0;
  for(let i=0;i<sorted.length;i++){
   run=i>0&&sorted[i]-sorted[i-1]===86400000?run+1:1;
   if(run>longest)longest=run;
  }
  const today=dayStart(now());
  let anchor=days.has(today)?today:days.has(today-86400000)?today-86400000:null;
  let current=0;
  while(anchor!==null&&days.has(anchor)){current++;anchor-=86400000;}
  return{currentStreakDays:current,longestStreakDays:longest,totalActiveDays:sorted.length,activeToday:days.has(today),lastActiveDay:sorted.length?new Date(sorted.at(-1)).toISOString().slice(0,10):null};
 };
 const importTimetableCsv=csvText=>{
  if(typeof csvText!=="string"||!csvText.trim())throw TypeError("Timetable CSV text is empty.");
  const rows=parseDelimitedText(csvText,",").filter(r=>r.some(cell=>clean(cell)!==""));
  if(!rows.length)throw TypeError("Timetable CSV contains no class rows.");
  const firstTitle=clean(rows[0][0]).toLowerCase(),firstWhen=clean(rows[0][1]).toLowerCase();
  const dataRows=/^(title|class|subject|course|name)$/.test(firstTitle)&&/^(start|starts_at|startsat|when|date|time|datetime)$/.test(firstWhen)?rows.slice(1):rows;
  if(!dataRows.length)throw TypeError("Timetable CSV contains no class rows.");
  if(dataRows.length>TIMETABLE_CSV_LIMIT)throw RangeError("Timetable CSV import is limited to "+TIMETABLE_CSV_LIMIT+" classes.");
  const parsed=dataRows.map((row,idx)=>{
   const classTitle=title(row[0]);
   const startAt=time(clean(row[1]));
   if(startAt===null)throw TypeError("Invalid start date/time in timetable CSV row "+(idx+1)+".");
   const endRaw=clean(row[2]);
   const endAt=endRaw?time(endRaw):null;
   if(endRaw&&(endAt===null||endAt<startAt))throw TypeError("Invalid end date/time in timetable CSV row "+(idx+1)+".");
   return{title:classTitle,startsAt:startAt,endsAt:endAt};
  });
  const added=parsed.map(item=>timetable.add(item.title,item.startsAt,item.endsAt));
  return{importedCount:added.length,classes:added};
 };
 const exportAnalyticsCsv=()=>{
  const summary=dailySummary(),week=weeklyAnalytics(),streak=studyStreak();
  const rows=[
   ["RecordType","Date","SubjectOrTopic","TitleOrDetail","DurationMinutes","ScorePercent","Status"],
   ["DAILY_SUMMARY",summary.day,"All","Daily study summary",String(summary.studyMinutes),summary.averageQuizPercent===null?"":String(summary.averageQuizPercent),summary.completedTasks+" completed task(s)"],
   ["WEEKLY_ANALYTICS",summary.day,"All",week.sessions+" session(s) · "+week.quizCount+" quiz(zes)",String(week.studyMinutes),"",week.weakTopics.length?"Weak: "+week.weakTopics.join("; "):"No weak topics"],
   ["STREAK",streak.lastActiveDay||summary.day,"All","Longest "+streak.longestStreakDays+" day(s) · Total "+streak.totalActiveDays+" active day(s)",String(streak.currentStreakDays),"",streak.activeToday?"Active today":"Pending today"]
  ];
  for(const s of list("studySessions"))rows.push(["SESSION",Number.isFinite(s.startedAt)?new Date(s.startedAt).toISOString().slice(0,10):"",s.subject||"General",s.endedAt?"Completed":"In progress",String(s.durationMinutes||0),"",s.endedAt?"done":"active"]);
  for(const q of list("quizResults"))rows.push(["QUIZ",Number.isFinite(q.createdAt)?new Date(q.createdAt).toISOString().slice(0,10):"",q.topic||"General",q.score+"/"+q.total,"",String(q.percent),"recorded"]);
  for(const t of list("tasks"))if(t.done)rows.push(["TASK",Number.isFinite(t.completedAt)?new Date(t.completedAt).toISOString().slice(0,10):"",t.priority||"medium",t.title||"Task","","","completed"]);
  return createCsvExports([{sheetName:"study-analytics",rows}])[0].content;
 };
 const normalizeBackupItem=(k,item)=>{
  if(!item||typeof item!=="object"||Array.isArray(item))throw TypeError("Invalid backup collection: "+k);
  const out=copy(item);
  if(k==="tasks"){
   out.priority=["low","medium","high"].includes(out.priority)?out.priority:"medium";
   out.done=!!out.done;
  }else if(k==="notes"){
   out.tags=Array.isArray(out.tags)?out.tags.map(clean).filter(Boolean).slice(0,20):[];
  }else if(k==="flashcards"){
   out.topic=clean(out.topic)||"General";
   out.intervalDays=Number.isFinite(Number(out.intervalDays))?Math.max(0,Number(out.intervalDays)):0;
   out.reviews=Number.isFinite(Number(out.reviews))?Math.max(0,Number(out.reviews)):0;
  }else if(k==="quizResults"&&!Number.isFinite(Number(out.percent))&&Number(out.total)>0){
   out.percent=Math.round((Number(out.score)||0)/Number(out.total)*100);
  }
  return out;
 };
 const migrateBackup=d=>{
  const parsed=typeof d==="string"?JSON.parse(d):d;
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw TypeError("Unsupported study backup.");
  const version=parsed.version;
  if(version!==undefined&&version!==1&&version!==BACKUP_VERSION)throw TypeError("Unsupported study backup version: "+version);
  const unversionedRoot=version===undefined&&!parsed.collections&&KEYS.some(k=>k in parsed)?parsed:null;
  const rawCollections=parsed.collections||(unversionedRoot??null);
  if(!rawCollections||typeof rawCollections!=="object"||Array.isArray(rawCollections))throw TypeError("Unsupported study backup.");
  const collections={};
  for(const k of KEYS){
   const arr=rawCollections[k]??[];
   if(!Array.isArray(arr)||arr.length>10000)throw TypeError("Invalid backup collection: "+k);
   collections[k]=arr.map(item=>normalizeBackupItem(k,item));
  }
  const rawSettings=parsed.settings&&typeof parsed.settings==="object"&&!Array.isArray(parsed.settings)?copy(parsed.settings):{};
  return{version:BACKUP_VERSION,migratedFrom:version===undefined?0:version,createdAt:Number.isFinite(parsed.createdAt)?parsed.createdAt:now(),collections,settings:rawSettings};
 };
 let preRestoreSnapshotCache=null;
 let lastMigrationCache=null;
 const backup=()=>JSON.stringify({version:BACKUP_VERSION,createdAt:now(),collections:Object.fromEntries(KEYS.map(k=>[k,list(k)])),settings:settings.get()});
 const markBackupDone=()=>settings.set({lastBackupAt:now()});
 const backupReminderDue=(days=30)=>{const last=settings.get().lastBackupAt;return !Number.isFinite(last)||now()-last>=Math.max(1,Number(days)||30)*86400000;};
 const restore=d=>{
  const safetyBackup=backup();
  const migrated=migrateBackup(d);
  const previousCollections=Object.fromEntries(KEYS.map(k=>[k,read(k)]));
  const previousSettings=settings.get();
  for(const k of KEYS){
   let ok=false;
   try{ok=write(k,migrated.collections[k]);}catch{ok=false;}
   if(!ok){
    for(const rollbackKey of KEYS){try{write(rollbackKey,previousCollections[rollbackKey]);}catch{}}
    try{write("settings",previousSettings);}catch{}
    throw Error("Could not restore "+k);
   }
  }
  preRestoreSnapshotCache=safetyBackup;
  lastMigrationCache={version:migrated.version,migratedFrom:migrated.migratedFrom,restoredAt:now()};
  if(!write("settings",{...migrated.settings,lastPreRestoreBackup:safetyBackup})){
   write("settings",migrated.settings);
  }
  return true;
 };
 const lastPreRestoreBackup=()=>preRestoreSnapshotCache??settings.get().lastPreRestoreBackup??null;
 const lastMigrationReport=()=>lastMigrationCache?copy(lastMigrationCache):null;
 const focusPlan=(focus=25,brk=5)=>({focusMinutes:Math.max(5,Math.min(90,Number(focus)||25)),breakMinutes:Math.max(1,Math.min(30,Number(brk)||5)),cycles:4});
 const dataStatus=()=>({localOnly:true,collections:KEYS.length,storageAvailable:!!storage,collectionsWithData:KEYS.filter(k=>list(k).length>0)});
 return Object.freeze({tasks,notes,timetable,reminders,exams,flashcards,mistakes,lessons,quiz,sessions,pdf,documents:documentStore,settings,search,dailySummary,weeklyAnalytics,studyStreak,importTimetableCsv,exportAnalyticsCsv,planner,revision,backup,restore,migrateBackup,lastPreRestoreBackup,lastMigrationReport,markBackupDone,backupReminderDue,focusPlan,dataStatus});
}