function normalizePhoneNumber(value){
 const raw=String(value??"").trim();
 if(!raw)throw new TypeError("Enter a phone number.");
 if(!/^[+0-9().\s-]+$/.test(raw))throw new TypeError("Use digits and optional +, spaces, parentheses or hyphens only.");
 const compact=raw.replace(/[().\s-]/g,"");
 const digits=compact.startsWith("+")?compact.slice(1):compact;
 if(!/^\d{7,15}$/.test(digits))throw new RangeError("Phone numbers must contain 7 to 15 digits.");
 return(compact.startsWith("+")?"+":"")+digits;
}
export function buildCallHandoff(phoneNumber){
 const number=normalizePhoneNumber(phoneNumber);
 return{kind:"call",phoneNumber:number,uri:"tel:"+number};
}
export function buildSmsHandoff(phoneNumber,message){
 const number=normalizePhoneNumber(phoneNumber),body=String(message??"").trim();
 if(!body)throw new TypeError("Write an SMS message before opening the composer.");
 if(body.length>1600)throw new RangeError("SMS previews are limited to 1,600 characters.");
 return{kind:"sms",phoneNumber:number,message:body,uri:"sms:"+number+"?body="+encodeURIComponent(body)};
}
