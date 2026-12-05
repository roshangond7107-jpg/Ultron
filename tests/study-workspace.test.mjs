import test from "node:test";import assert from "node:assert/strict";import{createStudyWorkspace}from"../src/study/study-workspace.js";
const memory=()=>{const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
test("priority tasks, tagged notes and global search",()=>{let n=Date.UTC(2026,11,3);const w=createStudyWorkspace({storage:memory(),now:()=>n});const t=w.tasks.add("Revise Biology",{priority:"high"});assert.equal(w.tasks.complete(t.id).done,true);w.notes.add("Cell chapter","NCERT facts",["biology","revision"]);assert.equal(w.search("ncert")[0].collection,"notes")});
test("next class and editable snoozable repeating reminders",()=>{let n=100000;const w=createStudyWorkspace({storage:memory(),now:()=>n});const c=w.timetable.add("Physics",n+5000);assert.equal(w.timetable.next().id,c.id);const r=w.reminders.add("Revise",n+10000,"daily");assert.equal(w.reminders.update(r.id,{repeat:"weekly"}).repeat,"weekly");assert.equal(w.reminders.snooze(r.id,15).snoozedUntil,n+900000)});
test("exam countdown, spaced flashcards and mistake notebook",()=>{let n=Date.UTC(2026,11,3);const w=createStudyWorkspace({storage:memory(),now:()=>n});const e=w.exams.add("NEET",n+3*86400000);assert.equal(w.exams.countdown(e.id),3);const c=w.flashcards.add("Question","Answer","Biology");assert.equal(w.flashcards.review(c.id,5).intervalDays,1);assert.equal(w.flashcards.due().length,0);const m=w.mistakes.add("Why?","Because");assert.equal(w.mistakes.markReviewed(m.id).reviewed,true)});
test("quiz history, session analytics and daily summary",()=>{let n=Date.UTC(2026,11,3,10);const w=createStudyWorkspace({storage:memory(),now:()=>n});w.quiz.record("Biology",6,10);const s=w.sessions.start("Biology");n+=30*60000;w.sessions.stop(s.id);assert.equal(w.dailySummary().studyMinutes,30);assert.equal(w.weeklyAnalytics().studyMinutes,30)});
test("PDF resume metadata and bookmarks never copy PDF bytes",()=>{const w=createStudyWorkspace({storage:memory()});const p=w.pdf.add("NCERT.pdf",350);w.pdf.setPage(p.id,42);w.pdf.bookmark(p.id,42);assert.equal(w.pdf.list()[0].lastPage,42);assert.equal(w.pdf.list()[0].storageMode,"local-file-required")});
test("versioned backup restore rejects invalid collections",()=>{const a=createStudyWorkspace({storage:memory()});a.tasks.add("Study");const b=createStudyWorkspace({storage:memory()});assert.equal(b.restore(a.backup()),true);assert.equal(b.tasks.list().length,1);assert.throws(()=>b.restore({version:1,collections:{tasks:{}}}),/Invalid backup collection/)});
test("focus presets and local-only privacy status",()=>{const w=createStudyWorkspace({storage:memory()});assert.deepEqual(w.focusPlan(),{focusMinutes:25,breakMinutes:5,cycles:4});assert.equal(w.dataStatus().localOnly,true)});
test("backup reminder becomes due after configured interval and can be marked complete",()=>{let n=Date.UTC(2026,11,3);const w=createStudyWorkspace({storage:memory(),now:()=>n});assert.equal(w.backupReminderDue(),true);w.markBackupDone();assert.equal(w.backupReminderDue(),false);n+=31*86400000;assert.equal(w.backupReminderDue(),true);});

test("exam study planner distributes topics and revision schedules 1/3/7 days",()=>{let n=Date.UTC(2026,11,3);const w=createStudyWorkspace({storage:memory(),now:()=>n});const exam=w.exams.add("NEET",n+5*86400000);const plan=w.planner.create(exam.id,["Cell","Genetics","Ecology"]);assert.equal(plan.length,3);assert.equal(w.planner.list().length,3);const rev=w.revision.schedule("Organic Chemistry");assert.deepEqual(rev.map(x=>x.revisionDay),[1,3,7]);});

test("reminders expose due items and safely reschedule repeats after notification",()=>{let n=1000;const w=createStudyWorkspace({storage:memory(),now:()=>n});const r=w.reminders.add("Study",1000,"daily");assert.equal(w.reminders.due().length,1);const notified=w.reminders.markNotified(r.id);assert.equal(notified.at,86401000);assert.equal(w.reminders.due().length,0);n+=86400000;assert.equal(w.reminders.due().length,1);});

test("reuses PDF progress for the same file metadata without storing PDF bytes",()=>{
 const w=createStudyWorkspace({storage:memory()});
 const first=w.pdf.add("NCERT.pdf",0,{fileSize:2048,lastModified:1700000000000});
 w.pdf.setPage(first.id,42);
 const reopened=w.pdf.add("NCERT.pdf",0,{fileSize:2048,lastModified:1700000000000});
 assert.equal(reopened.id,first.id);
 assert.equal(reopened.lastPage,42);
 const different=w.pdf.add("NCERT.pdf",0,{fileSize:4096,lastModified:1700000000000});
 assert.notEqual(different.id,first.id);
 assert.equal(w.pdf.list().every(item=>item.storageMode==="local-file-required"),true);
 assert.equal("bytes" in w.pdf.list()[0],false);
});
