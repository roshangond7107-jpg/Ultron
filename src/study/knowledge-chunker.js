const MARKER=/\[(?:(?:OCR )?Page ([0-9]+)|Slide ([0-9]+)|Sheet: ([^\]]+))\]/g;
function makeSegments(text){
 const markers=[...text.matchAll(MARKER)];
 if(!markers.length){let offset=0;return text.split(/\n{2,}/).map(value=>{const start=text.indexOf(value,offset);offset=start+value.length;return{text:value,start,pageNumber:null,slideNumber:null,sectionName:null};}).filter(item=>item.text.trim());}
 const segments=[];if(markers[0].index>0&&text.slice(0,markers[0].index).trim())segments.push({text:text.slice(0,markers[0].index),start:0,pageNumber:null,slideNumber:null,sectionName:"Preamble"});return segments.concat(markers.map((marker,index)=>{const start=marker.index+marker[0].length,end=index+1<markers.length?markers[index+1].index:text.length;return{text:text.slice(start,end),start,pageNumber:marker[1]?Number(marker[1]):null,slideNumber:marker[2]?Number(marker[2]):null,sectionName:marker[3]?marker[3].trim():null};})).filter(item=>item.text.trim());
}
export function chunkKnowledgeText(sourceId,input,{maxChunkChars=1500,overlap=120,maxChunks=5000,maxSourceChars=500000}={}){
 const id=String(sourceId||"").trim(),text=String(input||"");if(!id)throw new TypeError("A source ID is required for chunking.");if(!text.trim())return[];if(text.length>maxSourceChars)throw new RangeError("Source text exceeds the "+maxSourceChars+" character chunking limit.");
 const size=Math.max(200,Math.min(4000,Math.floor(Number(maxChunkChars)||1500))),shared=Math.max(0,Math.min(500,Math.floor(Number(overlap)||0))),chunks=[];
 for(const segment of makeSegments(text)){let cursor=0;while(cursor<segment.text.length){while(cursor<segment.text.length&&/\s/.test(segment.text[cursor]))cursor++;if(cursor>=segment.text.length)break;let end=Math.min(segment.text.length,cursor+size);if(end<segment.text.length){const sample=segment.text.slice(cursor,end),sentence=Math.max(sample.lastIndexOf(". "),sample.lastIndexOf("? "),sample.lastIndexOf("! "),sample.lastIndexOf("।"),sample.lastIndexOf("\n"));if(sentence>size*.55)end=cursor+sentence+1;else{const space=sample.lastIndexOf(" ");if(space>size*.55)end=cursor+space;}}
  const value=segment.text.slice(cursor,end).trim();if(value){const localStart=segment.text.indexOf(value,cursor),startOffset=segment.start+localStart;chunks.push({id:id+"-chunk-"+chunks.length,sourceId:id,chunkIndex:chunks.length,text:value,startOffset,endOffset:startOffset+value.length,pageNumber:segment.pageNumber,slideNumber:segment.slideNumber,sectionName:segment.sectionName});if(chunks.length>maxChunks)throw new RangeError("Source exceeds the "+maxChunks+" chunk safety limit.");}
  if(end>=segment.text.length)break;cursor=Math.max(cursor+1,end-shared);
 }}
 return chunks;
}
