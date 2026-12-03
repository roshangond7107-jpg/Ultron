import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function storage(){const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};}

test("weak-topic summary aggregates quiz scores, mistakes and due flashcards by topic",()=>{
 let now=1000;
 const w=createStudyWorkspace({storage:storage(),now:()=>now});
 w.quiz.record("Biology",4,10);
 w.quiz.record("Biology",6,10);
 w.quiz.record("Physics",9,10);
 w.mistakes.add("ATP question","Answer","Biology");
 w.flashcards.add("Cell card","Answer","Biology");
 const result=w.weakTopicSummary();
 assert.deepEqual(result[0],{topic:"Biology",quizCount:2,mistakeCount:1,dueFlashcards:1,averagePercent:50});
 assert.equal(result.find(x=>x.topic==="Physics").averagePercent,90);
});

test("weak-topic summary returns the ten weakest topics and supports no quiz score",()=>{
 const w=createStudyWorkspace({storage:storage()});
 for(let i=0;i<12;i++)w.quiz.record("Topic "+i,i,10);
 w.mistakes.add("Unscored mistake","Answer","Unscored");
 const result=w.weakTopicSummary();
 assert.equal(result.length,10);
 assert.equal(result[0].topic,"Unscored");
 assert.equal(result[0].averagePercent,null);
});
