import test from "node:test";
import assert from "node:assert/strict";
import { createPlanPreviewController } from "../src/ui/plan-preview.js";
const memory=()=>{const data=new Map();return{getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value))};};

function fakeRuntime(){
  let previewCalls=0;
  const tools=[{name:"notes.create",description:"Create one local note."},{name:"memory.search",description:"Search saved local memory."}];
  return{
    get previewCalls(){return previewCalls;},
    listTools:()=>tools,
    agents:{
      createPlan:steps=>({steps}),
      execute:async(plan,options)=>{previewCalls++;assert.equal(options.dryRun,true);return{status:"dry-run",planned:plan.steps.map(step=>({tool:step.tool,effect:"Would: "+tools.find(tool=>tool.name===step.tool).description}))};}
    }
  };
}

test("previews registered effects, persists history and never executes a tool",async()=>{
  const runtime=fakeRuntime(),storage=memory(),controller=createPlanPreviewController({runtime,storage,now:()=>1000});
  const entry=await controller.preview("Study notes",["notes.create","memory.search"]);
  assert.deepEqual(entry.planned.map(item=>item.effect),["Would: Create one local note.","Would: Search saved local memory."]);
  assert.equal(entry.saved,true);
  assert.equal(runtime.previewCalls,1);
  assert.equal(controller.list().length,1);
});

test("fails closed for unavailable previews and rejects more than eight steps",async()=>{
  const runtime=fakeRuntime(),storage=memory();
  runtime.agents.execute=async()=>({status:"dry-run-unavailable",planned:[]});
  const controller=createPlanPreviewController({runtime,storage});
  await assert.rejects(controller.preview("Unsafe",["notes.create"]),/safe preview is unavailable/i);
  await assert.rejects(controller.preview("Too many",Array(9).fill("notes.create")),/between 1 and 8/i);
  assert.equal(controller.list().length,0);
});

test("replays a saved preview without executing and supports deletion",async()=>{
  const runtime=fakeRuntime(),storage=memory(),controller=createPlanPreviewController({runtime,storage,now:()=>2000});
  const first=await controller.preview("Routine",["notes.create"]);
  const second=await controller.replay(first.id);
  assert.equal(second.name,"Routine");
  assert.equal(runtime.previewCalls,2);
  assert.equal(controller.remove(first.id),true);
  assert.equal(controller.list().length,1);
});
