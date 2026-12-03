const STOP=new Set("the and for with that this from into then than when where which while about after before because their there these those have has had are was were been being will would should could can may might not but or nor of to in on at by as is it an a be do does did if so we they them you your our its है हैं था थी और का की के को से में पर यह वह एक तथा लेकिन".split(/\s+/));
function tokenize(value){
 return(String(value??"").toLocaleLowerCase().match(/[a-z0-9]+|[\u0900-\u097f]+/gu)||[]).filter(token=>token.length>1&&!STOP.has(token));
}
function normalizedVector(value){
 if(ArrayBuffer.isView(value)&&!(value instanceof DataView))return Array.from(value,Number);
 if(Array.isArray(value))return value.map(Number);
 throw new TypeError("An embedding vector must be an array or typed array.");
}
function embeddingVector(record){
 const vector=normalizedVector(record.vector);
 if(record.quantization==="int8")return vector.map(value=>value*Number(record.scale||1));
 return vector;
}
function cosineSimilarity(a,b){
 if(a.length!==b.length)throw new TypeError("Query and stored embedding dimensions must match.");
 let dot=0,normA=0,normB=0;
 for(let i=0;i<a.length;i++){dot+=a[i]*b[i];normA+=a[i]*a[i];normB+=b[i]*b[i];}
 if(!normA||!normB)return 0;
 return dot/(Math.sqrt(normA)*Math.sqrt(normB));
}
function bm25Scores(queryTokens,documents){
 const count=documents.length;if(!count)return[];
 const tokenSets=documents.map(item=>item.tokens),lengths=tokenSets.map(tokens=>tokens.length),averageLength=lengths.reduce((sum,value)=>sum+value,0)/count||1;
 const frequencies=new Map();
 for(const tokens of tokenSets)for(const token of new Set(tokens))frequencies.set(token,(frequencies.get(token)||0)+1);
 return tokenSets.map((tokens,index)=>{
  const tf=new Map();for(const token of tokens)tf.set(token,(tf.get(token)||0)+1);
  let score=0;
  for(const token of queryTokens){
   const frequency=tf.get(token)||0;if(!frequency)continue;
   const df=frequencies.get(token)||0,idf=Math.log(1+(count-df+.5)/(df+.5)),k1=1.2,b=.75;
   score+=idf*(frequency*(k1+1))/(frequency+k1*(1-b+b*lengths[index]/averageLength));
  }
  return score;
 });
}
function boundedLimit(value){const number=Math.floor(Number(value)||8);return Math.max(1,Math.min(50,number));}
export function retrieveKnowledgeChunks(query,chunks,{queryEmbedding=null,embeddings=[],modelId=null,limit=8,lexicalWeight=.65,semanticWeight=.35}={}){
 const text=String(query??"").trim();if(!text)throw new TypeError("Enter a search query.");
 if(!Array.isArray(chunks))throw new TypeError("Knowledge chunks must be an array.");
 if(chunks.length>5000)throw new RangeError("Search is limited to 5,000 chunks per request.");
 const qTokens=tokenize(text);if(!qTokens.length)throw new TypeError("The query must contain searchable words.");
 const lexical=Math.max(0,Number(lexicalWeight)),semantic=Math.max(0,Number(semanticWeight));
 if(!Number.isFinite(lexical)||!Number.isFinite(semantic)||lexical+semantic<=0)throw new TypeError("Search weights must be finite and at least one must be positive.");
 const documents=chunks.map(chunk=>({...chunk,tokens:tokenize(chunk.text)}));
 const rawScores=bm25Scores(qTokens,documents),maxRaw=Math.max(0,...rawScores),lexicalMap=new Map(chunks.map((chunk,index)=>[chunk.id,maxRaw?rawScores[index]/maxRaw:0]));
 let queryVector=null,embeddingMap=new Map();
 if(queryEmbedding!==null&&queryEmbedding!==undefined){
  if(!String(modelId||"").trim())throw new TypeError("A model ID is required when using semantic embeddings.");
  queryVector=normalizedVector(queryEmbedding);
  if(!queryVector.length||queryVector.some(value=>!Number.isFinite(value)))throw new TypeError("Query embeddings must contain finite values.");
  if(!Array.isArray(embeddings))throw new TypeError("Stored embeddings must be an array.");
  for(const record of embeddings){if(!record||record.modelId!==modelId)continue;embeddingMap.set(record.chunkId,embeddingVector(record));}
 }
 const results=chunks.map((chunk,index)=>{
  const lexicalScore=lexicalMap.get(chunk.id)||0;
  let semanticScore=null;
  const vector=embeddingMap.get(chunk.id);
  if(queryVector&&vector){const similarity=cosineSimilarity(queryVector,vector);semanticScore=Math.max(0,Math.min(1,(similarity+1)/2));}
  const score=semanticScore===null?lexicalScore:(lexical*lexicalScore+semantic*semanticScore)/(lexical+semantic);
  const matchedTerms=[...new Set(qTokens.filter(token=>documents[index].tokens.includes(token)))].sort();
  return{chunkId:chunk.id,sourceId:chunk.sourceId,chunkIndex:chunk.chunkIndex,text:chunk.text,startOffset:chunk.startOffset??null,endOffset:chunk.endOffset??null,pageNumber:chunk.pageNumber??null,slideNumber:chunk.slideNumber??null,sectionName:chunk.sectionName??null,score,lexicalScore,semanticScore,matchedTerms};
 }).sort((a,b)=>b.score-a.score||b.lexicalScore-a.lexicalScore||(a.chunkIndex??0)-(b.chunkIndex??0));
 const usedSemantic=results.some(item=>item.semanticScore!==null);
 return{query:text,method:usedSemantic?"hybrid":"lexical",modelId:usedSemantic?modelId:null,totalChunks:chunks.length,results:results.slice(0,boundedLimit(limit))};
}
export async function retrieveFromKnowledgeStore(store,query,options={}){
 if(!store||typeof store.listAccessibleChunks!=="function")throw new TypeError("A knowledge store with collection permission support is required.");
 const principal=options.principal||"assistant",capability=options.capability||"search";
 const chunks=await store.listAccessibleChunks({principal,capability,sourceId:options.sourceId||null});
 let embeddings=[];
 if(options.queryEmbedding!==null&&options.queryEmbedding!==undefined){
  if(!options.modelId)throw new TypeError("A model ID is required when using semantic embeddings.");
  embeddings=await store.listEmbeddings({modelId:options.modelId});
 }
 return retrieveKnowledgeChunks(query,chunks,{...options,embeddings});
}
