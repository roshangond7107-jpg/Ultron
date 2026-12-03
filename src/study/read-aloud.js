export function splitSpeechText(value,{maxChars=1400}={}){
 if(typeof value!=="string")throw new TypeError("Text to read aloud must be a string.");
 const source=value,limit=Math.max(100,Math.min(4000,Math.floor(Number(maxChars)||1400))),chunks=[];
 let start=0;
 while(start<source.length){
  while(start<source.length&&/\s/.test(source[start]))start++;
  if(start>=source.length)break;
  let end=Math.min(source.length,start+limit);
  if(end<source.length){
   const segment=source.slice(start,end),boundaries=[segment.lastIndexOf(". "),segment.lastIndexOf("? "),segment.lastIndexOf("! "),segment.lastIndexOf("\n")],sentenceBoundary=Math.max(...boundaries);
   if(sentenceBoundary>limit*.55)end=start+sentenceBoundary+1;
   else{const space=segment.lastIndexOf(" ");if(space>limit*.55)end=start+space;}
  }
  const spoken=source.slice(start,end).trimEnd();
  if(spoken)chunks.push({text:spoken,start,end:start+spoken.length});
  start=Math.max(start+1,end);
 }
 return chunks;
}
export function createReadAloudController({speechSynthesis=globalThis.speechSynthesis,UtteranceImpl=globalThis.SpeechSynthesisUtterance,onProgress=()=>{},onStatus=()=>{},maxChars=1400}={}){
 if(!speechSynthesis||typeof speechSynthesis.speak!=="function")throw new Error("Speech synthesis is not supported in this browser.");
 if(typeof UtteranceImpl!=="function")throw new Error("Speech utterances are not supported in this browser.");
 let chunks=[],index=0,state="idle",current=null,options={};
 const status=value=>{state=value;if(typeof onStatus==="function")onStatus(value);};
 const speakNext=()=>{
  if(state==="stopped"||state==="error")return;
  if(index>=chunks.length){status("completed");if(typeof onProgress==="function")onProgress({index,total:chunks.length,percent:100,start:0,end:0});return;}
  const chunk=chunks[index],utterance=new UtteranceImpl(chunk.text);current=utterance;utterance.lang=options.lang;utterance.rate=options.rate;if(options.voice)utterance.voice=options.voice;
  utterance.onstart=()=>{if(state!=="stopped"&&typeof onProgress==="function")onProgress({index,total:chunks.length,percent:Math.round((index/chunks.length)*100),start:chunk.start,end:chunk.end,text:chunk.text});};
  utterance.onend=()=>{if(state==="stopped"||state==="error")return;index++;speakNext();};
  utterance.onerror=event=>{if(state==="stopped")return;status("error");if(typeof onStatus==="function")onStatus("error: "+String(event?.error||"speech failed"));};
  try{speechSynthesis.speak(utterance);}catch(error){status("error");if(typeof onStatus==="function")onStatus(error.message||"Speech failed.");}
 };
 const start=(text,settings={})=>{
  speechSynthesis.cancel();chunks=splitSpeechText(text,{maxChars});index=0;current=null;
  if(!chunks.length)throw new TypeError("There is no text to read aloud.");
  options={lang:String(settings.lang||"en-IN"),rate:Math.max(.5,Math.min(2,Number(settings.rate)||1)),voice:settings.voice||null};
  status("speaking");speakNext();return{totalChunks:chunks.length,totalCharacters:String(text).length};
 };
 const pause=()=>{if(state!=="speaking")return false;speechSynthesis.pause();status("paused");return true;};
 const resume=()=>{if(state!=="paused")return false;speechSynthesis.resume();status("speaking");return true;};
 const stop=()=>{speechSynthesis.cancel();chunks=[];index=0;current=null;status("stopped");};
 return Object.freeze({start,pause,resume,stop,getState:()=>state});
}
