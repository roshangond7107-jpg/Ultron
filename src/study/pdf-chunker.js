export function chunkPdfPages(pages,{documentId,maxChars=1200,overlap=150}={}){
 if(!Array.isArray(pages))throw new TypeError("PDF pages must be an array.");
 if(!documentId||typeof documentId!=="string")throw new TypeError("A document id is required.");
 const limit=Math.max(200,Math.min(4000,Math.floor(Number(maxChars)||1200))),shared=Math.max(0,Math.min(Math.floor(Number(overlap)||0),Math.floor(limit/2))),chunks=[];
 for(const page of pages){
  const pageNumber=Number(page?.pageNumber),source=typeof page?.text==="string"?page.text.trim():"";
  if(!Number.isSafeInteger(pageNumber)||pageNumber<1||!source)continue;
  let start=0;
  while(start<source.length){
   let end=Math.min(source.length,start+limit);
   if(end<source.length){const boundary=source.lastIndexOf(" ",end);if(boundary>start+Math.floor(limit*.6))end=boundary;}
   const text=source.slice(start,end).trim();
   if(text)chunks.push({id:documentId+"-chunk-"+chunks.length,documentId,chunkIndex:chunks.length,text,pageStart:pageNumber,pageEnd:pageNumber,pageNumbers:[pageNumber],charStart:start,charEnd:end});
   if(end>=source.length)break;
   start=Math.max(start+1,end-shared);
  }
 }
 return chunks;
}
