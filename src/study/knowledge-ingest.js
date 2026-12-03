import { createKnowledgeId } from "./knowledge-schema.js";
import { chunkKnowledgeText } from "./knowledge-chunker.js";
const sourceTypeForDocument=fileType=>({pdf:"pdf",docx:"docx",pptx:"pptx",xlsx:"xlsx",csv:"csv",txt:"txt",md:"md","ocr-image":"txt"})[String(fileType||"").toLowerCase()]||"txt";
const itemText=(value,max=10000)=>String(value??"").trim().slice(0,max);
function tags(value){return Array.isArray(value)?value.filter(Boolean).map(String).slice(0,30):[];}
export async function ingestSavedDocument(store,documentRecord){
 if(!store||!documentRecord?.id)throw new TypeError("A knowledge store and saved document are required.");
 const id="document-"+String(documentRecord.id),source=await store.addSource({id,sourceType:sourceTypeForDocument(documentRecord.fileType),origin:"local-file",title:documentRecord.name||"Saved document",documentId:String(documentRecord.id),metadata:{fileType:documentRecord.fileType||"pdf",characterCount:String(documentRecord.text||"").length,pageCount:Number(documentRecord.pageCount)||0,chunkCount:Number(documentRecord.chunkCount)||0,tableCount:Number(documentRecord.tableCount)||0,ocrPageCount:Number(documentRecord.ocrPageCount)||0}});
 const fullText=String(documentRecord.text||""),excerpt=fullText.slice(0,1000),content=fullText.trim()?fullText.slice(0,10000):"Document metadata imported. Extracted text is not available yet.";
 const item=await store.addItem({id:"item-"+id,sourceId:source.id,type:"reference",text:content,truthState:"unknown",evidence:[{sourceId:source.id,excerpt}],tags:[documentRecord.fileType||"document"]});
 await store.removeChunksForSource(source.id);
 const chunkText=fullText.slice(0,500000),chunks=chunkKnowledgeText(source.id,chunkText),storedChunks=await store.addChunks(chunks);
 return{source,item,chunksAdded:storedChunks.length,truncated:fullText.length>10000,chunksTruncated:fullText.length>500000};
}
export async function ingestStudyRecords(store,{notes=[],lessons=[],mistakes=[],tasks=[]}={}){
 if(!store)throw new TypeError("A knowledge store is required.");
 const entries=[
  ...notes.map(item=>({id:"note-"+item.id,sourceType:"note",title:item.title||"Study note",itemType:"reference",text:item.body||"",tags:tags(item.tags),recordType:"note"})),
  ...lessons.map(item=>({id:"lesson-"+item.id,sourceType:"study-record",title:item.title||"Lesson",itemType:"reference",text:item.content||"",tags:["lesson"],recordType:"lesson"})),
  ...mistakes.map(item=>({id:"mistake-"+item.id,sourceType:"study-record",title:item.question||"Mistake note",itemType:"question",text:"Question: "+String(item.question||"")+(item.correctAnswer?"\nReference answer: "+item.correctAnswer:""),tags:[item.topic||"General",item.reviewed?"reviewed":"pending"],recordType:"mistake"})),
  ...tasks.map(item=>({id:"task-"+item.id,sourceType:"study-record",title:item.title||"Study task",itemType:"task",text:"Task: "+String(item.title||"")+". Priority: "+String(item.priority||"medium")+(item.dueAt?" · Due: "+new Date(item.dueAt).toISOString():"")+". Status: "+(item.done?"completed":"open"),tags:[item.priority||"medium",item.done?"completed":"open"],recordType:"task"}))
 ];
 let sourcesAdded=0,itemsAdded=0,chunksAdded=0;
 for(const entry of entries){const sourceId="study-"+entry.id,source=await store.addSource({id:sourceId,sourceType:entry.sourceType,origin:"study-record",title:entry.title,documentId:entry.id,metadata:{recordType:entry.recordType}});sourcesAdded++;const content=String(entry.text||"").trim().slice(0,500000)||entry.title;await store.addItem({id:"item-"+sourceId,sourceId:source.id,type:entry.itemType,text:itemText(content),truthState:"unknown",evidence:[{sourceId:source.id,excerpt:content.slice(0,1000)}],tags:entry.tags});itemsAdded++;await store.removeChunksForSource(source.id);chunksAdded+=(await store.addChunks(chunkKnowledgeText(source.id,content))).length;}
 return{sourcesAdded,itemsAdded,chunksAdded};
}
export async function ingestLink(store,{url,title=""}={}){
 if(!store)throw new TypeError("A knowledge store is required.");
 let parsed;try{parsed=new URL(String(url||""));if(!["http:","https:"].includes(parsed.protocol))throw new Error();}catch{throw new TypeError("Only valid HTTP or HTTPS links can be saved.");}
 const id="link-"+createKnowledgeId("source"),name=itemText(title,200)||parsed.hostname,source=await store.addSource({id,sourceType:"link",origin:"user-link",title:name,uri:parsed.href,metadata:{contentFetched:false}});
 const item=await store.addItem({id:"item-"+id,sourceId:source.id,type:"reference",text:"Saved link for later review: "+name,truthState:"unknown",evidence:[{sourceId:source.id,excerpt:parsed.href}],tags:["link"]});
 return{source,item,contentFetched:false};
}
