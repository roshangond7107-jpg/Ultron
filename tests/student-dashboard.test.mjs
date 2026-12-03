import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function memoryStorage(){
 const values=new Map();
 return{getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}

test("dashboard task and note actions persist across a workspace remount",()=>{
 const storage=memoryStorage(),first=createStudyWorkspace({storage,now:()=>1000});
 const task=first.tasks.add("Review cellular respiration",{priority:"high"});
 first.notes.add("Biology revision","Mitochondria and ATP synthesis",["biology","revision"]);
 first.tasks.complete(task.id);
 const remounted=createStudyWorkspace({storage,now:()=>2000});
 assert.equal(remounted.tasks.list()[0].title,"Review cellular respiration");
 assert.equal(remounted.tasks.list()[0].done,true);
 assert.equal(remounted.notes.list()[0].body,"Mitochondria and ATP synthesis");
 assert.equal(remounted.search("ATP")[0].collection,"notes");
});

test("dashboard timetable, reminder and exam records behave across updates",()=>{
 let now=Date.UTC(2026,11,3),storage=memoryStorage();
 const workspace=createStudyWorkspace({storage,now:()=>now});
 const nextClass=workspace.timetable.add("Physics",now+3600000);
 assert.equal(workspace.timetable.next().id,nextClass.id);
 const reminder=workspace.reminders.add("Revise Biology",now+60000,"daily");
 assert.equal(workspace.reminders.due().length,0);
 now+=60000;
 assert.equal(workspace.reminders.due().length,1);
 workspace.reminders.snooze(reminder.id,15);
 assert.equal(workspace.reminders.due().length,0);
 const exam=workspace.exams.add("NEET",now+3*86400000);
 assert.equal(workspace.exams.countdown(exam.id),3);
});

test("dashboard analytics reflect a completed study session and quiz",()=>{
 let now=Date.UTC(2026,11,3,10),storage=memoryStorage();
 const workspace=createStudyWorkspace({storage,now:()=>now});
 const session=workspace.sessions.start("Biology");
 now+=25*60000;
 workspace.sessions.stop(session.id);
 workspace.quiz.record("Genetics",8,10);
 assert.equal(workspace.dailySummary().studyMinutes,25);
 assert.equal(workspace.weeklyAnalytics().studyMinutes,25);
 assert.equal(workspace.weeklyAnalytics().quizCount,1);
 assert.equal(workspace.dataStatus().localOnly,true);
});

test("backup and restore round-trip study records without relying on source files",()=>{
 const storage=memoryStorage(),source=createStudyWorkspace({storage,now:()=>5000});
 source.tasks.add("Prepare mock test",{priority:"high"});
 source.notes.add("Revision note","Review inheritance patterns");
 const backup=source.backup(),target=createStudyWorkspace({storage:memoryStorage(),now:()=>9000});
 assert.equal(target.restore(backup),true);
 assert.equal(target.tasks.list()[0].title,"Prepare mock test");
 assert.equal(target.notes.list()[0].body,"Review inheritance patterns");
 assert.throws(()=>target.restore({version:1,collections:{tasks:{}}}),/Invalid backup collection/);
});
