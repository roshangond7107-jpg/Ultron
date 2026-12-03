function sourceMapOf(sources){if(sources instanceof Map)return sources;return new Map((Array.isArray(sources)?sources:[]).map(source=>[source.id,source]));}
function citationFor(source,chunk){
 const locator=chunk.pageNumber?"p. "+chunk.pageNumber:chunk.slideNumber?"Slide "+chunk.slideNumber:chunk.sectionName||"";
 return{sourceId:source.id,title:source.title||"Saved source",sourceType:source.sourceType||"unknown",pageNumber:chunk.pageNumber??null,slideNumber:chunk.slideNumber??null,sectionName:chunk.sectionName??null,label:(source.title||"Saved source")+(locator?" · "+locator:"")};
}
export function buildGroundedAnswer(query,retrieval,{sources=[],maxSources=5,maxExcerptChars=700}={}){
 const text=String(query||"").trim();if(!text)throw new TypeError("A question or search query is required.");
 const sourceMap=sourceMapOf(sources),results=Array.isArray(retrieval?.results)?retrieval.results:[],limit=Math.max(1,Math.min(10,Math.floor(Number(maxSources)||5))),excerptLimit=Math.max(100,Math.min(2000,Math.floor(Number(maxExcerptChars)||700))),statements=[],seen=new Set();
 for(const chunk of results){if(statements.length>=limit)break;const source=sourceMap.get(chunk.sourceId);if(!source||!String(chunk.text||"").trim()||seen.has(chunk.sourceId+"::"+chunk.chunkId))continue;seen.add(chunk.sourceId+"::"+chunk.chunkId);statements.push({text:String(chunk.text).trim().slice(0,excerptLimit),citation:citationFor(source,chunk),matchedTerms:Array.isArray(chunk.matchedTerms)?chunk.matchedTerms.slice(0,12):[],chunkId:chunk.chunkId,sourceId:chunk.sourceId});}
 if(!statements.length)return{status:"no-evidence",query:text,answer:"I couldn't find supporting passages in your saved sources. No uncited answer was generated.",statements:[],citations:[],method:"extractive-saved-sources-only",notice:"Add a source or change the query, then search again."};
 const citations=statements.map(item=>item.citation);
 return{status:"grounded",query:text,answer:"Relevant passages from your saved sources:",statements,citations,method:"extractive-saved-sources-only",notice:"These are direct excerpts, not independently verified facts or a generated explanation."};
}
