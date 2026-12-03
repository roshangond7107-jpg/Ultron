import test from "node:test";
import assert from "node:assert/strict";
import { filterCommandPalette } from "../src/ui/command-palette.js";

const commands=[
 {id:"study",label:"Open Study Hub",description:"Timetable, notes and saved knowledge",keywords:["learning","revision"]},
 {id:"memory",label:"Open Memory",description:"Saved context and local notes",keywords:["recall"]},
 {id:"diagnostics",label:"Run Diagnostics",description:"System checks and troubleshooting",keywords:["health","status"]}
];

test("returns all commands in stable order for an empty query",()=>{
 assert.deepEqual(filterCommandPalette(commands),commands);
 assert.deepEqual(filterCommandPalette(commands,"   "),commands);
});

test("filters by every query token across label, description and keywords",()=>{
 assert.deepEqual(filterCommandPalette(commands,"saved notes").map(item=>item.id),["study","memory"]);
 assert.deepEqual(filterCommandPalette(commands,"revision study").map(item=>item.id),["study"]);
 assert.deepEqual(filterCommandPalette(commands,"system health").map(item=>item.id),["diagnostics"]);
});

test("matches case-insensitively and ranks exact or prefix label matches first",()=>{
 const result=filterCommandPalette([{id:"a",label:"Study"},{id:"b",label:"Open Study Hub"},{id:"c",label:"Study Settings"}],"study");
 assert.equal(result[0].id,"a");
});

test("does not mutate the command list and rejects invalid input",()=>{
 const before=commands.slice();
 filterCommandPalette(commands,"notes");
 assert.deepEqual(commands,before);
 assert.throws(()=>filterCommandPalette(null,"x"),/must be an array/);
});
