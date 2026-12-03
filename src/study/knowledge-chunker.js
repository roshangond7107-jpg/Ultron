const MARKER=/\[(?:(?:OCR )?Page ([0-9]+)|Slide ([0-9]+)|Sheet: ([^\]]+))\]/g;
function splitByRanges(text,ranges){
 const segments=[];
 for(const range of ranges){const value=text.slice(range.start,range.end);if(value.trim())segments.push({text:value,start:range.start,pageNumber:range.pageNumber??null,slideNumber:range.slideNumber??null,sectionName:range.sectionName??null});}
 return segments;
}
function makeSegments(text){
 const markers=[...text.matchAll(new RegExp(MARKER.source,"g"))];
 if(markers.length){
  const ranges=[];
  if(markers[0].index>0)ranges.push({start:0,end:markers[0].index,sectionName:"Preamble"});
  markers.forEach((marker,index)=>ranges.push({start:marker.index+marker[0].length,end:index+1<markers.length?markers[index+1].index:text.length,pageNumber:marker[1]?Number(marker[1]):null,slideNumber:marker[2]?Number(marker[2]):null,sectionName:marker[3]?marker[3].trim():null}));
  return splitByRanges(text,ranges);
 }
 const headings=[...text.matchAll(/^#{1,6}\s+(.+)$/gm)];
 if(headings.length){
  const ranges=[];
  if(headings[0].index>0)ranges.push({start:0,end:headings[0].index,sectionName:"Preamble"});
  headings.forEach((heading,index)=>ranges.push({start:heading.index+heading[0].length,end:index+1<headings.length?headings[index+1].index:text.length,sectionName:heading[1].trim()}));
  return splitByRanges(text,ranges);
 }
 const ranges=[];const separators=/\r?\n[ \t]*\r?\n+/g;let start=0;
 for(const match of text.matchAll(separators)){ranges.push({start,end:match.index});start=match.index+match[0].length;}
 ranges.push({start,end:text.length});
 return splitByRanges(text,ranges);
}
function preferredEnd(value,start,limit){
 if(limit>=value.length)return value.length;
 const sample=value.slice(start,limit);
 const candidates=[". ","? ","! ","।","؛","\n"];
 let sentence=-1;
 for(const token of candidates)sentence=Math.max(sentence,sample.lastIndexOf(token));
 if(sentence>sample.length*.55)return start+sentence+(sample[sentence]==="\n"?1:sample[sentence+1]===" "?1:1);
 const space=sample.lastIndexOf(" ");
 return space>sample.length*.55?start+space:limit;
}
export function chunkKnowledgeText(sourceId,input,{maxChunkChars=1500,overlap=120,maxChunks=5000,maxSourceChars=500000}={}){
 const id=String(sourceId||"").trim(),text=String(input??"");
 if(!id)throw new TypeError("A source ID is required for chunking.");
 if(!text.trim())return[];
 const sourceLimit=Math.floor(Number(maxSourceChars)),chunkLimit=Math.floor(Number(maxChunks));
 if(!Number.isSafeInteger(sourceLimit)||sourceLimit<1||text.length>sourceLimit)throw new RangeError("Source text exceeds the configured chunking limit.");
 if(!Number.isSafeInteger(chunkLimit)||chunkLimit<1)throw new TypeError("The chunk count limit is invalid.");
 const size=Math.max(200,Math.min(4000,Math.floor(Number(maxChunkChars)||1500))),shared=Math.max(0,Math.min(500,Math.floor(Number(overlap)||0))),chunks=[];
 for(const segment of makeSegments(text)){
  let cursor=0;
  while(cursor<segment.text.length){
   while(cursor<segment.text.length&&/\s/.test(segment.text[cursor]))cursor++;
   if(cursor>=segment.text.length)break;
   const start=cursor,limit=Math.min(segment.text.length,start+size);
   let end=preferredEnd(segment.text,start,limit);
   while(end>start&&/\s/.test(segment.text[end-1]))end--;
   if(end<=start)end=Math.min(segment.text.length,start+size);
   const value=segment.text.slice(start,end);
   if(value){
    const absoluteStart=segment.start+start;
    chunks.push({id:id+"-chunk-"+chunks.length,sourceId:id,chunkIndex:chunks.length,text:value,startOffset:absoluteStart,endOffset:absoluteStart+value.length,pageNumber:segment.pageNumber,slideNumber:segment.slideNumber,sectionName:segment.sectionName});
    if(chunks.length>chunkLimit)throw new RangeError("Source exceeds the "+chunkLimit+" chunk safety limit.");
   }
   if(end>=segment.text.length)break;
   cursor=Math.max(start+1,end-shared);
  }
 }
 return chunks;
}
