const LANGUAGES=new Set(["eng","hin","eng+hin"]);
export async function createLocalOcrWorker({TesseractImpl=globalThis.Tesseract,language="eng+hin",onProgress=()=>{}}={}){
 if(!LANGUAGES.has(language))throw new TypeError("Choose English, Hindi, or both supported OCR languages.");
 if(!TesseractImpl||typeof TesseractImpl.createWorker!=="function")throw new Error("Local Tesseract OCR assets are unavailable. Run npm install first.");
 const worker=await TesseractImpl.createWorker(language,1,{
  workerPath:new URL("../../vendor/tesseract/worker.min.js",import.meta.url).href,
  corePath:new URL("../../vendor/tesseract/core/",import.meta.url).href,
  langPath:new URL("../../vendor/tesseract/lang/",import.meta.url).href,
  gzip:true,
  logger:message=>{if(typeof onProgress==="function")onProgress(message);}
 });
 let terminated=false;
 return Object.freeze({
  recognize:async input=>{if(terminated)throw new Error("The OCR worker has been terminated.");if(!input)throw new TypeError("An image or rendered PDF page is required.");const result=await worker.recognize(input),text=String(result?.data?.text||"").trim(),confidence=Number(result?.data?.confidence);return{text,confidence:Number.isFinite(confidence)?confidence:null,language};},
  terminate:async()=>{if(terminated)return;terminated=true;await worker.terminate();}
 });
}
