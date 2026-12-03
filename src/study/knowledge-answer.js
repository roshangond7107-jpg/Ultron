import { retrieveFromKnowledgeStore } from "./knowledge-retrieval.js";
function boundedCitations(value){const count=Math.floor(Number(value)||5);return Math.max(1,Math.min(8,count));}
function locatorText(result){
 const parts=[];
 if(result.pageNumber)parts.push("page "+result.pageNumber);
 if(result.slideNumber)parts.push("slide "+result.slideNumber);
 if(result.sectionName)parts.push("section "+result.sectionName);
 return parts.join(" · ");
}
export function formatCitationOnlyAnswer(citations){
 if(!Array.isArray(citations)||!citations.length)return"I don't have enough evidence in your saved sources to answer this yet.";
 const lines=["Saved-source evidence (verbatim excerpts only; not independently verified):"];
 citations.forEach(citation=>{
  const locator=locatorText(citation),where=locator?" · "+locator:"";
  lines.push("",citation.label+" "+citation.sourceTitle+where,"“"+citation.excerpt+"”");
 });
 return lines.join("\n");
}
export async function answerFromSavedSources(store,query,{queryEmbedding=null,modelId=null,sourceId=null,limit=5,minSemanticScore=.68,lexicalWeight=.65,semanticWeight=.35}={}){
 if(!store||typeof store.getSource!=="function")throw new TypeError("A local knowledge store is required.");
 const threshold=Number(minSemanticScore);
 if(!Number.isFinite(threshold)||threshold<0||threshold>1)throw new TypeError("The semantic evidence threshold must be between 0 and 1.");
 const retrieval=await retrieveFromKnowledgeStore(store,query,{queryEmbedding,modelId,sourceId,limit:boundedCitations(limit),lexicalWeight,semanticWeight});
 const candidates=retrieval.results.filter(result=>result.lexicalScore>0||(result.semanticScore!==null&&result.semanticScore>=threshold));
 const citations=[];
 for(const result of candidates){
  const source=await store.getSource(result.sourceId);
  if(!source)continue;
  citations.push({
   label:"[S"+(citations.length+1)+"]",
   sourceId:source.id,
   sourceTitle:source.title,
   chunkId:result.chunkId,
   pageNumber:result.pageNumber,
   slideNumber:result.slideNumber,
   sectionName:result.sectionName,
   startOffset:result.startOffset,
   endOffset:result.endOffset,
   excerpt:result.text,
   lexicalScore:result.lexicalScore,
   semanticScore:result.semanticScore
  });
 }
 return{
  status:citations.length?"evidence":"insufficient",
  method:retrieval.method,
  query:retrieval.query,
  modelId:retrieval.modelId,
  citations,
  answerText:formatCitationOnlyAnswer(citations)
 };
}
