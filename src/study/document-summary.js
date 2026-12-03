const STOP=new Set("the and for with that this from into then than when where which while about after before because their there these those have has had are was were been being will would should could can may might not but or nor of to in on at by as is it an a be do does did if so we they them you your our its".split(" "));
const MARKER=/\[(?:(?:OCR )?Page ([0-9]+)|Slide ([0-9]+)|Sheet: ([^\]]+))\]/g;
function tokens(value){return(String(value||"").toLowerCase().match(/[a-z0-9]+|[\u0900-\u097f]+/gu)||[]).filter(word=>word.length>1&&!STOP.has(word));}
function contextAt(markers,offset){let current=null;for(const marker of markers){if(marker.index>offset)break;if(marker[1])current={pageNumber:Number(marker[1])};else if(marker[2])current={slideNumber:Number(marker[2])};else if(marker[3])current={sectionName:marker[3].trim()};}return current||{};}
export function summarizeDocument(input,{maxChars=100000,maxSentences=6,maxKeyTerms=6}={}){
 if(typeof input!=="string"||!input.trim())throw new TypeError("Provide a document or selected section to summarize.");
 const text=input.trim();if(text.length>maxChars)throw new RangeError("This text is too long to summarize in one pass. Select a smaller section.");
 const markers=[...text.matchAll(MARKER)],clean=text.replace(MARKER,match=>match.replace(/[^\n]/g," ")),sentencePattern=/[^.!?।]+[.!?।]?/g,sentences=[];
 for(const match of clean.matchAll(sentencePattern)){const original=text.slice(match.index,match.index+match[0].length).replace(MARKER," ").replace(/\s+/g," ").trim();const words=tokens(original);if(original.length>12&&words.length>=3)sentences.push({text:original,index:match.index,words,context:contextAt(markers,match.index+Math.max(0,match[0].search(/\\S/)))});}
 if(!sentences.length)throw new TypeError("Not enough readable sentences were found to summarize.");
 const frequencies=new Map();for(const sentence of sentences)for(const word of sentence.words)frequencies.set(word,(frequencies.get(word)||0)+1);
 const ranked=sentences.map((sentence,index)=>{const frequencyScore=sentence.words.reduce((sum,word)=>sum+(frequencies.get(word)||0),0)/Math.sqrt(sentence.words.length);const positionBonus=index===0?1.5:index<3?0.5:0;return{...sentence,score:frequencyScore+positionBonus};}).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,Math.max(1,Math.min(12,Math.floor(maxSentences)||6))).sort((a,b)=>a.index-b.index);
 const keyTerms=[...frequencies.entries()].filter(([,count])=>count>1).sort((a,b)=>b[1]-a[1]).slice(0,Math.max(1,Math.min(12,Math.floor(maxKeyTerms)||6))).map(([term,count])=>({term,count}));
 return{bullets:ranked.map(({text,context})=>({text,...context})),keyTerms,sentenceCount:sentences.length,wordCount:sentences.reduce((sum,item)=>sum+item.words.length,0),method:"extractive-local",notice:"This is an extractive summary: selected sentences are quoted from the source, not newly generated facts."};
}
