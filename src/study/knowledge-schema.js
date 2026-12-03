export const KNOWLEDGE_SOURCE_TYPES=Object.freeze(["note","pdf","docx","pptx","xlsx","csv","txt","md","study-record","link"]);
export const KNOWLEDGE_ITEM_TYPES=Object.freeze(["fact","definition","question","summary","concept","task","reference"]);
export const KNOWLEDGE_TRUTH_STATES=Object.freeze(["verified","inferred","unknown"]);
export const KNOWLEDGE_COLLECTION_TYPES=Object.freeze(["study","reference","project","personal"]);
const text=(value,max=5000)=>String(value??"").trim().slice(0,max);
const timestamp=value=>{const number=Number(value);return Number.isFinite(number)&&number>0?number:Date.now();};
const uniqueTags=values=>[...new Set((Array.isArray(values)?values:[]).map(value=>text(value,40)).filter(Boolean))].slice(0,30);
export function createKnowledgeId(prefix="knowledge"){return prefix+"-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);}
export function normalizeKnowledgeSource(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge source object is required.");
 const sourceType=text(input.sourceType,30),origin=text(input.origin||"local-file",30),title=text(input.title,200);
 if(!KNOWLEDGE_SOURCE_TYPES.includes(sourceType))throw new TypeError("Unsupported knowledge source type.");
 if(!title)throw new TypeError("A source title is required.");
 if(!["local-file","study-record","user-link"].includes(origin))throw new TypeError("Unsupported source origin.");
 let uri=null;if(sourceType==="link"){if(origin!=="user-link")throw new TypeError("Link sources must use the user-link origin.");try{const parsed=new URL(String(input.uri||""));if(!["http:","https:"].includes(parsed.protocol))throw new Error();uri=parsed.href;}catch{throw new TypeError("Link sources require a valid HTTP or HTTPS URL.");}}
 const createdAt=timestamp(input.createdAt||now()),updatedAt=timestamp(input.updatedAt||createdAt);
 return{id:text(input.id,120)||createKnowledgeId("source"),sourceType,origin,title,uri,documentId:text(input.documentId,160)||null,collectionId:text(input.collectionId,120)||null,tags:uniqueTags(input.tags),metadata:input.metadata&&typeof input.metadata==="object"?{...input.metadata}:{},createdAt,updatedAt};
}
function normalizeEvidence(value){
 if(!Array.isArray(value))return[];
 return value.slice(0,100).map(item=>{if(!item||typeof item!=="object")throw new TypeError("Evidence references must be objects.");const sourceId=text(item.sourceId,120);if(!sourceId)throw new TypeError("Evidence requires a source ID.");const locator=item.locator&&typeof item.locator==="object"?item.locator:{};const page=Number(locator.page),slide=Number(locator.slide);return{sourceId,chunkId:text(item.chunkId,160)||null,locator:{page:Number.isInteger(page)&&page>0?page:null,slide:Number.isInteger(slide)&&slide>0?slide:null,section:text(locator.section,120)||null},excerpt:text(item.excerpt,1000)};});
}
export function normalizeKnowledgeItem(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge item object is required.");
 const type=text(input.type,30),truthState=text(input.truthState||"unknown",20),content=text(input.text,10000),sourceId=text(input.sourceId,120)||null;
 if(!KNOWLEDGE_ITEM_TYPES.includes(type))throw new TypeError("Unsupported knowledge item type.");
 if(!KNOWLEDGE_TRUTH_STATES.includes(truthState))throw new TypeError("Truth state must be verified, inferred or unknown.");
 if(!content)throw new TypeError("Knowledge item text is required.");
 const verification=input.verification&&typeof input.verification==="object"?input.verification:{},method=text(verification.method,40)||null,verifiedAt=Number(verification.verifiedAt),evidence=normalizeEvidence(input.evidence);
 if(truthState==="verified"&&(!method||!Number.isFinite(verifiedAt)||verifiedAt<=0))throw new TypeError("Verified items require a verification method and timestamp.");
 if(truthState==="inferred"&&!method)throw new TypeError("Inferred items require an inference method.");
 if(truthState==="verified"&&!evidence.length&&method!=="user-confirmed")throw new TypeError("Verified items need source evidence or an explicit user-confirmed method.");
 if(truthState==="inferred"&&!sourceId&&!evidence.length)throw new TypeError("Inferred items need a saved source or evidence reference.");
 if(truthState==="unknown"&&(method||input.confidence!==undefined&&input.confidence!==null))throw new TypeError("Unknown items cannot carry a verification method or confidence score.");
 const confidence=input.confidence===undefined||input.confidence===null?null:Number(input.confidence);
 if(confidence!==null&&(!Number.isFinite(confidence)||confidence<0||confidence>1))throw new TypeError("Confidence must be between 0 and 1.");
 const createdAt=timestamp(input.createdAt||now()),updatedAt=timestamp(input.updatedAt||createdAt);
 return{id:text(input.id,120)||createKnowledgeId("item"),sourceId,collectionId:text(input.collectionId,120)||null,type,truthState,text:content,confidence,evidence,verification:{method,verifiedAt:truthState==="verified"?verifiedAt:null,note:text(verification.note,500)||null},tags:uniqueTags(input.tags),createdAt,updatedAt};
}
const COLLECTION_PRINCIPALS=["assistant","search","exporter","backup"],COLLECTION_CAPABILITIES=["read","search","write","export"];
function normalizeCollectionPermissions(value){const result={};for(const principal of COLLECTION_PRINCIPALS){const incoming=value&&typeof value==="object"?value[principal]:null;result[principal]={};for(const capability of COLLECTION_CAPABILITIES)result[principal][capability]=incoming?.[capability]===true;}return result;}
export function normalizeKnowledgeCollection(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge collection object is required.");
 const name=text(input.name,100),type=text(input.type||"study",30);if(!name)throw new TypeError("A collection name is required.");if(!KNOWLEDGE_COLLECTION_TYPES.includes(type))throw new TypeError("Unsupported collection type.");
 const createdAt=timestamp(input.createdAt||now());return{id:text(input.id,120)||createKnowledgeId("collection"),name,type,description:text(input.description,500),tags:uniqueTags(input.tags),permissions:normalizeCollectionPermissions(input.permissions),createdAt,updatedAt:timestamp(input.updatedAt||createdAt)};
}

export function normalizeKnowledgeChunk(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge chunk object is required.");
 const sourceId=text(input.sourceId,120),rawContent=String(input.text??"").trim(),content=rawContent,chunkIndex=Number(input.chunkIndex),startOffset=Number(input.startOffset),endOffset=Number(input.endOffset);
 if(!sourceId)throw new TypeError("Knowledge chunks require a source ID.");
 if(!content)throw new TypeError("Knowledge chunk text is required.");
 if(content.length>4000)throw new RangeError("Knowledge chunk text exceeds 4000 characters.");
 if(!Number.isInteger(chunkIndex)||chunkIndex<0)throw new TypeError("Chunk index must be a non-negative integer.");
 if(Number.isFinite(startOffset)&&Number.isFinite(endOffset)&&endOffset<startOffset)throw new TypeError("Chunk end offset cannot precede its start offset.");
 const page=Number(input.pageNumber),slide=Number(input.slideNumber),createdAt=timestamp(input.createdAt||now());
 return{id:text(input.id,180)||sourceId+"-chunk-"+chunkIndex,sourceId,chunkIndex,text:content,startOffset:Number.isFinite(startOffset)?startOffset:null,endOffset:Number.isFinite(endOffset)?endOffset:null,pageNumber:Number.isInteger(page)&&page>0?page:null,slideNumber:Number.isInteger(slide)&&slide>0?slide:null,sectionName:text(input.sectionName,120)||null,createdAt,updatedAt:timestamp(input.updatedAt||createdAt)};
}
export function normalizeKnowledgeEmbedding(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge embedding object is required.");
 const modelId=text(input.modelId,120),chunkId=text(input.chunkId,180),quantization=text(input.quantization||"float32",20),values=ArrayBuffer.isView(input.vector)?Array.from(input.vector):Array.isArray(input.vector)?input.vector.slice():[];
 if(!modelId||!chunkId)throw new TypeError("Embeddings require model and chunk IDs.");
 if(!["float32","int8"].includes(quantization))throw new TypeError("Embedding quantization must be float32 or int8.");
 const dimensions=Number(input.dimensions)||values.length;if(!Number.isInteger(dimensions)||dimensions<1||dimensions>4096||values.length!==dimensions)throw new TypeError("Embedding dimensions do not match the vector.");
 if(values.some(value=>!Number.isFinite(Number(value))))throw new TypeError("Embedding vectors must contain only finite numbers.");
 let vector,scale=Number(input.scale??1);
 if(quantization==="int8"){if(values.some(value=>!Number.isInteger(Number(value))||Number(value)<-128||Number(value)>127))throw new TypeError("Int8 embeddings must contain integers from -128 to 127.");if(!Number.isFinite(scale)||scale<=0)throw new TypeError("Int8 embedding scale must be positive.");vector=new Int8Array(values);}
 else{vector=new Float32Array(values);scale=1;}
 const createdAt=timestamp(input.createdAt||now());
 return{id:modelId+"::"+chunkId,modelId,chunkId,dimensions,quantization,scale,vector,createdAt,updatedAt:timestamp(input.updatedAt||createdAt)};
}

export const KNOWLEDGE_RELATION_TYPES=Object.freeze(["related-to","same-topic","supports","contradicts","part-of","causes","example-of","derived-from"]);
const SYMMETRIC_RELATIONS=new Set(["related-to","same-topic"]);
export function normalizeKnowledgeRelation(input,{now=()=>Date.now()}={}){
 if(!input||typeof input!=="object")throw new TypeError("A knowledge relation object is required.");
 let fromItemId=text(input.fromItemId,120),toItemId=text(input.toItemId,120),relationType=text(input.relationType||"related-to",30);
 if(!fromItemId||!toItemId)throw new TypeError("Relations require two item IDs.");
 if(fromItemId===toItemId)throw new TypeError("An item cannot be related to itself.");
 if(!KNOWLEDGE_RELATION_TYPES.includes(relationType))throw new TypeError("Unsupported knowledge relation type.");
 if(SYMMETRIC_RELATIONS.has(relationType)&&fromItemId>toItemId)[fromItemId,toItemId]=[toItemId,fromItemId];
 const strength=input.strength===undefined?1:Number(input.strength);if(!Number.isFinite(strength)||strength<0||strength>1)throw new TypeError("Relation strength must be between 0 and 1.");
 const createdAt=timestamp(input.createdAt||now()),directed=!SYMMETRIC_RELATIONS.has(relationType);
 return{id:text(input.id,300)||"relation:"+fromItemId+":"+relationType+":"+toItemId,fromItemId,toItemId,relationType,directed,strength,note:text(input.note,500),createdBy:["user","system"].includes(input.createdBy)?input.createdBy:"user",createdAt,updatedAt:timestamp(input.updatedAt||createdAt)};
}
