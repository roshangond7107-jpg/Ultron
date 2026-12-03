function safeName(value){let output="";for(const char of String(value||"")){const code=char.charCodeAt(0);output+=(code===10||code===13||char==="["||char==="]"?" ":char);}return output.split(" ").filter(Boolean).join(" ");}
function pageList(chunk){const source=Array.isArray(chunk?.pageNumbers)?chunk.pageNumbers:[chunk?.pageStart,chunk?.pageEnd].filter(Number.isFinite);return[...new Set(source.map(Number).filter(n=>Number.isSafeInteger(n)&&n>0))].sort((a,b)=>a-b);}
function pageLabel(pages){if(pages.length===1)return"p. "+pages[0];const contiguous=pages.every((page,index)=>index===0||page===pages[index-1]+1);return contiguous?"pp. "+pages[0]+"–"+pages[pages.length-1]:"pp. "+pages.join(", ");}
export function createDocumentCitation(chunk,document){
 const sourceId=String(chunk?.documentId||document?.id||"").trim(),sourceName=safeName(document?.name),pages=pageList(chunk);
 if(!sourceId||!sourceName||!pages.length)return null;
 const chunkIndex=Number.isSafeInteger(chunk.chunkIndex)&&chunk.chunkIndex>=0?chunk.chunkIndex:null;
 return{ id:sourceId+":"+pages.join(",")+":"+(chunkIndex??"na"),sourceId,sourceName,pages,chunkIndex,label:"["+sourceName+", "+pageLabel(pages)+"]" };
}
export function formatDocumentCitations(chunks,documents){
 if(!Array.isArray(chunks))throw new TypeError("Document chunks must be an array.");
 const lookup=documents instanceof Map?documents:new Map(Object.entries(documents||{}));
 const seen=new Set(),result=[];
 for(const chunk of chunks){const document=lookup.get(chunk?.documentId);const citation=createDocumentCitation(chunk,document);if(citation&&!seen.has(citation.id)){seen.add(citation.id);result.push(citation);}}
 return result;
}
export function appendDocumentCitations(answer,citations){
 const text=String(answer??"").trim();if(!Array.isArray(citations))throw new TypeError("Citations must be an array.");
 const labels=[...new Set(citations.filter(x=>x&&typeof x.label==="string"&&x.label.startsWith("[")&&x.label.endsWith("]")).map(x=>x.label))];
 return{text:text?text+(labels.length?" "+labels.join(" "):""):labels.join(" "),citations:citations.filter(x=>x&&typeof x.label==="string")};
}
