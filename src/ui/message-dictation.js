export function appendDictatedText(existing,transcript,maxLength=10000){
 if(typeof transcript!=="string")throw new TypeError("Speech transcript must be text.");
 const current=String(existing??""),addition=transcript.trim();
 if(!addition)throw new TypeError("No final speech text was recognized.");
 const limit=Number(maxLength);
 if(!Number.isInteger(limit)||limit<1||limit>10000)throw new RangeError("Transcript limit must be between 1 and 10,000 characters.");
 const separator=current.trim()?"\n":"",next=current+separator+addition;
 if(next.length>limit)throw new RangeError("The draft is full. Save or shorten it before dictating more.");
 return next;
}
