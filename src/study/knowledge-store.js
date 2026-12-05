import { createKnowledgeId, normalizeKnowledgeChunk, normalizeKnowledgeCollection, normalizeKnowledgeEmbedding, normalizeKnowledgeItem, normalizeKnowledgeSource } from "./knowledge-schema.js";
const DB_NAME="oracle-knowledge",DB_VERSION=2;
const STORES=["sources","items","collections","chunks","embeddings"];
export function createKnowledgeStore({indexedDB=globalThis.indexedDB,now=()=>Date.now()}={}){
 let databasePromise=null;
 const open=()=>{if(databasePromise)return databasePromise;if(!indexedDB?.open)return Promise.reject(new Error("IndexedDB is unavailable in this browser."));databasePromise=new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,DB_VERSION);request.onupgradeneeded=()=>{const db=request.result;for(const name of STORES)if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:"id"});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>{databasePromise=null;reject(request.error||new Error("Could not open the knowledge store."));};request.onblocked=()=>reject(new Error("Knowledge storage is blocked by another tab."));});return databasePromise;};
 const run=async(storeNames,mode,action)=>{const db=await open();return new Promise((resolve,reject)=>{try{const tx=db.transaction(storeNames,mode),stores=Object.fromEntries(storeNames.map(name=>[name,tx.objectStore(name)])),result=action(stores),requests=Array.isArray(result)?result:(result?[result]:[]),values=new Array(requests.length);requests.forEach((request,index)=>{request.onsuccess=()=>{values[index]=request.result;};request.onerror=()=>reject(request.error||new Error("Knowledge store request failed."));});tx.oncomplete=()=>resolve(Array.isArray(result)?values:values[0]);tx.onerror=()=>reject(tx.error||new Error("Knowledge store transaction failed."));tx.onabort=()=>reject(tx.error||new Error("Knowledge store transaction aborted."));}catch(error){reject(error);}});};
 const getSource=async id=>run(["sources"],"readonly",stores=>stores.sources.get(id));
 const getCollection=async id=>run(["collections"],"readonly",stores=>stores.collections.get(id));
 const validateCollection=async id=>{if(id&&!await getCollection(id))throw new Error("Knowledge collection not found: "+id);};
 const addSource=async input=>{const source=normalizeKnowledgeSource({...input,id:input.id||createKnowledgeId("source")},{now});await validateCollection(source.collectionId);await run(["sources"],"readwrite",stores=>stores.sources.put(source));return source;};
 const listSources=async filters=>{const rows=await run(["sources"],"readonly",stores=>stores.sources.getAll());return(rows||[]).filter(item=>(!filters?.sourceType||item.sourceType===filters.sourceType)&&(!filters?.collectionId||item.collectionId===filters.collectionId)).sort((a,b)=>b.updatedAt-a.updatedAt);};
 const validateSources=async item=>{const ids=[...new Set([item.sourceId,...item.evidence.map(reference=>reference.sourceId)].filter(Boolean))];for(const id of ids)if(!await getSource(id))throw new Error("Knowledge source not found: "+id);await validateCollection(item.collectionId);};
 const addItem=async input=>{const item=normalizeKnowledgeItem({...input,id:input.id||createKnowledgeId("item")},{now});await validateSources(item);await run(["items"],"readwrite",stores=>stores.items.put(item));return item;};
 const getItem=async id=>run(["items"],"readonly",stores=>stores.items.get(id));
 const updateItem=async(id,patch)=>{const current=await getItem(id);if(!current)throw new Error("Knowledge item not found.");const item=normalizeKnowledgeItem({...current,...patch,id,updatedAt:now()},{now});await validateSources(item);await run(["items"],"readwrite",stores=>stores.items.put(item));return item;};
 const listItems=async filters=>{const rows=await run(["items"],"readonly",stores=>stores.items.getAll());return(rows||[]).filter(item=>(!filters?.sourceId||item.sourceId===filters.sourceId)&&(!filters?.truthState||item.truthState===filters.truthState)&&(!filters?.collectionId||item.collectionId===filters.collectionId)&&(!filters?.type||item.type===filters.type)).sort((a,b)=>b.updatedAt-a.updatedAt);};
 const addCollection=async input=>{const collection=normalizeKnowledgeCollection({...input,id:input.id||createKnowledgeId("collection")},{now});await run(["collections"],"readwrite",stores=>stores.collections.put(collection));return collection;};
 const listCollections=async()=>{const rows=await run(["collections"],"readonly",stores=>stores.collections.getAll());return(rows||[]).sort((a,b)=>a.name.localeCompare(b.name));};

 const addChunks=async inputs=>{
  if(!Array.isArray(inputs))throw new TypeError("Knowledge chunks must be an array.");
  if(!inputs.length)return[];
  if(inputs.length>5000)throw new RangeError("A maximum of 5,000 chunks can be stored in one batch.");
  const chunks=inputs.map(input=>normalizeKnowledgeChunk(input,{now}));
  for(const sourceId of [...new Set(chunks.map(item=>item.sourceId))])if(!await getSource(sourceId))throw new Error("Knowledge source not found: "+sourceId);
  await run(["chunks"],"readwrite",stores=>chunks.map(item=>stores.chunks.put(item)));
  return chunks;
 };
 const getChunk=async id=>run(["chunks"],"readonly",stores=>stores.chunks.get(id));
 const listChunks=async filters=>{const rows=await run(["chunks"],"readonly",stores=>stores.chunks.getAll());return(rows||[]).filter(item=>(!filters?.sourceId||item.sourceId===filters.sourceId)&&(!filters?.pageNumber||item.pageNumber===filters.pageNumber)&&(!filters?.slideNumber||item.slideNumber===filters.slideNumber)&&(!filters?.sectionName||item.sectionName===filters.sectionName)).sort((a,b)=>a.sourceId.localeCompare(b.sourceId)||a.chunkIndex-b.chunkIndex);};
 const addEmbedding=async input=>{const embedding=normalizeKnowledgeEmbedding(input,{now}),chunk=await getChunk(embedding.chunkId);if(!chunk)throw new Error("Knowledge chunk not found: "+embedding.chunkId);await run(["embeddings"],"readwrite",stores=>stores.embeddings.put(embedding));return embedding;};
 const getEmbedding=async(chunkId,modelId)=>run(["embeddings"],"readonly",stores=>stores.embeddings.get(String(modelId)+"::"+String(chunkId)));
 const listEmbeddings=async filters=>{const rows=await run(["embeddings"],"readonly",stores=>stores.embeddings.getAll());return(rows||[]).filter(item=>(!filters?.modelId||item.modelId===filters.modelId)&&(!filters?.chunkId||item.chunkId===filters.chunkId)).sort((a,b)=>a.chunkId.localeCompare(b.chunkId));};
 const removeEmbeddingsForModel=async modelId=>{const rows=await listEmbeddings({modelId});if(rows.length)await run(["embeddings"],"readwrite",stores=>rows.map(item=>stores.embeddings.delete(item.id)));return rows.length;};
 const removeChunksForSource=async sourceId=>{const chunks=await listChunks({sourceId});if(!chunks.length)return 0;const ids=new Set(chunks.map(item=>item.id)),embeddings=(await listEmbeddings()).filter(item=>ids.has(item.chunkId));await run(["chunks","embeddings"],"readwrite",stores=>[...chunks.map(item=>stores.chunks.delete(item.id)),...embeddings.map(item=>stores.embeddings.delete(item.id))]);return chunks.length;};
 const removeStaleChunksForSource=async(sourceId,keepIds=[])=>{const id=String(sourceId||"").trim();if(!id)throw new TypeError("A source ID is required to remove stale chunks.");const keep=new Set((Array.isArray(keepIds)?keepIds:[]).map(String));const chunks=await listChunks({sourceId:id}),stale=chunks.filter(item=>!keep.has(item.id));if(!stale.length)return 0;const ids=new Set(stale.map(item=>item.id)),embeddings=(await listEmbeddings()).filter(item=>ids.has(item.chunkId));await run(["chunks","embeddings"],"readwrite",stores=>[...stale.map(item=>stores.chunks.delete(item.id)),...embeddings.map(item=>stores.embeddings.delete(item.id))]);return stale.length;};

 const removeItem=async id=>{if(!await getItem(id))return false;await run(["items"],"readwrite",stores=>stores.items.delete(id));return true;};
 return Object.freeze({addSource,getSource,listSources,addItem,getItem,updateItem,listItems,addCollection,getCollection,listCollections,addChunks,getChunk,listChunks,addEmbedding,getEmbedding,listEmbeddings,removeEmbeddingsForModel,removeChunksForSource,removeStaleChunksForSource,removeItem});
}
