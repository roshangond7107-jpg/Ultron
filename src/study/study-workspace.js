/** Local-first structured study workspace. No sync or background network activity. */
const KEYS=["tasks","notes","timetable","reminders","exams","flashcards","mistakes","lessons","quizResults","studySessions","focusSessions","pdfLibrary"];
const copy=x=>JSON.parse(JSON.stringify(x)), makeId=()=>"sw-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
const clean=x=>typeof x==="string"?x.trim().slice(0,2000):"";
const time=x=>{if(x===null||x===undefined||x==="")return null;const n=x instanceof Date?x.getTime():new Date(x).getTime();return Number.isFinite(n)?n:null;};
export function createStudyWorkspace({storage=globalThis.localStorage,now=()=>Date.now(),prefix="oracle_study_"}={}){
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
 const reminders=Object.freeze({list:()=>list("reminders"),quietHours:()=>{const value=settings.get().quietHours;return value&&typeof value==="object"?{enabled:!!value.enabled,start:value.start||"22:00",end:value.end||"07:00"}:{enabled:false,start:"22:00",end:"07:00"};},setQuietHours:({enabled=false,start="22:00",end="07:00"}={})=>{const valid=value=>{if(typeof value!=="string"||!/^[0-9]{2}:[0-9]{2}$/.test(value))return false;const hour=Number(value.slice(0,2)),minute=Number(value.slice(3));return hour<=23&&minute<=59;};if(!valid(start)||!valid(end))throw TypeError("Quiet hours must use HH:MM 24-hour time.");if(enabled&&start===end)throw TypeError("Quiet hours start and end must be different.");return settings.set({quietHours:{enabled:!!enabled,start,end}}).quietHours;},add:(t,at,repeat="none")=>{const n=time(at);if(n===null)throw TypeError("Valid reminder time required.");return add("reminders",{title:title(t),at:n,repeat:["daily","weekly"].includes(repeat)?repeat:"none",snoozedUntil:null});},update:(id,p={})=>update("reminders",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.at!==undefined?{at:time(p.at),notifiedAt:null,snoozedUntil:null}:{}),...(p.repeat?{repeat:["daily","weekly"].includes(p.repeat)?p.repeat:"none",notifiedAt:null}:{})}),snooze:(id,m=10)=>update("reminders",id,{notifiedAt:null,snoozedUntil:now()+Math.max(1,Math.min(1440,Number(m)||10))*60000}),due:()=>{const quiet=reminders.quietHours();if(quiet.enabled){const date=new Date(now()),minute=date.getHours()*60+date.getMinutes(),toMinutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3)),start=toMinutes(quiet.start),end=toMinutes(quiet.end),inside=start<end?minute>=start&&minute<end:minute>=start||minute<end;if(inside)return[];}return list("reminders").filter(x=>!x.notifiedAt&&(x.snoozedUntil||x.at)<=now());},markNotified:id=>{const x=list("reminders").find(v=>v.id===id);if(!x)return null;const interval=x.repeat==="daily"?86400000:x.repeat==="weekly"?7*86400000:0;return update("reminders",id,{notifiedAt:interval?null:now(),snoozedUntil:null,...(interval?{at:Math.max(now(),x.at)+interval}:{})});},remove:id=>remove("reminders",id)});
 const exams=Object.freeze({list:()=>list("exams"),add:(t,d)=>{const n=time(d);if(n===null)throw TypeError("Valid exam date required.");return add("exams",{title:title(t),date:n});},countdown:id=>{const x=list("exams").find(v=>v.id===id);return x?Math.ceil((x.date-now())/86400000):null},remove:id=>remove("exams",id)});
 const migrateFlashcard=card=>{
  const easeFactor=Number.isFinite(card.easeFactor)?Math.max(1.3,card.easeFactor):2.5;
  const repetitions=Number.isInteger(card.repetitions)?Math.max(0,card.repetitions):Math.min(2,Math.max(0,Number(card.reviews)||0));
  return {...card,easeFactor,repetitions,algorithmVersion:2};
 };
 const flashcards=Object.freeze({
  list:()=>{
   const cards=read("flashcards");
   let changed=false;
   const migrated=cards.map(card=>{
    if(Number.isFinite(card.easeFactor)&&Number.isInteger(card.repetitions)&&card.algorithmVersion===2)return card;
    changed=true;return migrateFlashcard(card);
   });
   if(changed)write("flashcards",migrated);
   return copy(migrated);
  },
  add:(f,b,topic="General")=>add("flashcards",{front:title(f),back:title(b),topic:clean(topic)||"General",dueAt:now(),intervalDays:0,reviews:0,easeFactor:2.5,repetitions:0,algorithmVersion:2}),
  review:(id,q)=>{
   const x=flashcards.list().find(v=>v.id===id);if(!x)return null;
   const raw=Number(q),quality=Number.isFinite(raw)?Math.max(0,Math.min(5,Math.round(raw))):0;
   const delta=5-quality;
   const easeFactor=Math.max(1.3,x.easeFactor+(0.1-delta*(0.08+delta*0.02)));
   const repetitions=quality<3?0:x.repetitions+1;
   const intervalDays=quality<3?1:repetitions===1?1:repetitions===2?6:Math.max(1,Math.round(x.intervalDays*easeFactor));
   return update("flashcards",id,{easeFactor,repetitions,intervalDays,dueAt:now()+intervalDays*86400000,reviews:(x.reviews||0)+1,lastQuality:quality,algorithmVersion:2});
  },
  due:()=>flashcards.list().filter(x=>x.dueAt<=now()),
  fromNote:noteId=>{
   const note=notes.list().find(item=>item.id===noteId);if(!note)return[];
   const lines=String(note.body||"").split(/\r?\n+/).map(line=>line.trim().replace(/^[-*•]\s*/,"")).filter(Boolean);
   const pairs=[];
   for(const line of lines){
    let match=line.match(/^(?:Q|Question)\s*:\s*(.+?)\s*(?:\||->|—)\s*(?:A|Answer)\s*:\s*(.+)$/i);
    if(match){pairs.push([match[1].trim(),match[2].trim()]);continue;}
    match=line.match(/^(.{2,100}?)\s*(?:—|->|:)\s*(.{3,})$/);
    if(match){pairs.push([match[1].trim(),match[2].trim()]);continue;}
    if(line.length>=25)pairs.push(["Recall: "+note.title+" · point "+(pairs.length+1),line]);
   }
   const topic=note.tags?.[0]||"General";
   return pairs.slice(0,20).map(([front,back])=>flashcards.add(front,back,topic));
  },
  fromPdfSelection:(front,selectedText,source={})=>{
   const back=String(selectedText??"").trim().slice(0,2000);
   if(back.length<8)throw TypeError("Select at least 8 characters of PDF text.");
   const documentId=clean(source.documentId).slice(0,160)||null;
   const documentName=clean(source.documentName)||"PDF selection";
   const rawPage=Number(source.pageNumber),sourcePage=Number.isInteger(rawPage)&&rawPage>0?rawPage:null;
   const topic=documentName+(sourcePage?" · p. "+sourcePage:"");
   return add("flashcards",{front:title(front),back,topic,dueAt:now(),intervalDays:0,reviews:0,easeFactor:2.5,repetitions:0,algorithmVersion:2,sourceType:"pdf-selection",sourceDocumentId:documentId,sourceDocumentName:documentName,sourcePage});
  },
  remove:id=>remove("flashcards",id)
 });
 const mistakes=Object.freeze({
  list:()=>list("mistakes"),
  add:(q,a,topic="General")=>add("mistakes",{question:title(q),correctAnswer:clean(a),topic:clean(topic)||"General",reviewed:false}),
  markReviewed:id=>update("mistakes",id,{reviewed:true,lastReviewedAt:now()}),
  relatedFlashcards:id=>{
   const mistake=list("mistakes").find(item=>item.id===id);if(!mistake)return[];
   return flashcards.list().filter(card=>card.sourceMistakeId===id||card.topic.toLowerCase()===mistake.topic.toLowerCase());
  },
  createFlashcard:id=>{
   const mistake=list("mistakes").find(item=>item.id===id);if(!mistake)return null;
   const existing=flashcards.list().find(card=>card.sourceMistakeId===id);
   if(existing)return existing;
   return add("flashcards",{front:mistake.question,back:mistake.correctAnswer||"Review this concept and add the correct answer.",topic:mistake.topic,dueAt:now(),intervalDays:0,reviews:0,easeFactor:2.5,repetitions:0,algorithmVersion:2,sourceMistakeId:id});
  },
  remove:id=>remove("mistakes",id)
 });
 const lessons=Object.freeze({list:()=>list("lessons"),add:(t,c="")=>add("lessons",{title:title(t),content:clean(c),parts:[]}),update:(id,p={})=>update("lessons",id,{...(p.title!==undefined?{title:title(p.title)}:{}),...(p.content!==undefined?{content:clean(p.content)}:{})}),remove:id=>remove("lessons",id)});
 const quiz=Object.freeze({
  record:(topic,score,total)=>{const s=Number(score),n=Number(total);if(!Number.isFinite(s)||!Number.isFinite(n)||n<=0||s<0||s>n)throw TypeError("Invalid quiz score.");return add("quizResults",{topic:title(topic),score:s,total:n,percent:Math.round(s/n*100)})},
  history:()=>list("quizResults"),
  generateFromNote:(noteId,limit=10)=>{
   const note=notes.list().find(item=>item.id===noteId);if(!note)return[];
   const facts=[];
   const lines=String(note.body||"").split(/\r?\n+/).map(line=>line.trim().replace(/^[-*•]\s*/,"")).filter(Boolean);
   for(const line of lines){
    let match=line.match(/^(?:Q|Question)\s*:\s*(.+?)\s*(?:\||->|—)\s*(?:A|Answer)\s*:\s*(.+)$/i);
    if(match){facts.push({question:match[1].trim(),answer:match[2].trim()});continue;}
    match=line.match(/^(.{2,100}?)\s*(?:—|->|:)\s*(.{3,})$/);
    if(match){facts.push({question:"What is "+match[1].trim()+"?",answer:match[2].trim()});continue;}
    if(line.length>=25)facts.push({question:"According to "+note.title+", what is point "+(facts.length+1)+"?",answer:line});
   }
   const max=Math.max(1,Math.min(20,Math.floor(Number(limit)||10)));
   return facts.slice(0,max).map((item,index)=>({...item,topic:note.tags?.[0]||note.title,sourceNoteId:note.id,number:index+1}));
  }
 });
 const sessions=Object.freeze({start:(subject,at=now())=>add("studySessions",{subject:title(subject),startedAt:time(at),endedAt:null}),stop:id=>{const x=list("studySessions").find(v=>v.id===id);return x?update("studySessions",id,{endedAt:now(),durationMinutes:Math.max(0,Math.round((now()-x.startedAt)/60000))}):null},list:()=>list("studySessions")});
 const focusSessions=Object.freeze({
  record:(minutes=25,completedAt=now(),subject="Study")=>{const duration=Math.floor(Number(minutes)),at=time(completedAt);if(!Number.isFinite(duration)||duration<1||duration>180)throw TypeError("Focus duration must be between 1 and 180 minutes.");if(at===null)throw TypeError("A valid completion time is required.");const d=new Date(at),day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");return add("focusSessions",{minutes:duration,subject:title(subject||"Study"),completedAt:at,day});},
  list:()=>list("focusSessions").sort((a,b)=>b.completedAt-a.completedAt),
  stats:()=>{const all=list("focusSessions"),today=(()=>{const d=new Date(now());return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");})(),days=new Set(all.map(x=>x.day||(()=>{const d=new Date(x.completedAt);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");})()));let streak=0,cursor=new Date(now());if(!days.has(today))cursor.setDate(cursor.getDate()-1);while(days.has([cursor.getFullYear(),String(cursor.getMonth()+1).padStart(2,"0"),String(cursor.getDate()).padStart(2,"0")].join("-"))){streak++;cursor.setDate(cursor.getDate()-1);}const week=all.filter(x=>x.completedAt>=now()-7*86400000);return{totalSessions:all.length,totalMinutes:all.reduce((sum,x)=>sum+x.minutes,0),todaySessions:all.filter(x=>(x.day||"")===today).length,streakDays:streak,weekSessions:week.length,weekMinutes:week.reduce((sum,x)=>sum+x.minutes,0)};}
 });
 const pdf=Object.freeze({list:()=>list("pdfLibrary"),add:(name,pages=0)=>add("pdfLibrary",{name:title(name),pageCount:Math.max(0,Math.floor(Number(pages)||0)),lastPage:1,bookmarks:[],storageMode:"local-file-required"}),resume:id=>{const x=list("pdfLibrary").find(v=>v.id===id);return x?update("pdfLibrary",id,{lastOpenedAt:now()}):null},setPage:(id,p)=>{const x=list("pdfLibrary").find(v=>v.id===id);return x?update("pdfLibrary",id,{lastPage:Math.max(1,Math.min(x.pageCount||Infinity,Math.floor(Number(p)||1)))}):null},bookmark:(id,p)=>{const x=list("pdfLibrary").find(v=>v.id===id);if(!x)return null;return update("pdfLibrary",id,{bookmarks:[...new Set([...x.bookmarks,Math.max(1,Math.floor(Number(p)||1))])].sort((a,b)=>a-b)})},remove:id=>remove("pdfLibrary",id)});
 const settings=Object.freeze({get:()=>{try{return JSON.parse(storage?.getItem(prefix+"settings")||"{}")}catch{return{}}},set:p=>{const x={...settings.get(),...p};write("settings",x);return copy(x)}});
 const search=q=>{const s=clean(q).toLowerCase();return s?KEYS.flatMap(k=>list(k).filter(x=>JSON.stringify(x).toLowerCase().includes(s)).map(item=>({collection:k,item}))).slice(0,100):[]};
 const dailySummary=(day=new Date(now()).toISOString().slice(0,10))=>{const a=time(day+"T00:00:00"),b=a+86400000,done=tasks.list().filter(x=>x.done&&x.completedAt>=a&&x.completedAt<b).length,ss=sessions.list().filter(x=>x.startedAt>=a&&x.startedAt<b),mins=ss.reduce((n,x)=>n+(x.durationMinutes||0),0),qs=quiz.history().filter(x=>x.createdAt>=a&&x.createdAt<b);return{day,completedTasks:done,studyMinutes:mins,quizCount:qs.length,averageQuizPercent:qs.length?Math.round(qs.reduce((n,x)=>n+x.percent,0)/qs.length):null}};
 const weeklyAnalytics=()=>{const since=now()-7*86400000,ss=sessions.list().filter(x=>x.startedAt>=since),bySubject={};ss.forEach(x=>bySubject[x.subject]=(bySubject[x.subject]||0)+(x.durationMinutes||0));const qs=quiz.history().filter(x=>x.createdAt>=since);return{studyMinutes:Object.values(bySubject).reduce((a,b)=>a+b,0),sessions:ss.length,bySubject,quizCount:qs.length,weakTopics:qs.filter(x=>x.percent<60).map(x=>x.topic)}};
 const weakTopicSummary=()=>{
  const groups=new Map();
  quiz.history().forEach(item=>{
   const key=item.topic.toLowerCase();
   const group=groups.get(key)||{topic:item.topic,scoreTotal:0,quizCount:0,mistakeCount:0,dueFlashcards:0};
   group.scoreTotal+=item.percent;group.quizCount++;groups.set(key,group);
  });
  mistakes.list().forEach(item=>{
   const key=item.topic.toLowerCase(),group=groups.get(key)||{topic:item.topic,scoreTotal:0,quizCount:0,mistakeCount:0,dueFlashcards:0};
   group.mistakeCount++;groups.set(key,group);
  });
  flashcards.due().forEach(item=>{
   const key=item.topic.toLowerCase(),group=groups.get(key)||{topic:item.topic,scoreTotal:0,quizCount:0,mistakeCount:0,dueFlashcards:0};
   group.dueFlashcards++;groups.set(key,group);
  });
  return [...groups.values()].map(group=>({...group,averagePercent:group.quizCount?Math.round(group.scoreTotal/group.quizCount):null})).sort((a,b)=>(a.averagePercent??-1)-(b.averagePercent??-1)).slice(0,10).map(({scoreTotal,...item})=>item);
 };
 const planner=Object.freeze({
  create:(examId,topics)=>{const exam=list("exams").find(x=>x.id===examId);if(!exam)throw TypeError("Exam not found.");if(!Array.isArray(topics)||!topics.length)throw TypeError("Add at least one topic.");const cleanTopics=topics.map(title);const days=Math.max(1,Math.ceil((exam.date-now())/86400000));const planId=makeId();return cleanTopics.map((topic,i)=>{const dueAt=now()+Math.min(days-1,Math.floor(i*days/cleanTopics.length))*86400000;return add("tasks",{title:"Revise: "+topic,priority:"high",dueAt,done:false,planId,examId});});},
  list:()=>list("tasks").filter(x=>x.planId)
 });
 const revision=Object.freeze({
  schedule:(topic,start=now())=>{const base=time(start);if(base===null)throw TypeError("Valid revision start date required.");return [1,3,7].map(day=>add("tasks",{title:"Revision "+day+" day: "+title(topic),priority:"medium",dueAt:base+day*86400000,done:false,revisionDay:day}));}
 });
 const backup=()=>JSON.stringify({version:2,createdAt:now(),collections:Object.fromEntries(KEYS.map(k=>[k,list(k)])),settings:settings.get()});
 const markBackupDone=()=>settings.set({lastBackupAt:now()});
 const backupReminderDue=(days=30)=>{const last=settings.get().lastBackupAt;return !Number.isFinite(last)||now()-last>=Math.max(1,Number(days)||30)*86400000;};
 const restore=input=>{const d=typeof input==="string"?JSON.parse(input):input;if(!d||![1,2].includes(d.version)||!d.collections||typeof d.collections!=="object"||Array.isArray(d.collections))throw TypeError("Unsupported study backup.");const collections={};for(const k of KEYS){const value=d.collections[k]??[];if(!Array.isArray(value)||value.length>10000)throw TypeError("Invalid backup collection: "+k);collections[k]=copy(value);}const previous=Object.fromEntries(KEYS.map(k=>[k,list(k)])),previousSettings=settings.get();try{for(const k of KEYS)if(!write(k,collections[k]))throw Error("Could not restore "+k);settings.set(d.settings&&typeof d.settings==="object"&&!Array.isArray(d.settings)?d.settings:{});return true;}catch(error){for(const k of KEYS)write(k,previous[k]);settings.set(previousSettings);throw error;}};
 const focusPlan=(focus=25,brk=5)=>({focusMinutes:Math.max(5,Math.min(90,Number(focus)||25)),breakMinutes:Math.max(1,Math.min(30,Number(brk)||5)),cycles:4});
 const dataStatus=()=>({localOnly:true,collections:KEYS.length,storageAvailable:!!storage,collectionsWithData:KEYS.filter(k=>list(k).length>0)});
 return Object.freeze({tasks,notes,timetable,reminders,exams,flashcards,mistakes,lessons,quiz,sessions,focusSessions,pdf,settings,search,dailySummary,weeklyAnalytics,weakTopicSummary,planner,revision,backup,restore,markBackupDone,backupReminderDue,focusPlan,dataStatus});
}