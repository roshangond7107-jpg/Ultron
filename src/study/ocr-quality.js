export function normalizeOcrProgress(message){
 const raw=Number(message?.progress),progress=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):0;
 return{status:String(message?.status||"processing"),progress,percent:Math.round(progress*100)};
}
export function assessOcrQuality({text="",confidence=null}={}){
 const content=String(text||"").trim(),characterCount=content.length,wordCount=content?content.split(/\s+/).filter(Boolean).length:0;
 const validConfidence=confidence!==null&&confidence!==undefined&&Number.isFinite(Number(confidence));
 const score=validConfidence?Math.max(0,Math.min(100,Math.round(Number(confidence)))):null;
 const label=score===null?"Unrated":score>=85?"High":score>=65?"Moderate":"Low";
 const warnings=[];
 if(!characterCount)warnings.push("No readable text was detected.");
 if(score!==null&&score<65)warnings.push("Low recognition confidence; verify against the original.");
 if(characterCount>0&&wordCount<3)warnings.push("Very little text was detected.");
 return{score,label,characterCount,wordCount,warnings};
}
