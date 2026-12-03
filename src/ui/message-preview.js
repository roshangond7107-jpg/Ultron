export function buildMessagePreview(recipient,message){
 const to=String(recipient??"").trim(),body=String(message??"").trim();
 if(!to)throw new TypeError("Enter a recipient before previewing the message.");
 if(to.length>160)throw new RangeError("Recipient text is limited to 160 characters.");
 if(!body)throw new TypeError("Write a message before previewing it.");
 if(body.length>1600)throw new RangeError("Message previews are limited to 1,600 characters.");
 return{recipient:to,message:body,confirmed:false,sendEnabled:false,status:"waiting-for-A-102"};
}
export function confirmMessagePreview(preview,confirmed){
 if(!preview||preview.status!=="waiting-for-A-102"||!preview.recipient||!preview.message)throw new TypeError("Create a message preview before confirming it.");
 return{...preview,confirmed:Boolean(confirmed),sendEnabled:false};
}
export function isMessageSendEnabled(){return false;}
