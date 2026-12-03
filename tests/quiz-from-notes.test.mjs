import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";

function storage(){const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};}

test("rule-based quiz generator reads Q/A, term-definition and prose note formats",()=>{
 const w=createStudyWorkspace({storage:storage()});
 const note=w.notes.add("Cell Biology","Q: What is ATP? | A: Cellular energy currency.\nMitochondria: Site of ATP synthesis.\nPhotosynthesis converts light energy into chemical energy.",["Biology"]);
 const quiz=w.quiz.generateFromNote(note.id);
 assert.equal(quiz.length,3);
 assert.equal(quiz[0].question,"What is ATP?");
 assert.equal(quiz[0].answer,"Cellular energy currency.");
 assert.equal(quiz[1].question,"What is Mitochondria?");
 assert.equal(quiz[2].topic,"Biology");
 assert.equal(quiz[2].sourceNoteId,note.id);
});

test("quiz generation is local, bounded and safely handles missing or empty notes",()=>{
 const w=createStudyWorkspace({storage:storage()});
 assert.deepEqual(w.quiz.generateFromNote("missing"),[]);
 const empty=w.notes.add("Empty","");
 assert.deepEqual(w.quiz.generateFromNote(empty.id),[]);
 const many=w.notes.add("Long",Array.from({length:30},(_,i)=>"This is a factual statement with enough words to become a recall question "+i+".").join("\n"));
 assert.equal(w.quiz.generateFromNote(many.id,50).length,20);
});
