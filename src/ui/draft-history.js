export const MAX_LOCAL_DRAFTS=50;
const validId=value=>/^[a-z0-9_-]{1,100}$/i.test(String(value||""));
export function normalizeDraft(input){
 if(!input||typeof input!=="object")throw new TypeError("A draft object is required.");
 const id=String(input.id??""),title=String(input.title??"").trim(),body=String(input.body??"");
 if(!validId(id))throw new TypeError("Draft ID is invalid.");
 if(!title||title.length>80)throw new TypeError("Draft titles must contain 1 to 80 characters.");
 if(!body.trim()||body.length>5000)throw new TypeError("Draft text must contain 1 to 5,000 characters.");
 const createdAt=Number(input.createdAt)||Date.now(),updatedAt=Number(input.updatedAt)||createdAt;
 if(!Number.isFinite(createdAt)||!Number.isFinite(updatedAt))throw new TypeError("Draft timestamps are invalid.");
 return{id,title,body,createdAt,updatedAt};
}
export function normalizeDraftHistory(input){
 if(!Array.isArray(input))throw new TypeError("Draft history must be an array.");
 if(input.length>MAX_LOCAL_DRAFTS)throw new RangeError("Draft history is limited to 50 entries.");
 const ids=new Set(),drafts=input.map(normalizeDraft);
 for(const draft of drafts){if(ids.has(draft.id))throw new TypeError("Draft IDs must be unique.");ids.add(draft.id);}
 return drafts.sort((a,b)=>b.updatedAt-a.updatedAt);
}
export function addDraft(history,input){
 const drafts=normalizeDraftHistory(history);if(drafts.length>=MAX_LOCAL_DRAFTS)throw new RangeError("Draft history is limited to 50 entries.");
 const draft=normalizeDraft(input);if(drafts.some(item=>item.id===draft.id))throw new TypeError("Draft ID already exists.");
 return normalizeDraftHistory([...drafts,draft]);
}
export function updateDraft(history,id,changes,{now=()=>Date.now()}={}){
 const drafts=normalizeDraftHistory(history),existing=drafts.find(item=>item.id===String(id));if(!existing)throw new TypeError("Draft not found.");
 return normalizeDraftHistory(drafts.map(item=>item.id===existing.id?normalizeDraft({...item,...changes,id:item.id,createdAt:item.createdAt,updatedAt:now()}):item));
}
export function removeDraft(history,id){
 return normalizeDraftHistory(history).filter(item=>item.id!==String(id));
}
