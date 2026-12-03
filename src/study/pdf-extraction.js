const noop=()=>{};
const yieldToBrowser=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function extractPdfTextInChunks(document,{batchSize=3,onProgress=noop,shouldCancel=()=>false,yieldControl=yieldToBrowser}={}){
 const totalPages=Number(document?.numPages);
 if(!Number.isSafeInteger(totalPages)||totalPages<1)throw new TypeError("PDF has no readable pages.");
 const size=Math.max(1,Math.min(10,Math.floor(Number(batchSize)||3))),chunks=[];
 let pagesExtracted=0,cancelled=false;
 for(let start=1;start<=totalPages;start+=size){
  if(shouldCancel()){cancelled=true;break;}
  const end=Math.min(totalPages,start+size-1);
  for(let pageNumber=start;pageNumber<=end;pageNumber++){
   if(shouldCancel()){cancelled=true;break;}
   const page=await document.getPage(pageNumber),content=await page.getTextContent();
   chunks.push("\\n[Page "+pageNumber+"]\\n"+(content.items||[]).map(item=>typeof item.str==="string"?item.str:"").join(" "));
   pagesExtracted++;
  }
  onProgress({pagesExtracted,totalPages,percent:Math.round(pagesExtracted/totalPages*100),cancelled});
  if(cancelled)break;
  if(end<totalPages)await yieldControl();
 }
 return{text:chunks.join(""),pagesExtracted,totalPages,cancelled};
}
