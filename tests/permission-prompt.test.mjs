import test from "node:test";
import assert from "node:assert/strict";
import { createPermissionPrompt } from "../src/app/permission-prompt.js";

class FakeNode {
  constructor(tag) { this.tagName=tag; this.children=[]; this.listeners={}; this.attributes={}; this.dataset={}; this.value=""; this.checked=false; this.disabled=false; this.removed=false; }
  append(...nodes) { for (const node of nodes) { node.parent=this; this.children.push(node); } }
  appendChild(node) { node.parent=this; this.children.push(node); return node; }
  setAttribute(key,value) { this.attributes[key]=value; }
  addEventListener(type,fn) { this.listeners[type]=fn; }
  remove() { this.removed=true; if (this.parent) this.parent.children=this.parent.children.filter(child=>child!==this); }
  showModal() { this.open=true; }
  close() { this.open=false; this.listeners.close?.(); }
  focus() {}
  find(predicate) { if(predicate(this)) return this; for(const child of this.children){const found=child.find?.(predicate);if(found)return found;} return null; }
}
function setup() {
  const data=new Map();
  const storage={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};
  const body=new FakeNode("body");
  const documentRef={body,createElement:tag=>new FakeNode(tag)};
  return {storage,body,documentRef};
}
const button = (dialog, label) => dialog.find(node => node.tagName==="button" && node.textContent===label);
const checkbox = dialog => dialog.find(node => node.tagName==="input");
const select = dialog => dialog.find(node => node.tagName==="select");

test("permission request can be approved once without saving a grant", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"files.read",description:"Read the selected file",scope:"selected-file"});
  const dialog=env.body.children[0];
  button(dialog,"Approve").listeners.click();
  assert.deepEqual(await pending,{approved:true,remembered:false,scope:"single-action"});
  assert.equal(env.storage.getItem("oracle:permission-decisions:v1"),null);
});

test("denial can be remembered for this session and blocks repeated prompts", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"camera.capture",scope:"one-frame"});
  const dialog=env.body.children[0]; checkbox(dialog).checked=true; select(dialog).value="session";
  button(dialog,"Deny").listeners.click();
  assert.deepEqual(await pending,{approved:false,remembered:true,scope:"session"});
  const second=await prompt.request({tool:"camera.capture",scope:"one-frame"});
  assert.deepEqual(second,{approved:false,remembered:true,scope:"session"});
  assert.equal(env.body.children.length,0);
});

test("remembered approval survives a new prompt instance, stays scope-limited and can be revoked", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"files.read",scope:"folder-A"});
  const dialog=env.body.children[0]; checkbox(dialog).checked=true; select(dialog).value="always";
  button(dialog,"Approve").listeners.click();
  assert.deepEqual(await pending,{approved:true,remembered:true,scope:"always"});
  const reloadedPrompt=createPermissionPrompt(env);
  assert.equal((await reloadedPrompt.request({tool:"files.read",scope:"folder-A"})).approved,true);
  const differentScope=prompt.request({tool:"files.read",scope:"folder-B"});
  assert.equal(env.body.children.length,1);
  button(env.body.children[0],"Deny").listeners.click();
  await differentScope;
  reloadedPrompt.clear("files.read");
  const afterRevoke=reloadedPrompt.request({tool:"files.read",scope:"folder-A"});
  assert.equal(env.body.children.length,1);
  button(env.body.children[0],"Deny").listeners.click();
  await afterRevoke;
});

test("invalid tool requests fail closed and destroy dismisses pending prompts", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  assert.throws(() => prompt.request({tool:""}),TypeError);
  const pending=prompt.request({tool:"browser.open"});
  prompt.destroy();
  assert.equal((await pending).approved,false);
  assert.equal((await prompt.request({tool:"browser.open"})).approved,false);
});

test("Escape dismissal is treated as denial and never leaves the dialog open", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"browser.open",scope:"example.com"});
  const dialog=env.body.children[0];
  const event={defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
  dialog.listeners.cancel(event);
  assert.equal(event.defaultPrevented,true);
  assert.equal((await pending).approved,false);
  assert.equal(env.body.children.length,0);
});

test("missing document UI fails closed without granting the request", async () => {
  const prompt=createPermissionPrompt({documentRef:null,storage:null});
  assert.deepEqual(await prompt.request({tool:"files.read"}),{
    approved:false,remembered:false,scope:"single-action",reason:"ui-unavailable"
  });
});

test("permission center lists remembered decisions and revokes one exact scope", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"files.read",scope:"folder-A"});
  const dialog=env.body.children[0]; checkbox(dialog).checked=true; select(dialog).value="always";
  button(dialog,"Approve").listeners.click(); await pending;
  assert.deepEqual(prompt.list(),[{tool:"files.read",scope:"folder-A",rememberScope:"always",decision:"approve",updatedAt:prompt.list()[0].updatedAt}]);
  assert.equal(prompt.revoke("files.read","folder-A"),true);
  assert.deepEqual(prompt.list(),[]);
});

test("permission center can list and revoke a session-only decision", async () => {
  const env=setup(); const prompt=createPermissionPrompt(env);
  const pending=prompt.request({tool:"camera.capture",scope:"one-frame"});
  const dialog=env.body.children[0]; checkbox(dialog).checked=true; select(dialog).value="session";
  button(dialog,"Deny").listeners.click(); await pending;
  assert.deepEqual(prompt.list().map(({tool,scope,rememberScope,decision})=>({tool,scope,rememberScope,decision})),[
    {tool:"camera.capture",scope:"one-frame",rememberScope:"session",decision:"deny"}
  ]);
  assert.equal(prompt.revoke("camera.capture","one-frame"),true);
  assert.deepEqual(prompt.list(),[]);
});
