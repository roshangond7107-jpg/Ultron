export const MESSAGE_DRAFTS_KEY="oracle-message-drafts-v1";
export const MAX_MESSAGE_DRAFTS=50;
const text=(value,max)=>String(value??"").trim().slice(0,max);
function normalizeDraft(input,{now=Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A message draft is required.");
 const content=String(input.content??"").trim();
 if(!content)throw new TypeError("Write a message before saving a draft.");
 if(content.length>10000)throw new RangeError("Message drafts are limited to 10,000 characters.");
 const title=text(input.title,80)||content.split(/\s+/).slice(0,8).join(" ").slice(0,80);
 const createdAt=Number(input.createdAt)||now,updatedAt=Number(input.updatedAt)||createdAt;
 if(!Number.isFinite(createdAt)||!Number.isFinite(updatedAt)||createdAt<=0||updatedAt<createdAt)throw new TypeError("Draft timestamps are invalid.");
 const id=text(input.id,120)||"draft-"+now.toString(36)+"-"+Math.random().toString(36).slice(2,8);
 if(!/^[a-z0-9_-]{1,120}$/i.test(id))throw new TypeError("Draft ID is invalid.");
 return{id,title,content,createdAt,updatedAt};
}
export function normalizeMessageDrafts(input){
 if(!Array.isArray(input))throw new TypeError("Saved message drafts must be a list.");
 if(input.length>MAX_MESSAGE_DRAFTS)throw new RangeError("You can keep up to 50 message drafts.");
 const drafts=input.map(item=>normalizeDraft(item));
 const ids=new Set();for(const draft of drafts){if(ids.has(draft.id))throw new TypeError("Duplicate message draft ID.");ids.add(draft.id);}
 return drafts.sort((a,b)=>b.updatedAt-a.updatedAt);
}
export function readMessageDrafts(storage=globalThis.localStorage){
 try{const raw=storage.getItem(MESSAGE_DRAFTS_KEY);if(!raw)return[];return normalizeMessageDrafts(JSON.parse(raw));}
 catch(error){if(error instanceof TypeError||error instanceof RangeError||error instanceof SyntaxError)return[];throw error;}
}
export function saveMessageDraft(storage,drafts,input,{now=Date.now()}={}){
 const current=normalizeMessageDrafts(drafts);
 const existing=current.find(item=>item.id===String(input?.id||""));
 const draft=normalizeDraft({...input,createdAt:input?.createdAt||existing?.createdAt||now,updatedAt:now},{now});
 const index=current.findIndex(item=>item.id===draft.id);
 const next=index<0?[draft,...current]:current.map(item=>item.id===draft.id?draft:item);
 if(next.length>MAX_MESSAGE_DRAFTS)next.length=MAX_MESSAGE_DRAFTS;
 storage.setItem(MESSAGE_DRAFTS_KEY,JSON.stringify(next));
 return normalizeMessageDrafts(next);
}
export function deleteMessageDraft(storage,drafts,id){
 const current=normalizeMessageDrafts(drafts),next=current.filter(item=>item.id!==String(id));
 storage.setItem(MESSAGE_DRAFTS_KEY,JSON.stringify(next));
 return next;
}
