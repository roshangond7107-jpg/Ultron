export const MAX_CUSTOM_QUICK_ACTIONS=12;
const validId=value=>/^[a-z0-9_-]{1,80}$/i.test(String(value||""));
export function normalizeQuickAction(input,{allowedTabs=[]}={}){
 if(!input||typeof input!=="object")throw new TypeError("A quick action object is required.");
 const label=String(input.label??"").trim(),tab=String(input.tab??"").trim(),id=String(input.id??"");
 if(!label||label.length>32)throw new TypeError("Quick action labels must contain 1 to 32 characters.");
 if(!Array.isArray(allowedTabs)||!allowedTabs.includes(tab))throw new TypeError("Choose an available workspace tab.");
 if(!validId(id))throw new TypeError("Quick action ID is invalid.");
 return{id,label,tab};
}
export function normalizeQuickActions(input,{allowedTabs=[]}={}){
 if(!Array.isArray(input))throw new TypeError("Saved quick actions must be an array.");
 if(input.length>MAX_CUSTOM_QUICK_ACTIONS)throw new RangeError("You can save up to 12 custom quick actions.");
 const ids=new Set(),labels=new Set(),items=input.map(item=>normalizeQuickAction(item,{allowedTabs}));
 for(const item of items){const label=item.label.toLocaleLowerCase();if(ids.has(item.id))throw new TypeError("Duplicate quick action ID.");if(labels.has(label))throw new TypeError("Quick action labels must be unique.");ids.add(item.id);labels.add(label);}
 return items;
}
export function addQuickAction(actions,input,options={}){
 const current=normalizeQuickActions(actions,options);
 if(current.length>=MAX_CUSTOM_QUICK_ACTIONS)throw new RangeError("You can save up to 12 custom quick actions.");
 const next=normalizeQuickAction(input,options);
 if(current.some(item=>item.id===next.id))throw new TypeError("Duplicate quick action ID.");
 if(current.some(item=>item.label.toLocaleLowerCase()===next.label.toLocaleLowerCase()))throw new TypeError("Quick action labels must be unique.");
 return[...current,next];
}
export function removeQuickAction(actions,id,options={}){
 return normalizeQuickActions(actions,options).filter(item=>item.id!==String(id));
}
