const PHONE=/^\+[1-9][0-9]{6,14}$/;
export function normalizeHandoffNumber(value){
 const raw=String(value??"").trim();
 if(!raw||!/^[+0-9().\s-]+$/.test(raw))throw new TypeError("Enter an international phone number using digits and an optional leading +.");
 const compact=raw.replace(/[().\s-]/g,"");
 if(!PHONE.test(compact))throw new TypeError("Phone numbers must use + followed by 7 to 15 digits.");
 return compact;
}
export function buildCallHandoff(number){
 const normalized=normalizeHandoffNumber(number);
 return{kind:"call",number:normalized,href:"tel:"+normalized,confirmationRequired:true};
}
export function buildSmsHandoff(number,message){
 const normalized=normalizeHandoffNumber(number),body=String(message??"");
 if(!body.trim())throw new TypeError("Write a message draft before previewing an SMS handoff.");
 if(body.length>1600)throw new RangeError("SMS handoff text is limited to 1,600 characters.");
 return{kind:"sms",number:normalized,message:body,href:"sms:"+normalized+"?body="+encodeURIComponent(body),confirmationRequired:true};
}
