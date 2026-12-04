import test from "node:test";
import assert from "node:assert/strict";
import { recordRoutineRun, readRoutineHistory } from "../src/app/routine-history.js";
const memory=()=>{const data=new Map();return{getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value))};};

test("records a bounded routine run without storing execution output",()=>{
  const storage=memory();let now=1000;
  const entry=recordRoutineRun({name:"Study block",steps:["my tasks","timetable today","set a timer for 25 minutes"],output:"private output"},{storage,now:()=>now});
  assert.equal(entry.name,"Study block");
  assert.equal(entry.status,"executed");
  assert.equal(readRoutineHistory({storage})[0].stepCount,3);
  assert.equal(JSON.stringify(readRoutineHistory({storage})).includes("private output"),false);
  assert.equal(JSON.stringify(readRoutineHistory({storage})).includes("timetable today"),false);
});

test("ignores malformed history and invalid routine records",()=>{
  const storage=memory();storage.setItem("oracle_routine_history","{");
  assert.deepEqual(readRoutineHistory({storage}),[]);
  assert.equal(recordRoutineRun(null,{storage}),null);
});
